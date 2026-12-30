//! Keeps the text in the free part of the Windows taskbar (ADR 0007 A-14, ADR 0008 A-20): out of
//! the way of icons, above the taskbar, gone in full screen and whenever places cannot be read.
//! The rule for the place is the page's (src/shared/taskbar-text.ts). Runs only while the
//! text is on, and waits for Windows' messages.

use super::{class_of, place as put, reader};
use crate::{
    ipc::{event, Rect},
    shell::{say, MAIN},
};
use serde_json::{json, Value};
use std::{
    cell::RefCell,
    io::{BufRead, BufReader},
    os::windows::process::CommandExt,
    process::{Child, Command, Stdio},
    time::{Duration, Instant},
};
use tauri::{AppHandle, Emitter};
use windows::Win32::{
    Foundation::{HWND, POINT, RECT},
    System::Threading::CREATE_NO_WINDOW,
    UI::{Accessibility::*, WindowsAndMessaging::*},
};

/// A list that takes longer than this counts as none: Explorer is busy.
const ANSWER: Duration = Duration::from_millis(1500);
/// The reader reads at least every 15 s; without a word for longer it hangs.
const SILENCE: Duration = Duration::from_secs(20);
/// In case a message was missed.
const SAFETY_MS: u32 = 2000;
/// Looks after a window came to the front: the taskbar rises and full screen begins a little later.
const AGAIN_MS: [u32; 6] = [30, 100, 300, 450, 650, 900];
const RESTART: Duration = Duration::from_secs(5);
const RESTARTS: u32 = 5;

#[derive(Default)]
struct Text {
    app: Option<AppHandle>,
    window: isize,
    on: bool,
    reader: Option<Child>,
    /// Counts readers, so that the last words of an old one are not heard.
    run: u32,
    restarts: u32,
    restart_at: Option<Instant>,
    asked: Option<Instant>,
    heard: Option<Instant>,
    /// Counts lists; the page answers with the number.
    list: u32,
    parts: Option<Vec<(String, Rect)>>,
    place: Option<Rect>,
    shown: Option<Rect>,
    /// For windows that come to the front, and for the one in front.
    hooks: [Option<HWINEVENTHOOK>; 2],
    front: isize,
    timers: Vec<usize>,
}
thread_local! {
    static TEXT: RefCell<Text> = RefCell::default();
}
fn with<T>(what: impl FnOnce(&mut Text) -> T) -> Option<T> {
    TEXT.with(|text| text.try_borrow_mut().ok().map(|mut text| what(&mut text)))
}

pub fn window(app: &AppHandle, window: HWND) {
    with(|text| {
        text.app = Some(app.clone());
        text.window = window.0 as isize;
        text.look();
    });
}
pub fn set(app: &AppHandle, on: bool) {
    with(|text| {
        text.app = Some(app.clone());
        if on == text.on {
            return;
        }
        text.on = on;
        if on {
            text.restarts = 0;
            text.start_reader();
            unsafe {
                text.hooks[0] = hook(EVENT_SYSTEM_FOREGROUND, 0);
                text.timers = vec![SetTimer(None, 0, SAFETY_MS, Some(on_timer))];
            }
        } else {
            text.stop();
        }
    });
}
/// The page's answer to a list.
pub fn place(list: u32, place: Option<Rect>) {
    with(|text| {
        // An older list: the answer to the new one is on its way.
        if list == text.list && text.on {
            text.place = place;
            text.look();
        }
    });
}

impl Text {
    fn stop(&mut self) {
        self.run += 1;
        if let Some(mut reader) = self.reader.take() {
            let _ = reader.kill();
            let _ = reader.wait();
        }
        for hook in self.hooks.iter_mut().filter_map(Option::take) {
            unsafe {
                let _ = UnhookWinEvent(hook);
            }
        }
        for timer in self.timers.drain(..) {
            unsafe {
                let _ = KillTimer(None, timer);
            }
        }
        (self.asked, self.heard, self.restart_at, self.front) = (None, None, None, 0);
        self.forget();
    }
    /// Nothing is known about the taskbar.
    fn forget(&mut self) {
        self.parts = None;
        self.place = None;
        self.hide();
    }

    fn start_reader(&mut self) {
        self.run += 1;
        (self.restart_at, self.asked) = (None, None);
        let run = self.run;
        let (Some(app), Ok(own)) = (self.app.clone(), std::env::current_exe()) else { return };
        let started = Command::new(own)
            .arg(reader::ARGUMENT)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .creation_flags(CREATE_NO_WINDOW.0)
            .spawn();
        let Ok(mut child) = started else { return self.gone() };
        self.heard = Some(Instant::now());
        let lines = child.stdout.take().map(BufReader::new);
        self.reader = Some(child);
        std::thread::spawn(move || {
            let on_main = |what: Box<dyn FnOnce(&mut Text) + Send>| {
                let _ = app.run_on_main_thread(move || {
                    with(|text| {
                        if text.run == run && text.on {
                            what(text)
                        }
                    });
                });
            };
            for line in lines.into_iter().flat_map(BufRead::lines).map_while(Result::ok) {
                on_main(Box::new(move |text| text.hear(&line)));
            }
            on_main(Box::new(Text::gone));
        });
    }
    fn hear(&mut self, line: &str) {
        self.heard = Some(Instant::now());
        if line == "?" {
            self.asked = self.heard;
            return self.later(&[ANSWER.as_millis() as u32]);
        }
        self.asked = None;
        let parts = read_parts(line);
        if parts.is_some() {
            self.restarts = 0;
        }
        let parts = parts.unwrap_or_default();
        if self.parts.as_ref() == Some(&parts) {
            return;
        }
        self.parts = Some(parts.clone());
        // Off an icon at once; the page's answer brings it back beside it.
        if self.shown.is_some_and(|text| parts.iter().any(|(_, part)| part.overlaps(&text))) || parts.is_empty() {
            self.place = None;
            self.hide();
        }
        self.list += 1;
        let Some(app) = &self.app else { return };
        let Ok(Some(screen)) = app.primary_monitor() else { return };
        let (at, size) = (screen.position(), screen.size());
        let parts: Vec<Value> = parts
            .iter()
            .map(|(kind, r)| json!({ "kind": kind, "x": r.x, "y": r.y, "width": r.width, "height": r.height }))
            .collect();
        let _ = app.emit_to(
            MAIN,
            event::TASKBAR,
            json!({
                "list": self.list,
                "parts": parts,
                "screen": { "x": at.x, "y": at.y, "width": size.width, "height": size.height },
                "scale": screen.scale_factor()
            }),
        );
    }
    /// The reader ended or hangs.
    fn gone(&mut self) {
        if let Some(mut reader) = self.reader.take() {
            let _ = reader.kill();
            let _ = reader.wait();
        }
        self.run += 1;
        (self.asked, self.heard) = (None, None);
        self.forget();
        self.restarts += 1;
        self.restart_at = (self.restarts <= RESTARTS).then(|| Instant::now() + RESTART);
        say(format_args!("READER GONE {}", self.restarts));
    }

    fn hide(&mut self) {
        if self.shown.take().is_some() {
            unsafe {
                let _ = ShowWindow(HWND(self.window as *mut _), SW_HIDE);
            }
            say(format_args!("TEXT -"));
        }
    }
    fn look(&mut self) {
        if !self.on {
            return;
        }
        let now = Instant::now();
        if self.restart_at.is_some_and(|at| at <= now) {
            self.start_reader();
        }
        if self.heard.is_some_and(|at| now - at > SILENCE) {
            return self.gone();
        }
        if self.asked.is_some_and(|at| now - at >= ANSWER) {
            // Known again with the next answer.
            self.forget();
        }
        self.follow_front();
        let Some(place) = self.place.filter(|_| self.window != 0) else { return self.hide() };
        let screen = self.app.as_ref().and_then(|app| app.primary_monitor().ok()?);
        if screen.is_none_or(|screen| covered_by_front(screen.size().width as i32, screen.size().height as i32)) {
            return self.hide();
        }
        if self.shown != Some(place) || taskbar_above(place) {
            put(HWND(self.window as *mut _), place, true);
            if self.shown.replace(place) != Some(place) {
                say(format_args!("TEXT {} {} {} {} {}", self.window, place.x, place.y, place.width, place.height));
            }
        }
    }
    /// The window in front may go to full screen and back: its moves are heard too.
    fn follow_front(&mut self) {
        let front = unsafe { GetForegroundWindow() };
        if front.0 as isize == self.front {
            return;
        }
        self.front = front.0 as isize;
        unsafe {
            if let Some(hook) = self.hooks[1].take() {
                let _ = UnhookWinEvent(hook);
            }
            let thread = GetWindowThreadProcessId(front, None);
            if thread != 0 {
                self.hooks[1] = hook(EVENT_OBJECT_LOCATIONCHANGE, thread);
            }
        }
    }
    fn later(&mut self, waits: &[u32]) {
        // The first timer is the slow one and stays.
        for timer in self.timers.drain(1..).collect::<Vec<_>>() {
            unsafe {
                let _ = KillTimer(None, timer);
            }
        }
        for ms in waits {
            self.timers.push(unsafe { SetTimer(None, 0, *ms, Some(on_timer)) });
        }
    }
}

fn read_parts(line: &str) -> Option<Vec<(String, Rect)>> {
    let list: Vec<Value> = serde_json::from_str::<Option<_>>(line).ok()??;
    if list.len() > 500 {
        return None;
    }
    let part = |part: &Value| {
        let side = |name: &str| part[name].as_f64();
        let place = Rect { x: side("x")?, y: side("y")?, width: side("width")?, height: side("height")? };
        Some((part["kind"].as_str()?.to_string(), place))
    };
    list.iter().map(part).collect()
}

/// Whether the window in front covers the whole first screen.
fn covered_by_front(width: i32, height: i32) -> bool {
    unsafe {
        let front = GetForegroundWindow();
        let mut place = RECT::default();
        !front.is_invalid()
            && !matches!(class_of(front).as_str(), "WorkerW" | "Progman" | "Shell_TrayWnd")
            && !own(front)
            && GetWindowRect(front, &mut place).is_ok()
            && place.left <= 0
            && place.top <= 0
            && place.right >= width - 2
            && place.bottom >= height - 2
    }
}
/// Our own clear window is larger than the screen.
fn own(window: HWND) -> bool {
    let mut process = 0;
    unsafe { GetWindowThreadProcessId(window, Some(&mut process)) };
    process == std::process::id()
}
/// A press on the taskbar brings it forward, over the text.
fn taskbar_above(place: Rect) -> bool {
    [0.2, 0.5, 0.8].iter().any(|part| unsafe {
        let at = POINT {
            x: (place.x + place.width * part) as i32,
            y: (place.y + place.height / 2.0) as i32,
        };
        class_of(GetAncestor(WindowFromPoint(at), GA_ROOT)) == "Shell_TrayWnd"
    })
}

unsafe fn hook(event: u32, thread: u32) -> Option<HWINEVENTHOOK> {
    let hook = SetWinEventHook(event, event, None, Some(on_event), 0, thread, WINEVENT_OUTOFCONTEXT);
    (!hook.is_invalid()).then_some(hook)
}
unsafe extern "system" fn on_event(
    _: HWINEVENTHOOK,
    event: u32,
    window: HWND,
    object: i32,
    _: i32,
    _: u32,
    _: u32,
) {
    with(|text| {
        // Carets and the pointer move as well; only the window itself counts.
        if event == EVENT_SYSTEM_FOREGROUND || (object == OBJID_WINDOW.0 && window.0 as isize == text.front) {
            text.look();
            text.later(&AGAIN_MS);
        }
    });
}
unsafe extern "system" fn on_timer(_: HWND, _: u32, timer: usize, _: u32) {
    with(|text| {
        if text.timers.first() != Some(&timer) {
            let _ = KillTimer(None, timer);
            text.timers.retain(|other| *other != timer);
        }
        text.look();
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_list_is_read_or_nothing() {
        let line = r#"[{"kind":"Taskbar.TaskListButtonAutomationPeer","x":700,"y":1528,"width":66,"height":72}]"#;
        let parts = read_parts(line).unwrap();
        assert_eq!(parts[0].1, Rect { x: 700.0, y: 1528.0, width: 66.0, height: 72.0 });
        for bad in ["null", "", "[1]", r#"[{"kind":"a","x":1}]"#, "{}"] {
            assert!(read_parts(bad).is_none(), "{bad}");
        }
    }

    /// The taskbar covers the text from when it rises until the next look (DW-042, line 3).
    #[test]
    fn a_taskbar_that_rises_late_is_noticed_before_the_limit() {
        const LIMIT: u32 = 500;
        // A timer can come this much later than it was set for.
        const LATE: u32 = 50;
        let next = |rises: u32| AGAIN_MS.into_iter().find(|look| *look > rises);
        for rises in 0..LIMIT {
            let covered = next(rises).map(|look| look + LATE - rises);
            assert!(covered.is_some_and(|ms| ms < LIMIT), "rises after {rises} ms, covers for {covered:?}");
        }
        assert!(next(300).is_some_and(|look| look + LATE <= LIMIT), "one that rises after the third look");
    }
    #[test]
    fn touching_an_icon_is_not_covering_it() {
        let text = Rect { x: 18.0, y: 0.0, width: 100.0, height: 72.0 };
        assert!(!text.overlaps(&Rect { x: 118.0, ..text }));
        assert!(text.overlaps(&Rect { x: 117.0, ..text }));
    }
}
