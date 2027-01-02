//! Everything about windows, behind one interface (ADR 0008 A-21). The page decides what stands
//! where and when it moves; this puts the window, the glass and the pointer there.
//! All of it runs on the main thread, where Tauri calls commands that are not `async`.

pub mod layer;
pub mod pieces;
pub mod shortcut;
pub mod win;

use crate::{
    ipc::{self, event, Rect, Stand, Status, Text},
    sources::Store,
};
use layer::{Act, Layer, Tempo, Under};
use pieces::Piece;
use serde::Serialize;
use std::{
    cell::RefCell,
    path::PathBuf,
    time::{Duration, SystemTime, UNIX_EPOCH},
};
use tauri::{
    webview::NewWindowResponse, App, AppHandle, Emitter, Manager, Theme, WebviewUrl,
    WebviewWindow, WebviewWindowBuilder, WindowEvent,
};
use win::{
    around::{self, Heard},
    glass::Glass,
    pointer::Pointer,
    taskbar,
    tray::Tray,
};

/// The sheet, then the panel.
pub const PIECES: usize = 2;
pub const MAIN: &str = "main";
pub const TEXT: &str = "text";
/// Windows draws the glass itself, while a picture of the page is on its way for a little longer.
/// Measured with `check_shell motion`: with 6 ms neither is ahead on average.
const GLASS_LATER_MS: f64 = 6.0;
/// `saturation(50)` in src/shared/glass.ts: 颜色浓淡 as it is until the page says otherwise.
const SATURATION: f32 = 1.6;

struct Shell {
    under: Under,
    /// The glass failed: it is not tried again.
    fault: bool,
    saturation: f32,
    scale: f64,
    pointer: Pointer,
    tray: Tray,
    open: bool,
}
thread_local! {
    static SHELL: RefCell<Option<Shell>> = const { RefCell::new(None) };
}
fn with<T>(what: impl FnOnce(&mut Shell) -> T) -> Option<T> {
    SHELL.with(|shell| shell.try_borrow_mut().ok()?.as_mut().map(what))
}

/// For the checks, which start the app with a pipe. Numbers and faults only.
pub fn say(line: std::fmt::Arguments) {
    use std::io::Write;
    let _ = writeln!(std::io::stdout(), "{line}");
}

// ---- start ----
/// `folder`: where the engine keeps the page's storage, if not in the app's own place.
pub fn start(app: &mut App, folder: Option<PathBuf>) -> Result<(), Box<dyn std::error::Error>> {
    let handle = app.handle().clone();
    if !crate::aside() {
        win::startup::follow();
    }
    let window = panel_window(&handle, folder)?;
    let shell = Shell {
        under: Under::default(),
        fault: false,
        saturation: SATURATION,
        scale: window.scale_factor()?,
        pointer: Pointer::start()?,
        tray: Tray::new(&handle)?,
        open: false,
    };
    SHELL.set(Some(shell));
    glaze(&window);
    see(&window, false);
    let keys = shortcut::kept(app.state::<Store>().read(shortcut::FILE));
    around::listen(keys, move |heard| match heard {
        Heard::Press(name) => press(&handle, name),
        Heard::Changed => {
            if let Some(window) = handle.get_webview_window(MAIN) {
                if with(|shell| shell.under.is_on() != (around::glass_wanted() && !shell.fault)) == Some(true) {
                    glaze(&window);
                }
                let _ = window.emit_to(MAIN, event::AROUND, around(&window));
            }
        }
    })?;
    Ok(())
}

fn panel_window(app: &AppHandle, folder: Option<PathBuf>) -> tauri::Result<WebviewWindow> {
    let build = || {
        let children = app.clone();
        let builder = WebviewWindowBuilder::new(app, MAIN, WebviewUrl::App("index.html".into()));
        let builder = folder.iter().fold(builder, |builder, folder| builder.data_directory(folder.join("page")));
        builder
            .title("Dayweave")
            .decorations(false)
            .transparent(true)
            .shadow(false)
            .always_on_top(true)
            .skip_taskbar(true)
            .resizable(false)
            .visible(false)
            .focused(false)
            .zoom_hotkeys_enabled(false)
            // A file dropped here goes to the page, which reads it as it reads a chosen one.
            .disable_drag_drop_handler()
            // The first three are Tauri's own. The text in the taskbar is drawn by a page that is
            // hidden most of the time: its clock must not slow down to one look a minute.
            .additional_browser_args(
                "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection,IntensiveWakeUpThrottling",
            )
            .on_navigation(|url| ipc::is_own(url) || url.as_str() == "about:blank")
            // The page may open one window, for the text in the taskbar, and nothing else.
            .on_new_window(move |url, features| {
                if url.as_str() != "about:blank" || children.get_webview_window(TEXT).is_some() {
                    return NewWindowResponse::Deny;
                }
                match text_window(&children, features) {
                    Ok(window) => NewWindowResponse::Create { window },
                    Err(_) => NewWindowResponse::Deny,
                }
            })
            .build()
    };
    // An engine that is left from a run that was stopped keeps the profile for a moment.
    let mut tries = 0;
    let window = loop {
        match build() {
            Ok(window) => break window,
            Err(error) if tries == 20 => return Err(error),
            Err(_) => std::thread::sleep(Duration::from_millis(250)),
        }
        tries += 1;
    };
    let app = app.clone();
    window.on_window_event(move |event| {
        if let WindowEvent::CloseRequested { api, .. } = event {
            api.prevent_close();
            press(&app, "close");
        }
    });
    Ok(window)
}

fn text_window(
    app: &AppHandle,
    features: tauri::webview::NewWindowFeatures,
) -> tauri::Result<WebviewWindow> {
    let window = WebviewWindowBuilder::new(app, TEXT, WebviewUrl::External("about:blank".parse().unwrap()))
        .window_features(features)
        .title("Dayweave")
        .decorations(false)
        .transparent(true)
        .shadow(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .resizable(false)
        .visible(false)
        .focused(false)
        .focusable(false)
        .zoom_hotkeys_enabled(false)
        .on_navigation(|url| url.as_str() == "about:blank")
        .build()?;
    window.on_window_event(|event| {
        if let WindowEvent::CloseRequested { api, .. } = event {
            api.prevent_close();
        }
    });
    taskbar::window(app, window.hwnd()?);
    Ok(window)
}

/// Puts the glass under the page, or takes it away, as Windows is set.
fn glaze(window: &WebviewWindow) {
    let scale = window.scale_factor().unwrap_or(1.0);
    with(|shell| {
        shell.scale = scale;
        shell.under = Under::default();
        if shell.fault || !around::glass_wanted() {
            return say(format_args!("NO GLASS not wanted"));
        }
        let attached = window.hwnd().map_err(|_| windows::Win32::Foundation::E_HANDLE.into()).and_then(|hwnd| {
            let glass = Glass::attach(hwnd, scale as f32, PIECES, shell.saturation)?;
            Ok(Box::new(glass) as Box<dyn Layer>)
        });
        let (under, error) = Under::new(attached);
        shell.under = under;
        if let Some(error) = error {
            shell.fault = true;
            say(format_args!("NO GLASS {error}"));
        }
    });
}

/// What the user did outside the page.
pub fn press(app: &AppHandle, name: &'static str) {
    #[derive(Clone, Serialize)]
    struct Press {
        press: &'static str,
        icon: Option<Spot>,
    }
    let icon = with(|shell| shell.tray.middle()).flatten();
    say(format_args!("PRESS {name}"));
    let _ = app.emit_to(MAIN, event::PRESS, Press { press: name, icon });
}

// ---- what the page asks ----
#[derive(Clone, Copy, Debug, Serialize)]
pub struct Spot {
    pub x: f64,
    pub y: f64,
}
#[derive(Clone, Serialize)]
struct Screen {
    x: f64,
    y: f64,
    width: f64,
    height: f64,
    scale: f64,
    primary: bool,
}
#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Around {
    screens: Vec<Screen>,
    system_dark: bool,
    taskbar_dark: bool,
    glass: bool,
    /// Windows' own switch. Off is one reason to have no glass; the page can say where to turn it on.
    transparency: bool,
    icon: Option<Spot>,
}
pub fn around(window: &WebviewWindow) -> Around {
    let screens = window.available_monitors().unwrap_or_default();
    Around {
        screens: screens
            .iter()
            .map(|screen| {
                let area = screen.work_area();
                Screen {
                    x: area.position.x.into(),
                    y: area.position.y.into(),
                    width: area.size.width.into(),
                    height: area.size.height.into(),
                    scale: screen.scale_factor(),
                    primary: (screen.position().x, screen.position().y) == (0, 0),
                }
            })
            .collect(),
        system_dark: around::apps_dark(),
        taskbar_dark: around::taskbar_dark(),
        glass: with(|shell| shell.under.is_on()).unwrap_or(false),
        transparency: around::transparency(),
        icon: with(|shell| shell.tray.middle()).flatten(),
    }
}

pub fn stand(window: &WebviewWindow, Stand { window: place, show, pieces }: Stand) {
    say(format_args!("ASKED"));
    let Ok(handle) = window.hwnd() else { return };
    win::place(handle, place, false);
    if with(|shell| shell.under.is_on() && window.scale_factor().is_ok_and(|now| now != shell.scale)) == Some(true) {
        glaze(window);
    }
    let was_on = with(|shell| {
        let was_on = shell.under.is_on();
        for (index, part) in pieces.iter().enumerate() {
            shell.under.put(index, part.map(|part| part.piece()));
        }
        was_on
    });
    if show && with(|shell| std::mem::replace(&mut shell.open, true)) == Some(false) {
        see(window, true);
        let _ = window.show();
        let _ = window.set_focus();
    }
    with(|shell| {
        if shell.open {
            let mouse: Vec<Piece> = pieces
                .iter()
                .flatten()
                .filter(|part| part.takes_mouse())
                .map(|part| part.piece().moved(place.x as f32, place.y as f32))
                .collect();
            say(format_args!("STAND {} {mouse:?}", handle.0 as isize));
            shell.pointer.watch(handle, mouse);
        }
    });
    lost(window, was_on);
}

/// `at` is on the system's clock, in milliseconds.
pub fn play(at: f64, tempo: Tempo, acts: [Option<Act>; PIECES]) {
    let now = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_secs_f64() * 1000.0;
    let delay = (at + GLASS_LATER_MS - now).clamp(0.0, 1000.0).round() as u32;
    with(|shell| {
        for (index, act) in acts.into_iter().enumerate() {
            if let Some(act) = act {
                shell.under.play(index, act, Tempo { delay, ..tempo });
            }
        }
    });
    say(format_args!("PLAY {at} {} {delay}", tempo.ms));
}

pub fn rest(window: &WebviewWindow) {
    with(|shell| {
        shell.open = false;
        shell.pointer.rest();
    });
    let _ = window.hide();
    see(window, false);
    // Whatever the page was doing: closed, the shortcuts work.
    win::shortcuts::pause(false);
    say(format_args!("REST"));
}

pub fn status(window: &WebviewWindow, Status { icon, size, tip, text }: Status) {
    with(|shell| shell.tray.show(icon, size, &tip));
    taskbar::set(window.app_handle(), text);
}
pub fn text(Text { list, place }: Text) {
    taskbar::place(list, place);
}
pub fn look(window: &WebviewWindow, theme: Option<Theme>) {
    let _ = window.set_theme(theme);
}
pub fn colour(window: &WebviewWindow, saturation: f32) {
    let was_on = with(|shell| {
        let was_on = shell.under.is_on();
        shell.saturation = saturation;
        shell.under.colour(saturation);
        was_on
    });
    lost(window, was_on);
}
/// The first start. Never for a copy that is only for trying things out: Windows keeps this for all programs.
pub fn show_icon() {
    if !crate::aside() {
        win::outside::ask();
    }
}
/// 开机时启动, switched first where `on` is given. A copy that is only for trying things out
/// stays out of the registry.
pub fn startup(on: Option<bool>) -> Result<win::startup::Startup, &'static str> {
    if crate::aside() {
        return if on.is_some() { Err("not in a copy for trying things out") } else { Ok(Default::default()) };
    }
    if on.is_some_and(|on| !win::startup::set(on)) {
        return Err("not saved");
    }
    Ok(win::startup::read())
}
/// The page's language, for the few words that Windows or a browser shows.
pub fn speak(english: bool) {
    crate::language::set(english);
    with(|shell| shell.tray.speak());
}
pub fn quit_menu(window: &WebviewWindow) {
    // Not under `with`: Windows runs the menu before it returns.
    if let Some(menu) = with(|shell| shell.tray.menu()) {
        let owner = window.get_webview_window(TEXT).unwrap_or_else(|| window.clone());
        let _ = owner.popup_menu(&menu);
    }
}

/// Tells the page when the glass has just failed, so that it draws itself solid.
fn lost(window: &WebviewWindow, was_on: Option<bool>) {
    if was_on == Some(true) && with(|shell| shell.under.is_on()) == Some(false) {
        with(|shell| shell.fault = true);
        say(format_args!("NO GLASS lost"));
        let _ = window.emit_to(MAIN, event::AROUND, around(window));
    }
}

/// A page that is told it is hidden draws nothing.
fn see(window: &WebviewWindow, visible: bool) {
    let _ = window.with_webview(move |view| unsafe {
        let _ = view.controller().SetIsVisible(visible);
    });
}

impl Rect {
    pub fn overlaps(&self, other: &Rect) -> bool {
        self.x < other.x + other.width
            && other.x < self.x + self.width
            && self.y < other.y + other.height
            && other.y < self.y + self.height
    }
}
