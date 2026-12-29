//! Windows' file window of 导入文件: it opens, leaves the app's window switched on, and the second
//! press closes it. Shows the window for about a second each time; the mouse is not touched.

use super::{sleep, App};
use std::time::Instant;
use windows::{
    core::BOOL,
    Win32::{
        Foundation::*,
        UI::{Input::KeyboardAndMouse::IsWindowEnabled, WindowsAndMessaging::*},
    },
};

/// The dialog of this process, if one is to be seen.
fn dialog(process: u32) -> Option<HWND> {
    unsafe extern "system" fn each(window: HWND, found: LPARAM) -> BOOL {
        let found = &mut *(found.0 as *mut (u32, Option<HWND>));
        let (mut name, mut process) = ([0u16; 16], 0);
        let length = GetClassNameW(window, &mut name) as usize;
        GetWindowThreadProcessId(window, Some(&mut process));
        if process == found.0 && IsWindowVisible(window).as_bool() && String::from_utf16_lossy(&name[..length]) == "#32770" {
            found.1 = Some(window);
        }
        TRUE
    }
    let mut found = (process, None);
    let _ = unsafe { EnumWindows(Some(each), LPARAM(&mut found as *mut _ as isize)) };
    found.1
}
fn until(there: bool, process: u32) -> Option<u128> {
    let start = Instant::now();
    while start.elapsed().as_millis() < 5000 {
        if dialog(process).is_some() == there {
            return Some(start.elapsed().as_millis());
        }
        sleep(10);
    }
    None
}

pub fn file(path: &str) -> bool {
    let mut app = App::start(path, 60, &[]);
    let id = app.process.id();
    let mut good = true;
    for round in 0..5 {
        app.page("press-file");
        let opened = until(true, id);
        sleep(700);
        let on = unsafe { IsWindowEnabled(app.window) }.as_bool();
        let front = dialog(id).is_some_and(|window| unsafe { GetWindowLongPtrW(window, GWL_EXSTYLE) } as u32 & WS_EX_TOPMOST.0 != 0);
        // The last time it goes because 设置 went.
        app.page(if round < 4 { "press-file" } else { "no-file" });
        let closed = until(false, id);
        sleep(200);
        // Every press hears an answer: the one that opened it, and the one that closed it.
        let want = if round < 4 { "done nothing, nothing" } else { "done nothing" };
        let answer = app.page("chosen");
        let passed = opened.is_some() && on && front && closed.is_some_and(|ms| ms <= 500) && answer == want;
        good &= passed;
        println!(
            "{} round {round}: opened after {opened:?} ms, app switched on {on}, over the app {front}, closed after {closed:?} ms, the page hears: {answer}",
            if passed { "pass" } else { "MISS" }
        );
    }
    good
}
