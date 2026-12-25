//! Checks the real window from outside, on the real screen, with real (scripted) mouse input:
//!   check_shell clicks | glass | jumps | control   [path of the app] [ms between move and press]
//! A striped window of its own stands behind the app, so no click reaches another program.
//! It moves the mouse for up to a minute. Exit code 1 when something is not as it should be.

#[path = "../src/shell/pieces.rs"]
#[allow(dead_code)]
mod pieces;

use pieces::Piece;
use std::{
    io::{BufRead, BufReader},
    process::{Child, Command, Stdio},
    sync::{
        atomic::{AtomicIsize, AtomicU32, Ordering::SeqCst},
        mpsc::channel,
    },
    thread,
    time::{Duration, Instant},
};
use windows::{
    core::w,
    Win32::{
        Foundation::*,
        Graphics::Gdi::*,
        System::LibraryLoader::GetModuleHandleW,
        UI::{HiDpi::*, Input::KeyboardAndMouse::*, WindowsAndMessaging::*},
    },
};

const BAR: i32 = 36;
const BAR_COLOURS: [u32; 2] = [0x2020e0, 0xe04020]; // BGR: red, blue
static COLOUR: AtomicU32 = AtomicU32::new(0);
static BEHIND_CLICKS: AtomicU32 = AtomicU32::new(0);
static BEHIND: AtomicIsize = AtomicIsize::new(0);

fn sleep(ms: u64) {
    thread::sleep(Duration::from_millis(ms))
}

// ---- the window behind ----
unsafe extern "system" fn behind_proc(window: HWND, message: u32, w: WPARAM, l: LPARAM) -> LRESULT {
    match message {
        WM_LBUTTONDOWN | WM_LBUTTONDBLCLK => {
            BEHIND_CLICKS.fetch_add(1, SeqCst);
            LRESULT(0)
        }
        WM_MOUSEACTIVATE => LRESULT(MA_NOACTIVATE as isize),
        WM_ERASEBKGND => LRESULT(1),
        WM_PAINT => {
            let mut paint = PAINTSTRUCT::default();
            let dc = BeginPaint(window, &mut paint);
            let mut all = RECT::default();
            let _ = GetClientRect(window, &mut all);
            let brushes = [
                CreateSolidBrush(COLORREF(BAR_COLOURS[COLOUR.load(SeqCst) as usize])),
                CreateSolidBrush(COLORREF(0x111111)),
            ];
            for i in 0..=all.right / BAR {
                let bar = RECT { left: i * BAR, right: (i + 1) * BAR, ..all };
                FillRect(dc, &bar, brushes[(i % 2) as usize]);
            }
            for brush in brushes {
                let _ = DeleteObject(brush.into());
            }
            let _ = EndPaint(window, &paint);
            LRESULT(0)
        }
        _ => DefWindowProcW(window, message, w, l),
    }
}

fn show_behind(at: RECT) {
    let (ready, started) = channel();
    thread::spawn(move || unsafe {
        let instance = GetModuleHandleW(None).unwrap().into();
        let class = w!("DayweaveCheckBehind");
        RegisterClassW(&WNDCLASSW {
            lpfnWndProc: Some(behind_proc),
            hInstance: instance,
            lpszClassName: class,
            hCursor: LoadCursorW(None, IDC_ARROW).unwrap(),
            ..Default::default()
        });
        let window = CreateWindowExW(
            WS_EX_TOPMOST | WS_EX_TOOLWINDOW,
            class,
            w!("Dayweave check"),
            WS_POPUP,
            at.left,
            at.top,
            at.right - at.left,
            at.bottom - at.top,
            None,
            None,
            Some(instance),
            None,
        )
        .unwrap();
        let _ = ShowWindow(window, SW_SHOWNOACTIVATE);
        BEHIND.store(window.0 as isize, SeqCst);
        ready.send(()).unwrap();
        let mut message = MSG::default();
        while GetMessageW(&mut message, None, 0, 0).as_bool() {
            DispatchMessageW(&message);
        }
    });
    started.recv().unwrap();
    sleep(300);
}

fn behind() -> HWND {
    HWND(BEHIND.load(SeqCst) as *mut _)
}

fn set_colour(index: u32) {
    COLOUR.store(index, SeqCst);
    unsafe {
        let _ = InvalidateRect(Some(behind()), None, false);
    }
}

// ---- the screen ----
struct Picture {
    width: i32,
    pixels: Vec<[u8; 4]>, // B, G, R, _
}

impl Picture {
    fn take(x: i32, y: i32, width: i32, height: i32) -> Picture {
        unsafe {
            let screen = GetDC(None);
            let memory = CreateCompatibleDC(Some(screen));
            let bitmap = CreateCompatibleBitmap(screen, width, height);
            let old = SelectObject(memory, bitmap.into());
            BitBlt(memory, 0, 0, width, height, Some(screen), x, y, SRCCOPY).unwrap();
            SelectObject(memory, old);
            let mut info = BITMAPINFO::default();
            info.bmiHeader = BITMAPINFOHEADER {
                biSize: size_of::<BITMAPINFOHEADER>() as u32,
                biWidth: width,
                biHeight: -height,
                biPlanes: 1,
                biBitCount: 32,
                ..Default::default()
            };
            let mut pixels = vec![[0u8; 4]; (width * height) as usize];
            GetDIBits(memory, bitmap, 0, height as u32, Some(pixels.as_mut_ptr() as *mut _), &mut info, DIB_RGB_COLORS);
            let _ = DeleteObject(bitmap.into());
            let _ = DeleteDC(memory);
            ReleaseDC(None, screen);
            Picture { width, pixels }
        }
    }
    fn at(&self, x: i32, y: i32) -> [u8; 4] {
        self.pixels[(y * self.width + x) as usize]
    }
    fn mean(&self) -> [i32; 3] {
        let sum = self.pixels.iter().fold([0i64; 3], |s, p| [s[0] + p[0] as i64, s[1] + p[1] as i64, s[2] + p[2] as i64]);
        sum.map(|s| (s / self.pixels.len() as i64) as i32)
    }
    /// How far the columns differ: large when the bars show through.
    fn stripes(&self) -> i32 {
        let height = self.pixels.len() as i32 / self.width;
        let mut columns: Vec<i32> = (0..self.width)
            .map(|x| (0..height).map(|y| self.at(x, y)[..3].iter().map(|&c| c as i32).sum::<i32>() / 3).sum::<i32>() / height)
            .collect();
        columns.sort();
        columns[columns.len() * 95 / 100] - columns[columns.len() * 5 / 100]
    }
}

fn apart(a: [u8; 4], b: [u8; 4]) -> i32 {
    (0..3).map(|c| (a[c] as i32 - b[c] as i32).abs()).sum()
}

// ---- the app ----
struct App {
    process: Child,
    window: HWND,
    sheet: Piece,
    panel: Piece,
}

impl Drop for App {
    fn drop(&mut self) {
        let _ = self.process.kill();
        let _ = self.process.wait();
    }
}

fn start_app(path: &str, x: i32, y: i32, plain: bool) -> App {
    let mut command = Command::new(path);
    command.env("DAYWEAVE_AT", format!("{x},{y}")).stdout(Stdio::piped());
    if plain {
        command.env("DAYWEAVE_PLAIN", "1");
    }
    let mut process = command.spawn().expect("the app does not start; build it with --release");
    // Never leaves the app behind, whatever happens here.
    let id = process.id().to_string();
    thread::spawn(move || {
        thread::sleep(Duration::from_secs(80));
        println!("TOO SLOW: stopped after 80 s");
        let _ = Command::new("taskkill").args(["/pid", &id, "/f"]).stdout(Stdio::null()).status();
        std::process::exit(1);
    });
    let lines = BufReader::new(process.stdout.take().unwrap()).lines();
    let (send, receive) = channel();
    thread::spawn(move || lines.map_while(Result::ok).for_each(|line| drop(send.send(line))));
    loop {
        let Ok(line) = receive.recv_timeout(Duration::from_secs(15)) else {
            let _ = process.kill();
            panic!("the app did not say that it is shown");
        };
        println!("app: {line}");
        if !line.starts_with("SHOWN") {
            continue;
        }
        let n: Vec<f64> = line
            .split(|c: char| !(c.is_ascii_digit() || c == '.' || c == '-'))
            .filter_map(|part| part.parse().ok())
            .collect();
        let piece = |i: usize| Piece {
            x: n[i] as f32,
            y: n[i + 1] as f32,
            width: n[i + 2] as f32,
            height: n[i + 3] as f32,
            radius: n[i + 4] as f32,
        };
        sleep(1200);
        return App { process, window: HWND(n[0] as isize as *mut _), sheet: piece(1), panel: piece(6) };
    }
}

// ---- the mouse ----
fn mouse(flags: MOUSE_EVENT_FLAGS, x: i32, y: i32) -> INPUT {
    let whole = |v: i32, start: i32, size: i32| (((v - start) as i64 * 65536 + 32768) / size as i64) as i32;
    let (dx, dy) = unsafe {
        (
            whole(x, GetSystemMetrics(SM_XVIRTUALSCREEN), GetSystemMetrics(SM_CXVIRTUALSCREEN)),
            whole(y, GetSystemMetrics(SM_YVIRTUALSCREEN), GetSystemMetrics(SM_CYVIRTUALSCREEN)),
        )
    };
    INPUT {
        r#type: INPUT_MOUSE,
        Anonymous: INPUT_0 {
            mi: MOUSEINPUT { dx, dy, dwFlags: flags | MOUSEEVENTF_ABSOLUTE | MOUSEEVENTF_VIRTUALDESK, ..Default::default() },
        },
    }
}

/// Every press names its place in the same batch: a mouse moved by hand meanwhile must not take
/// it to another program.
fn press(x: i32, y: i32) {
    send(&[mouse(MOUSEEVENTF_MOVE, x, y), mouse(MOUSEEVENTF_LEFTDOWN, x, y), mouse(MOUSEEVENTF_LEFTUP, x, y)]);
}

/// A hand on the mouse spoils the run and could take a drag elsewhere: stop at once.
fn alone(x: i32, y: i32) {
    let mut now = POINT::default();
    let _ = unsafe { GetCursorPos(&mut now) };
    if (now.x - x).abs() > 1 || (now.y - y).abs() > 1 {
        panic!("VOID: the mouse was moved by hand ({},{} instead of {x},{y}); run it again", now.x, now.y);
    }
}

fn send(inputs: &[INPUT]) {
    let sent = unsafe { SendInput(inputs, size_of::<INPUT>() as i32) };
    assert_eq!(sent as usize, inputs.len(), "Windows refused the input");
}

/// Presses seen by: the sheet, the panel, the page's clear parts, the window behind.
type Seen = [u32; 4];

struct Clicker<'a> {
    app: &'a App,
    odd: [bool; 3],
    seen: Seen,
}

impl Clicker<'_> {
    fn new(app: &App) -> Clicker<'_> {
        let mut new = Clicker { app, odd: [false; 3], seen: [0; 4] };
        new.odd = new.swatches();
        new
    }
    /// The page's squares change colour with every press it gets.
    fn swatches(&self) -> [bool; 3] {
        let App { sheet, panel, .. } = self.app;
        let k = panel.width / 300.0;
        // The three squares stand in one row, so one picture shows them at one moment.
        let y = (panel.y + panel.height - 24.0 * k) as i32;
        let row = Picture::take(sheet.x as i32, y, (panel.x + panel.width - sheet.x) as i32, 1);
        [(sheet, 138.0), (panel, 138.0), (panel, 168.0)].map(|(piece, x)| {
            let [b, g, _, _] = row.at((piece.x - sheet.x + x * k) as i32, 0);
            b > g
        })
    }
    fn look(&mut self) -> Seen {
        let odd = self.swatches();
        for i in 0..3 {
            self.seen[i] += (odd[i] != self.odd[i]) as u32;
        }
        self.odd = odd;
        self.seen[3] = BEHIND_CLICKS.load(SeqCst);
        self.seen
    }
    /// What this many presses did: waits for them, then a little for one too many.
    fn after(&mut self, presses: u32) -> Seen {
        let target = self.seen.iter().sum::<u32>() + presses;
        let until = Instant::now() + Duration::from_millis(400);
        while self.look().iter().sum::<u32>() < target && Instant::now() < until {}
        sleep(12);
        self.look()
    }
}

const WHO: [&str; 4] = ["sheet", "panel", "clear part of the page", "window behind"];

fn clicks(path: &str, x: i32, y: i32, size: (i32, i32)) -> bool {
    // Points all over the window, each with another place right before it.
    let mut points = Vec::new();
    for row in 0..13 {
        for column in 0..22 {
            points.push((x + 9 + column * (size.0 - 18) / 21, y + 9 + row * (size.1 - 18) / 12));
        }
    }
    for &(px, py) in &points {
        let there = unsafe { GetAncestor(WindowFromPoint(POINT { x: px, y: py }), GA_ROOT) };
        assert_eq!(there, behind(), "another window stands in front at {px},{py}; nothing was clicked");
    }
    let app = start_app(path, x, y, false);
    // The gap, and the corners just inside and outside of the curve.
    let (s, p) = (app.sheet, app.panel);
    for i in 0..30 {
        points.push(((s.x + s.width) as i32 + 3 + i % 10, (p.y + 20.0) as i32 + i * 23));
    }
    for piece in [s, p] {
        let (l, t) = (piece.x as i32, piece.y as i32);
        let (r, b) = (l + piece.width as i32 - 1, t + piece.height as i32 - 1);
        for d in [3, 5, 11, 14] {
            points.extend([(l + d, t + d), (r - d, t + d), (l + d, b - d), (r - d, b - d)]);
        }
    }
    // A fixed shuffle, so that most clicks jump between glass and clear parts.
    let count = points.len();
    let mut seed = 7usize;
    for i in (1..count).rev() {
        seed = seed * 16807 % 2147483647;
        points.swap(i, seed % (i + 1));
    }
    let mut clicker = Clicker::new(&app);
    let (mut wrong, mut expected) = (0, [0u32; 4]);
    let mut last = (0, 0);
    for &(px, py) in &points {
        let want = if s.holds(px, py) { 0 } else if p.holds(px, py) { 1 } else { 3 };
        let before = clicker.look();
        press(px, py);
        let after = clicker.after(1);
        alone(px, py);
        expected[want] += 1;
        let got: Vec<&str> = (0..4).filter(|&w| after[w] != before[w]).map(|w| WHO[w]).collect();
        if got != [WHO[want]] {
            wrong += 1;
            if wrong <= 12 {
                let mut now = POINT::default();
                let _ = unsafe { GetCursorPos(&mut now) };
                println!("  at {px},{py} from {last:?}: should reach the {}, reached {got:?}; pointer now {},{}", WHO[want], now.x, now.y);
            }
        }
        last = (px, py);
    }
    println!("clicks: {count}, wrong: {wrong}; seen {:?}, should be {expected:?} (sheet, panel, clear part of the page, behind)", clicker.seen);

    // A drag that starts on the panel and ends in the gap belongs to the panel; the click after
    // it, at the same place, to the window behind.
    let (from, gap) = ((p.x as i32 + 100, p.y as i32 + 200), ((s.x + s.width) as i32 + 7, p.y as i32 + 200));
    let mut drags_wrong = 0;
    for _ in 0..10 {
        let before = clicker.look();
        send(&[mouse(MOUSEEVENTF_MOVE, from.0, from.1), mouse(MOUSEEVENTF_LEFTDOWN, from.0, from.1)]);
        sleep(30);
        alone(from.0, from.1);
        send(&[mouse(MOUSEEVENTF_MOVE, gap.0, gap.1), mouse(MOUSEEVENTF_LEFTUP, gap.0, gap.1)]);
        sleep(30);
        press(gap.0, gap.1);
        let after = clicker.after(2);
        alone(gap.0, gap.1);
        if after != [before[0], before[1] + 1, before[2], before[3] + 1] {
            drags_wrong += 1;
            println!("  drag: {before:?} -> {after:?}");
        }
    }
    println!("drags out of the panel, then a click: 10, wrong: {drags_wrong}");
    wrong == 0 && drags_wrong == 0
}

unsafe fn owner(at: POINT, app: HWND) -> &'static str {
    let there = GetAncestor(WindowFromPoint(at), GA_ROOT);
    if there == app {
        "the app"
    } else if there == behind() {
        "the window behind"
    } else {
        "another window"
    }
}

/// The same jumps over the window behind alone: what is lost here is not the app's doing.
fn control(x: i32, y: i32, wait: u64) -> bool {
    let mut lost = 0;
    for i in 0..700 {
        let (px, py) = (x + 200 + (i % 2) * 300, y + 300);
        let before = BEHIND_CLICKS.load(SeqCst);
        send(&[mouse(MOUSEEVENTF_MOVE, px, py)]);
        sleep(wait);
        press(px, py);
        sleep(30);
        alone(px, py);
        if BEHIND_CLICKS.load(SeqCst) != before + 1 {
            lost += 1;
            let mut now = POINT::default();
            let _ = unsafe { GetCursorPos(&mut now) };
            println!("  lost at {px},{py}: pointer at {},{}", now.x, now.y);
        }
    }
    println!("control, no app: 700 presses, lost {lost}");
    lost == 0
}

/// The hardest case, many times: a jump from a clear part onto the glass and a press right after
/// it, and back. `wait` is the time between the two; a hand needs far more than 10 ms.
fn jumps(path: &str, x: i32, y: i32, wait: u64) -> bool {
    let app = start_app(path, x, y, false);
    let (s, p) = (app.sheet, app.panel);
    let on = (p.x as i32 + 150, p.y as i32 + 200);
    let off = ((s.x + s.width) as i32 + 7, p.y as i32 + 260);
    let mut clicker = Clicker::new(&app);
    let mut lost = [0; 2];
    let mut elsewhere = 0;
    const ROUNDS: u32 = 350;
    for _ in 0..ROUNDS {
        for (i, (at, want)) in [(on, 1), (off, 3)].into_iter().enumerate() {
            let before = clicker.look();
            if wait > 0 {
                send(&[mouse(MOUSEEVENTF_MOVE, at.0, at.1)]);
                sleep(wait);
            }
            press(at.0, at.1);
            let after = clicker.after(1);
            alone(at.0, at.1);
            if after[want] == before[want] {
                lost[i] += 1;
                let mut now = POINT::default();
                let _ = unsafe { GetCursorPos(&mut now) };
                println!("  lost at {at:?}: pointer at {},{}, which is {:?}", now.x, now.y, unsafe { owner(now, app.window) });
            }
            elsewhere += (0..4).filter(|&w| w != want && after[w] != before[w]).count();
        }
    }
    println!("{ROUNDS} jumps each way, press after {wait} ms: lost onto the glass {}, lost beside it {}, reached the wrong one {elsewhere}", lost[0], lost[1]);
    lost == [0, 0] && elsewhere == 0
}

/// The radius that fits best to where the picture starts to differ from the bare one.
fn corner(now: &Picture, bare: &Picture, right: bool, bottom: bool, left: i32, top: i32, piece: Piece) -> f32 {
    const N: i32 = 40;
    let (l, t) = (piece.x as i32 - left, piece.y as i32 - top);
    let (r, b) = (l + piece.width as i32 - 1, t + piece.height as i32 - 1);
    let insets: Vec<i32> = (0..N)
        .map(|row| {
            let y = if bottom { b - row } else { t + row };
            (0..N)
                .find(|column| {
                    let x = if right { r - column } else { l + column };
                    apart(now.at(x, y), bare.at(x, y)) >= 24
                })
                .unwrap_or(N)
        })
        .collect();
    let miss = |radius: f32| -> f32 {
        insets
            .iter()
            .enumerate()
            .map(|(row, &inset)| {
                let y = row as f32 + 0.5;
                let want = if y < radius { radius - (radius * radius - (radius - y).powi(2)).sqrt() } else { 0.0 };
                (want - inset as f32).powi(2).min(16.0)
            })
            .sum()
    };
    (16..160).map(|q| q as f32 / 4.0).min_by(|a, b| miss(*a).total_cmp(&miss(*b))).unwrap()
}

fn glass(path: &str, x: i32, y: i32, size: (i32, i32)) -> bool {
    set_colour(0);
    sleep(200);
    let bare = Picture::take(x, y, size.0, size.1);
    let app = start_app(path, x, y, true);
    let (s, p) = (app.sheet, app.panel);
    let mut good = true;
    let mut check = |name: &str, passed: bool, text: String| {
        good &= passed;
        println!("{} {name}: {text}", if passed { "pass" } else { "MISS" });
    };
    // The pointer must not lie on the picture.
    let now = Picture::take(x, y, size.0, size.1);
    let want = p.radius;
    for (name, piece) in [("sheet", s), ("panel", p)] {
        let r: Vec<f32> = [(false, false), (true, false), (false, true), (true, true)]
            .iter()
            .map(|&(right, bottom)| corner(&now, &bare, right, bottom, x, y, piece))
            .collect();
        check(&format!("corners of the {name}"), r.iter().all(|r| (r - want).abs() <= 1.0), format!("{r:?} px, should be {want} give or take 1"));
    }
    let different = |x0: i32, y0: i32, w: i32, h: i32| {
        (0..w * h).map(|i| apart(now.at(x0 - x + i % w, y0 - y + i / w), bare.at(x0 - x + i % w, y0 - y + i / w))).max().unwrap()
    };
    let gap = ((s.x + s.width) as i32, p.x as i32 - (s.x + s.width) as i32);
    check("gap", different(gap.0, p.y as i32 + 40, gap.1, 600) == 0, format!("{} px wide, largest difference from the bare picture {}", gap.1, different(gap.0, p.y as i32 + 40, gap.1, 600)));
    check("around", different(x, y, size.0, 40) == 0, format!("largest difference {}", different(x, y, size.0, 40)));

    let mut live = |name: &str, dx: i32, dy: i32| {
        for (which, piece) in [("sheet", s), ("panel", p)] {
            let take = || Picture::take(piece.x as i32 + dx + 60, piece.y as i32 + dy + 150, 300, 90);
            set_colour(0);
            sleep(250);
            let a = take();
            set_colour(1);
            sleep(250);
            let b = take();
            let shift = (0..3).map(|c| (a.mean()[c] - b.mean()[c]).abs()).max().unwrap();
            let stripes = a.stripes().max(b.stripes());
            check(&format!("{name}, {which}"), shift >= 10 && stripes < 27, format!("follows the colour by {shift}, bars {stripes}"));
        }
    };
    let front = |window: HWND| unsafe {
        let _ = SetForegroundWindow(window);
        sleep(300);
        GetForegroundWindow() == window
    };
    live("as shown", 0, 0);
    // Windows lets a program take the focus only after input of its own.
    press(p.x as i32 + 100, p.y as i32 + 200);
    sleep(300);
    let focused = unsafe { GetForegroundWindow() } == app.window;
    live(if focused { "in focus" } else { "in focus (NOT REACHED)" }, 0, 0);
    let _ = front(behind());
    let lost = unsafe { GetForegroundWindow() } != app.window;
    // The window behind came to the front with the focus; the app goes over it again, without it.
    unsafe {
        let _ = SetWindowPos(app.window, Some(HWND_TOPMOST), 0, 0, 0, 0, SWP_NOSIZE | SWP_NOMOVE | SWP_NOACTIVATE);
    }
    sleep(300);
    live(if lost { "out of focus" } else { "out of focus (NOT REACHED)" }, 0, 0);
    unsafe {
        let _ = SetWindowPos(app.window, Some(HWND_TOPMOST), x + 40, y + 30, 0, 0, SWP_NOSIZE | SWP_NOACTIVATE);
        sleep(300);
        live("moved", 40, 30);
        let _ = ShowWindowAsync(app.window, SW_HIDE);
        sleep(400);
        let _ = ShowWindowAsync(app.window, SW_SHOWNOACTIVATE);
        sleep(400);
        live("hidden and shown", 40, 30);
    }
    good && focused && lost
}

fn main() {
    let arguments: Vec<String> = std::env::args().collect();
    let path = arguments.get(2).cloned().unwrap_or("target/release/dayweave.exe".into());
    unsafe {
        let _ = SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
        let mut area = RECT::default();
        SystemParametersInfoW(SPI_GETWORKAREA, 0, Some(&mut area as *mut RECT as *mut _), Default::default()).unwrap();
        let scale = GetDpiForSystem() as f64 / 96.0;
        // The size `main.rs` gives the window.
        let size = ((1176.0 * scale).round() as i32, (710.0 * scale).round() as i32);
        let (x, y) = (area.left + (area.right - area.left - size.0) / 2, area.top + (area.bottom - area.top - size.1) / 2);
        println!("scale {scale}, work area {area:?}, window {size:?} at {x},{y}");
        show_behind(RECT { left: x - 60, top: y - 50, right: x + size.0 + 60, bottom: (y + size.1 + 50).min(area.bottom) });
        let mut home = POINT::default();
        let _ = GetCursorPos(&mut home);
        let good = match arguments.get(1).map(String::as_str) {
            Some("clicks") => clicks(&path, x, y, size),
            Some("jumps") => jumps(&path, x, y, arguments.get(3).and_then(|ms| ms.parse().ok()).unwrap_or(0)),
            Some("control") => control(x, y, 10),
            Some("glass") => glass(&path, x, y, size),
            _ => panic!("usage: check_shell clicks | glass | jumps | control [app] [ms]"),
        };
        let _ = SetCursorPos(home.x, home.y);
        println!("{}", if good { "ALL PASS" } else { "NOT ALL PASS" });
        std::process::exit(!good as i32);
    }
}
