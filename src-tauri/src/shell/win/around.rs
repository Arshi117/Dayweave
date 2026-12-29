//! What Windows tells every program: how it is set, that a screen changed, a shortcut was
//! pressed, or Dayweave was started a second time. One hidden window hears it; nothing is polled.

use std::cell::RefCell;
use windows::{
    core::{w, Result, HSTRING, PCWSTR},
    Win32::{
        Foundation::{GetLastError, ERROR_ALREADY_EXISTS, HWND, LPARAM, LRESULT, WPARAM},
        System::{
            LibraryLoader::GetModuleHandleW,
            Registry::{RegGetValueW, HKEY_CURRENT_USER, RRF_RT_REG_DWORD},
            Threading::CreateMutexW,
        },
        UI::{
            Accessibility::{HCF_HIGHCONTRASTON, HIGHCONTRASTW},
            Input::KeyboardAndMouse::{RegisterHotKey, MOD_ALT, MOD_CONTROL, MOD_NOREPEAT},
            WindowsAndMessaging::*,
        },
    },
};

const CLASS: PCWSTR = w!("DayweaveShell");
const OPEN: u32 = WM_APP + 1;
const TOGGLE: usize = 1;
const TOGGLE_WEEK: usize = 2;

pub enum Heard {
    Press(&'static str),
    /// Colours, contrast, transparency, screens or the taskbar's place.
    Changed,
}
thread_local! {
    static EAR: RefCell<Option<Box<dyn Fn(Heard)>>> = const { RefCell::new(None) };
}

/// `false`: Dayweave runs already and was asked to open.
/// One that is only for trying things out runs beside it and is not asked anything.
pub fn only_one(identifier: &str, apart: bool) -> bool {
    unsafe {
        // Kept until the process ends.
        let name = HSTRING::from(format!("Local\\{identifier}{}", if apart { ".apart" } else { "" }));
        let _ = CreateMutexW(None, false, &name);
        if GetLastError() != ERROR_ALREADY_EXISTS {
            return true;
        }
        if apart {
            return false;
        }
        if let Ok(first) = FindWindowW(CLASS, None) {
            let _ = AllowSetForegroundWindow(ASFW_ANY);
            let _ = PostMessageW(Some(first), OPEN, WPARAM(0), LPARAM(0));
        }
        false
    }
}

/// On the main thread, whose message loop brings the news.
pub fn listen(ear: impl Fn(Heard) + 'static) -> Result<()> {
    EAR.set(Some(Box::new(ear)));
    unsafe {
        let module = GetModuleHandleW(None)?.into();
        RegisterClassW(&WNDCLASSW {
            lpfnWndProc: Some(hear),
            hInstance: module,
            lpszClassName: CLASS,
            ..Default::default()
        });
        // Not a message-only window: those do not get what Windows tells everyone.
        let window = CreateWindowExW(
            WS_EX_TOOLWINDOW,
            CLASS,
            None,
            WS_POPUP,
            0,
            0,
            0,
            0,
            None,
            None,
            Some(module),
            None,
        )?;
        for (id, key) in [(TOGGLE, 'F'), (TOGGLE_WEEK, 'D')] {
            // Another program may have it already; the icon still works.
            if RegisterHotKey(Some(window), id as i32, MOD_CONTROL | MOD_ALT | MOD_NOREPEAT, key as u32).is_err() {
                super::super::say(format_args!("SHORTCUT TAKEN {key}"));
            }
        }
    }
    Ok(())
}

unsafe extern "system" fn hear(window: HWND, message: u32, w: WPARAM, l: LPARAM) -> LRESULT {
    let heard = match message {
        WM_HOTKEY if w.0 == TOGGLE => Heard::Press("toggle"),
        WM_HOTKEY if w.0 == TOGGLE_WEEK => Heard::Press("toggle-week"),
        OPEN => Heard::Press("open"),
        WM_SETTINGCHANGE | WM_DISPLAYCHANGE | WM_THEMECHANGED => Heard::Changed,
        _ => return DefWindowProcW(window, message, w, l),
    };
    EAR.with(|ear| {
        if let Ok(ear) = ear.try_borrow() {
            if let Some(ear) = ear.as_ref() {
                ear(heard);
            }
        }
    });
    LRESULT(0)
}

fn setting(name: PCWSTR) -> Option<u32> {
    let (mut value, mut size) = (0u32, 4u32);
    let read = unsafe {
        RegGetValueW(
            HKEY_CURRENT_USER,
            w!("Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize"),
            name,
            RRF_RT_REG_DWORD,
            None,
            Some(&mut value as *mut u32 as *mut _),
            Some(&mut size),
        )
    };
    read.is_ok().then_some(value)
}
pub fn apps_dark() -> bool {
    setting(w!("AppsUseLightTheme")) == Some(0)
}
pub fn taskbar_dark() -> bool {
    setting(w!("SystemUsesLightTheme")) == Some(0)
}
/// Not with transparency switched off, and not in high contrast (ADR 0008, "Without glass").
/// `DAYWEAVE_SOLID` is for the check, which must not change the settings of this computer.
pub fn glass_wanted() -> bool {
    let mut contrast =
        HIGHCONTRASTW { cbSize: size_of::<HIGHCONTRASTW>() as u32, ..Default::default() };
    let asked = unsafe {
        SystemParametersInfoW(
            SPI_GETHIGHCONTRAST,
            contrast.cbSize,
            Some(&mut contrast as *mut _ as *mut _),
            SYSTEM_PARAMETERS_INFO_UPDATE_FLAGS(0),
        )
    };
    let high = asked.is_ok() && contrast.dwFlags.contains(HCF_HIGHCONTRASTON);
    !high && transparency()
}
/// Windows' switch 透明效果.
pub fn transparency() -> bool {
    setting(w!("EnableTransparency")) != Some(0) && std::env::var_os("DAYWEAVE_SOLID").is_none()
}
