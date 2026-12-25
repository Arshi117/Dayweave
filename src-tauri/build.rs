use std::{env, fs, path::Path};

/// The names of all messages come from the page's own list, so there is only one.
fn names() -> String {
    let list = "../src/shared/shell-ipc.ts";
    println!("cargo:rerun-if-changed={list}");
    let text = fs::read_to_string(list).expect("src/shared/shell-ipc.ts");
    let mut code = String::new();
    for (module, start) in [("ask", "ShellAsk = {"), ("event", "ShellEvent = {")] {
        let from = text.find(start).expect(start) + start.len();
        let block = &text[from..from + text[from..].find('}').expect("the end of the list")];
        code += &format!("pub mod {module} {{\n");
        for line in block.lines().filter(|line| line.contains(':')) {
            let (name, value) = line.trim().trim_end_matches(',').split_once(':').unwrap();
            let name = name.chars().fold(String::new(), |all, letter| match letter {
                'A'..='Z' => format!("{all}_{letter}"),
                _ => format!("{all}{}", letter.to_ascii_uppercase()),
            });
            let value = value.trim().trim_matches('\'');
            code += &format!("    pub const {name}: &str = {value:?};\n");
        }
        code += "}\n";
    }
    code
}

fn main() {
    let out = env::var("OUT_DIR").unwrap();
    fs::write(Path::new(&out).join("names.rs"), names()).unwrap();
    tauri_build::try_build(
        tauri_build::Attributes::new()
            .app_manifest(tauri_build::AppManifest::new().commands(&["page"])),
    )
    .unwrap();
}
