use std::{env, fs, path::Path};

/// The names of all messages come from the page's own lists, so there is only one of each.
fn names(list: &str, modules: [(&str, &str); 2]) -> String {
    println!("cargo:rerun-if-changed={list}");
    let text = fs::read_to_string(list).expect(list);
    let mut code = String::new();
    for (module, start) in modules {
        let from = text.find(start).expect(start) + start.len();
        let block = &text[from..from + text[from..].find('}').expect("the end of the list")];
        code += &format!("#[allow(dead_code)]\npub mod {module} {{\n");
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
    let shell = names("../src/shared/shell-ipc.ts", [("ask", "ShellAsk = {"), ("event", "ShellEvent = {")]);
    let sources = names("../src/shared/ipc.ts", [("invoke", "IpcInvoke = {"), ("event", "IpcEvent = {")]);
    fs::write(Path::new(&out).join("names.rs"), shell).unwrap();
    fs::write(Path::new(&out).join("source_names.rs"), sources).unwrap();
    tauri_build::try_build(
        tauri_build::Attributes::new()
            .app_manifest(tauri_build::AppManifest::new().commands(&["page", "sources"])),
    )
    .unwrap();
}
