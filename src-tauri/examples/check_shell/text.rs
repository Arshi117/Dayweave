//! The text in the taskbar, looked at from outside with a reader of its own: never on an icon,
//! hidden in full screen and when places cannot be read, above the taskbar.
//! Opens small windows of its own, each with a button in the taskbar, until there is no room.

use super::{family, press, sleep, App, BEHIND};
use std::{
    sync::{
        atomic::{AtomicBool, Ordering::SeqCst},
        Arc, Mutex,
    },
    thread,
    time::{Duration, Instant},
};
use windows::{
    core::w,
    Win32::{
        Foundation::*,
        Storage::EnhancedStorage::PKEY_AppUserModel_ID,
        System::{
            Com::{CoCreateInstance, CoInitializeEx, StructuredStorage::PROPVARIANT, CLSCTX_INPROC_SERVER, COINIT_MULTITHREADED},
            LibraryLoader::GetModuleHandleW,
            Threading::{OpenProcess, TerminateProcess, PROCESS_TERMINATE},
        },
        UI::{Accessibility::*, Shell::PropertiesSystem::*, WindowsAndMessaging::*},
    },
};

const BUTTONS: usize = 24;

unsafe extern "system" fn plain(window: HWND, message: u32, w: WPARAM, l: LPARAM) -> LRESULT {
    DefWindowProcW(window, message, w, l)
}
unsafe fn small_window(index: usize, place: RECT, style: WINDOW_EX_STYLE) -> HWND {
    let instance = GetModuleHandleW(None).unwrap().into();
    let class = w!("DayweaveCheckSmall");
    RegisterClassW(&WNDCLASSW { lpfnWndProc: Some(plain), hInstance: instance, lpszClassName: class, ..Default::default() });
    let window = CreateWindowExW(
        style,
        class,
        w!("Dayweave check"),
        WS_POPUP,
        place.left,
        place.top,
        place.right - place.left,
        place.bottom - place.top,
        None,
        None,
        Some(instance),
        None,
    )
    .unwrap();
    // Its own identity: otherwise all share one button.
    if let Ok(store) = SHGetPropertyStoreForWindow::<IPropertyStore>(window) {
        let _ = store.SetValue(&PKEY_AppUserModel_ID, &PROPVARIANT::from(format!("dayweave.check.{index}").as_str()));
    }
    let _ = ShowWindow(window, SW_SHOWNOACTIVATE);
    window
}
/// Lets the windows of this thread answer while time passes.
fn pump(ms: u64) {
    let until = Instant::now() + Duration::from_millis(ms);
    let mut message = MSG::default();
    while Instant::now() < until {
        unsafe {
            while PeekMessageW(&mut message, None, 0, 0, PM_REMOVE).as_bool() {
                DispatchMessageW(&message);
            }
        }
        sleep(4);
    }
}

fn buttons(automation: &IUIAutomation) -> windows::core::Result<Vec<RECT>> {
    unsafe {
        let asked = automation.CreateCacheRequest()?;
        asked.AddProperty(UIA_BoundingRectanglePropertyId)?;
        asked.AddProperty(UIA_ClassNamePropertyId)?;
        let taskbar = automation.ElementFromHandle(FindWindowW(w!("Shell_TrayWnd"), None)?)?;
        let list = taskbar.FindAllBuildCache(TreeScope_Descendants, &automation.CreateTrueCondition()?, &asked)?;
        let mut places = Vec::new();
        for index in 0..list.Length()? {
            let element = list.GetElement(index)?;
            if element.CachedClassName()?.to_string().contains("Button") {
                places.push(element.CachedBoundingRectangle()?);
            }
        }
        Ok(places)
    }
}
fn shown(window: HWND) -> Option<RECT> {
    let mut place = RECT::default();
    unsafe { (IsWindowVisible(window).as_bool() && GetWindowRect(window, &mut place).is_ok()).then_some(place) }
}
/// Which kind of window is on top in the middle of the text.
fn above(place: RECT) -> bool {
    let mut name = [0u16; 64];
    let at = POINT { x: (place.left + place.right) / 2, y: (place.top + place.bottom) / 2 };
    let length = unsafe { GetClassNameW(GetAncestor(WindowFromPoint(at), GA_ROOT), &mut name) };
    String::from_utf16_lossy(&name[..length as usize]) != "Shell_TrayWnd"
}
fn wait(limit: u64, good: impl Fn() -> bool) -> f64 {
    let start = Instant::now();
    while !good() {
        if start.elapsed().as_millis() as u64 > limit {
            return f64::INFINITY;
        }
        pump(4);
    }
    (start.elapsed().as_secs_f64() * 1000.0).round()
}

#[derive(Default)]
struct Looks {
    all: usize,
    with_text: usize,
    on_a_button: Vec<u128>,
    nearest: Option<i32>,
}

pub fn text(path: &str) -> bool {
    let mut app = App::start(path, 100, &[]);
    app.page("text");
    app.wait("the text", |told| told.text.is_some());
    app.close();
    let window = HWND(app.told.lock().unwrap().text.expect("the text")[0] as isize as *mut _);
    let first = shown(window).expect("the text is shown");
    println!("the text stands at {first:?}");

    // All the time: where are the buttons, where is the text?
    let (looks, done) = (Arc::new(Mutex::new(Looks::default())), Arc::new(AtomicBool::new(false)));
    let watcher = {
        let (looks, done, window, start) = (Arc::clone(&looks), Arc::clone(&done), window.0 as isize, Instant::now());
        thread::spawn(move || {
            let window = HWND(window as *mut _);
            unsafe {
                let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
            }
            let automation: IUIAutomation = unsafe { CoCreateInstance(&CUIAutomation, None, CLSCTX_INPROC_SERVER) }.unwrap();
            let mut last: Vec<(i32, i32)> = Vec::new();
            while !done.load(SeqCst) {
                let before = shown(window);
                let Ok(places) = buttons(&automation) else { continue };
                let after = shown(window);
                let mut looks = looks.lock().unwrap();
                looks.all += 1;
                // Only a text that stood still while the buttons were read can be judged.
                if let (Some(text), true) = (before, before == after) {
                    looks.with_text += 1;
                    if places.iter().any(|b| b.left < text.right && text.left < b.right && b.right > b.left) {
                        looks.on_a_button.push(start.elapsed().as_millis());
                        let mut row: Vec<(i32, i32)> = places.iter().map(|b| (b.left, b.right)).collect();
                        row.sort();
                        println!("  on a button: text {} to {}, buttons {:?}, before {:?}", text.left, text.right, &row[..row.len().min(5)], &last[..last.len().min(3)]);
                    }
                    last = places.iter().map(|b| (b.left, b.right)).collect();
                    last.sort();
                    let right = places.iter().filter(|b| b.left >= text.right).map(|b| b.left - text.right).min();
                    looks.nearest = [looks.nearest, right].into_iter().flatten().min();
                }
            }
        })
    };

    let mut good = true;
    let mut check = |name: &str, passed: bool, text: String| {
        good &= passed;
        println!("{} {name}: {text}", if passed { "pass" } else { "MISS" });
    };
    pump(1500);
    let corner = RECT { left: 2, top: 2, right: 60, bottom: 40 };
    let mut small = Vec::new();
    for index in 0..BUTTONS {
        small.push(unsafe { small_window(index, corner, WS_EX_APPWINDOW) });
        pump(450);
    }
    pump(1000);
    let crowded = shown(window);
    println!("with {BUTTONS} more buttons the text stands at {crowded:?}");
    for window in small.drain(..) {
        unsafe {
            let _ = DestroyWindow(window);
        }
        pump(120);
    }
    check("comes back beside the icons", wait(3000, || shown(window) == Some(first)).is_finite(), format!("{:?}", shown(window)));

    // The taskbar rises over the text when it is used: a press on its empty part, right of the text.
    let taskbar = unsafe { FindWindowW(w!("Shell_TrayWnd"), None) }.unwrap();
    // The app keeps 12 px and more free there; the first icon can come right after, and Windows still
    // moves the icons back to the middle.
    let empty = (first.right + 12, (first.top + first.bottom) / 2);
    pump(1500);
    let front = || unsafe { GetForegroundWindow() };
    let owner = |x, y| unsafe { GetAncestor(WindowFromPoint(POINT { x, y }), GA_ROOT) };
    // Only the kind of window and its place: a title can be private.
    let kind = |x, y| {
        let (mut name, mut place) = ([0u16; 64], RECT::default());
        let length = unsafe { GetClassNameW(owner(x, y), &mut name) } as usize;
        let _ = unsafe { GetWindowRect(owner(x, y), &mut place) };
        format!("{} {place:?}", String::from_utf16_lossy(&name[..length]))
    };
    let (mut covered, mut reached) = (Vec::new(), 0);
    for index in 0..5 {
        let place = RECT { left: 300, top: 300, right: 500, bottom: 400 };
        let other = unsafe { small_window(200 + index, place, WS_EX_TOOLWINDOW | WS_EX_TOPMOST) };
        pump(100);
        if owner(400, 350) == other && owner(empty.0, empty.1) == taskbar {
            press(400, 350);
            pump(200);
            press(empty.0, empty.1);
            let start = Instant::now();
            let (mut time, mut used) = (0.0, false);
            while start.elapsed().as_millis() < 1500 {
                let look = Instant::now();
                let free = above(first);
                used |= front() == taskbar;
                pump(4);
                if !free {
                    time += look.elapsed().as_secs_f64() * 1000.0;
                }
            }
            if !used {
                let mut name = [0u16; 64];
                let length = unsafe { GetClassNameW(front(), &mut name) } as usize;
                println!("  press {index} did not bring the taskbar to the front, but {}", String::from_utf16_lossy(&name[..length]));
            }
            reached += used as usize;
            covered.push(time.round());
        } else {
            // Else a press that was never made looks like one that went wrong.
            println!("  press {index} not made: {} stands at 400,350, {} at {empty:?}, the text at {:?}", kind(400, 350), kind(empty.0, empty.1), shown(window));
        }
        unsafe {
            let _ = DestroyWindow(other);
        }
    }
    check("above the taskbar when it is used", reached == 5 && covered.iter().all(|&ms| ms <= 500.0), format!("{reached} of 5 presses reached the taskbar; the text was covered for {covered:?} ms"));

    let (mut gone, mut again, mut reached) = (Vec::new(), Vec::new(), 0);
    let (mut looks_during, mut seen_during) = (0, 0);
    for index in 0..3 {
        let screen = unsafe { RECT { left: 0, top: 0, right: GetSystemMetrics(SM_CXSCREEN), bottom: GetSystemMetrics(SM_CYSCREEN) } };
        let film = unsafe { small_window(100 + index, screen, WS_EX_APPWINDOW | WS_EX_TOPMOST) };
        BEHIND.store(film.0 as isize, SeqCst);
        pump(100);
        // Windows gives the focus only to a window that was really pressed.
        let middle = (screen.right / 2, screen.bottom / 2);
        if owner(middle.0, middle.1) == film {
            press(middle.0, middle.1);
        }
        pump(20);
        reached += (front() == film) as usize;
        gone.push(wait(2000, || shown(window).is_none()));
        let start = Instant::now();
        while start.elapsed().as_millis() < 1200 {
            looks_during += 1;
            seen_during += shown(window).is_some() as usize;
            pump(8);
        }
        unsafe {
            let _ = DestroyWindow(film);
        }
        again.push(wait(4000, || shown(window).is_some()));
        pump(300);
    }
    check("hidden in full screen", reached == 3 && seen_during == 0 && gone.iter().all(|&ms| ms <= 1000.0) && again.iter().all(|ms| ms.is_finite()), format!("{reached} of 3 in front; seen in {seen_during} of {looks_during} looks meanwhile; after {gone:?} ms, back after {again:?} ms"));

    // Places cannot be read any more.
    let reader = family(app.process.id()).into_iter().skip(1).find(|(_, name)| name.starts_with("dayweave"));
    let (id, _) = reader.expect("the reader's process");
    unsafe {
        let process = OpenProcess(PROCESS_TERMINATE, false, id).unwrap();
        let _ = TerminateProcess(process, 1);
        let _ = CloseHandle(process);
    }
    let hidden = wait(3000, || shown(window).is_none());
    let returned = wait(12_000, || shown(window).is_some());
    check("hidden when places cannot be read", hidden <= 1000.0 && returned.is_finite(), format!("after {hidden} ms, back after {returned} ms with a new reader"));

    done.store(true, SeqCst);
    watcher.join().unwrap();
    let looks = looks.lock().unwrap();
    check(
        "never on an icon",
        looks.on_a_button.is_empty() && looks.with_text > 50,
        format!("{} of {} looks with the text ({} in all), at {:?} ms; nearest icon {:?} px away", looks.on_a_button.len(), looks.with_text, looks.all, looks.on_a_button, looks.nearest),
    );
    good
}
