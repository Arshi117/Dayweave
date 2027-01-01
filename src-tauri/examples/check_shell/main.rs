//! Checks the real window from outside, on the real screen, with real (scripted) mouse input:
//!   check_shell clicks | glass | motion | starts | solid | text | file   [path of the app]
//!   check_shell rest <app> [text] [minutes to wait longer]   exit code 2: not at rest, run it again
//!   check_shell sources <app> [an https calendar link]
//!   check_shell carry <app> <a copy of the Electron app's folder>
//! The app gets a folder of its own (target/check), never the user's.
//!   check_shell jumps <app> [ms between move and press], and control: the same without the app
//! A striped window of its own stands behind the app, so no click reaches another program.
//! `clicks`, `glass`, `jumps` and `control` move the mouse for up to a minute. Exit code 1 when something is not as it should be.

#[path = "../../src/shell/pieces.rs"]
#[allow(dead_code)]
mod pieces;

use pieces::Piece;
use std::{
    io::{BufRead, BufReader, Write},
    process::{Child, Command, Stdio},
    sync::{
        atomic::{AtomicIsize, AtomicU32, Ordering::SeqCst},
        mpsc::{channel, Receiver},
        Arc, Mutex,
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
        UI::{Accessibility::*, HiDpi::*, Input::KeyboardAndMouse::*, WindowsAndMessaging::*},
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
#[derive(Default)]
struct Told {
    window: isize,
    /// The pieces that take the mouse: the sheet if there is one, then the panel.
    pieces: Vec<Piece>,
    /// Window and place of the text in the taskbar, while it is shown.
    text: Option<[i32; 5]>,
    rests: u32,
    lines: Vec<(Instant, String)>,
}
struct App {
    process: Child,
    helper: Child,
    answers: Receiver<String>,
    told: Arc<Mutex<Told>>,
    window: HWND,
    sheet: Piece,
    panel: Piece,
}

impl Drop for App {
    fn drop(&mut self) {
        for process in [&mut self.helper, &mut self.process] {
            let _ = process.kill();
            let _ = process.wait();
        }
    }
}

fn numbers(line: &str) -> Vec<f64> {
    line.split(|c: char| !(c.is_ascii_digit() || c == '.' || c == '-'))
        .filter_map(|part| part.parse().ok())
        .collect()
}
fn lines_of(output: impl std::io::Read + Send + 'static, mut hear: impl FnMut(String) + Send + 'static) {
    thread::spawn(move || BufReader::new(output).lines().map_while(Result::ok).for_each(&mut hear));
}

fn folder() -> std::path::PathBuf {
    std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("target").join("check")
}
impl App {
    /// Starts the app and opens the panel.
    fn start(path: &str, seconds: u64, more: &[(&str, &str)]) -> App {
        let mut app = App::start_closed(path, seconds, more);
        // It opens by itself only the first time ever.
        if app.told.lock().unwrap().pieces.is_empty() {
            app.open();
        }
        app.window = HWND(app.told.lock().unwrap().window as *mut _);
        app
    }
    fn start_closed(path: &str, seconds: u64, more: &[(&str, &str)]) -> App {
        let port = "9337";
        let mut process = Command::new(path)
            .env("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", format!("--remote-debugging-port={port}"))
            .env("DAYWEAVE_PROFILE", folder())
            .envs(more.iter().copied())
            .stdout(Stdio::piped())
            .spawn()
            .expect("the app does not start; build it with --release");
        // Never leaves the app behind, whatever happens here.
        let id = process.id().to_string();
        thread::spawn(move || {
            thread::sleep(Duration::from_secs(seconds));
            println!("TOO SLOW: stopped after {seconds} s");
            let _ = Command::new("taskkill").args(["/pid", &id, "/f"]).stdout(Stdio::null()).status();
            std::process::exit(1);
        });
        let told = Arc::new(Mutex::new(Told::default()));
        let heard = Arc::clone(&told);
        lines_of(process.stdout.take().unwrap(), move |line| {
            let mut told = heard.lock().unwrap();
            let n = numbers(&line);
            if line.starts_with("STAND") {
                told.window = n[0] as isize;
                told.pieces = n[1..]
                    .chunks(5)
                    .map(|n| Piece { x: n[0] as f32, y: n[1] as f32, width: n[2] as f32, height: n[3] as f32, radius: n[4] as f32 })
                    .collect();
            } else if line.starts_with("TEXT") {
                told.text = (n.len() == 5).then(|| [0, 1, 2, 3, 4].map(|i| n[i].round() as i32));
            } else if line.starts_with("REST") {
                told.rests += 1;
            } else if !["PLAY", "PRESS", "ASKED"].iter().any(|start| line.starts_with(start)) {
                println!("app: {line}");
            }
            told.lines.push((Instant::now(), line));
        });
        let mut helper = Command::new("node")
            .args([concat!(env!("CARGO_MANIFEST_DIR"), "/examples/check_shell/page.mjs"), port])
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .spawn()
            .expect("node");
        let (send, answers) = channel();
        lines_of(helper.stdout.take().unwrap(), move |line| drop(send.send(line)));
        let nothing = Piece { x: 0.0, y: 0.0, width: 0.0, height: 0.0, radius: 0.0 };
        let app = App { process, helper, answers, told, window: HWND::default(), sheet: nothing, panel: nothing };
        assert_eq!(app.answers.recv_timeout(Duration::from_secs(20)).as_deref(), Ok("ready"), "the page is not there");
        sleep(800);
        app
    }
    fn page(&mut self, command: &str) -> String {
        writeln!(self.helper.stdin.as_mut().unwrap(), "{command}").unwrap();
        let answer = self.answers.recv_timeout(Duration::from_secs(25)).expect("the page does not answer");
        assert!(answer.starts_with("done"), "{command}: {answer}");
        answer
    }
    fn wait(&self, what: &str, good: impl Fn(&Told) -> bool) {
        let until = Instant::now() + Duration::from_secs(8);
        while !good(&self.told.lock().unwrap()) {
            if Instant::now() >= until {
                let told = self.told.lock().unwrap();
                for (at, line) in told.lines.iter().rev().take(14).rev() {
                    println!("  {:6} ms ago: {line}", at.elapsed().as_millis());
                }
                drop(told);
                panic!("waited too long for {what}");
            }
            sleep(5);
        }
    }
    /// As if the shortcut was pressed: 1 opens and closes the panel, 2 the week.
    fn shortcut(&self, which: usize) {
        unsafe {
            let ear = FindWindowW(w!("DayweaveShell"), None).expect("the app's hidden window");
            PostMessageW(Some(ear), WM_HOTKEY, WPARAM(which), LPARAM(0)).unwrap();
        }
    }
    fn close(&self) {
        let rests = self.told.lock().unwrap().rests;
        self.shortcut(1);
        self.wait("the closing", |told| told.rests > rests);
        sleep(100);
    }
    fn open(&self) {
        self.shortcut(1);
        self.wait("the opening", |told| !told.pieces.is_empty());
        sleep(500);
    }
    /// The striped window over everything else, and the app over that.
    fn in_front(&self) {
        for window in [behind(), self.window] {
            unsafe {
                let _ = SetWindowPos(window, Some(HWND_TOPMOST), 0, 0, 0, 0, SWP_NOSIZE | SWP_NOMOVE | SWP_NOACTIVATE);
            }
        }
        sleep(100);
    }
    /// The panel with the week beside it.
    fn with_week(&mut self) {
        self.close();
        self.shortcut(2);
        self.wait("the week", |told| told.pieces.len() == 2);
        sleep(900);
        let told = self.told.lock().unwrap();
        (self.sheet, self.panel) = (told.pieces[0], told.pieces[1]);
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

/// Nothing is pressed where another program's window has come to the front meanwhile.
fn ours(x: i32, y: i32, app: HWND) {
    let there = unsafe { GetAncestor(WindowFromPoint(POINT { x, y }), GA_ROOT) };
    if there != app && there != behind() {
        panic!("VOID: another window came to the front at {x},{y}; run it again");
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
    let mut app = App::start(path, 80, &[]);
    app.with_week();
    app.page("count");
    sleep(100);
    // Points all over the window, each with another place right before it.
    let mut points = Vec::new();
    for row in 0..13 {
        for column in 0..22 {
            points.push((x + 9 + column * (size.0 - 18) / 21, y + 9 + row * (size.1 - 18) / 12));
        }
    }
    app.in_front();
    for &(px, py) in &points {
        let there = unsafe { GetAncestor(WindowFromPoint(POINT { x: px, y: py }), GA_ROOT) };
        let mut class = [0u16; 128];
        let length = unsafe { GetClassNameW(there, &mut class) } as usize;
        let class = String::from_utf16_lossy(&class[..length]);
        assert!(there == behind() || there == app.window, "another window ({class}) stands in front at {px},{py}; nothing was clicked");
    }
    // The gap, and the corners just inside and outside of the curve.
    let (s, p) = (app.sheet, app.panel);
    for i in 0..30 {
        points.push(((s.x + s.width) as i32 + 3 + i % 10, (p.y + 20.0) as i32 + i * (p.height as i32 - 40) / 29));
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
        ours(px, py, app.window);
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
fn jumps(path: &str, wait: u64) -> bool {
    let mut app = App::start(path, 80, &[]);
    app.with_week();
    app.page("count");
    sleep(100);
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
    let mut app = App::start(path, 80, &[]);
    app.with_week();
    app.page("plain");
    sleep(200);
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
    check("gap", different(gap.0, p.y as i32 + 40, gap.1, p.height as i32 - 80) == 0, format!("{} px wide, largest difference from the bare picture {}", gap.1, different(gap.0, p.y as i32 + 40, gap.1, p.height as i32 - 80)));
    check("around", different(x, y, size.0, 40) == 0, format!("largest difference {}", different(x, y, size.0, 40)));

    // A panel with nothing in it is low; the look must not reach over its edge.
    let inside = |piece: Piece, dx: i32, dy: i32| {
        let down = (piece.height as i32 - 90 - 30).min(150);
        Picture::take(piece.x as i32 + dx + 60, piece.y as i32 + dy + down, 300, 90)
    };
    // 颜色浓淡: how far the channels of the glass are apart.
    let mut spread = |strength: &str| {
        app.page(&format!("colours {strength}"));
        sleep(400);
        let mean = inside(p, 0, 0).mean();
        mean.iter().max().unwrap() - mean.iter().min().unwrap()
    };
    let (grey, most, made) = (spread("0"), spread("3"), spread("1.6"));
    check("strength of the colours", grey <= 6 && made >= grey + 10 && most >= made + 10, format!("{grey} at 0 %, {made} at 50 %, {most} at 100 %"));
    let mut live = |name: &str, dx: i32, dy: i32, pieces: &[(&str, Piece)]| {
        for &(which, piece) in pieces {
            let take = || inside(piece, dx, dy);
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
    let both = [("sheet", s), ("panel", p)];
    live("as shown", 0, 0, &both);
    // Windows lets a program take the focus only after input of its own.
    press(p.x as i32 + 100, p.y as i32 + 200);
    sleep(300);
    let focused = unsafe { GetForegroundWindow() } == app.window;
    live(if focused { "in focus" } else { "in focus (NOT REACHED)" }, 0, 0, &both);
    let _ = front(behind());
    let lost = unsafe { GetForegroundWindow() } != app.window;
    // The window behind came to the front with the focus; the app goes over it again, without it.
    unsafe {
        let _ = SetWindowPos(app.window, Some(HWND_TOPMOST), 0, 0, 0, 0, SWP_NOSIZE | SWP_NOMOVE | SWP_NOACTIVATE);
    }
    sleep(300);
    live(if lost { "out of focus" } else { "out of focus (NOT REACHED)" }, 0, 0, &both);
    unsafe {
        let mut at = RECT::default();
        let _ = GetWindowRect(app.window, &mut at);
        let _ = SetWindowPos(app.window, Some(HWND_TOPMOST), at.left - 40, at.top - 30, 0, 0, SWP_NOSIZE | SWP_NOACTIVATE);
        sleep(300);
        live("moved", -40, -30, &both);
        let _ = SetWindowPos(app.window, Some(HWND_TOPMOST), at.left, at.top, 0, 0, SWP_NOSIZE | SWP_NOACTIVATE);
    }
    // Closed and opened as the app does it, five times: the glass once stood still after a start.
    for _ in 0..5 {
        app.close();
        app.open();
        live("closed and opened", 0, 0, &[("panel", p)]);
    }
    good && focused && lost
}

/// `cubic-bezier()`: the part of the time at which the curve is this far.
fn when([x1, y1, x2, y2]: [f64; 4], far: f64) -> f64 {
    let at = |a: f64, b: f64, t: f64| 3.0 * a * t * (1.0 - t).powi(2) + 3.0 * b * t * t * (1.0 - t) + t.powi(3);
    let (mut low, mut high) = (0.0, 1.0);
    for _ in 0..40 {
        let middle = (low + high) / 2.0;
        if at(y1, y2, middle) < far { low = middle } else { high = middle }
    }
    at(x1, x2, (low + high) / 2.0)
}

/// Page and glass on their way, seen in the same picture of the screen. The left half of the panel
/// is magenta from the page, the right half glass alone: it takes the contrast from the bars.
struct Frame {
    ms: f64,
    page: f64,
    glass: f64,
    /// Upper edges, in pixels below the resting place.
    edges: Option<(f64, f64)>,
}
struct Lens {
    x: i32,
    y: i32,
    clear: f64,
    blurred: f64,
}
const LENS: (i32, i32) = (220, 110);
impl Lens {
    /// While the panel is closed, then while it is open.
    fn level(&self) -> f64 {
        Self::contrast(&Picture::take(self.x, self.y, LENS.0, LENS.1), 85..105)
    }
    fn contrast(picture: &Picture, rows: std::ops::Range<i32>) -> f64 {
        let count = rows.len() as f64;
        rows.map(|y| {
            let light = |x: i32| picture.at(x, y)[..3].iter().map(|&c| c as i32).sum::<i32>();
            let all: Vec<i32> = (110..LENS.0).map(light).collect();
            (all.iter().max().unwrap() - all.iter().min().unwrap()) as f64
        })
        .sum::<f64>()
            / count
    }
    fn magenta(picture: &Picture, rows: std::ops::Range<i32>) -> f64 {
        let count = (rows.len() * 60) as f64;
        rows.flat_map(|y| (0..60).map(move |x| (x, y)))
            .map(|(x, y)| {
                let [b, g, r, _] = picture.at(x, y).map(f64::from);
                (b.min(r) - g).max(0.0) / 255.0
            })
            .sum::<f64>()
            / count
    }
    fn look(&self, since: Instant) -> Frame {
        let picture = Picture::take(self.x, self.y, LENS.0, LENS.1);
        let ms = since.elapsed().as_secs_f64() * 1000.0;
        let far = |contrast: f64| ((self.clear - contrast) / (self.clear - self.blurred)).clamp(0.0, 1.0);
        let (page, glass) = (Self::magenta(&picture, 85..105), far(Self::contrast(&picture, 85..105)));
        // Where each row is half as strong as the inside.
        let edge = |level: &dyn Fn(i32) -> f64, inside: f64| {
            let rows: Vec<f64> = (0..85).map(level).collect();
            let y = rows.iter().position(|&value| value > inside / 2.0)?;
            let before = if y > 0 { rows[y - 1] } else { 0.0 };
            Some(y as f64 - (rows[y] - inside / 2.0) / (rows[y] - before).max(1e-6) - 10.0)
        };
        let edges = (page > 0.15 && glass > 0.15).then(|| {
            Some((
                edge(&|y| Self::magenta(&picture, y..y + 1), page)?,
                edge(&|y| far(Self::contrast(&picture, y..y + 1)), glass)?,
            ))
        });
        Frame { ms, page, glass, edges: edges.flatten() }
    }
}

fn motion(path: &str) -> bool {
    const ROUNDS: usize = 12;
    const OPENING: (f64, [f64; 4]) = (200.0, [0.2, 0.75, 0.25, 1.0]);
    // The mocks: `cubic-bezier(.6,0,.8,.3)`, 150 ms, played backwards.
    const CLOSING: (f64, [f64; 4]) = (150.0, [0.2, 0.7, 0.4, 1.0]);
    let mut app = App::start(path, 100, &[]);
    app.close();
    app.page("halves");
    app.open();
    let panel = app.told.lock().unwrap().pieces[0];
    let mut lens = Lens { x: (panel.x + panel.width / 2.0) as i32 - 110, y: panel.y as i32 - 10, clear: 0.0, blurred: 0.0 };
    lens.blurred = lens.level();
    app.close();
    lens.clear = lens.level();
    println!("contrast of the bars: {:.0} bare, {:.0} through the glass", lens.clear, lens.blurred);
    let film = |ms: f64| {
        let start = Instant::now();
        let mut frames: Vec<Frame> = Vec::new();
        while start.elapsed().as_secs_f64() * 1000.0 < ms {
            let frame = lens.look(start);
            if frames.last().is_none_or(|last| (last.page, last.glass) != (frame.page, frame.glass)) {
                frames.push(frame);
            }
        }
        frames
    };
    let mut good = true;
    
    for (name, (length, curve), opens) in [("opening", OPENING, true), ("closing", CLOSING, false)] {
        let (mut apart, mut edges_apart, mut lengths, mut starts, mut off, mut lead) =
            (vec![], vec![], vec![], vec![], vec![], vec![]);
        for round in 0..ROUNDS {
            if !opens {
                app.open();
            }
            app.shortcut(1);
            let frames = film(520.0);
            let far = |value: f64| if opens { value } else { 1.0 - value };
            let time = |value: f64| when(curve, far(value)) * length;
            let moving: Vec<&Frame> =
                frames.iter().filter(|f| [f.page, f.glass].iter().all(|&v| (0.04..0.93).contains(&far(v)))).collect();
            // Positive: the glass is ahead.
            lead.extend(moving.iter().map(|f| time(f.glass) - time(f.page)));
            let worst = moving.iter().map(|f| (time(f.page) - time(f.glass)).abs()).fold(0.0, f64::max);
            // The start that fits all pictures best, and how far each is from the curve.
            let mut begins: Vec<f64> = moving.iter().map(|f| f.ms - time(f.page)).collect();
            begins.sort_by(f64::total_cmp);
            if begins.len() < 3 {
                println!("  {name} {round}: only {} pictures on the way", begins.len());
                good = false;
                if opens { app.close() } else { sleep(300) }
                continue;
            }
            let begin = begins[begins.len() / 2];
            off.push(begins.iter().map(|b| (b - begin).abs()).fold(0.0, f64::max));
            let end = frames.iter().find(|f| far(f.page) > 0.995).map_or(f64::NAN, |f| f.ms);
            // The last half percent of the way is too faint to see: the length is taken from the rest.
            lengths.push((end - begin) / when(curve, 0.995));
            starts.push(begin);
            edges_apart.push(moving.iter().filter_map(|f| f.edges).map(|(a, b)| (a - b).abs()).fold(0.0, f64::max));
            apart.push(worst);
            if round == 0 {
                for f in &frames {
                    println!("    {:5.0} ms: page {:.2}, glass {:.2}, edges {:?}", f.ms, f.page, f.glass, f.edges.map(|(a, b)| ((a * 10.0).round() / 10.0, (b * 10.0).round() / 10.0)));
                }
            }
            if opens {
                app.close();
            } else {
                app.wait("the rest", |told| told.pieces.is_empty());
                sleep(150);
            }
        }
        let show = |mut all: Vec<f64>| {
            all.sort_by(f64::total_cmp);
            format!("{:.0} in the middle, {:.0} at most", all[all.len() / 2], all[all.len() - 1])
        };
        let most = apart.iter().copied().fold(0.0, f64::max);
        println!("{name}: page and glass apart {} ms (limit 17); each run {:?}", show(apart.clone()), apart.iter().map(|a| a.round()).collect::<Vec<_>>());
        println!("  length {} ms (should be {length}); off its curve {} ms; upper edges apart {} px; begins {} ms after the key", show(lengths), show(off), show(edges_apart), show(starts));
        good &= most <= 17.0;
        lead.sort_by(f64::total_cmp);
        println!("  the glass is {:.1} ms ahead in the middle", lead[lead.len() / 2]);
    }

    // A press on the way wins at once.
    let mut turns = Vec::new();
    for _ in 0..6 {
        app.shortcut(1);
        let start = Instant::now();
        while lens.look(start).page < 0.4 && start.elapsed().as_millis() < 600 {}
        let pressed = Instant::now();
        app.shortcut(1);
        let (mut top, mut turned) = (0.0f64, None);
        while pressed.elapsed().as_millis() < 500 {
            let frame = lens.look(pressed);
            if turned.is_none() && frame.page < top - 0.03 {
                turned = Some(frame.ms);
            }
            top = top.max(frame.page);
        }
        let closed = lens.look(pressed).page < 0.01;
        good &= closed && turned.is_some();
        turns.push(turned.unwrap_or(f64::NAN).round());
        sleep(200);
    }
    println!("pressed again on the way: it turns after {turns:?} ms and closes");

    app.page("calm");
    let mut between = 0;
    for _ in 0..4 {
        app.shortcut(1);
        between += film(400.0).iter().filter(|f| (0.02..0.98).contains(&f.page) || (0.05..0.95).contains(&f.glass)).count();
    }
    println!("reduced motion: {between} pictures between closed and open (should be 0)");
    good && between == 0
}

/// Starts the app again and again: the glass once showed an old picture for a second or more.
fn starts(path: &str) -> bool {
    let mut still = 0;
    const STARTS: usize = 6;
    for round in 0..STARTS {
        set_colour(0);
        let app = App::start(path, 100, &[]);
        let panel = *app.told.lock().unwrap().pieces.last().unwrap();
        let mut colour = 0;
        let mut late = Vec::new();
        for _ in 0..6 {
            let mean = || Picture::take(panel.x as i32 + 60, panel.y as i32 + 200, 300, 60).mean();
            let before = mean();
            colour = 1 - colour;
            set_colour(colour);
            let since = Instant::now();
            while (0..3).all(|c| (mean()[c] - before[c]).abs() < 6) && since.elapsed().as_millis() < 1500 {}
            late.push(since.elapsed().as_millis());
            sleep(150);
        }
        still += late.iter().filter(|&&ms| ms > 200).count();
        println!("start {round}: the glass follows after {late:?} ms");
    }
    println!("{still} of {} looks later than 200 ms", STARTS * 6);
    still == 0
}

/// Without the glass everything is there, drawn solid by the page.
fn solid(path: &str) -> bool {
    let mut app = App::start(path, 60, &[("DAYWEAVE_SOLID", "1")]);
    app.with_week();
    let state = app.page("state");
    println!("{state}");
    let mut good = state.contains("solid");
    for (name, piece) in [("sheet", app.sheet), ("panel", app.panel)] {
        let take = || Picture::take(piece.x as i32 + 40, piece.y as i32 + 6, 200, 6);
        set_colour(0);
        sleep(250);
        let (a, stripes) = (take().mean(), take().stripes());
        set_colour(1);
        sleep(250);
        let b = take().mean();
        let same = (0..3).all(|c| a[c] == b[c]) && stripes < 3;
        good &= same;
        println!("{} {name}: colour {a:?}, then {b:?}, bars {stripes}", if same { "pass" } else { "MISS" });
    }
    good
}

/// The app and everything it started.
fn family(id: u32) -> Vec<(u32, String)> {
    use windows::Win32::System::Diagnostics::ToolHelp::*;
    let mut all = Vec::new();
    unsafe {
        let list = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0).unwrap();
        let mut entry = PROCESSENTRY32W { dwSize: size_of::<PROCESSENTRY32W>() as u32, ..Default::default() };
        let mut more = Process32FirstW(list, &mut entry).is_ok();
        while more {
            let name = String::from_utf16_lossy(&entry.szExeFile);
            all.push((entry.th32ProcessID, entry.th32ParentProcessID, name.trim_end_matches('\0').to_string()));
            more = Process32NextW(list, &mut entry).is_ok();
        }
        let _ = CloseHandle(list);
    }
    let mut found = vec![(id, "dayweave.exe".to_string())];
    let mut index = 0;
    while index < found.len() {
        let parent = found[index].0;
        found.extend(all.iter().filter(|(own, of, _)| *of == parent && *own != parent).map(|(own, _, name)| (*own, name.clone())));
        index += 1;
    }
    found
}
/// Processor cycles so far. Windows' own times go in steps of 16 ms, too coarse for so little work.
fn spent(id: u32) -> Option<u64> {
    use windows::Win32::System::{Threading::*, WindowsProgramming::QueryProcessCycleTime};
    unsafe {
        let process = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, id).ok()?;
        let mut cycles = 0;
        let asked = QueryProcessCycleTime(process, &mut cycles);
        let _ = CloseHandle(process);
        asked.ok().map(|()| cycles)
    }
}
/// The cycles of one core in a millisecond: the most of eight tries, as other programs take some away.
fn cycles_of_ms() -> f64 {
    let own = || spent(std::process::id()).unwrap();
    let one = || {
        let (start, then) = (Instant::now(), own());
        while start.elapsed().as_millis() < 40 {
            std::hint::spin_loop();
        }
        (own() - then) as f64 / start.elapsed().as_secs_f64() / 1000.0
    };
    (0..8).map(|_| one()).fold(0.0, f64::max)
}

static CHANGES: AtomicU32 = AtomicU32::new(0);
unsafe extern "system" fn on_change(_: HWINEVENTHOOK, event: u32, _: HWND, _: i32, _: i32, _: u32, _: u32) {
    // The same that wake the app's reader (src/shell/win/reader.rs).
    if matches!(event, EVENT_OBJECT_CREATE | EVENT_OBJECT_DESTROY | EVENT_OBJECT_SHOW | EVENT_OBJECT_HIDE | EVENT_OBJECT_REORDER | EVENT_OBJECT_LOCATIONCHANGE) {
        CHANGES.fetch_add(1, SeqCst);
    }
}
/// Waits, and counts what changes in the taskbar meanwhile.
fn changes_in(time: Duration) -> u32 {
    let until = Instant::now() + time;
    unsafe {
        let taskbar = FindWindowW(w!("Shell_TrayWnd"), None).expect("the taskbar");
        let mut process = 0;
        let thread = GetWindowThreadProcessId(taskbar, Some(&mut process));
        let hook = SetWinEventHook(EVENT_OBJECT_CREATE, EVENT_OBJECT_LOCATIONCHANGE, None, Some(on_change), process, thread, WINEVENT_OUTOFCONTEXT);
        assert!(!hook.is_invalid(), "the taskbar's changes cannot be heard");
        CHANGES.store(0, SeqCst);
        let mut message = MSG::default();
        loop {
            while PeekMessageW(&mut message, None, 0, 0, PM_REMOVE).as_bool() {
                DispatchMessageW(&message);
            }
            let left = until.saturating_duration_since(Instant::now()).as_millis() as u32;
            if left == 0 {
                break;
            }
            MsgWaitForMultipleObjectsEx(None, left, QS_ALLINPUT, MWMO_INPUTAVAILABLE);
        }
        let _ = UnhookWinEvent(hook);
    }
    CHANGES.load(SeqCst)
}

/// 60 s after a start the page's engine looks for new data of its own and may unpack it (DW-044).
const SETTLED_MS: u64 = 75_000;
/// Opens nothing, so it can run while somebody works at the computer; with `words` the text stands
/// in the taskbar. Measured without the debugging port, which costs more than the app.
/// None: the taskbar changed, which wakes the reader, so this minute says nothing about rest.
fn rest(path: &str, words: bool, minutes: u64) -> Option<bool> {
    {
        let mut app = App::start_closed(path, 240 + minutes * 60, &[]);
        app.page(if words { "keep-text" } else { "keep-no-text" });
        // The page keeps it for the next start.
        sleep(6000);
    }
    sleep(1500);
    let mut process = Command::new(path).env("DAYWEAVE_PROFILE", folder()).stdout(Stdio::piped()).spawn().unwrap();
    let shown = Arc::new(Mutex::new(false));
    let heard = Arc::clone(&shown);
    lines_of(process.stdout.take().unwrap(), move |line| {
        if line.starts_with("TEXT") {
            *heard.lock().unwrap() = line != "TEXT -";
        }
    });
    let per_ms = cycles_of_ms();
    sleep(SETTLED_MS + minutes * 60_000);
    let all: Vec<_> = family(process.id()).into_iter().filter_map(|(id, name)| Some((id, name, spent(id)?))).collect();
    let start = Instant::now();
    let changes = changes_in(Duration::from_secs(60));
    let took = start.elapsed().as_secs_f64() * 1000.0;
    let mut sum = 0.0;
    for (id, name, then) in &all {
        let used = (spent(*id).unwrap_or(*then) - then) as f64 / per_ms;
        sum += used;
        println!("  {name}: {:.2} %", used / took * 100.0);
    }
    let shown = *shown.lock().unwrap();
    let _ = process.kill();
    let _ = process.wait();
    println!(
        "closed for {:.0} s, from {} s after the start, text {}, {changes} changes in the taskbar: {:.2} % of one core (limit 1)",
        took / 1000.0,
        SETTLED_MS / 1000 + minutes * 60,
        if shown { "on" } else { "off" },
        sum / took * 100.0
    );
    // Without the text nothing of the app looks at the taskbar.
    (!words || changes == 0).then_some(sum / took < 0.01 && shown == words)
}

/// Opens nothing. The real way of a file from the page to the disk and back after a restart, and,
/// with a link, over the real network. What it adds it also removes.
fn sources(path: &str, link: Option<&String>) -> bool {
    let folder = folder();
    let id = |answer: &str| answer.split("\"addedId\":\"").nth(1).and_then(|rest| rest.split('"').next()).map(str::to_string);
    let mut all = true;
    let mut check = |name: &str, good: bool, seen: &str| {
        println!("{} {name}: {seen}", if good { "PASS" } else { "FAIL" });
        all &= good;
    };
    let (file, week) = {
        let mut app = App::start_closed(path, 60, &[]);
        check("the accounts answer", app.page("accounts").contains("configured"), &app.page("accounts"));
        let answer = app.page("import");
        check("a file is taken in, and the page is told", answer.contains("check-1234") && answer.contains("\"error\":\"\""), &answer);
        let week = app.page("kept");
        app.page("week 10");
        // A page that is hidden looks at its clock once a second.
        sleep(1500);
        (id(&answer).expect("an identifier"), week)
    };
    let body = std::fs::read_to_string(folder.join(format!("{file}.json"))).unwrap_or_default();
    check("nothing of it can be read on the disk", body.contains("encrypted") && !body.contains("check-1234"), &format!("{} bytes", body.len()));
    sleep(1500);
    let mut app = App::start_closed(path, 60, &[]);
    let answer = app.page("sources");
    check("it is there after a restart", answer.contains(&file) && answer.contains("check-1234"), &answer);
    let now = app.page("kept");
    check("so is the size of the week", numbers(&now).len() == 1 && now != week, &format!("{week}, then {now}"));
    app.page("week -10");
    if let Some(link) = link {
        let answer = app.page(&format!("link {link}"));
        let added = id(&answer);
        check("a link is read over the network", added.is_some() && answer.contains("\"error\":\"\""), &answer.chars().take(300).collect::<String>());
        if let Some(added) = added {
            app.page(&format!("remove {added}"));
        }
    }
    let answer = app.page(&format!("remove {file}"));
    check("and it can be removed", !answer.contains(&file) && !folder.join(format!("{file}.json")).exists(), &answer);
    sleep(1500);
    all
}

/// Opens nothing. Starts with an empty folder: without the old app, then twice with it. All must be there both times.
fn carry(path: &str, old: &str) -> bool {
    let own = folder().join(format!("carry-{}", std::process::id()));
    let more = [("DAYWEAVE_PROFILE", own.to_str().unwrap()), ("DAYWEAVE_OLD_PROFILE", old)];
    assert!(std::path::Path::new(old).is_dir(), "there is no such old folder");
    let mut good = true;
    for (start, more) in [("empty", &more[..1]), ("first", &more[..]), ("second", &more[..])] {
        let mut app = App::start_closed(path, 60, more);
        let seen = app.page("carried");
        println!("{start} start:");
        for line in seen.trim_start_matches("done ").split(" | ") {
            println!("  {line}");
        }
        println!("  week {}", app.page("kept").trim_start_matches("done "));
        good &= match start {
            "empty" => seen.contains("mark false"),
            _ => seen.contains("mark true") && seen.contains("links ") && !seen.contains("NOT HERE"),
        };
        sleep(6000);
        drop(app);
        sleep(1500);
    }
    println!("{}", std::fs::read_to_string(own.join("logs").join("main.log")).unwrap_or_default());
    // Private things may be in it, and it was made here a moment ago.
    let _ = std::fs::remove_dir_all(&own);
    good && !own.exists()
}

mod file;
mod text;

fn main() {
    let arguments: Vec<String> = std::env::args().collect();
    let path = arguments.get(2).cloned().unwrap_or("target/release/dayweave.exe".into());
    unsafe {
        let _ = SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
        let mut area = RECT::default();
        SystemParametersInfoW(SPI_GETWORKAREA, 0, Some(&mut area as *mut RECT as *mut _), Default::default()).unwrap();
        let scale = GetDpiForSystem() as f64 / 96.0;
        // Where the panel and the week stand: the lower right corner.
        let size = ((1142.0 * scale).round() as i32, (676.0 * scale).round() as i32);
        let (x, y) = (area.right - size.0, area.bottom - size.1);
        println!("scale {scale}, work area {area:?}, looks at {size:?} from {x},{y}");
        if !matches!(arguments.get(1).map(String::as_str), Some("rest" | "sources" | "carry" | "text" | "file")) {
            show_behind(RECT { left: x - 60, top: y - 50, right: area.right, bottom: area.bottom });
        }
        let mut home = POINT::default();
        let _ = GetCursorPos(&mut home);
        let good = match arguments.get(1).map(String::as_str) {
            Some("clicks") => clicks(&path, x, y, size),
            Some("jumps") => jumps(&path, arguments.get(3).and_then(|ms| ms.parse().ok()).unwrap_or(0)),
            Some("control") => control(x, y, 10),
            Some("glass") => glass(&path, x, y, size),
            Some("motion") => motion(&path),
            Some("starts") => starts(&path),
            Some("solid") => solid(&path),
            Some("text") => text::text(&path),
            Some("file") => file::file(&path),
            Some("rest") => rest(&path, arguments.get(3).map(String::as_str) == Some("text"), arguments.get(4).and_then(|minutes| minutes.parse().ok()).unwrap_or(0)).unwrap_or_else(|| {
                println!("NOT AT REST: the taskbar changed meanwhile. Neither a pass nor a fail; run it again");
                std::process::exit(2)
            }),
            Some("sources") => sources(&path, arguments.get(3)),
            Some("carry") => carry(&path, arguments.get(3).expect("the old folder")),
            _ => panic!("usage: check_shell clicks | glass | motion | starts | solid | text | file | rest | sources | carry | jumps | control [app] [more]"),
        };
        if matches!(arguments.get(1).map(String::as_str), Some("clicks" | "glass" | "jumps" | "control" | "text")) {
            let _ = SetCursorPos(home.x, home.y);
        }
        println!("{}", if good { "ALL PASS" } else { "NOT ALL PASS" });
        std::process::exit(!good as i32);
    }
}
