//! What the user added in the Electron app, brought into this one (ADR 0008, step 4). Accounts
//! are connected again; what was chosen in them comes along.
//!
//! What always holds:
//! 1. The old folder is only read. The Electron app goes on as if nothing had happened.
//! 2. It happens once: here `carried-over.v1.json` is written last, in the page's storage its own
//!    mark is written together with what came (src/shared/carry-over.ts). After a crash it is done
//!    again, and nothing is doubled.
//! 3. What is already in this app stays as it is; the old things are added to it.
//! 4. A secret goes from one seal into the other (`Store::seal`), never into a plain file.
//! 5. What cannot be read right now ends it without the mark, for another try at the next start.
//!    What is damaged for good is counted in the log and does not hold up the rest.

mod leveldb;

use crate::sources::{Fault, Secret, Store, Vault};
use base64::{engine::general_purpose::STANDARD as BASE64, Engine};
use leveldb::Broken;
use serde_json::{json, Map, Value};
use std::{fs, io::ErrorKind, path::PathBuf, thread, time::Duration};
use windows::Win32::Security::Cryptography::{
    BCryptDecrypt, BCryptDestroyKey, BCryptGenerateSymmetricKey, BCRYPT_AES_GCM_ALG_HANDLE,
    BCRYPT_AUTHENTICATED_CIPHER_MODE_INFO, BCRYPT_AUTHENTICATED_CIPHER_MODE_INFO_VERSION, BCRYPT_FLAGS, BCRYPT_KEY_HANDLE,
};

const MARK: &str = "carried-over.v1.json";
const LINKS: &str = "calendar-links.json";

/// The folder of the Electron app.
pub struct Old {
    folder: PathBuf,
    vault: Box<dyn Vault>,
}
#[derive(Debug, Default, PartialEq)]
pub struct Carried {
    pub links: usize,
    /// Damaged there, so it could not come along.
    pub left: usize,
}

impl Old {
    pub fn new(folder: PathBuf, vault: Box<dyn Vault>) -> Old {
        Old { folder, vault }
    }
    fn file(&self, name: &str) -> Result<Option<Vec<u8>>, Fault> {
        match fs::read(self.folder.join(name)) {
            Ok(bytes) => Ok(Some(bytes)),
            Err(error) if error.kind() == ErrorKind::NotFound => Ok(None),
            Err(_) => Err(Fault::Storage),
        }
    }
    /// `Some(Null)` for a damaged one.
    fn json(&self, name: &str) -> Result<Option<Value>, Fault> {
        Ok(self.file(name)?.map(|bytes| serde_json::from_slice(&bytes).unwrap_or_default()))
    }

    /// Links and files with their content, and which calendars and lists were chosen. `None`:
    /// there is no old app, or it was done before.
    pub fn carry(&self, to: &Store, now: i64) -> Result<Option<Carried>, Fault> {
        if !self.folder.is_dir() || to.look(MARK)?.is_some() {
            return Ok(None);
        }
        let key = self.key()?;
        let mut done = Carried::default();
        for file in ["calendar-subscription.json", "ticktick-subscription.json"] {
            let is_there = to.look(file)?.is_some_and(|own| own["address"].is_string());
            if let (false, Some(old)) = (is_there, self.json(file)?.filter(|old| *old != json!({}))) {
                match self.sealed_anew(&old, "address", &key, to)? {
                    Some((new, _)) => {
                        to.write(file, &new)?;
                        done.links += 1;
                    }
                    None => done.left += 1,
                }
            }
        }
        self.links(to, &key, &mut done)?;
        for (file, list) in [("google-calendar-cache.json", "calendars"), ("microsoft-tasks.json", "lists")] {
            if let (None, Some(old)) = (to.look(file)?, self.json(file)?) {
                if old[list].is_array() {
                    to.write(file, &json!({ list: old[list] }))?;
                }
            }
        }
        to.write(MARK, &json!({ "at": now, "links": done.links, "left": done.left }))?;
        Ok(Some(done))
    }
    /// Each with its file first and the list last, as the app itself adds them.
    fn links(&self, to: &Store, key: &Option<Vec<u8>>, done: &mut Carried) -> Result<(), Fault> {
        let list = |value: Option<Value>| match value.map(|mut value| value["sources"].take()) {
            Some(Value::Array(all)) => all,
            _ => vec![],
        };
        let own = list(to.look(LINKS)?);
        let field = |item: &Value| if item["kind"] == "file" { "encrypted" } else { "address" };
        let file = |item: &Value| item["id"].as_str().filter(|id| crate::sources::good_id(id)).map(|id| format!("{id}.json"));
        let known: Vec<Secret> = own
            .iter()
            .filter_map(|item| to.open(&to.read(&file(item)?)?[field(item)]))
            .collect();
        let mut all = vec![];
        for item in list(self.json(LINKS)?) {
            let Some(name) = file(&item) else {
                done.left += 1;
                continue;
            };
            if own.iter().any(|own| own["id"] == item["id"]) {
                continue;
            }
            let old = self.json(&name)?.unwrap_or_default();
            match self.sealed_anew(&old, field(&item), key, to)? {
                // Added here a second time already.
                Some((_, secret)) if known.contains(&secret) => continue,
                Some((new, _)) => {
                    to.write(&name, &new)?;
                    done.links += 1;
                }
                // It stays in the list, as it did in the old app, to be replaced or removed.
                None => done.left += 1,
            }
            all.push(item);
        }
        if !all.is_empty() {
            all.extend(own);
            to.write(LINKS, &json!({ "sources": all }))?;
        }
        Ok(())
    }
    /// The same file, with its one secret under this app's seal.
    fn sealed_anew(
        &self,
        old: &Value,
        field: &str,
        key: &Option<Vec<u8>>,
        to: &Store,
    ) -> Result<Option<(Value, Secret)>, Fault> {
        let Some(secret) = old[field].as_str().and_then(|sealed| self.open(sealed, key)) else { return Ok(None) };
        let mut new = old.clone();
        new[field] = json!(to.seal(&secret)?);
        Ok(Some((new, secret)))
    }

    /// Chromium's key for this folder, itself sealed by Windows.
    fn key(&self) -> Result<Option<Vec<u8>>, Fault> {
        let state = self.json("Local State")?.unwrap_or_default();
        let sealed = state["os_crypt"]["encrypted_key"].as_str().and_then(|key| BASE64.decode(key).ok());
        Ok(sealed.and_then(|key| self.vault.open(key.strip_prefix(b"DPAPI")?)).filter(|key| key.len() == 32))
    }
    /// What Electron's `safeStorage` had closed.
    fn open(&self, sealed: &str, key: &Option<Vec<u8>>) -> Option<Secret> {
        let bytes = BASE64.decode(sealed).ok()?;
        let plain = match bytes.strip_prefix(b"v10") {
            Some(bytes) => {
                let (nonce, rest) = bytes.split_at_checked(12)?;
                let (text, tag) = rest.split_at_checked(rest.len().checked_sub(16)?)?;
                decrypt(key.as_ref()?, nonce, text, tag)?
            }
            None => self.vault.open(&bytes)?,
        };
        String::from_utf8(plain).ok().map(Secret::new).filter(|secret| !secret.is_empty())
    }

    /// What the page and the panel's window kept: `values` as they stood in the page's storage,
    /// `panel` and `strip` the settings of the last versions. `Null` without an old app.
    pub fn page(&self) -> Result<Value, Fault> {
        if !self.folder.is_dir() {
            return Ok(Value::Null);
        }
        let storage = self.folder.join("Local Storage").join("leveldb");
        let mut values = Map::new();
        if storage.join("CURRENT").try_exists().map_err(|_| Fault::Storage)? {
            let mut tries = 0;
            let all = loop {
                match leveldb::read(&storage) {
                    Ok(all) => break all,
                    Err(Broken::Busy) if tries < 5 => thread::sleep(Duration::from_millis(100)),
                    Err(_) => return Err(Fault::Storage),
                }
                tries += 1;
            };
            for (key, value) in all {
                let Some(key) = key.strip_prefix(b"_file://\0").and_then(text) else { continue };
                if key.starts_with("dayweave.") {
                    values.insert(key, text(&value).ok_or(Fault::Storage)?.into());
                }
            }
        }
        let object = |name| Ok(self.json(name)?.filter(Value::is_object));
        Ok(json!({ "values": values, "panel": object("panel-window.v1.json")?, "strip": object("focus-window.json")? }))
    }
}
/// Chromium writes a text in one of two ways and says which in the first byte.
fn text(bytes: &[u8]) -> Option<String> {
    match bytes.split_first()? {
        (1, latin) => Some(latin.iter().map(|byte| char::from(*byte)).collect()),
        (0, wide) if wide.len() % 2 == 0 => {
            let units: Vec<u16> = wide.chunks(2).map(|pair| u16::from_le_bytes([pair[0], pair[1]])).collect();
            Some(String::from_utf16_lossy(&units))
        }
        _ => None,
    }
}
/// AES-256-GCM, by Windows. Nothing if a single bit was changed.
fn decrypt(key: &[u8], nonce: &[u8], text: &[u8], tag: &[u8]) -> Option<Vec<u8>> {
    let mut plain = vec![0; text.len()];
    let how = BCRYPT_AUTHENTICATED_CIPHER_MODE_INFO {
        cbSize: size_of::<BCRYPT_AUTHENTICATED_CIPHER_MODE_INFO>() as u32,
        dwInfoVersion: BCRYPT_AUTHENTICATED_CIPHER_MODE_INFO_VERSION,
        pbNonce: nonce.as_ptr() as *mut u8,
        cbNonce: nonce.len() as u32,
        pbTag: tag.as_ptr() as *mut u8,
        cbTag: tag.len() as u32,
        ..Default::default()
    };
    let (mut handle, mut length) = (BCRYPT_KEY_HANDLE::default(), 0);
    unsafe {
        BCryptGenerateSymmetricKey(BCRYPT_AES_GCM_ALG_HANDLE, &mut handle, None, key, 0).ok().ok()?;
        let how = Some(std::ptr::from_ref(&how).cast());
        let done = BCryptDecrypt(handle, Some(text), how, None, Some(&mut plain), &mut length, BCRYPT_FLAGS(0));
        let _ = BCryptDestroyKey(handle);
        done.ok().ok()?;
    }
    (length as usize == text.len()).then_some(plain)
}

#[cfg(test)]
mod tests;
