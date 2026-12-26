//! What happened, for the day something goes wrong: JSON lines in `logs/main.log` (ADR 0003).
//! It takes only words that stand in this program and numbers. An address, a token or a title
//! cannot get in, so nothing has to be taken out.

use serde_json::{Map, Value};
use std::{
    fs,
    io::Write,
    path::{Path, PathBuf},
    sync::{Mutex, OnceLock},
    time::{SystemTime, UNIX_EPOCH},
};

const MOST: u64 = 1_000_000;
static FILE: OnceLock<Mutex<PathBuf>> = OnceLock::new();

pub enum Fact {
    Word(&'static str),
    Number(i64),
}
/// From now on into `<folder>/logs/main.log`, and the one before it in `main.log.1`.
pub fn start(folder: &Path) {
    let folder = folder.join("logs");
    let _ = fs::create_dir_all(&folder);
    let _ = FILE.set(Mutex::new(folder.join("main.log")));
    std::panic::set_hook(Box::new(|why| {
        // Only where: the words of a panic can hold anything.
        if let Some(place) = why.location() {
            let file = place.file().rsplit(['/', '\\']).next().unwrap_or_default();
            let mut fields = Map::new();
            fields.insert("file".into(), file.into());
            fields.insert("line".into(), place.line().into());
            write("error", "app.panic", fields);
        }
    }));
}
pub fn info(event: &'static str, facts: &[(&'static str, Fact)]) {
    write("info", event, fields(facts));
}
pub fn warn(event: &'static str, facts: &[(&'static str, Fact)]) {
    write("warn", event, fields(facts));
}
fn fields(facts: &[(&'static str, Fact)]) -> Map<String, Value> {
    let value = |fact: &Fact| match fact {
        Fact::Word(word) => Value::from(*word),
        Fact::Number(number) => Value::from(*number),
    };
    facts.iter().map(|(name, fact)| (name.to_string(), value(fact))).collect()
}
/// The log never stops the app: what cannot be written is not.
fn write(level: &'static str, event: &'static str, mut fields: Map<String, Value>) {
    let Some(file) = FILE.get() else { return };
    let now = SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |time| time.as_millis() as i64);
    fields.insert("time".into(), crate::sources::iso(now).into());
    fields.insert("level".into(), level.into());
    fields.insert("event".into(), event.into());
    let file = file.lock().unwrap_or_else(|broken| broken.into_inner());
    let _ = append(&file, &(Value::Object(fields).to_string() + "\n"), MOST);
}
fn append(file: &Path, line: &str, most: u64) -> std::io::Result<()> {
    if fs::metadata(file).is_ok_and(|about| about.len() >= most) {
        fs::rename(file, file.with_extension("log.1"))?;
    }
    fs::OpenOptions::new().create(true).append(true).open(file)?.write_all(line.as_bytes())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::sources::Folder;

    #[test]
    fn one_file_before_this_one_is_kept() {
        let folder = Folder::new();
        let file = folder.0.join("main.log");
        for line in ["first\n", "second\n", "third\n"] {
            append(&file, line, 10).unwrap();
        }
        assert_eq!(folder.read("main.log.1"), "first\nsecond\n");
        assert_eq!(folder.read("main.log"), "third\n");
    }
    #[test]
    fn facts_are_words_and_numbers() {
        let fields = fields(&[("why", Fact::Word("offline")), ("status", Fact::Number(404))]);
        assert_eq!(Value::Object(fields), serde_json::json!({ "why": "offline", "status": 404 }));
    }
}
