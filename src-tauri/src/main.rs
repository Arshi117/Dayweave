#![windows_subsystem = "windows"]
//! Dayweave on Windows (ADR 0008): today's page in one clear window over glass of our own.
//! Its calendars and tasks come from `sources`; its windows are `shell`.

mod ipc;
mod log;
mod shell;
mod sources;

use shell::win::{around, reader};
use sources::{Clients, Sources, Store, WindowsVault};
use std::fs;
use tauri::{App, Emitter, Manager};

fn start(app: &mut App) -> Result<(), Box<dyn std::error::Error>> {
    let folder = app.path().app_data_dir()?;
    log::start(&folder);
    log::info("app.start", &[]);
    // Beside the app itself, put there by the build (scripts/tauri-clients.mjs).
    let clients = std::env::current_exe().ok().map(|own| own.with_file_name("desktop-clients.json"));
    let clients = clients.and_then(|file| fs::read(file).ok()).unwrap_or_default();
    let page = app.handle().clone();
    let tell = move |channel: &'static str, state| drop(page.emit_to(shell::MAIN, channel, state));
    app.manage(Store::new(folder.clone(), Box::new(WindowsVault)));
    app.manage(Sources::start(folder, Clients::read(&clients), tell));
    shell::start(app)
}
fn main() {
    if std::env::args().nth(1).as_deref() == Some(reader::ARGUMENT) {
        return reader::run();
    }
    if !around::only_one() {
        return;
    }
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![ipc::page, ipc::sources])
        .setup(start)
        .run(tauri::generate_context!())
        .expect("the app could not start");
}
