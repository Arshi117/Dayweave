//! Tauri's updater, the only way to the next version (ADR 0009 A-23). Where it looks and whose
//! signature counts stand in `plugins.updater` of tauri.conf.json, inside the app.

use super::{Fault, Offer, Way};
use std::time::Duration;
use tauri::{async_runtime::block_on, plugin::TauriPlugin, AppHandle, Runtime};
use tauri_plugin_updater::{Builder, Config, Error, UpdaterExt};

/// The list of the newest version is one small file, after two redirects.
const LOOK: Duration = Duration::from_secs(30);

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
}
impl<R: Runtime> Way for Plugin<R> {
    fn look(&self) -> Result<Option<Offer>, Fault> {
        let updater = self.0.updater_builder().timeout(LOOK).build().map_err(fault)?;
        let found = block_on(updater.check()).map_err(fault)?;
        Ok(found.map(|update| Offer { version: update.version, list: update.raw_json }))
    }
}
/// What the error says can hold an address, so only its kind goes on.
fn fault(error: Error) -> Fault {
    match error {
        Error::Reqwest(error) if !error.is_decode() => Fault::Unreached,
        _ => Fault::Answer,
    }
}
