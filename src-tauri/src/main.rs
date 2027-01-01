#![windows_subsystem = "windows"]
//! Dayweave on Windows (ADR 0008): today's page in one clear window over glass of our own.
//! Its calendars and tasks come from `sources`; its windows are `shell`.

mod ipc;
mod language;
mod log;
mod old;
mod shell;
mod sources;
mod updates;

use log::Fact;
use old::{Carried, Old};
use shell::win::{around, reader};
use sources::{Clients, Sources, Store, WindowsVault};
use std::{
    env, fs,
    path::PathBuf,
    sync::{Arc, OnceLock},
    time::{SystemTime, UNIX_EPOCH},
};
use tauri::{App, AppHandle, Emitter, Manager};
use updates::Updates;

/// For the checks: another folder than the user's own, so that they never meet it.
fn named(folder: &str) -> Option<PathBuf> {
    env::var_os(folder).map(PathBuf::from).filter(|folder| folder.is_absolute())
}
/// The owner's Dayweave, with their data. A copy with another identifier is for trying things out
/// (`scripts/trial.mjs`): it runs beside this one and leaves alone what belongs to it.
const IDENTIFIER: &str = "dayweave.windows";
static OTHER: OnceLock<bool> = OnceLock::new();
/// Not the user's own Dayweave with the user's own folder.
fn aside() -> bool {
    *OTHER.get().unwrap_or(&false) || named("DAYWEAVE_PROFILE").is_some()
}
fn now() -> i64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |time| time.as_millis() as i64)
}
fn start(app: &mut App) -> Result<(), Box<dyn std::error::Error>> {
    let apart = named("DAYWEAVE_PROFILE");
    let old = match apart {
        Some(_) => named("DAYWEAVE_OLD_PROFILE"),
        None if aside() => None,
        None => Some(app.path().data_dir()?.join("dayweave-desktop")),
    };
    let folder = apart.clone().map_or_else(|| app.path().app_data_dir(), Ok)?;
    log::start(&folder);
    log::info("app.start", &[]);
    // Beside the app itself, put there by the build (scripts/tauri-clients.mjs).
    let clients = env::current_exe().ok().map(|own| own.with_file_name("desktop-clients.json"));
    let clients = clients.and_then(|file| fs::read(file).ok()).unwrap_or_default();
    let page = app.handle().clone();
    let tell = move |channel: &'static str, state| drop(page.emit_to(shell::MAIN, channel, state));
    let store = Store::new(folder.clone(), Box::new(WindowsVault));
    if let Some(old) = old.map(|folder| Old::new(folder, Box::new(WindowsVault))) {
        // Before the sources look at what there is.
        match old.carry(&store, now()) {
            Ok(None) => {}
            Ok(Some(Carried { links, left })) => {
                let facts = [("links", Fact::Number(links as i64)), ("left", Fact::Number(left as i64))];
                log::info("old.carried", &facts);
            }
            Err(fault) => log::warn("old.carry-failed", &[("why", Fact::Word(fault.name()))]),
        }
        app.manage(old);
    }
    if let Some(way) = updates::plugin::Plugin::new(app.handle()) {
        let page = app.handle().clone();
        let tell = move |shown| drop(page.emit_to(shell::MAIN, ipc::event::UPDATES, shown));
        let updates = Updates::new(way, Store::new(folder.clone(), Box::new(WindowsVault)), now, tell);
        // The checks press for themselves.
        if apart.is_none() {
            updates.start();
            updates.watch();
        }
        app.manage(updates);
    }
    app.manage(store);
    app.manage(Sources::start(folder, Clients::read(&clients), tell));
    shell::start(app, apart)
}
/// 退出, the one way out that installs what waits. Windows shutting down is not this one.
fn leave(app: &AppHandle) {
    if named("DAYWEAVE_PROFILE").is_none() {
        if let Some(updates) = app.try_state::<Arc<Updates>>() {
            updates.leave();
        }
    }
    app.exit(0);
}
fn main() {
    if env::args().nth(1).as_deref() == Some(reader::ARGUMENT) {
        return reader::run();
    }
    let context = tauri::generate_context!();
    let identifier = context.config().identifier.clone();
    let _ = OTHER.set(identifier != IDENTIFIER);
    if !around::only_one(&identifier, aside()) {
        return;
    }
    tauri::Builder::default()
        .plugin(updates::plugin::plugin())
        .invoke_handler(tauri::generate_handler![ipc::page, ipc::sources])
        .setup(start)
        .run(context)
        .expect("the app could not start");
}
