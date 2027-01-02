//! The two shortcuts that work in every program. Windows gives one to whoever asks first, so it
//! can be gone; it is asked for again whenever the page looks. On the main thread, like all here.

use crate::shell::shortcut::{Keys, Shortcut, PRESSES};
use serde::Serialize;
use std::cell::RefCell;
use windows::Win32::{
    Foundation::HWND,
    UI::Input::KeyboardAndMouse::{RegisterHotKey, UnregisterHotKey, MOD_NOREPEAT},
};

struct Ours {
    window: HWND,
    keys: Keys,
    /// Windows gives us these.
    on: [bool; 2],
    /// One is being recorded: none of ours may take the keys first.
    paused: bool,
}
thread_local! {
    static OURS: RefCell<Option<Ours>> = const { RefCell::new(None) };
}

#[derive(Debug, Serialize)]
pub struct One {
    keys: Shortcut,
    /// Another program has it.
    taken: bool,
}
#[derive(Debug, Serialize)]
#[serde(rename_all = "kebab-case")]
pub struct Shown {
    toggle: One,
    toggle_week: One,
    /// Why the change was not made.
    #[serde(skip_serializing_if = "Option::is_none")]
    refused: Option<&'static str>,
}

impl Ours {
    fn put(&self, index: usize, key: &Shortcut) -> bool {
        unsafe { RegisterHotKey(Some(self.window), index as i32, key.held() | MOD_NOREPEAT, key.key()) }.is_ok()
    }
    fn on(&mut self) {
        self.paused = false;
        for index in 0..PRESSES.len() {
            self.on[index] = self.on[index] || self.put(index, &self.keys[index]);
        }
    }
    fn off(&mut self) {
        for index in 0..PRESSES.len() {
            if std::mem::take(&mut self.on[index]) {
                let _ = unsafe { UnregisterHotKey(Some(self.window), index as i32) };
            }
        }
    }
    /// The old one goes only when Windows has given the new one and it is kept.
    fn change(&mut self, index: usize, key: Shortcut, keep: impl FnOnce(&Keys) -> bool) -> Option<&'static str> {
        let mut keys = self.keys.clone();
        keys[index] = key;
        let refused = if keys[0] == keys[1] {
            Some("same")
        } else if keys[index] == self.keys[index] {
            None
        } else {
            self.off();
            self.on[index] = self.put(index, &keys[index]);
            if !self.on[index] {
                Some("taken")
            } else if !keep(&keys) {
                self.off();
                Some("unsaved")
            } else {
                self.keys = keys;
                None
            }
        };
        self.on();
        refused
    }
    fn shown(&self, refused: Option<&'static str>) -> Shown {
        let one = |index: usize| One { keys: self.keys[index].clone(), taken: !self.paused && !self.on[index] };
        Shown { toggle: one(0), toggle_week: one(1), refused }
    }
}
fn with<T>(what: impl FnOnce(&mut Ours) -> T) -> Option<T> {
    OURS.with(|ours| ours.try_borrow_mut().ok()?.as_mut().map(what))
}

/// `window` hears them, as WM_HOTKEY with the place in `PRESSES`.
pub fn start(window: HWND, keys: Keys) {
    let mut ours = Ours { window, keys, on: [false; 2], paused: false };
    ours.on();
    for index in 0..PRESSES.len() {
        if !ours.on[index] {
            super::super::say(format_args!("SHORTCUT TAKEN {}", ours.keys[index]));
        }
    }
    OURS.set(Some(ours));
}
pub fn read() -> Option<Shown> {
    with(|ours| {
        if !ours.paused {
            ours.on();
        }
        ours.shown(None)
    })
}
pub fn pause(paused: bool) -> Option<Shown> {
    with(|ours| {
        if paused {
            ours.off();
            ours.paused = true;
        } else {
            ours.on();
        }
        ours.shown(None)
    })
}
pub fn change(index: usize, key: Shortcut, keep: impl FnOnce(&Keys) -> bool) -> Option<Shown> {
    with(|ours| {
        let refused = ours.change(index, key, keep);
        ours.shown(refused)
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::shell::shortcut::kept;
    use serde_json::json;
    use windows::{core::w, Win32::UI::WindowsAndMessaging::*};

    /// Real ones of Windows, with keys nobody uses, held for a moment.
    #[test]
    fn a_change_is_made_whole_or_not_at_all() {
        let window = || unsafe {
            CreateWindowExW(WINDOW_EX_STYLE(0), w!("STATIC"), None, WS_POPUP, 0, 0, 0, 0, None, None, None, None).unwrap()
        };
        let key = |text: &str| Shortcut::read(text).unwrap();
        let [first, second, third, other] =
            ["Ctrl+Alt+Shift+F8", "Ctrl+Alt+Shift+F9", "Ctrl+Alt+Shift+F10", "Ctrl+Alt+Shift+F11"];
        let keys = kept(Some(json!({ "toggle": first, "toggle-week": second })));
        let mut ours = Ours { window: window(), keys, on: [false; 2], paused: false };
        ours.on();
        assert_eq!(ours.on, [true; 2], "one of the keys of this test is in use");
        // Another program.
        let mut theirs = Ours { window: window(), keys: [key(other), key(first)], on: [false; 2], paused: false };
        theirs.on();
        assert_eq!(theirs.on, [true, false]);
        assert!(theirs.shown(None).toggle_week.taken);

        let now = |ours: &Ours| ours.keys.clone().map(|key| key.to_string());
        assert_eq!(ours.change(0, key(second), |_| unreachable!()), Some("same"));
        assert_eq!(ours.change(0, key(other), |_| unreachable!()), Some("taken"));
        assert_eq!(ours.change(0, key(third), |_| false), Some("unsaved"));
        assert_eq!((now(&ours), ours.on), ([first.to_string(), second.to_string()], [true; 2]));
        assert_eq!(ours.change(0, key(third), |keys| keys[0] == key(third)), None);
        assert_eq!((now(&ours), ours.on), ([third.to_string(), second.to_string()], [true; 2]));

        // The one that was given up is free again, and so are all while one is recorded.
        theirs.on();
        assert_eq!(theirs.on, [true; 2]);
        ours.off();
        assert_eq!(theirs.change(0, key(second), |_| true), None);
        ours.on();
        assert_eq!(ours.on, [true, false]);
        theirs.off();
        ours.off();
    }
}
