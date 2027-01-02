//! The page's messages (names: src/shared/shell-ipc.ts). Only the panel's page is heard, and
//! every argument is checked before anything is done with it (ADR 0001). What it asks of the
//! calendars and accounts goes on to `sources/routes.rs`.

use crate::{
    log::{self, Fact},
    old::Old,
    shell::{
        self,
        layer::{Act, Look, Tempo},
        pieces::Piece,
        shortcut::{self, Shortcut, PRESSES},
        win::shortcuts,
    },
    sources::{Sources, Store},
    updates::{Press, Updates},
};
use serde::{de::DeserializeOwned, Deserialize, Serialize};
use serde_json::Value;
use std::sync::Arc;
use tauri::{Manager, State, Url, WebviewWindow};

mod names {
    include!(concat!(env!("OUT_DIR"), "/names.rs"));
}
pub use names::event;
use names::ask;

#[derive(Clone, Copy, Debug, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Rect {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}
impl Rect {
    fn good(&self) -> bool {
        near(self.x) && near(self.y) && side(self.width) && side(self.height)
    }
}
#[derive(Clone, Copy, Debug, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Part {
    x: f32,
    y: f32,
    width: f32,
    height: f32,
    radius: f32,
    hit: bool,
}
impl Part {
    pub fn piece(&self) -> Piece {
        // Whole pixels, as the page draws its edges.
        let (left, top) = (self.x.round(), self.y.round());
        Piece {
            x: left,
            y: top,
            width: (self.x + self.width).round() - left,
            height: (self.y + self.height).round() - top,
            radius: self.radius,
        }
    }
    pub fn takes_mouse(&self) -> bool {
        self.hit
    }
}
#[derive(Debug, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Stand {
    pub window: Rect,
    pub show: bool,
    pub pieces: [Option<Part>; shell::PIECES],
}
#[derive(Debug, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Play {
    pub at: f64,
    pub ms: u32,
    pub curve: [f32; 4],
    pub pieces: [Option<Act>; shell::PIECES],
}
#[derive(Debug, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Status {
    pub icon: Vec<u8>,
    pub size: u32,
    pub tip: String,
    pub text: bool,
}
#[derive(Debug, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Text {
    pub list: u32,
    pub place: Option<Rect>,
}

/// Where the user dragged the panel, the week's size and the look (`panel-window.v1.json`).
/// Rust only keeps it; the page knows what it means (src/shared/panel-place.ts).
#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Kept {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    x: Option<f64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    y: Option<f64>,
    week_width: f64,
    week_height: f64,
    look: String,
}
const KEPT: &str = "panel-window.v1.json";
#[derive(Serialize)]
struct Start {
    #[serde(flatten)]
    around: shell::Around,
    kept: Option<Kept>,
}

/// Places on any desktop Windows can have.
fn near(value: f64) -> bool {
    value.abs() <= 100_000.0
}
fn side(value: f64) -> bool {
    (0.0..=32_000.0).contains(&value)
}
fn drawable(look: &Look) -> bool {
    (0.0..=1.0).contains(&look.opacity) && (0.1..=2.0).contains(&look.scale) && look.x.abs() <= 1000.0
}

/// A message of the right form, or nothing.
trait Checked: DeserializeOwned {
    fn good(&self) -> bool;
    fn read(value: Value) -> Result<Self, String> {
        serde_json::from_value::<Self>(value)
            .ok()
            .filter(Self::good)
            .ok_or_else(|| "not a valid message".into())
    }
}
impl Checked for Stand {
    fn good(&self) -> bool {
        self.window.good()
            && self.window.width >= 1.0
            && self.window.height >= 1.0
            && self.pieces.iter().flatten().all(|part| {
                near(part.x.into())
                    && near(part.y.into())
                    && side(part.width.into())
                    && side(part.height.into())
                    && (0.0..=200.0).contains(&part.radius)
            })
    }
}
impl Checked for Play {
    fn good(&self) -> bool {
        let [x1, y1, x2, y2] = self.curve;
        self.at.is_finite()
            && self.ms <= 1000
            && [x1, x2].iter().all(|x| (0.0..=1.0).contains(x))
            && [y1, y2].iter().all(|y| (-2.0..=3.0).contains(y))
            && self.pieces.iter().flatten().all(|act| {
                drawable(&act.from)
                    && drawable(&act.to)
                    && near(act.middle.x.into())
                    && near(act.middle.y.into())
            })
    }
}
impl Checked for Status {
    fn good(&self) -> bool {
        (16..=64).contains(&self.size)
            && self.icon.len() == (self.size * self.size * 4) as usize
            && self.tip.chars().count() <= 127
    }
}
impl Checked for Text {
    fn good(&self) -> bool {
        self.place.is_none_or(|place| place.good() && place.width >= 1.0 && place.height >= 1.0)
    }
}

impl Checked for Kept {
    fn good(&self) -> bool {
        self.x.is_some() == self.y.is_some()
            && [self.x, self.y].into_iter().flatten().all(near)
            && side(self.week_width)
            && side(self.week_height)
            && matches!(self.look.as_str(), "system" | "light" | "dark")
    }
}

/// How strong the colours behind the glass are, as `saturation` in src/shared/glass.ts has it.
fn saturation(value: &Value) -> Result<f32, String> {
    let good = value.as_f64().filter(|value| (0.0..=3.0).contains(value));
    good.map(|value| value as f32).ok_or_else(|| "not a valid message".into())
}
/// The page only names one of these; an address is never taken from it.
fn windows_page(value: &Value) -> Result<&'static str, String> {
    match value.as_str() {
        Some("transparency") => Ok("ms-settings:personalization-colors"),
        Some("startup") => Ok("ms-settings:startupapps"),
        _ => Err("not a valid message".into()),
    }
}

/// A change to a shortcut; `null` only asks.
#[derive(Debug, Deserialize, PartialEq)]
#[serde(deny_unknown_fields, rename_all = "kebab-case")]
enum Shortcuts {
    /// Ours are off while one is recorded.
    Paused(bool),
    Toggle(String),
    ToggleWeek(String),
}
fn shortcuts(value: Value, store: &Store) -> Result<Value, String> {
    let bad = || "not a valid message".to_string();
    let shown = if value.is_null() {
        shortcuts::read()
    } else {
        let (press, text) = match serde_json::from_value(value).map_err(|_| bad())? {
            Shortcuts::Paused(paused) => return said(shortcuts::pause(paused)),
            Shortcuts::Toggle(text) => ("toggle", text),
            Shortcuts::ToggleWeek(text) => ("toggle-week", text),
        };
        let index = PRESSES.iter().position(|name| *name == press).ok_or_else(bad)?;
        let key = Shortcut::read(&text).ok_or_else(bad)?;
        shortcuts::change(index, key, |keys| store.write(shortcut::FILE, &shortcut::to_keep(keys)).is_ok())
    };
    return said(shown);
    fn said(shown: Option<shortcuts::Shown>) -> Result<Value, String> {
        serde_json::to_value(shown).map_err(|error| error.to_string())
    }
}
fn english(value: &Value) -> Result<bool, String> {
    match value.as_str() {
        Some("zh") => Ok(false),
        Some("en") => Ok(true),
        _ => Err("not a valid message".into()),
    }
}

/// The app's own page in the panel's window, and nothing that was loaded into it later.
fn trusted(label: &str, url: &Url) -> bool {
    label == shell::MAIN && is_own(url)
}
pub fn is_own(url: &Url) -> bool {
    matches!(url.scheme(), "http" | "https") && url.host_str() == Some("tauri.localhost") && url.port().is_none()
}

/// Can wait for the network, so it never runs on the window's thread.
#[tauri::command]
pub async fn sources(
    window: WebviewWindow,
    sources: State<'_, Arc<Sources>>,
    channel: String,
    value: Value,
) -> Result<Value, String> {
    if !window.url().is_ok_and(|url| trusted(window.label(), &url)) {
        return Err("not from this sender".into());
    }
    let sources = sources.inner().clone();
    let answer = tauri::async_runtime::spawn_blocking(move || sources.answer(&channel, value));
    answer.await.map_err(|_| "no answer".to_string())?
}

#[tauri::command]
pub fn page(window: WebviewWindow, store: State<'_, Store>, channel: &str, value: Value) -> Result<Value, String> {
    if !window.url().is_ok_and(|url| trusted(window.label(), &url)) {
        return Err("not from this sender".into());
    }
    let nothing = |value: Value| if value.is_null() { Ok(()) } else { Err("not a valid message".to_string()) };
    match channel {
        ask::START => {
            nothing(value)?;
            let kept = store.read(KEPT).and_then(|saved| Kept::read(saved).ok());
            return serde_json::to_value(Start { around: shell::around(&window), kept }).map_err(|error| error.to_string());
        }
        ask::OLD => {
            nothing(value)?;
            let Some(old) = window.try_state::<Old>() else { return Ok(Value::Null) };
            return old.page().map_err(|fault| {
                log::warn("old.page-failed", &[("why", Fact::Word(fault.name()))]);
                "not to be read".into()
            });
        }
        ask::STAND => shell::stand(&window, Stand::read(value)?),
        ask::PLAY => {
            let Play { at, ms, curve, pieces } = Play::read(value)?;
            shell::play(at, Tempo { delay: 0, ms, curve }, pieces)
        }
        ask::REST => {
            nothing(value)?;
            shell::rest(&window)
        }
        ask::STATUS => shell::status(&window, Status::read(value)?),
        ask::TEXT => shell::text(Text::read(value)?),
        ask::LOOK => match value.as_str() {
            Some("system") => shell::look(&window, None),
            Some("light") => shell::look(&window, Some(tauri::Theme::Light)),
            Some("dark") => shell::look(&window, Some(tauri::Theme::Dark)),
            _ => return Err("not a valid message".into()),
        },
        ask::GLASS => shell::colour(&window, saturation(&value)?),
        ask::WINDOWS_PAGE => {
            let page = windows_page(&value)?;
            // Off the window's thread: Windows starts its settings first.
            std::thread::spawn(move || page.parse().is_ok_and(|page| crate::sources::open(&page)));
        }
        ask::STARTUP => {
            let on = match value {
                Value::Null => None,
                Value::Bool(on) => Some(on),
                _ => return Err("not a valid message".into()),
            };
            return serde_json::to_value(shell::startup(on)?).map_err(|error| error.to_string());
        }
        ask::LANGUAGE => shell::speak(english(&value)?),
        ask::SHORTCUTS => return shortcuts(value, &store),
        ask::UPDATES => {
            // Nothing in a copy that cannot update itself.
            let Some(updates) = window.try_state::<Arc<Updates>>() else { return Ok(Value::Null) };
            if !value.is_null() {
                updates.press(Press::read(&value).ok_or("not a valid message")?)?;
            }
            return serde_json::to_value(updates.shown()).map_err(|error| error.to_string());
        }
        ask::KEEP => store.write(KEPT, &Kept::read(value)?).map_err(|_| "not saved")?,
        ask::SHOW_ICON => {
            nothing(value)?;
            shell::show_icon()
        }
        ask::QUIT_MENU => {
            nothing(value)?;
            shell::quit_menu(&window)
        }
        _ => return Err("no such message".into()),
    }
    Ok(Value::Null)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn only_the_apps_own_page_in_the_panels_window_is_heard() {
        let own = "http://tauri.localhost/index.html".parse().unwrap();
        assert!(trusted("main", &own));
        assert!(!trusted("text", &own));
        for other in [
            "https://example.com/",
            "about:blank",
            "http://tauri.localhost.example.com/",
            "http://tauri.localhost:81/",
            "file:///C:/index.html",
        ] {
            assert!(!trusted("main", &other.parse().unwrap()), "{other}");
        }
    }

    #[test]
    fn the_glass_and_the_pages_of_windows_are_named_within_bounds() {
        assert_eq!(saturation(&json!(1.6)), Ok(1.6));
        assert!(saturation(&json!(0)).is_ok() && saturation(&json!(3)).is_ok());
        for bad in [json!(-0.1), json!(3.1), json!("1"), json!(null), json!([1])] {
            assert!(saturation(&bad).is_err(), "{bad}");
        }
        for page in ["transparency", "startup"] {
            assert!(windows_page(&json!(page)).unwrap().starts_with("ms-settings:"));
        }
        for bad in [json!("ms-settings:privacy"), json!("https://example.com"), json!(null), json!(1)] {
            assert!(windows_page(&bad).is_err(), "{bad}");
        }
    }

    #[test]
    fn a_language_and_a_change_of_shortcuts_are_named_within_bounds() {
        assert_eq!((english(&json!("zh")), english(&json!("en"))), (Ok(false), Ok(true)));
        for bad in [json!("de"), json!(null), json!(true)] {
            assert!(english(&bad).is_err(), "{bad}");
        }
        let read = |value: Value| serde_json::from_value::<Shortcuts>(value);
        assert_eq!(read(json!({ "paused": true })).unwrap(), Shortcuts::Paused(true));
        assert_eq!(read(json!({ "toggle-week": "Ctrl+Alt+D" })).unwrap(), Shortcuts::ToggleWeek("Ctrl+Alt+D".into()));
        for bad in [json!({ "paused": 1 }), json!({ "quit": "Ctrl+Alt+Q" }), json!({ "toggle": null }), json!({}), json!("toggle"),
            json!({ "toggle": "Ctrl+Alt+D", "paused": true })] {
            assert!(read(bad.clone()).is_err(), "{bad}");
        }
    }

    fn stand() -> Value {
        json!({
            "window": { "x": -72, "y": -72, "width": 2700, "height": 1600 },
            "show": true,
            "pieces": [null, { "x": 100, "y": 50, "width": 450, "height": 600, "radius": 27, "hit": true }]
        })
    }

    #[test]
    fn places_are_read_and_bad_ones_are_not() {
        assert!(Stand::read(stand()).is_ok());
        for (path, bad) in [
            ("/window/width", json!(0)),
            ("/window/width", json!(1e9)),
            ("/window/x", json!("1")),
            ("/window/x", json!(null)),
            ("/show", json!(1)),
            ("/pieces", json!([null])),
            ("/pieces/1/height", json!(-1)),
            ("/pieces/1/radius", json!(5000)),
            ("/pieces/1/hit", json!(null)),
        ] {
            let mut value = stand();
            *value.pointer_mut(path).unwrap() = bad;
            assert!(Stand::read(value).is_err(), "{path}");
        }
        let mut more = stand();
        more["other"] = json!(1);
        assert!(Stand::read(more).is_err());
        assert!(Stand::read(Value::Null).is_err());
    }

    #[test]
    fn motion_is_read_and_bad_motion_is_not() {
        let look = json!({ "opacity": 0, "scale": 0.9, "x": 0 });
        let play = json!({
            "at": 1_766_620_800_000.0, "ms": 200, "curve": [0.2, 0.75, 0.25, 1],
            "pieces": [null, { "from": look, "to": look, "middle": { "x": 10, "y": 900 } }]
        });
        assert!(Play::read(play.clone()).is_ok());
        for (path, bad) in [
            ("/ms", json!(100_000)),
            ("/ms", json!(-1)),
            ("/curve", json!([2, 0, 0, 1])),
            ("/pieces/1/to/opacity", json!(2)),
            ("/pieces/1/to/scale", json!(0)),
            ("/pieces/1/middle/x", json!(1e12)),
        ] {
            let mut value = play.clone();
            *value.pointer_mut(path).unwrap() = bad;
            assert!(Play::read(value).is_err(), "{path}");
        }
    }

    #[test]
    fn an_icon_has_as_many_bytes_as_it_says() {
        let status = |size: u32, bytes: usize, tip: &str| {
            Status::read(json!({ "icon": vec![0; bytes], "size": size, "tip": tip, "text": false }))
        };
        assert!(status(24, 24 * 24 * 4, "Dayweave").is_ok());
        assert!(status(24, 24 * 24, "Dayweave").is_err());
        assert!(status(1000, 4_000_000, "Dayweave").is_err());
        assert!(status(24, 24 * 24 * 4, &"字".repeat(128)).is_err());
    }

    #[test]
    fn what_is_kept_is_whole_and_comes_back_the_same() {
        let kept = json!({ "x": -500.0, "y": 40.5, "weekWidth": 770.0, "weekHeight": 614.0, "look": "dark" });
        assert_eq!(serde_json::to_value(Kept::read(kept.clone()).unwrap()).unwrap(), kept);
        assert!(Kept::read(json!({ "weekWidth": 770, "weekHeight": 614, "look": "system" })).is_ok());
        for (name, bad) in [("x", json!(null)), ("y", json!(1e9)), ("weekWidth", json!(-1)), ("look", json!("blue")), ("more", json!(1))] {
            let mut value = kept.clone();
            value[name] = bad;
            assert!(Kept::read(value).is_err(), "{name}");
        }
    }

    #[test]
    fn the_texts_place_is_a_real_one_or_none() {
        assert!(Text::read(json!({ "list": 1, "place": null })).is_ok());
        let place = |width: f64| json!({ "list": 1, "place": { "x": 18, "y": 1528, "width": width, "height": 72 } });
        assert!(Text::read(place(360.0)).is_ok());
        assert!(Text::read(place(0.0)).is_err());
        assert!(Text::read(json!({ "list": -1, "place": null })).is_err());
    }
}
