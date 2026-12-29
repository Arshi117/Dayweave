//! Tauri's updater, the only way to the next version (ADR 0009 A-23). Where it looks and whose
//! signature counts stand in `plugins.updater` of tauri.conf.json, inside the app.

use super::{Fault, Offer, Way};
use std::{sync::mpsc, time::Duration};
use tauri::{async_runtime::block_on, plugin::TauriPlugin, AppHandle, Runtime};
use tauri_plugin_updater::{Builder, Config, Error, Update, UpdaterExt};

/// The list of the newest version is one small file, after two redirects.
const LOOK: Duration = Duration::from_secs(30);
/// The installer is some megabytes.
const LOAD: Duration = Duration::from_secs(15 * 60);

pub fn plugin<R: Runtime>() -> TauriPlugin<R, Config> {
    Builder::new().build()
}

pub struct Plugin<R: Runtime>(AppHandle<R>);
impl<R: Runtime> Plugin<R> {
    /// Nothing without the owner's public key: this copy cannot update itself and does not speak of it.
    pub fn new(app: &AppHandle<R>) -> Option<Plugin<R>> {
        let key = app.config().plugins.0.get("updater")?["pubkey"].as_str()?;
        (!key.is_empty()).then(|| Plugin(app.clone()))
    }
    /// What the list says is not signed. The updater looks again whether it is newer, and takes a
    /// file only if its signature names the same version.
    fn update(&self, offer: &Offer) -> Result<Update, Fault> {
        let updater = self.0.updater_builder().build().map_err(fault)?;
        let update = updater.restore_update(offer.list.clone()).map_err(fault)?.ok_or(Fault::Refused)?;
        (update.version == offer.version).then_some(update).ok_or(Fault::Refused)
    }
}
impl<R: Runtime> Way for Plugin<R> {
    fn look(&self) -> Result<Option<Offer>, Fault> {
        let updater = self.0.updater_builder().timeout(LOOK).build().map_err(fault)?;
        let found = block_on(updater.check()).map_err(fault)?;
        Ok(found.map(|update| Offer { version: update.version, list: update.raw_json }))
    }
    fn load(&self, offer: &Offer, step: &mut dyn FnMut(u8)) -> Result<Vec<u8>, Fault> {
        let mut update = self.update(offer)?;
        update.timeout = Some(LOAD);
        let mut there = 0u64;
        let part = |length: usize, whole: Option<u64>| {
            there += length as u64;
            if let Some(whole) = whole.filter(|whole| *whole > 0) {
                step((there * 100 / whole).min(100) as u8);
            }
        };
        block_on(update.download(part, || {})).map_err(|error| match error {
            // Cut off on the way.
            Error::Reqwest(_) => Fault::Unreached,
            other => fault(other),
        })
    }
    fn good(&self, offer: &Offer, file: &[u8]) -> bool {
        self.update(offer).is_ok_and(|update| update.verify(file).is_ok())
    }
    fn install(&self, offer: &Offer, file: &[u8], again: bool) -> Fault {
        let update = match self.update(offer) {
            Ok(update) => update.restart_after_install(again),
            Err(fault) => return fault,
        };
        if let Err(error) = update.verify(file) {
            return fault(error);
        }
        // The icon and the windows belong to the main thread, and go before the installer starts.
        let (failed, answer) = mpsc::channel();
        let file = file.to_vec();
        let asked = self.0.run_on_main_thread(move || {
            let _ = failed.send(update.install(file).is_err());
        });
        // Heard only if the installer did not start: else the app has ended.
        let _ = asked.map(|()| answer.recv());
        Fault::Refused
    }
}
/// What the error says can hold an address, so only its kind goes on.
fn fault(error: Error) -> Fault {
    match error {
        Error::Reqwest(error) if !error.is_decode() => Fault::Unreached,
        Error::Minisign(_)
        | Error::Base64(_)
        | Error::SignatureUtf8(_)
        | Error::MissingSignedVersion
        | Error::SignedVersionMismatch { .. } => Fault::Refused,
        _ => Fault::Answer,
    }
}
