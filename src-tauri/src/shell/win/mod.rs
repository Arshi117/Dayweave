pub mod around;
pub mod glass;
pub mod outside;
pub mod pointer;
pub mod reader;
pub mod shortcuts;
pub mod startup;
pub mod taskbar;
pub mod tray;

use crate::ipc::Rect;
use windows::Win32::{
    Foundation::{HWND, RECT},
    UI::WindowsAndMessaging::*,
};

/// Moves and sizes a window in one go, in real pixels. `front`: above everything, and visible.
pub fn place(window: HWND, Rect { x, y, width, height }: Rect, front: bool) {
    let wanted = RECT {
        left: x.round() as i32,
        top: y.round() as i32,
        right: x.round() as i32 + width.round() as i32,
        bottom: y.round() as i32 + height.round() as i32,
    };
    let (above, more) = match front {
        true => (Some(HWND_TOPMOST), SWP_SHOWWINDOW),
        false => (None, SWP_NOZORDER | SWP_NOOWNERZORDER),
    };
    // Twice: on a screen of another scale, Windows proposes a size of its own the first time.
    for _ in 0..2 {
        let mut now = RECT::default();
        unsafe {
            let _ = GetWindowRect(window, &mut now);
            if now == wanted && !front {
                return;
            }
            let _ = SetWindowPos(
                window,
                above,
                wanted.left,
                wanted.top,
                wanted.right - wanted.left,
                wanted.bottom - wanted.top,
                SWP_NOACTIVATE | more,
            );
            if front {
                return;
            }
        }
    }
}

/// What kind of window it is. Titles are never read.
pub fn class_of(window: HWND) -> String {
    let mut name = [0u16; 256];
    let length = unsafe { GetClassNameW(window, &mut name) };
    String::from_utf16_lossy(&name[..length.max(0) as usize])
}
