#![windows_subsystem = "windows"]
//! Dayweave on Windows (ADR 0008): today's page in one clear window over glass of our own.
//! Its calendars and tasks come from `sources`; its windows are `shell`.

mod ipc;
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
    time::{SystemTime, UNIX_EPOCH},
};
use tauri::{App, Emitter, Manager};

/// For the checks: another folder than the user's own, so that they never meet it.
fn named(folder: &str) -> Option<PathBuf> {
    env::var_os(folder).map(PathBuf::from).filter(|folder| folder.is_absolute())
}
fn start(app: &mut App) -> Result<(), Box<dyn std::error::Error>> {
    let apart = named("DAYWEAVE_PROFILE");
    let old = match apart {
        Some(_) => named("DAYWEAVE_OLD_PROFILE"),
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
        let now = SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |time| time.as_millis() as i64);
        // Before the sources look at what there is.
        match old.carry(&store, now) {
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
        app.manage(updates::Updates::new(way, tell));
    }
    app.manage(store);
    app.manage(Sources::start(folder, Clients::read(&clients), tell));
    shell::start(app, apart)
}
fn main() {
    if env::args().nth(1).as_deref() == Some(reader::ARGUMENT) {
        return reader::run();
    }
    if !around::only_one(named("DAYWEAVE_PROFILE").is_some()) {
        return;
    }
    tauri::Builder::default()
        .plugin(updates::plugin::plugin())
        .invoke_handler(tauri::generate_handler![ipc::page, ipc::sources])
        .setup(start)
        .run(tauri::generate_context!())
        .expect("the app could not start");
}
