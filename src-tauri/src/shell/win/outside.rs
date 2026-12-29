//! At the first start the icon goes to the taskbar, out of ^ (P-05). Windows keeps an entry for
//! every icon it has seen under `NotifyIconSettings`; `IsPromoted` = 1 in our own puts it outside
//! at once (docs/architecture/prototype/2026-12-29-icon-outside-the-overflow.md). It is not
//! documented: where Windows has no such entry, nothing happens and the icon stays behind ^.
//! Only our own entry is written, and only while the user has not chosen a place.

use crate::log::{self, Fact};
use std::{
    env, thread,
    time::{Duration, Instant},
};
use windows::{
    core::{w, Owned, HSTRING, PCWSTR, PWSTR},
    Win32::System::Registry::*,
};

const ALL: PCWSTR = w!("Control Panel\\NotifyIconSettings");
const PLACE: PCWSTR = w!("IsPromoted");
/// Windows makes the entry when it shows the icon.
const PATIENCE: Duration = Duration::from_secs(10);

#[derive(Debug, PartialEq)]
enum Found {
    /// No entry of ours, yet or at all.
    Nothing,
    /// The user has chosen a place already.
    Chosen,
    Outside,
    Refused,
}

pub fn ask() {
    thread::spawn(|| {
        let Some(own) = env::current_exe().ok().map(|own| own.to_string_lossy().into_owned()) else { return };
        let start = Instant::now();
        let found = loop {
            let found = put_outside(ALL, &own);
            if found != Found::Nothing || start.elapsed() > PATIENCE {
                break found;
            }
            thread::sleep(Duration::from_millis(100));
        };
        let word = match found {
            Found::Nothing => "no-entry",
            Found::Chosen => "chosen",
            Found::Outside => "outside",
            Found::Refused => "refused",
        };
        log::info("icon.place", &[("found", Fact::Word(word))]);
    });
}

fn put_outside(all: PCWSTR, own: &str) -> Found {
    let Some(all) = open(HKEY_CURRENT_USER, all, KEY_READ) else { return Found::Nothing };
    let own = own.to_lowercase();
    let mut result = Found::Nothing;
    for index in 0.. {
        let (mut name, mut length) = ([0u16; 256], 256u32);
        let next = unsafe {
            RegEnumKeyExW(*all, index, Some(PWSTR(name.as_mut_ptr())), &mut length, None, None, None, None)
        };
        if next.is_err() {
            break;
        }
        let name = PCWSTR(name.as_ptr());
        if path_of(*all, name).is_none_or(|path| path.to_lowercase() != own) {
            continue;
        }
        // Windows can keep more than one for a program: what the user chose for any of them counts.
        if unsafe { RegGetValueW(*all, name, PLACE, RRF_RT_REG_DWORD, None, None, None) }.is_ok() {
            return Found::Chosen;
        }
        let Some(entry) = open(*all, name, KEY_SET_VALUE) else { return Found::Refused };
        let wrote = unsafe { RegSetValueExW(*entry, PLACE, None, REG_DWORD, Some(&1u32.to_le_bytes())) };
        if wrote.is_err() {
            return Found::Refused;
        }
        result = Found::Outside;
    }
    result
}
fn open(under: HKEY, name: PCWSTR, access: REG_SAM_FLAGS) -> Option<Owned<HKEY>> {
    let mut key = HKEY::default();
    unsafe { RegOpenKeyExW(under, name, None, access, &mut key).ok().ok()? };
    Some(unsafe { Owned::new(key) })
}
fn path_of(all: HKEY, name: PCWSTR) -> Option<String> {
    let (mut path, mut size) = ([0u16; 1024], 2048u32);
    let read = unsafe {
        RegGetValueW(
            all,
            name,
            w!("ExecutablePath"),
            RRF_RT_REG_SZ,
            None,
            Some(path.as_mut_ptr() as *mut _),
            Some(&mut size),
        )
    };
    let length = (size as usize / 2).saturating_sub(1);
    read.is_ok().then(|| HSTRING::from_wide(&path[..length]).to_string_lossy())
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A key of the test's own, gone when the test is over.
    struct Made(HSTRING);
    impl Made {
        fn new(entries: &[(&str, Option<u32>)]) -> Made {
            let made = Made(HSTRING::from(format!("Software\\dayweave-test-{}-outside", std::process::id())));
            for (index, (path, place)) in entries.iter().enumerate() {
                let name = HSTRING::from(format!("{}\\{index}", made.0));
                let mut key = HKEY::default();
                unsafe {
                    RegCreateKeyW(HKEY_CURRENT_USER, &name, &mut key).ok().unwrap();
                    let text: Vec<u8> = path.encode_utf16().chain([0]).flat_map(u16::to_le_bytes).collect();
                    RegSetValueExW(key, w!("ExecutablePath"), None, REG_SZ, Some(&text)).ok().unwrap();
                    if let Some(place) = place {
                        RegSetValueExW(key, PLACE, None, REG_DWORD, Some(&place.to_le_bytes())).ok().unwrap();
                    }
                    let _ = RegCloseKey(key);
                }
            }
            made
        }
        fn place(&self, index: usize) -> Option<u32> {
            let (mut value, mut size) = (0u32, 4u32);
            let name = HSTRING::from(format!("{}\\{index}", self.0));
            let into = Some(&mut value as *mut u32 as *mut _);
            let read =
                unsafe { RegGetValueW(HKEY_CURRENT_USER, &name, PLACE, RRF_RT_REG_DWORD, None, into, Some(&mut size)) };
            read.is_ok().then_some(value)
        }
        fn put(&self, own: &str) -> Found {
            put_outside(PCWSTR(self.0.as_ptr()), own)
        }
    }
    impl Drop for Made {
        fn drop(&mut self) {
            let _ = unsafe { RegDeleteTreeW(HKEY_CURRENT_USER, &self.0) };
        }
    }

    #[test]
    fn only_our_own_entry_is_written_and_never_over_what_the_user_chose() {
        const OWN: &str = "C:\\Apps\\Dayweave\\dayweave.exe";
        let made = Made::new(&[("C:\\Other\\other.exe", None), ("c:\\apps\\dayweave\\Dayweave.exe", None)]);
        assert_eq!(made.put("C:\\Nobody\\here.exe"), Found::Nothing);
        assert_eq!(made.put(OWN), Found::Outside);
        assert_eq!((made.place(0), made.place(1)), (None, Some(1)));
        assert_eq!(made.put(OWN), Found::Chosen);
        drop(made);

        let made = Made::new(&[(OWN, Some(0))]);
        assert_eq!(made.put(OWN), Found::Chosen);
        assert_eq!(made.place(0), Some(0), "behind ^, where the user put it");
        drop(made);

        assert_eq!(put_outside(w!("Software\\dayweave-test-not-there"), OWN), Found::Nothing);
    }
}
