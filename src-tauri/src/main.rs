#![windows_subsystem = "windows"]
//! Dayweave on Windows (ADR 0008): today's page in one clear window over glass of our own.
//! Until step 3 its data is made up.

mod ipc;
mod shell;
mod sources;

use shell::win::{around, reader};

fn main() {
    if std::env::args().nth(1).as_deref() == Some(reader::ARGUMENT) {
        return reader::run();
    }
    if !around::only_one() {
        return;
    }
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![ipc::page])
        .setup(|app| shell::start(app))
        .run(tauri::generate_context!())
        .expect("the app could not start");
}
