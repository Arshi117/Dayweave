//! The text in the taskbar, looked at from outside with a reader of its own: never on an icon,
//! hidden in full screen and when places cannot be read, above the taskbar.
//! Opens small windows of its own, each with a button in the taskbar, until there is no room.

use super::{family, sleep, App, BEHIND};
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
                    }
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

    // The taskbar rises over the text, as it does when it is used.
    let taskbar = unsafe { FindWindowW(w!("Shell_TrayWnd"), None) }.unwrap();
    let mut back = Vec::new();
    for _ in 0..5 {
        unsafe {
            let _ = SetForegroundWindow(taskbar);
            let _ = SetWindowPos(taskbar, Some(HWND_TOPMOST), 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
        }
        back.push(wait(3000, || above(first)));
        pump(500);
    }
    check("above the taskbar again", back.iter().all(|ms| ms.is_finite()), format!("after {back:?} ms"));

    let (mut gone, mut again) = (Vec::new(), Vec::new());
    for index in 0..3 {
        let screen = unsafe { RECT { left: 0, top: 0, right: GetSystemMetrics(SM_CXSCREEN), bottom: GetSystemMetrics(SM_CYSCREEN) } };
        let film = unsafe { small_window(100 + index, screen, WS_EX_APPWINDOW | WS_EX_TOPMOST) };
        BEHIND.store(film.0 as isize, SeqCst);
        unsafe {
            let _ = SetForegroundWindow(film);
        }
        gone.push(wait(2000, || shown(window).is_none()));
        pump(500);
        unsafe {
            let _ = DestroyWindow(film);
        }
        again.push(wait(4000, || shown(window).is_some()));
        pump(300);
    }
    check("hidden in full screen", gone.iter().all(|&ms| ms <= 1000.0) && again.iter().all(|ms| ms.is_finite()), format!("after {gone:?} ms, back after {again:?} ms"));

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
