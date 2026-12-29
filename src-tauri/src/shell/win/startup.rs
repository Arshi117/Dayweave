//! 开机时启动 (P-17): the one line for this program under `Run`, which Windows starts at sign-in.
//! Windows has a switch of its own for it, in 设置 › 应用 › 启动 and in the Task Manager; that one
//! is only read here, never changed. Starting is the same as by hand: only the icon comes.

use serde::Serialize;
use std::{env, path::Path};
use windows::{
    core::{w, Owned, HSTRING, PCWSTR},
    Win32::{Foundation::ERROR_FILE_NOT_FOUND, System::Registry::*},
};

const RUN: PCWSTR = w!("Software\\Microsoft\\Windows\\CurrentVersion\\Run");
/// Twelve bytes for each program; an odd first one means that it is switched off.
const SWITCHES: PCWSTR = w!("Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\Run");
/// The product's name: Tauri's uninstaller takes the line away under it, but not at an update.
const NAME: PCWSTR = w!("Dayweave");

#[derive(Debug, Default, PartialEq, Serialize)]
pub struct Startup {
    pub on: bool,
    /// It is on here, and Windows has switched it off.
    pub blocked: bool,
}

pub fn read() -> Startup {
    look(RUN, SWITCHES, &line())
}
/// `false`: Windows did not take it.
pub fn set(on: bool) -> bool {
    write(RUN, on.then(line).as_deref())
}
/// A new version can lie in another folder: what is on stays on, from there. Another copy that is
/// still in its place keeps the line.
pub fn follow() {
    move_on(RUN, &line());
}

fn line() -> String {
    env::current_exe().map(|own| format!("\"{}\"", own.display())).unwrap_or_default()
}
fn look(run: PCWSTR, switches: PCWSTR, line: &str) -> Startup {
    let on = text(run).is_some_and(|own| own.eq_ignore_ascii_case(line));
    Startup { on, blocked: on && switched_off(switches) }
}
fn move_on(run: PCWSTR, line: &str) {
    if text(run).is_some_and(|old| !Path::new(old.trim_matches('"')).exists()) {
        write(run, Some(line));
    }
}
fn write(run: PCWSTR, line: Option<&str>) -> bool {
    let mut key = HKEY::default();
    if unsafe { RegCreateKeyW(HKEY_CURRENT_USER, run, &mut key) }.is_err() {
        return false;
    }
    let key = unsafe { Owned::new(key) };
    let Some(line) = line else {
        let gone = unsafe { RegDeleteValueW(*key, NAME) };
        return gone.is_ok() || gone == ERROR_FILE_NOT_FOUND;
    };
    let bytes: Vec<u8> = line.encode_utf16().chain([0]).flat_map(u16::to_le_bytes).collect();
    // Longer than 260 letters Windows would not start it.
    line.len() > 2 && line.encode_utf16().count() <= 260 && unsafe { RegSetValueExW(*key, NAME, None, REG_SZ, Some(&bytes)) }.is_ok()
}
fn text(run: PCWSTR) -> Option<String> {
    let (mut text, mut size) = ([0u16; 1024], 2048u32);
    let into = Some(text.as_mut_ptr() as *mut _);
    let read = unsafe { RegGetValueW(HKEY_CURRENT_USER, run, NAME, RRF_RT_REG_SZ, None, into, Some(&mut size)) };
    let length = (size as usize / 2).saturating_sub(1);
    read.is_ok().then(|| HSTRING::from_wide(&text[..length]).to_string_lossy())
}
fn switched_off(switches: PCWSTR) -> bool {
    let (mut bytes, mut size) = ([0u8; 64], 64u32);
    let into = Some(bytes.as_mut_ptr() as *mut _);
    let read =
        unsafe { RegGetValueW(HKEY_CURRENT_USER, switches, NAME, RRF_RT_REG_BINARY, None, into, Some(&mut size)) };
    read.is_ok() && size > 0 && bytes[0] & 1 == 1
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Keys of the test's own, gone when the test is over. The real ones are never touched.
    struct Made(HSTRING, HSTRING);
    impl Made {
        fn new() -> Made {
            let name = format!("Software\\dayweave-test-{}-startup", std::process::id());
            Made(HSTRING::from(format!("{name}\\Run")), HSTRING::from(format!("{name}\\Switches")))
        }
        fn run(&self) -> PCWSTR {
            PCWSTR(self.0.as_ptr())
        }
        fn look(&self, line: &str) -> Startup {
            look(self.run(), PCWSTR(self.1.as_ptr()), line)
        }
        /// As Windows' own page writes it.
        fn switch(&self, first: u8) {
            let mut key = HKEY::default();
            let mut bytes = [0u8; 12];
            bytes[0] = first;
            unsafe {
                RegCreateKeyW(HKEY_CURRENT_USER, &self.1, &mut key).ok().unwrap();
                RegSetValueExW(key, NAME, None, REG_BINARY, Some(&bytes)).ok().unwrap();
                let _ = RegCloseKey(key);
            }
        }
    }
    impl Drop for Made {
        fn drop(&mut self) {
            let name = HSTRING::from(self.0.to_string_lossy().trim_end_matches("\\Run"));
            let _ = unsafe { RegDeleteTreeW(HKEY_CURRENT_USER, &name) };
        }
    }

    #[test]
    fn it_is_off_until_switched_on_and_windows_own_switch_is_told_apart() {
        const OWN: &str = "\"C:\\Apps\\Day weave\\dayweave.exe\"";
        let made = Made::new();
        let (off, on) = (Startup::default(), Startup { on: true, blocked: false });
        assert_eq!(made.look(OWN), off);
        assert!(write(made.run(), None), "off already");
        assert!(write(made.run(), Some(OWN)));
        assert_eq!(made.look(OWN), on);
        assert_eq!(made.look("\"C:\\Other\\dayweave.exe\""), off, "another copy");

        move_on(made.run(), "\"C:\\New\\dayweave.exe\"");
        assert_eq!(made.look("\"C:\\New\\dayweave.exe\""), on, "the old folder is gone");
        let here = line();
        assert!(write(made.run(), Some(&here)));
        move_on(made.run(), OWN);
        assert_eq!(made.look(&here), on, "another copy, still there");
        assert!(write(made.run(), None));
        move_on(made.run(), OWN);
        assert_eq!(made.look(OWN), off, "what is off stays off");
        assert!(write(made.run(), Some(OWN)));

        made.switch(3);
        assert_eq!(made.look(OWN), Startup { on: true, blocked: true });
        for allowed in [2, 6] {
            made.switch(allowed);
            assert_eq!(made.look(OWN), on);
        }
        made.switch(3);
        assert!(write(made.run(), None));
        assert_eq!(made.look(OWN), off, "off here: Windows' switch says nothing");
        assert!(!write(made.run(), Some(&"x".repeat(300))));
    }
}
