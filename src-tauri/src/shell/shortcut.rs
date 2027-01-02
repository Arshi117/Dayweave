//! A shortcut as it is written, `Ctrl+Alt+F`, and as Windows takes it. The same rules are in
//! src/shared/shortcut.ts, which says to the user why one is refused; here they only hold.

use serde::Serialize;
use serde_json::{Map, Value};
use windows::Win32::UI::Input::KeyboardAndMouse::{HOT_KEY_MODIFIERS, MOD_ALT, MOD_CONTROL, MOD_SHIFT};

/// What each one does, by the name the page hears (`Press` in src/shared/view.ts).
pub const PRESSES: [&str; 2] = ["toggle", "toggle-week"];
const AS_MADE: [&str; 2] = ["Ctrl+Alt+F", "Ctrl+Alt+D"];
pub const FILE: &str = "shortcuts.v1.json";

const HELD: [(&str, HOT_KEY_MODIFIERS); 3] = [("Ctrl", MOD_CONTROL), ("Alt", MOD_ALT), ("Shift", MOD_SHIFT)];
/// Besides letters, digits and F1 to F11. F12 belongs to debuggers, Delete with Ctrl and Alt to Windows.
const NAMED: [(&str, u32); 20] = [
    ("Space", 0x20),
    ("PageUp", 0x21),
    ("PageDown", 0x22),
    ("End", 0x23),
    ("Home", 0x24),
    ("Left", 0x25),
    ("Up", 0x26),
    ("Right", 0x27),
    ("Down", 0x28),
    (";", 0xba),
    ("=", 0xbb),
    (",", 0xbc),
    ("-", 0xbd),
    (".", 0xbe),
    ("/", 0xbf),
    ("`", 0xc0),
    ("[", 0xdb),
    ("\\", 0xdc),
    ("]", 0xdd),
    ("'", 0xde),
];
/// Taken in every program, by all of its users. A slip would take them away everywhere.
const EVERYDAY: [&str; 8] = ["Ctrl+A", "Ctrl+C", "Ctrl+S", "Ctrl+V", "Ctrl+X", "Ctrl+Y", "Ctrl+Z", "Alt+F4"];
fn code(key: &str) -> Option<u32> {
    if let [letter @ (b'A'..=b'Z' | b'0'..=b'9')] = key.as_bytes() {
        return Some((*letter).into());
    }
    if let Some((_, code)) = NAMED.iter().find(|(name, _)| *name == key) {
        return Some(*code);
    }
    (1..=11).find(|number| key == format!("F{number}")).map(|number| 0x6f + number)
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
    /// Any of Ctrl, Alt and Shift, in this order, and a key. Without Ctrl and Alt it would go off in
    /// the middle of typing; F1 to F11 type nothing and can stand alone.
    pub fn read(text: &str) -> Option<Shortcut> {
        let mut parts = text.split('+').peekable();
        let mut held = HOT_KEY_MODIFIERS(0);
        for (name, bit) in HELD {
            if parts.next_if_eq(&name).is_some() {
                held |= bit;
            }
        }
        let name = parts.next()?;
        let key = code(name)?;
        let types = held.0 & (MOD_CONTROL | MOD_ALT).0 == 0 && !(name.len() > 1 && name.starts_with('F'));
        (!types && parts.next().is_none() && !EVERYDAY.contains(&text)).then(|| Shortcut { text: text.into(), held, key })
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
        assert_eq!(texts(Some(json!({ "toggle": "F", "toggle-week": "Alt+Shift+1" }))), ["Ctrl+Alt+F", "Alt+Shift+1"]);
        for bad in [json!(null), json!([1]), json!({ "toggle": 1 }), json!({ "toggle": "Ctrl+Alt+D" })] {
            assert_eq!(texts(Some(bad.clone())), AS_MADE, "{bad}");
        }
    }
}
