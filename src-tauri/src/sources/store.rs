//! Files of the app's own folder, and secrets in them. This is the only place that writes them:
//! first to `<file>.tmp`, then renamed, so a crash leaves the old file or the new one (ADR 0002).

use super::words::Fault;
use base64::{engine::general_purpose::STANDARD as BASE64, Engine};
use serde::Serialize;
use serde_json::{json, Value};
use std::{fs, io::ErrorKind, path::PathBuf};
use windows::{
    core::PCWSTR,
    Win32::{
        Foundation::{LocalFree, HLOCAL},
        Security::Cryptography::{
            BCryptGenRandom, CryptProtectData, CryptUnprotectData, BCRYPT_USE_SYSTEM_PREFERRED_RNG,
            CRYPTPROTECT_UI_FORBIDDEN, CRYPT_INTEGER_BLOB,
        },
    },
};

/// An address, a token or a calendar file. It cannot be serialized or printed, so it reaches a
/// file only through `Store::seal`, and never the log or the page.
#[derive(Clone, Default, PartialEq)]
pub struct Secret(String);
impl Secret {
    pub fn new(text: impl Into<String>) -> Secret {
        Secret(text.into())
    }
    pub fn open(&self) -> &str {
        &self.0
    }
    pub fn is_empty(&self) -> bool {
        self.0.is_empty()
    }
}
/// What a secret is in a file.
#[derive(Serialize)]
pub struct Sealed(String);

/// Locks bytes so that only this user on this computer can open them.
pub trait Vault: Send + Sync {
    fn seal(&self, plain: &[u8]) -> Option<Vec<u8>>;
    fn open(&self, sealed: &[u8]) -> Option<Vec<u8>>;
}
/// Windows' own (DPAPI). It never asks the user anything.
pub struct Windows;
impl Vault for Windows {
    fn seal(&self, plain: &[u8]) -> Option<Vec<u8>> {
        turn(plain, |from, to| unsafe {
            CryptProtectData(from, PCWSTR::null(), None, None, None, CRYPTPROTECT_UI_FORBIDDEN, to)
        })
    }
    fn open(&self, sealed: &[u8]) -> Option<Vec<u8>> {
        turn(sealed, |from, to| unsafe {
            CryptUnprotectData(from, None, None, None, None, CRYPTPROTECT_UI_FORBIDDEN, to)
        })
    }
}
fn turn(
    bytes: &[u8],
    how: impl FnOnce(*const CRYPT_INTEGER_BLOB, *mut CRYPT_INTEGER_BLOB) -> windows::core::Result<()>,
) -> Option<Vec<u8>> {
    let from = CRYPT_INTEGER_BLOB { cbData: bytes.len().try_into().ok()?, pbData: bytes.as_ptr() as *mut u8 };
    let mut to = CRYPT_INTEGER_BLOB::default();
    how(&from, &mut to).ok()?;
    unsafe {
        let copy = std::slice::from_raw_parts(to.pbData, to.cbData as usize).to_vec();
        LocalFree(Some(HLOCAL(to.pbData.cast())));
        Some(copy)
    }
}
/// Bytes nobody can guess.
pub fn random<const N: usize>() -> [u8; N] {
    let mut bytes = [0; N];
    let done = unsafe { BCryptGenRandom(None, &mut bytes, BCRYPT_USE_SYSTEM_PREFERRED_RNG) };
    assert!(done.is_ok(), "no random numbers");
    bytes
}
/// `1b4e28ba-2fa1-4d2e-883f-0016d3cca427`, never twice.
pub fn new_id() -> String {
    let mut bytes = random::<16>();
    bytes[6] = bytes[6] & 0x0f | 0x40;
    bytes[8] = bytes[8] & 0x3f | 0x80;
    let hex: String = bytes.iter().map(|byte| format!("{byte:02x}")).collect();
    [&hex[..8], &hex[8..12], &hex[12..16], &hex[16..20], &hex[20..]].join("-")
}

pub struct Store {
    folder: PathBuf,
    vault: Box<dyn Vault>,
}
impl Store {
    pub fn new(folder: PathBuf, vault: Box<dyn Vault>) -> Store {
        Store { folder, vault }
    }
    pub fn seal(&self, secret: &Secret) -> Result<Sealed, Fault> {
        let sealed = self.vault.seal(secret.0.as_bytes()).ok_or(Fault::Storage)?;
        Ok(Sealed(BASE64.encode(sealed)))
    }
    /// Nothing for a value that is missing, damaged or another user's.
    pub fn open(&self, sealed: &Value) -> Option<Secret> {
        let bytes = self.vault.open(&BASE64.decode(sealed.as_str()?).ok()?)?;
        String::from_utf8(bytes).ok().map(Secret)
    }
    pub fn read(&self, file: &str) -> Option<Value> {
        self.look(file).ok().flatten()
    }
    /// The same for who writes over it next: a file that is there but not to be read now is an
    /// error, not a missing one.
    pub fn look(&self, file: &str) -> Result<Option<Value>, Fault> {
        match fs::read(self.folder.join(file)) {
            Ok(body) => Ok(serde_json::from_slice(&body).ok()),
            Err(error) if error.kind() == ErrorKind::NotFound => Ok(None),
            Err(_) => Err(Fault::Storage),
        }
    }
    pub fn write(&self, file: &str, value: &impl Serialize) -> Result<(), Fault> {
        self.put(file, &serde_json::to_vec(value).map_err(|_| Fault::Storage)?)
    }
    /// The same for what is not JSON.
    pub fn put(&self, file: &str, body: &[u8]) -> Result<(), Fault> {
        let (to, draft) = (self.folder.join(file), self.folder.join(format!("{file}.tmp")));
        let folder = to.parent().unwrap_or(&self.folder);
        fs::create_dir_all(folder).and_then(|()| fs::write(&draft, body)).map_err(|_| Fault::Storage)?;
        fs::rename(draft, to).map_err(|_| Fault::Storage)
    }
    pub fn bytes(&self, file: &str) -> Option<Vec<u8>> {
        fs::read(self.folder.join(file)).ok()
    }
    /// For what holds nothing secret; else `clear`.
    pub fn remove(&self, file: &str) -> std::io::Result<()> {
        fs::remove_file(self.folder.join(file))
    }
    /// Nothing of it is left to read, even where the file itself cannot be deleted.
    pub fn clear(&self, file: &str) -> Result<(), Fault> {
        if self.folder.join(file).exists() {
            self.write(file, &json!({}))?;
            let _ = fs::remove_file(self.folder.join(file));
        }
        Ok(())
    }
}

#[cfg(test)]
pub mod fake {
    use super::*;
    use std::sync::{
        atomic::{AtomicBool, AtomicUsize, Ordering},
        Arc,
    };

    static COUNT: AtomicUsize = AtomicUsize::new(0);
    /// A folder of its own, gone after the test.
    pub struct Folder(pub PathBuf);
    impl Folder {
        pub fn new() -> Folder {
            let name = format!("dayweave-test-{}-{}", std::process::id(), COUNT.fetch_add(1, Ordering::Relaxed));
            let folder = std::env::temp_dir().join(name);
            fs::create_dir_all(&folder).unwrap();
            Folder(folder)
        }
        pub fn read(&self, file: &str) -> String {
            fs::read_to_string(self.0.join(file)).unwrap_or_default()
        }
        /// Everything that is written in it.
        pub fn all(&self) -> String {
            let files = fs::read_dir(&self.0).unwrap().flatten();
            files.map(|file| fs::read_to_string(file.path()).unwrap_or_default()).collect()
        }
    }
    impl Drop for Folder {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }
    /// Turns the bits over; can be out of order.
    #[derive(Clone, Default)]
    pub struct Vault(pub Arc<AtomicBool>);
    impl super::Vault for Vault {
        fn seal(&self, plain: &[u8]) -> Option<Vec<u8>> {
            (!self.0.load(Ordering::Relaxed)).then(|| plain.iter().map(|byte| !byte).collect())
        }
        fn open(&self, sealed: &[u8]) -> Option<Vec<u8>> {
            self.seal(sealed)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::{fake::Folder, *};

    #[test]
    fn a_file_is_replaced_whole_and_a_failed_write_keeps_the_old_one() {
        let folder = Folder::new();
        let store = Store::new(folder.0.clone(), Box::new(Windows));
        assert_eq!(store.read("a.json"), None);
        store.write("a.json", &json!({ "n": 1 })).unwrap();
        store.write("a.json", &json!({ "n": 2 })).unwrap();
        assert_eq!(folder.read("a.json"), r#"{"n":2}"#);
        assert!(!folder.0.join("a.json.tmp").exists());
        // The draft cannot be written.
        fs::create_dir(folder.0.join("a.json.tmp")).unwrap();
        assert_eq!(store.write("a.json", &json!({ "n": 3 })), Err(Fault::Storage));
        assert_eq!(folder.read("a.json"), r#"{"n":2}"#);
        fs::write(folder.0.join("b.json"), "{ half").unwrap();
        assert_eq!(store.read("b.json"), None);
    }
    #[test]
    fn a_secret_is_not_to_be_read_in_its_file_and_opens_again() {
        let folder = Folder::new();
        let store = Store::new(folder.0.clone(), Box::new(Windows));
        let secret = Secret::new("https://example.com/private-字/basic.ics");
        store.write("a.json", &json!({ "address": store.seal(&secret).unwrap() })).unwrap();
        assert!(!folder.read("a.json").contains("private"));
        let file = store.read("a.json").unwrap();
        assert_eq!(store.open(&file["address"]).unwrap().open(), secret.open());
        for bad in [json!(null), json!(""), json!("AAAA"), json!("no base64!"), json!(5)] {
            assert!(store.open(&bad).is_none());
        }
        store.clear("a.json").unwrap();
        assert!(!folder.0.join("a.json").exists());
    }
    #[test]
    fn identifiers_look_like_the_old_ones() {
        let id = new_id();
        assert_eq!((id.len(), id.as_bytes()[14]), (36, b'4'));
        assert_ne!(id, new_id());
    }
}
