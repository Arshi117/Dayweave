//! A shortcut as it is written, `Ctrl+Alt+F`, and as Windows takes it. The same rules are in
//! src/shared/shortcut.ts.

use serde::Serialize;
use serde_json::{Map, Value};
use windows::Win32::UI::Input::KeyboardAndMouse::{HOT_KEY_MODIFIERS, MOD_ALT, MOD_CONTROL, MOD_SHIFT, MOD_WIN};

/// What each one does, by the name the page hears (`Press` in src/shared/view.ts).
pub const PRESSES: [&str; 2] = ["toggle", "toggle-week"];
const AS_MADE: [&str; 2] = ["Ctrl+Alt+F", "Ctrl+Alt+D"];
pub const FILE: &str = "shortcuts.v1.json";

const HELD: [(&str, HOT_KEY_MODIFIERS); 4] =
    [("Ctrl", MOD_CONTROL), ("Alt", MOD_ALT), ("Shift", MOD_SHIFT), ("Win", MOD_WIN)];
/// Besides letters, digits and F1 to F24.
const NAMED: [(&str, u32); 55] = [
    ("Backspace", 8),
    ("Tab", 9),
    ("Clear", 12),
    ("Enter", 13),
    ("Pause", 19),
    ("CapsLock", 20),
    ("Esc", 27),
    ("Space", 32),
    ("PageUp", 33),
    ("PageDown", 34),
    ("End", 35),
    ("Home", 36),
    ("Left", 37),
    ("Up", 38),
    ("Right", 39),
    ("Down", 40),
    ("PrintScreen", 44),
    ("Insert", 45),
    ("Delete", 46),
    ("Menu", 93),
    ("Num0", 96),
    ("Num1", 97),
    ("Num2", 98),
    ("Num3", 99),
    ("Num4", 100),
    ("Num5", 101),
    ("Num6", 102),
    ("Num7", 103),
    ("Num8", 104),
    ("Num9", 105),
    ("Num*", 106),
    ("NumPlus", 107),
    ("Num-", 109),
    ("Num.", 110),
    ("Num/", 111),
    ("NumLock", 144),
    ("ScrollLock", 145),
    ("Mute", 173),
    ("VolumeDown", 174),
    ("VolumeUp", 175),
    ("NextTrack", 176),
    ("PreviousTrack", 177),
    ("StopMedia", 178),
    ("PlayPause", 179),
    (";", 186),
    ("=", 187),
    (",", 188),
    ("-", 189),
    (".", 190),
    ("/", 191),
    ("`", 192),
    ("[", 219),
    ("\\", 220),
    ("]", 221),
    ("'", 222),
];
/// The number of a key that has no name here.
fn unnamed(key: &str) -> Option<u32> {
    let code = key.strip_prefix("Key")?.parse().ok()?;
    let held = matches!(code, 16..=18 | 91 | 92 | 160..=165);
    let other = NAMED.iter().any(|(_, named)| *named == code) || matches!(code, 48..=57 | 65..=90 | 112..=135);
    (key == format!("Key{code}") && matches!(code, 8..=228 | 230..=254) && !held && !other).then_some(code)
}
fn code(key: &str) -> Option<u32> {
    if let [letter @ (b'A'..=b'Z' | b'0'..=b'9')] = key.as_bytes() {
        return Some((*letter).into());
    }
    if let Some((_, code)) = NAMED.iter().find(|(name, _)| *name == key) {
        return Some(*code);
    }
    (1..=24).find(|number| key == format!("F{number}")).map(|number| 0x6f + number).or_else(|| unnamed(key))
}

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(transparent)]
pub struct Shortcut {
    text: String,
    #[serde(skip)]
    held: HOT_KEY_MODIFIERS,
    #[serde(skip)]
    key: u32,
}
impl Shortcut {
    /// Any key, alone or with Ctrl, Alt, Shift and Win in this order. Whether it can be had is for
    /// Windows to say.
    pub fn read(text: &str) -> Option<Shortcut> {
        let mut parts = text.split('+').peekable();
        let mut held = HOT_KEY_MODIFIERS(0);
        for (name, bit) in HELD {
            if parts.next_if_eq(&name).is_some() {
                held |= bit;
            }
        }
        let key = code(parts.next()?)?;
        parts.next().is_none().then(|| Shortcut { text: text.into(), held, key })
    }
    pub fn held(&self) -> HOT_KEY_MODIFIERS {
        self.held
    }
    pub fn key(&self) -> u32 {
        self.key
    }
}
impl std::fmt::Display for Shortcut {
    fn fmt(&self, to: &mut std::fmt::Formatter) -> std::fmt::Result {
        to.write_str(&self.text)
    }
}

pub type Keys = [Shortcut; 2];
/// What was kept. One that cannot be read is as made, and so are both when they are the same.
pub fn kept(file: Option<Value>) -> Keys {
    let made = || AS_MADE.map(|text| Shortcut::read(text).expect("a shortcut"));
    let mut keys = made();
    for (key, name) in keys.iter_mut().zip(PRESSES) {
        if let Some(own) = file.as_ref().and_then(|file| Shortcut::read(file.get(name)?.as_str()?)) {
            *key = own;
        }
    }
    if keys[0] == keys[1] {
        return made();
    }
    keys
}
pub fn to_keep(keys: &Keys) -> Value {
    let fields = PRESSES.iter().zip(keys).map(|(name, key)| (name.to_string(), Value::from(key.to_string())));
    Value::Object(fields.collect::<Map<_, _>>())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    /// tests/shortcut.test.mjs reads the same file, so page and Rust agree.
    #[test]
    fn the_page_and_rust_take_the_same_ones() {
        let all: Value = serde_json::from_str(include_str!("../../tests/golden/shortcuts.json")).unwrap();
        for (text, key) in all["good"].as_object().unwrap() {
            let read = Shortcut::read(text).unwrap_or_else(|| panic!("{text}"));
            assert_eq!((u64::from(read.key()), &read.to_string()), (key.as_u64().unwrap(), text));
        }
        for text in all["bad"].as_array().unwrap() {
            assert_eq!(Shortcut::read(text.as_str().unwrap()), None, "{text}");
        }
    }

    #[test]
    fn what_was_kept_comes_back_and_what_is_damaged_is_as_made() {
        let texts = |file: Option<Value>| kept(file).map(|key| key.to_string());
        assert_eq!(texts(None), AS_MADE);
        let own = json!({ "toggle": "Ctrl+Shift+Space", "toggle-week": "Ctrl+Alt+F" });
        assert_eq!(to_keep(&kept(Some(own.clone()))), own);
        assert_eq!(texts(Some(json!({ "toggle": "f", "toggle-week": "Alt+Shift+1" }))), ["Ctrl+Alt+F", "Alt+Shift+1"]);
        for bad in [json!(null), json!([1]), json!({ "toggle": 1 }), json!({ "toggle": "Ctrl+Alt+D" })] {
            assert_eq!(texts(Some(bad.clone())), AS_MADE, "{bad}");
        }
    }
}
