//! Windows' file window for 导入文件. A window of our own, because the one of the web engine
//! switches the app's window off while it is open, and a second press has to close it (ADR 0008
//! A-22, docs/architecture/prototype/2026-12-29-second-press-on-the-file-window.md).
//! What was chosen goes to the page, which reads it as it reads a file that was dropped.

use crate::{
    language,
    log::{self, Fact},
};
use base64::{engine::general_purpose::STANDARD as BASE64, Engine};
use serde::Serialize;
use std::{
    cell::RefCell,
    fs::File,
    io::Read,
    path::Path,
    sync::{Mutex, PoisonError},
    thread,
};
use windows::{
    core::{w, Interface, Result, HRESULT, HSTRING, PCWSTR, PWSTR},
    Win32::{
        Foundation::{ERROR_CANCELLED, HWND, LPARAM, WPARAM},
        System::{
            Com::{
                CoCreateInstance, CoInitializeEx, CoTaskMemFree, CoUninitialize, CLSCTX_INPROC_SERVER,
                COINIT_APARTMENTTHREADED,
            },
            LibraryLoader::GetModuleHandleW,
            Ole::IOleWindow,
        },
        UI::{
            Shell::{Common::COMDLG_FILTERSPEC, FileOpenDialog, IFileOpenDialog, SIGDN_FILESYSPATH},
            WindowsAndMessaging::*,
        },
    },
};

/// The largest file the page takes, a PDF. One byte more goes there too: then it says "too large".
const MOST: u64 = 20 * 1024 * 1024;

#[derive(Debug, PartialEq, Serialize)]
pub struct Chosen {
    name: String,
    base64: String,
}
impl Chosen {
    fn read(path: &Path) -> std::io::Result<Chosen> {
        let mut bytes = Vec::new();
        File::open(path)?.take(MOST + 1).read_to_end(&mut bytes)?;
        let name = path.file_name().unwrap_or_default().to_string_lossy().into_owned();
        Ok(Chosen { name, base64: BASE64.encode(bytes) })
    }
}

/// One window at most: `Some(true)` is one that has to go.
struct Window(Mutex<Option<bool>>);
impl Window {
    /// Whether a window has to be opened now. A press while there is one closes it.
    fn press(&self, open: bool) -> bool {
        let mut now = self.0.lock().unwrap_or_else(PoisonError::into_inner);
        let fresh = now.is_none() && open;
        *now = if fresh { Some(false) } else { now.map(|_| true) };
        fresh
    }
    fn must_go(&self) -> bool {
        *self.0.lock().unwrap_or_else(PoisonError::into_inner) == Some(true)
    }
    fn gone(&self) {
        *self.0.lock().unwrap_or_else(PoisonError::into_inner) = None;
    }
}
static WINDOW: Window = Window(Mutex::new(None));

/// A press on 导入文件; with `open` false it only closes. Waits until the window is gone, so never
/// on the app's own thread. `None`: nothing was chosen. An error: the file could not be read.
pub fn press(open: bool) -> std::result::Result<Option<Chosen>, ()> {
    if !WINDOW.press(open) {
        return Ok(None);
    }
    // On a thread of its own: Windows wants one it can set up in its way.
    let shown = thread::spawn(|| unsafe { show() }).join();
    WINDOW.gone();
    match shown {
        Ok(Ok(path)) => Chosen::read(Path::new(&path)).map(Some).map_err(|_| ()),
        Ok(Err(error)) if error.code() == HRESULT::from_win32(ERROR_CANCELLED.0) => Ok(None),
        Ok(Err(error)) => {
            log::warn("file.window-failed", &[("code", Fact::Number(error.code().0.into()))]);
            Err(())
        }
        Err(_) => Err(()),
    }
}

thread_local! { static DIALOG: RefCell<Option<IFileOpenDialog>> = const { RefCell::new(None) }; }

/// Runs in the file window's own loop, on its thread. Its 取消 is pressed: `Close()` answers well,
/// but the window stays.
unsafe extern "system" fn tick(_: HWND, _: u32, _: usize, _: u32) {
    if WINDOW.must_go() {
        let dialog = DIALOG.with_borrow(Clone::clone);
        if let Some(window) = dialog.and_then(|dialog| dialog.cast::<IOleWindow>().ok()?.GetWindow().ok()) {
            let _ = PostMessageW(Some(window), WM_COMMAND, WPARAM(IDCANCEL.0 as usize), LPARAM(0));
        }
    }
}
unsafe fn show() -> Result<String> {
    CoInitializeEx(None, COINIT_APARTMENTTHREADED).ok()?;
    let path = choose();
    CoUninitialize();
    path
}
unsafe fn choose() -> Result<String> {
    // Never shown. The file window comes in front of the app because of it, which lies above all
    // others, and the app's window is not switched off, as it would be if it were the owner.
    // It goes with this thread at the latest.
    let owner = CreateWindowExW(
        WS_EX_TOPMOST | WS_EX_TOOLWINDOW,
        w!("STATIC"),
        None,
        WS_POPUP,
        0,
        0,
        0,
        0,
        None,
        None,
        Some(GetModuleHandleW(None)?.into()),
        None,
    )?;
    let dialog: IFileOpenDialog = CoCreateInstance(&FileOpenDialog, None, CLSCTX_INPROC_SERVER)?;
    let kinds = HSTRING::from(language::pick(("日历或 PDF 课表", "Calendars and PDF timetables")));
    dialog.SetFileTypes(&[COMDLG_FILTERSPEC { pszName: PCWSTR(kinds.as_ptr()), pszSpec: w!("*.ics;*.ical;*.pdf") }])?;
    DIALOG.set(Some(dialog.clone()));
    let timer = SetTimer(None, 0, 50, Some(tick));
    let shown = dialog.Show(Some(owner));
    let _ = KillTimer(None, timer);
    DIALOG.set(None);
    let _ = DestroyWindow(owner);
    shown?;
    let path: PWSTR = dialog.GetResult()?.GetDisplayName(SIGDN_FILESYSPATH)?;
    let text = path.to_string();
    CoTaskMemFree(Some(path.0 as *const _));
    Ok(text?)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    #[test]
    fn a_second_press_closes_and_a_third_opens_again() {
        let window = Window(Mutex::new(None));
        assert!(!window.press(false), "nothing to close");
        assert!(window.press(true));
        assert!(!window.must_go());
        assert!(!window.press(true));
        assert!(window.must_go());
        assert!(!window.press(true), "still on its way out");
        assert!(window.must_go());
        window.gone();
        assert!(window.press(true));
        assert!(!window.press(false));
        assert!(window.must_go(), "设置 was closed");
    }
    #[test]
    fn a_file_comes_whole_and_one_too_large_as_too_large() {
        let folder = crate::sources::Folder::new();
        fs::create_dir_all(&folder.0).unwrap();
        let path = folder.0.join("考试安排.ics");
        fs::write(&path, "BEGIN").unwrap();
        assert_eq!(Chosen::read(&path).unwrap(), Chosen { name: "考试安排.ics".into(), base64: BASE64.encode("BEGIN") });
        File::options().write(true).open(&path).unwrap().set_len(MOST + 9).unwrap();
        let large = BASE64.decode(Chosen::read(&path).unwrap().base64).unwrap();
        assert_eq!(large.len() as u64, MOST + 1);
        assert!(Chosen::read(&folder.0.join("gone.ics")).is_err());
    }
}
