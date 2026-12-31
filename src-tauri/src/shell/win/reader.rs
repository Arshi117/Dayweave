//! A process of its own (ADR 0007 A-14, ADR 0008 A-20): tells where the taskbar's buttons are.
//! Reading takes up to 50 ms, too long for the app itself. It reads when Windows says that
//! something in the taskbar changed. Only places and window classes are asked for; names hold
//! window titles and are never read.
//!
//! It writes one line before it reads, `?`, and one after: the list, or `null`.

use crate::shell::win::class_of;
use serde::Serialize;
use std::{
    cell::Cell,
    io::{Read, Write},
    time::{Duration, Instant},
};
use windows::{
    core::{w, Result, BOOL},
    Win32::{
        Foundation::{HWND, LPARAM},
        System::Com::{CoCreateInstance, CoInitializeEx, CLSCTX_INPROC_SERVER, COINIT_MULTITHREADED},
        UI::{
            Accessibility::*,
            HiDpi::{SetProcessDpiAwarenessContext, DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2},
            WindowsAndMessaging::*,
        },
    },
};

pub const ARGUMENT: &str = "read-taskbar";
/// The taskbar's buttons slide to their places: looks after the last change.
const AGAIN_MS: [u64; 4] = [0, 100, 300, 800];
const PAUSE: Duration = Duration::from_millis(60);
/// In case a message was missed.
const SAFETY: Duration = Duration::from_secs(15);
/// While there is no taskbar: Explorer starts anew.
const NO_TASKBAR: Duration = Duration::from_secs(1);

#[derive(Serialize)]
struct Part {
    kind: String,
    x: i32,
    y: i32,
    width: i32,
    height: i32,
}
struct Eyes {
    automation: IUIAutomation,
    asked: IUIAutomationCacheRequest,
    all: IUIAutomationCondition,
}

impl Eyes {
    unsafe fn open() -> Result<Eyes> {
        let automation: IUIAutomation = CoCreateInstance(&CUIAutomation, None, CLSCTX_INPROC_SERVER)?;
        let asked = automation.CreateCacheRequest()?;
        asked.AddProperty(UIA_BoundingRectanglePropertyId)?;
        asked.AddProperty(UIA_ClassNamePropertyId)?;
        // Answers only: no live links back into Explorer.
        asked.SetAutomationElementMode(AutomationElementMode_None)?;
        let all = automation.CreateTrueCondition()?;
        Ok(Eyes { automation, asked, all })
    }
    unsafe fn read(&self, taskbar: HWND) -> Result<Vec<Part>> {
        let mut icons: Vec<HWND> = Vec::new();
        let _ = EnumChildWindows(Some(taskbar), Some(on_child), LPARAM(&mut icons as *mut _ as isize));
        parts_in(&icons, taskbar, |window| self.buttons(window))
    }
    unsafe fn buttons(&self, window: HWND) -> Result<Vec<Part>> {
        let root = self.automation.ElementFromHandle(window)?;
        let list = root.FindAllBuildCache(TreeScope_Descendants, &self.all, &self.asked)?;
        let mut parts = Vec::new();
        for index in 0..list.Length()? {
            let element = list.GetElement(index)?;
            let kind = element.CachedClassName()?.to_string();
            let place = element.CachedBoundingRectangle()?;
            if kind.contains("Button") && place.right > place.left {
                parts.push(Part {
                    kind,
                    x: place.left,
                    y: place.top,
                    width: place.right - place.left,
                    height: place.bottom - place.top,
                });
            }
        }
        Ok(parts)
    }
}

/// Windows 11 draws the icons in a window of its own inside the taskbar.
unsafe extern "system" fn on_child(window: HWND, icons: LPARAM) -> BOOL {
    if class_of(window).ends_with("DesktopWindowContentBridge") {
        (*(icons.0 as *mut Vec<HWND>)).push(window);
    }
    true.into()
}
/// Asks only the windows with the icons: a quarter of the work of asking the whole taskbar (DW-044).
/// The whole one is asked when there is no such window, one does not answer, or no button is in them.
fn parts_in<W: Copy>(icons: &[W], taskbar: W, read: impl Fn(W) -> Result<Vec<Part>>) -> Result<Vec<Part>> {
    let found: Result<Vec<_>> = icons.iter().map(|window| read(*window)).collect();
    let found: Vec<Part> = found.unwrap_or_default().into_iter().flatten().collect();
    if found.is_empty() {
        return read(taskbar);
    }
    Ok(found)
}

thread_local! {
    static CHANGED: Cell<bool> = const { Cell::new(false) };
}
unsafe extern "system" fn on_change(
    _: HWINEVENTHOOK,
    event: u32,
    _: HWND,
    _: i32,
    _: i32,
    _: u32,
    _: u32,
) {
    if matches!(
        event,
        EVENT_OBJECT_CREATE
            | EVENT_OBJECT_DESTROY
            | EVENT_OBJECT_SHOW
            | EVENT_OBJECT_HIDE
            | EVENT_OBJECT_REORDER
            | EVENT_OBJECT_LOCATIONCHANGE
    ) {
        CHANGED.set(true);
    }
}

fn tell(line: &str) {
    let mut out = std::io::stdout().lock();
    if writeln!(out, "{line}").and_then(|()| out.flush()).is_err() {
        std::process::exit(0);
    }
}

pub fn run() {
    // Ends with the app: its end of the pipe closes, however it went away.
    std::thread::spawn(|| {
        let _ = std::io::stdin().read(&mut [0]);
        std::process::exit(0);
    });
    unsafe {
        let _ = SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
        let Ok(eyes) = Eyes::open() else { return };
        let mut hooked: Option<(HWND, HWINEVENTHOOK)> = None;
        let mut looks: Vec<Instant> = vec![Instant::now()];
        let mut last = Instant::now();
        loop {
            // Which taskbar, and a hook on its thread. Explorer may have started anew.
            let taskbar = FindWindowW(w!("Shell_TrayWnd"), None).ok().filter(|found| class_of(*found) == "Shell_TrayWnd");
            if hooked.map(|(window, _)| window) != taskbar {
                if let Some((_, hook)) = hooked.take() {
                    let _ = UnhookWinEvent(hook);
                }
                if let Some(window) = taskbar {
                    let mut process = 0;
                    let thread = GetWindowThreadProcessId(window, Some(&mut process));
                    let hook = SetWinEventHook(
                        EVENT_OBJECT_CREATE,
                        EVENT_OBJECT_LOCATIONCHANGE,
                        None,
                        Some(on_change),
                        process,
                        thread,
                        WINEVENT_OUTOFCONTEXT,
                    );
                    hooked = Some((window, hook));
                }
                looks = vec![Instant::now()];
            }

            let now = Instant::now();
            if looks.first().is_some_and(|due| *due <= now) {
                looks.retain(|due| *due > now);
                tell("?");
                let parts = taskbar.and_then(|taskbar| eyes.read(taskbar).ok());
                tell(&serde_json::to_string(&parts).unwrap_or_else(|_| "null".into()));
                last = Instant::now();
            }

            let rest = if taskbar.is_some() { SAFETY } else { NO_TASKBAR };
            let next = looks.first().copied().unwrap_or(last + rest);
            let wait = next.saturating_duration_since(Instant::now()).as_millis() as u32;
            MsgWaitForMultipleObjectsEx(None, wait, QS_ALLINPUT, MWMO_INPUTAVAILABLE);
            let mut message = MSG::default();
            while PeekMessageW(&mut message, None, 0, 0, PM_REMOVE).as_bool() {
                DispatchMessageW(&message);
            }
            let now = Instant::now();
            if CHANGED.replace(false) {
                looks = AGAIN_MS
                    .iter()
                    .map(|ms| (now + Duration::from_millis(*ms)).max(last + PAUSE))
                    .collect();
            } else if looks.is_empty() && now >= last + rest {
                looks.push(now);
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::cell::RefCell;
    use windows::Win32::Foundation::E_FAIL;

    const TASKBAR: u32 = 0;

    /// Which windows were asked, and how many buttons came back. `answers`: buttons in each window, or no answer.
    fn asked(icons: &[u32], answers: &[(u32, Option<i32>)]) -> (Vec<u32>, Option<usize>) {
        let asked = RefCell::new(Vec::new());
        let found = parts_in(icons, TASKBAR, |window| {
            asked.borrow_mut().push(window);
            let buttons = answers.iter().find(|(of, _)| *of == window).and_then(|(_, buttons)| *buttons);
            let part = |x| Part { kind: "Button".into(), x, y: 0, width: 1, height: 1 };
            buttons.map(|buttons| (0..buttons).map(part).collect()).ok_or_else(|| E_FAIL.into())
        });
        (asked.into_inner(), found.ok().map(|parts| parts.len()))
    }

    #[test]
    fn only_the_windows_with_the_icons_are_asked() {
        assert_eq!(asked(&[1], &[(TASKBAR, Some(24)), (1, Some(24))]), (vec![1], Some(24)));
        assert_eq!(asked(&[1, 2], &[(TASKBAR, Some(24)), (1, Some(20)), (2, Some(4))]), (vec![1, 2], Some(24)));
    }
    #[test]
    fn the_whole_taskbar_is_asked_when_they_tell_nothing() {
        let whole = (TASKBAR, Some(9));
        assert_eq!(asked(&[], &[whole]), (vec![TASKBAR], Some(9)));
        assert_eq!(asked(&[1], &[whole, (1, Some(0))]), (vec![1, TASKBAR], Some(9)));
        assert_eq!(asked(&[1, 2], &[whole, (1, Some(3)), (2, None)]), (vec![1, 2, TASKBAR], Some(9)));
        assert_eq!(asked(&[1], &[(TASKBAR, None), (1, None)]), (vec![1, TASKBAR], None));
    }
}