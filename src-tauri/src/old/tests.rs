//! A made-up old app (`tests/golden/old-app.json`): its page's storage was written by Electron.

use super::*;
use crate::sources::{FakeVault, Folder};

const FEED: &str = "link-00000000-0000-4000-8000-000000000001";
const FILE: &str = "link-00000000-0000-4000-8000-000000000002";
const TORN: &str = "link-00000000-0000-4000-8000-000000000003";

struct Bench {
    golden: Value,
    from: Folder,
    to: Folder,
}
impl Bench {
    fn new() -> Bench {
        let golden: Value = serde_json::from_str(include_str!("../../tests/golden/old-app.json")).unwrap();
        let bench = Bench { golden, from: Folder::new(), to: Folder::new() };
        let storage = bench.from.0.join("Local Storage/leveldb");
        fs::create_dir_all(&storage).unwrap();
        for (name, body) in bench.golden["files"].as_object().unwrap() {
            fs::write(storage.join(name), BASE64.decode(body.as_str().unwrap()).unwrap()).unwrap();
        }
        let key = BASE64.decode(bench.golden["key"].as_str().unwrap()).unwrap();
        let sealed = [b"DPAPI".to_vec(), FakeVault::default().seal(&key).unwrap()].concat();
        bench.old("Local State", json!({ "os_crypt": { "encrypted_key": BASE64.encode(sealed) } }));
        let sealed = &bench.golden["sealed"];
        let event = json!({ "id": "subscription:a", "title": "数学", "start": 1, "end": 2, "source": "subscription" });
        bench.old("ticktick-subscription.json", json!({ "address": sealed["ticktick"], "events": [event], "lastSynced": 7 }));
        bench.old("calendar-subscription.json", json!({}));
        bench.old(LINKS, json!({ "sources": [
            { "id": FEED, "provider": "ical", "kind": "feed" },
            { "id": FILE, "provider": "ical", "kind": "file" },
            { "id": TORN, "provider": "ical", "kind": "file" }
        ] }));
        bench.old(&format!("{FEED}.json"), json!({ "address": sealed["feed"], "calendarName": "课表", "events": [event] }));
        bench.old(&format!("{FILE}.json"), json!({ "name": "课表.ics", "importedAt": 9, "encrypted": sealed["file"] }));
        bench.old(&format!("{TORN}.json"), json!({ "name": "坏.ics", "importedAt": 9, "encrypted": "djEwAAAA" }));
        bench.old("google-authorization.json", json!({ "encrypted": sealed["feed"] }));
        bench.old("google-calendar-cache.json", json!({ "calendars": [{ "id": "a", "selected": false }], "events": [event] }));
        bench.old("microsoft-tasks.json", json!({ "lists": [{ "id": "b", "selected": false }], "tasks": [] }));
        bench
    }
    fn old(&self, name: &str, value: Value) {
        fs::write(self.from.0.join(name), value.to_string()).unwrap();
    }
    fn carry(&self) -> Result<Option<Carried>, Fault> {
        self.app().carry(&self.store(), 5)
    }
    fn app(&self) -> Old {
        Old::new(self.from.0.clone(), Box::new(FakeVault::default()))
    }
    fn store(&self) -> Store {
        Store::new(self.to.0.clone(), Box::new(FakeVault::default()))
    }
    fn secret(&self, file: &str, field: &str) -> String {
        let store = self.store();
        store.open(&store.read(file).unwrap()[field]).unwrap().open().into()
    }
    fn listed(&self) -> Vec<String> {
        let list = self.store().read(LINKS).unwrap();
        list["sources"].as_array().unwrap().iter().map(|item| item["id"].as_str().unwrap().into()).collect()
    }
}
/// Every file with what is in it.
fn all(folder: &std::path::Path) -> Vec<(PathBuf, Vec<u8>)> {
    let mut found = vec![];
    for entry in fs::read_dir(folder).unwrap().flatten() {
        if entry.path().is_dir() {
            found.extend(all(&entry.path()));
        } else {
            found.push((entry.path(), fs::read(entry.path()).unwrap()));
        }
    }
    found.sort();
    found
}

#[test]
fn links_and_files_come_along_whole_and_sealed_and_the_old_app_is_not_touched() {
    let bench = Bench::new();
    let before = all(&bench.from.0);
    assert_eq!(bench.carry().unwrap(), Some(Carried { links: 3, left: 1 }));
    bench.app().page().unwrap();
    assert!(before == all(&bench.from.0));

    assert_eq!(bench.secret("ticktick-subscription.json", "address"), "https://ticktick.example/private-5678/a.ics");
    assert_eq!(bench.secret(&format!("{FEED}.json"), "address"), "https://calendar.example/private-1234/feed.ics");
    assert!(bench.secret(&format!("{FILE}.json"), "encrypted").contains("SUMMARY:数学"));
    let feed = bench.store().read(&format!("{FEED}.json")).unwrap();
    assert_eq!((&feed["calendarName"], &feed["events"][0]["title"]), (&json!("课表"), &json!("数学")));
    // The damaged one stays in the list, where it can be replaced.
    assert_eq!(bench.listed(), [FEED, FILE, TORN]);
    let written = bench.to.all();
    assert!(!written.contains("private-") && !written.contains("BEGIN:"), "{written}");
    // What was removed in the old app is not here, and accounts are connected again.
    assert!(bench.store().read("calendar-subscription.json").is_none());
    assert!(bench.store().read("google-authorization.json").is_none());
    let chosen = bench.store().read("google-calendar-cache.json").unwrap();
    assert_eq!(chosen, json!({ "calendars": [{ "id": "a", "selected": false }] }));
}
#[test]
fn it_happens_once() {
    let bench = Bench::new();
    bench.carry().unwrap();
    bench.store().write(LINKS, &json!({ "sources": [] })).unwrap();
    assert_eq!(bench.carry().unwrap(), None);
    assert!(bench.listed().is_empty());
}
#[test]
fn a_crash_anywhere_is_made_good_at_the_next_start() {
    // As many files as are written, one more allowed each time.
    for stop in ["ticktick-subscription.json", &format!("{FEED}.json"), LINKS, "google-calendar-cache.json", MARK] {
        let bench = Bench::new();
        let blocked = bench.to.0.join(format!("{stop}.tmp"));
        fs::create_dir(&blocked).unwrap();
        assert_eq!(bench.carry(), Err(Fault::Storage), "{stop}");
        assert!(bench.store().read(MARK).is_none());
        fs::remove_dir(&blocked).unwrap();
        assert!(bench.carry().unwrap().is_some());
        assert_eq!(bench.listed(), [FEED, FILE, TORN]);
        assert_eq!(bench.secret("ticktick-subscription.json", "address"), "https://ticktick.example/private-5678/a.ics");
    }
}
#[test]
fn what_is_here_already_stays_and_is_not_doubled() {
    let bench = Bench::new();
    let store = bench.store();
    let own = "link-00000000-0000-4000-8000-00000000000a";
    let address = |link: &str| json!({ "address": store.seal(&Secret::new(link)).unwrap() });
    store.write(&format!("{own}.json"), &address("https://calendar.example/private-1234/feed.ics")).unwrap();
    store.write(LINKS, &json!({ "sources": [{ "id": own, "provider": "ical", "kind": "feed" }] })).unwrap();
    store.write("ticktick-subscription.json", &address("https://ticktick.example/new.ics")).unwrap();
    store.write("google-calendar-cache.json", &json!({ "calendars": [] })).unwrap();
    assert_eq!(bench.carry().unwrap(), Some(Carried { links: 1, left: 1 }));
    assert_eq!(bench.listed(), [FILE, TORN, own]);
    assert_eq!(bench.secret("ticktick-subscription.json", "address"), "https://ticktick.example/new.ics");
    assert_eq!(store.read("google-calendar-cache.json").unwrap(), json!({ "calendars": [] }));
}
#[test]
fn a_file_of_this_app_that_cannot_be_read_now_is_not_written_over() {
    // A folder in its place: there, but not to be read.
    for name in ["ticktick-subscription.json", LINKS, "google-calendar-cache.json", MARK] {
        let bench = Bench::new();
        fs::create_dir(bench.to.0.join(name)).unwrap();
        assert_eq!(bench.carry(), Err(Fault::Storage), "{name}");
        assert!(bench.to.0.join(name).is_dir() && !bench.to.0.join(MARK).is_file());
    }
}
#[test]
fn without_an_old_app_nothing_happens() {
    let bench = Bench::new();
    let none = Old::new(bench.from.0.join("none"), Box::new(FakeVault::default()));
    assert_eq!(none.carry(&bench.store(), 5).unwrap(), None);
    assert_eq!(none.page().unwrap(), Value::Null);
    assert!(all(&bench.to.0).is_empty());
}
#[test]
fn without_the_key_the_links_are_counted_and_the_rest_comes() {
    let bench = Bench::new();
    fs::remove_file(bench.from.0.join("Local State")).unwrap();
    assert_eq!(bench.carry().unwrap(), Some(Carried { links: 0, left: 4 }));
    assert_eq!(bench.listed(), [FEED, FILE, TORN]);
}
#[test]
fn a_secret_that_was_changed_is_none() {
    let bench = Bench::new();
    let (app, key) = (bench.app(), BASE64.decode(bench.golden["key"].as_str().unwrap()).ok());
    let sealed = BASE64.decode(bench.golden["sealed"]["feed"].as_str().unwrap()).unwrap();
    assert!(app.open(&BASE64.encode(&sealed), &key).is_some());
    for at in 3..sealed.len() {
        let mut other = sealed.clone();
        other[at] ^= 1;
        assert!(app.open(&BASE64.encode(other), &key).is_none(), "{at}");
    }
    for length in 0..sealed.len() {
        assert!(app.open(&BASE64.encode(&sealed[..length]), &key).is_none(), "{length}");
    }
}
#[test]
fn the_page_gets_its_texts_letter_by_letter() {
    let bench = Bench::new();
    assert_eq!(bench.app().page().unwrap(), json!({ "values": bench.golden["values"], "panel": null, "strip": null }));
    bench.old("focus-window.json", json!({ "calendarWidth": 900 }));
    assert_eq!(bench.app().page().unwrap()["strip"], json!({ "calendarWidth": 900 }));
}
#[test]
fn a_damaged_storage_is_an_error_and_never_a_shorter_answer() {
    let bench = Bench::new();
    let storage = bench.from.0.join("Local Storage/leveldb");
    let whole = bench.app().page().unwrap();
    for (name, step) in [("000003.ldb", 13), ("000004.log", 101), ("MANIFEST-000001", 1), ("CURRENT", 1)] {
        let good = fs::read(storage.join(name)).unwrap();
        // A record that says it is longer than its file looks as if it was cut off, to LevelDB too.
        let (mut lengths, mut next) = (vec![], 0);
        while name.ends_with(".log") && next + 7 <= good.len() {
            lengths.extend([next + 4, next + 5]);
            next += 7 + usize::from(good[next + 4]) + (usize::from(good[next + 5]) << 8);
            if next % 32_768 > 32_761 {
                next = next.next_multiple_of(32_768);
            }
        }
        for at in (0..good.len()).step_by(step).filter(|at| !lengths.contains(at)) {
            let mut bad = good.clone();
            bad[at] ^= 0x10;
            fs::write(storage.join(name), bad).unwrap();
            if let Ok(all) = leveldb::read(&storage) {
                let texts = all.iter().filter(|(key, _)| key.starts_with(b"_file://\0\x01dayweave."));
                let texts: Map<_, _> = texts.map(|(key, value)| (text(&key[8 + 1..]).unwrap(), text(value).unwrap().into())).collect();
                assert_eq!(json!(texts), whole["values"], "{name} {at}");
            }
        }
        fs::write(storage.join(name), good).unwrap();
    }
    fs::remove_file(storage.join("000003.ldb")).unwrap();
    assert_eq!(bench.app().page(), Err(Fault::Storage));
}
