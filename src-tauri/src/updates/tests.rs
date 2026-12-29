use super::{plugin::Plugin, *};
use crate::sources::{Folder, WindowsVault};
use serde_json::json;
use std::{
    io::{Read, Write},
    net::TcpListener,
    sync::mpsc::{channel, Receiver, Sender},
};
use tauri::{
    test::{mock_builder, mock_context, noop_assets, MockRuntime},
    App,
};

/// The real updater in an app without windows, version 1.0.0, that looks at `place`.
fn app(place: &str, key: &str) -> App<MockRuntime> {
    let mut context = mock_context(noop_assets());
    context.package_info_mut().version = "1.0.0".parse().unwrap();
    // As in tauri.conf.json, but for the address on this computer.
    let mut own: Value = serde_json::from_str::<Value>(include_str!("../../tauri.conf.json")).unwrap()["plugins"]["updater"].take();
    own["pubkey"] = key.into();
    own["endpoints"] = json!([place]);
    own["dangerousInsecureTransportProtocol"] = true.into();
    context.config_mut().plugins.0.insert("updater".into(), own);
    mock_builder().plugin(plugin::plugin()).build(context).unwrap()
}
/// Gives every caller the same answer.
fn serve(status: &'static str, body: Vec<u8>) -> String {
    let server = TcpListener::bind("127.0.0.1:0").unwrap();
    let place = format!("http://{}", server.local_addr().unwrap());
    thread::spawn(move || {
        for line in server.incoming() {
            let mut line = line.unwrap();
            let _ = line.read(&mut [0; 4096]);
            let head = format!("HTTP/1.1 {status}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n", body.len());
            let _ = line.write_all(&[head.as_bytes(), &body].concat());
        }
    });
    place
}
fn list(version: &str) -> Value {
    json!({ "version": version, "platforms": { "windows-x86_64": { "url": "https://example.com/setup.exe", "signature": "x" } } })
}
fn look(place: &str) -> Result<Option<String>, Fault> {
    let app = app(place, "a key");
    Plugin::new(app.handle()).unwrap().look().map(|offer| offer.map(|offer| offer.version))
}

#[test]
fn only_a_newer_version_is_an_offer() {
    for (version, offer) in [("1.0.1", true), ("1.0.0", false), ("0.9.9", false), ("1.0.0-beta", false)] {
        let place = serve("200 OK", list(version).to_string().into());
        assert_eq!(look(&place), Ok(offer.then(|| version.to_string())), "{version}");
    }
}
#[test]
fn a_wrong_answer_and_no_answer_are_told_apart() {
    assert_eq!(look(&serve("404 Not Found", vec![])), Err(Fault::Answer));
    assert_eq!(look(&serve("200 OK", b"<html>".to_vec())), Err(Fault::Answer));
    assert_eq!(look(&serve("200 OK", b"{}".to_vec())), Err(Fault::Answer));
    assert_eq!(look("http://127.0.0.1:1"), Err(Fault::Unreached));
}
#[test]
fn without_a_public_key_the_app_does_not_speak_of_updates() {
    assert!(Plugin::new(app("http://127.0.0.1:1", "").handle()).is_none());
}
#[test]
fn the_app_looks_at_github_and_wants_the_version_to_be_signed() {
    let own: Value = serde_json::from_str(include_str!("../../tauri.conf.json")).unwrap();
    let own = &own["plugins"]["updater"];
    assert_eq!(own["endpoints"], json!(["https://github.com/Arshi117/Dayweave/releases/latest/download/latest.json"]));
    assert_eq!(own["requireSignedVersion"], json!(true));
    assert!(own.get("dangerousInsecureTransportProtocol").is_none());
}

// ---- files ----
const NEW: &[u8] = include_bytes!("../../tests/updates/new.txt");
const OLD: &[u8] = include_bytes!("../../tests/updates/old.txt");
/// The public key, or the signature of this name (tests/updates/signatures.json).
fn signed(name: &str) -> String {
    let all: Value = serde_json::from_str(include_str!("../../tests/updates/signatures.json")).unwrap();
    all[name].as_str().unwrap().into()
}
fn offer(version: &str, file: &str, signature: &str) -> Offer {
    let list = json!({ "version": version, "platforms": { "windows-x86_64": { "url": file, "signature": signature } } });
    Offer { version: version.into(), list }
}
/// Loads the file as the app does, and says what came and how far it told that it was.
fn load(offer: &Offer) -> (Result<Vec<u8>, Fault>, Vec<u8>) {
    let app = app("http://127.0.0.1:1", &signed("key"));
    let mut steps = vec![];
    let file = Plugin::new(app.handle()).unwrap().load(offer, &mut |percent| steps.push(percent));
    (file, steps)
}
#[test]
fn the_owners_file_for_this_version_is_taken() {
    let (file, steps) = load(&offer("1.1.0", &serve("200 OK", NEW.into()), &signed("new")));
    assert_eq!(file.as_deref(), Ok(NEW));
    assert_eq!(steps.last(), Some(&100));
}
#[test]
fn every_other_file_is_refused() {
    let new = serve("200 OK", NEW.into());
    let old = serve("200 OK", OLD.into());
    let damaged = serve("200 OK", [&NEW[..NEW.len() - 1], b"!"].concat());
    for (what, offer) in [
        ("unsigned", offer("1.1.0", &new, "")),
        ("signed with another key", offer("1.1.0", &new, &signed("otherKey"))),
        ("damaged", offer("1.1.0", &damaged, &signed("new"))),
        ("another file than the signed one", offer("1.1.0", &old, &signed("new"))),
        ("older", offer("0.9.0", &old, &signed("old"))),
        ("older, said to be newer", offer("1.2.0", &old, &signed("old"))),
        ("signed for no version", offer("1.1.0", &new, &signed("withoutVersion"))),
        ("another version in the list than offered", Offer { version: "1.3.0".into(), ..offer("1.1.0", &new, &signed("new")) }),
    ] {
        assert_eq!(load(&offer).0, Err(Fault::Refused), "{what}");
    }
}
#[test]
fn a_file_that_changed_since_is_not_started() {
    let app = app("http://127.0.0.1:1", &signed("key"));
    let way = Plugin::new(app.handle()).unwrap();
    // With the right file this would start it and end the tests.
    assert_eq!(way.install(&offer("1.1.0", "http://127.0.0.1:1", &signed("new")), OLD, true), Fault::Refused);
    assert_eq!(way.install(&offer("1.2.0", "http://127.0.0.1:1", &signed("new")), NEW, true), Fault::Refused);
}
#[test]
fn a_file_that_does_not_come_is_not_a_refused_one() {
    let cut = TcpListener::bind("127.0.0.1:0").unwrap();
    let place = format!("http://{}", cut.local_addr().unwrap());
    thread::spawn(move || {
        let (mut line, _) = cut.accept().unwrap();
        let _ = line.read(&mut [0; 4096]);
        let _ = line.write_all(b"HTTP/1.1 200 OK\r\nContent-Length: 5000\r\n\r\nhalf of it");
    });
    for (place, fault) in [
        (place, Fault::Unreached),
        ("http://127.0.0.1:1".into(), Fault::Unreached),
        (serve("404 Not Found", vec![]), Fault::Answer),
    ] {
        assert_eq!(load(&offer("1.1.0", &place, &signed("new"))).0, Err(fault));
    }
}

#[test]
fn a_kept_file_is_checked_again_before_it_is_used() {
    let app = app("http://127.0.0.1:1", &signed("key"));
    let way = Plugin::new(app.handle()).unwrap();
    let good = |version, file, signature: &str| way.good(&offer(version, "http://127.0.0.1:1", &signed(signature)), file);
    assert!(good("1.1.0", NEW, "new"));
    assert!(!good("1.1.0", OLD, "new"), "changed on the disk");
    assert!(!good("1.2.0", NEW, "new"), "another version");
    assert!(!good("0.9.0", OLD, "old"), "older than the app");
}

// ---- what is done, and what the page is told ----
type Looked = Result<Option<Offer>, Fault>;
type Loaded = Result<Vec<u8>, Fault>;
/// Writes down what it was asked for. It waits for its answers where the test wants that, and never ends the app.
struct Fake {
    answers: Mutex<Answers>,
    done: Arc<Mutex<Vec<String>>>,
}
enum Answers {
    Slow(Receiver<Looked>, Receiver<Loaded>),
    Same(Looked, Loaded),
}
impl Fake {
    fn did(&self, what: String) {
        self.done.lock().unwrap().push(what);
    }
}
impl Way for Fake {
    fn look(&self) -> Looked {
        self.did("look".into());
        match &*self.answers.lock().unwrap() {
            Answers::Slow(looks, _) => looks.recv().unwrap(),
            Answers::Same(looked, _) => looked.clone(),
        }
    }
    fn load(&self, offer: &Offer, step: &mut dyn FnMut(u8)) -> Loaded {
        self.did(format!("load {}", offer.version));
        [0, 40, 40, 100].into_iter().for_each(step);
        match &*self.answers.lock().unwrap() {
            Answers::Slow(_, loads) => loads.recv().unwrap(),
            Answers::Same(_, loaded) => loaded.clone(),
        }
    }
    /// The app is 1.0.0 here, and a damaged file is an empty one.
    fn good(&self, offer: &Offer, file: &[u8]) -> bool {
        offer.version != "1.0.0" && !file.is_empty()
    }
    fn install(&self, offer: &Offer, file: &[u8], again: bool) -> Fault {
        self.did(format!("install {} {file:?} {}", offer.version, if again { "and open" } else { "and stay closed" }));
        Fault::Refused
    }
}
struct Made {
    updates: Arc<Updates>,
    heard: Receiver<Shown>,
    done: Arc<Mutex<Vec<String>>>,
    clock: Arc<Mutex<i64>>,
}
const START: i64 = 1_800_000_000_000;
const HOUR: i64 = 60 * MINUTE;
impl Made {
    /// The app started with what is in the folder.
    fn new(folder: &Folder, answers: Answers) -> Made {
        let (told, heard) = channel();
        let told = Mutex::new(told);
        let (done, clock) = (Arc::<Mutex<Vec<String>>>::default(), Arc::new(Mutex::new(START)));
        let way = Fake { answers: answers.into(), done: done.clone() };
        let store = Store::new(folder.0.clone(), Box::new(WindowsVault));
        let time = clock.clone();
        let updates = Updates::new(way, store, move || *time.lock().unwrap(), move |shown| {
            let _ = told.lock().unwrap().send(shown);
        });
        Made { updates, heard, done, clock }
    }
    fn slow(folder: &Folder) -> (Made, Sender<Looked>, Sender<Loaded>) {
        let ((look, looks), (load, loads)) = (channel(), channel());
        (Made::new(folder, Answers::Slow(looks, loads)), look, load)
    }
    fn next(&self) -> Value {
        serde_json::to_value(self.heard.recv_timeout(Duration::from_secs(5)).unwrap()).unwrap()
    }
    fn done(&self) -> Vec<String> {
        std::mem::take(&mut self.done.lock().unwrap())
    }
    /// The app stays open for so long.
    fn pass(&self, time: i64) {
        for _ in 0..time / (2 * MINUTE) {
            *self.clock.lock().unwrap() += 2 * MINUTE;
            self.updates.tick();
        }
    }
    fn waits(&self, what: impl Fn() -> bool) {
        for _ in 0..500 {
            if what() {
                return;
            }
            thread::sleep(Duration::from_millis(10));
        }
        panic!("it did not come");
    }
}
fn newer() -> Looked {
    Ok(Some(offer("1.1.0", "", "")))
}
const LOADED: [&str; 2] = ["look", "load 1.1.0"];

#[test]
fn an_update_shows_how_far_it_is_and_opens_the_app_again() {
    let folder = Folder::new();
    let (made, look, load) = Made::slow(&folder);
    made.updates.press(Press::Install).unwrap();
    assert!(made.heard.try_recv().is_err(), "nothing was found yet");
    look.send(newer()).unwrap();
    made.updates.press(Press::Look).unwrap();
    assert_eq!((made.next()["now"].take(), made.next()["now"].take()), ("asking".into(), "found".into()));
    assert_eq!(made.done(), ["look"]);
    for (loaded, now, done) in [
        (Err(Fault::Unreached), "failed", vec!["load 1.1.0"]),
        (Err(Fault::Refused), "refused", vec!["load 1.1.0"]),
        (Ok(vec![7]), "refused", vec!["load 1.1.0", "install 1.1.0 [7] and open"]),
    ] {
        for press in [Press::Install, Press::Install, Press::Look] {
            made.updates.press(press).unwrap();
        }
        for percent in [0, 40, 100] {
            assert_eq!(made.next(), json!({ "auto": true, "now": "loading", "percent": percent }));
        }
        load.send(loaded).unwrap();
        assert_eq!(made.next()["now"], now);
        assert_eq!(made.done(), done);
        // 重试.
        look.send(newer()).unwrap();
        made.updates.press(Press::Look).unwrap();
        assert_eq!((made.next()["now"].take(), made.next()["version"].take()), ("asking".into(), "1.1.0".into()));
        made.done();
    }
}
#[test]
fn a_press_shows_that_it_looks_then_what_it_found_and_a_second_one_waits() {
    let folder = Folder::new();
    let (made, answer, _load) = Made::slow(&folder);
    assert_eq!(serde_json::to_value(made.updates.shown()).unwrap(), json!({ "auto": true, "now": "unasked" }));
    for (said, now) in [(Err(Fault::Unreached), "failed"), (Ok(None), "newest"), (newer(), "found")] {
        made.updates.press(Press::Look).unwrap();
        made.updates.press(Press::Look).unwrap();
        assert_eq!(made.next()["now"], "asking");
        answer.send(said).unwrap();
        assert_eq!(made.next()["now"], now);
    }
    assert_eq!(made.updates.shown().version.as_deref(), Some("1.1.0"));
    assert!(made.heard.try_recv().is_err(), "the second presses did nothing");
}
#[test]
fn in_thirty_days_github_answers_thirty_times_at_most() {
    let folder = Folder::new();
    for answer in [Ok(None), Err(Fault::Answer)] {
        let made = Made::new(&folder, Answers::Same(answer, Err(Fault::Answer)));
        *made.clock.lock().unwrap() += 24 * HOUR;
        made.pass(30 * 24 * HOUR);
        let looks = made.done().len();
        assert!((29..=30).contains(&looks), "{looks}");
        let _ = std::fs::remove_file(folder.0.join(SAVED));
    }
}
#[test]
fn a_new_start_is_no_reason_to_ask_again() {
    let folder = Folder::new();
    for looks in [1, 0, 0] {
        let made = Made::new(&folder, Answers::Same(Ok(None), Err(Fault::Answer)));
        made.updates.start();
        made.pass(HOUR);
        assert_eq!(made.done().len(), looks);
    }
}
#[test]
fn a_wrong_clock_does_not_stop_it_for_years() {
    let folder = Folder::new();
    std::fs::write(folder.0.join(SAVED), json!({ "auto": true, "looked": START * 2 }).to_string()).unwrap();
    let made = Made::new(&folder, Answers::Same(Ok(None), Err(Fault::Answer)));
    made.pass(HOUR);
    assert_eq!(made.done(), ["look"]);
}
#[test]
fn switched_off_it_does_nothing_by_itself_and_stays_off() {
    let folder = Folder::new();
    let made = Made::new(&folder, Answers::Same(newer(), Ok(vec![7])));
    made.pass(HOUR);
    assert_eq!(made.done(), LOADED);
    made.updates.press(Press::Auto(false)).unwrap();
    made.pass(30 * 24 * HOUR);
    made.updates.leave();
    assert_eq!(made.done(), [""; 0], "what waits is not installed either");
    // The next start.
    let made = Made::new(&folder, Answers::Same(newer(), Ok(vec![7])));
    made.updates.start();
    made.pass(48 * HOUR);
    made.updates.leave();
    assert_eq!(made.done(), [""; 0]);
    let shown = serde_json::to_value(made.updates.shown()).unwrap();
    assert_eq!(shown, json!({ "auto": false, "now": "found", "version": "1.1.0" }));
    // 更新 still works, and needs no network for it.
    made.updates.press(Press::Install).unwrap();
    made.waits(|| made.updates.shown().now == Now::Refused);
    assert_eq!(made.done(), ["install 1.1.0 [7] and open"]);
}
#[test]
fn a_choice_that_cannot_be_kept_is_not_shown_as_made() {
    let folder = Folder::new();
    let made = Made::new(&folder, Answers::Same(Ok(None), Err(Fault::Answer)));
    std::fs::create_dir(folder.0.join(SAVED)).unwrap();
    assert!(made.updates.press(Press::Auto(false)).is_err());
    assert!(made.updates.shown().auto);
}
#[test]
fn what_was_loaded_quietly_is_installed_when_the_app_is_left_and_only_once() {
    let folder = Folder::new();
    let made = Made::new(&folder, Answers::Same(newer(), Ok(vec![7])));
    made.updates.leave();
    assert_eq!(made.done(), [""; 0], "nothing waits yet");
    made.pass(HOUR);
    assert_eq!(made.done(), LOADED);
    assert_eq!(made.updates.shown().now, Now::Found, "the button is there, and no percent was");
    made.updates.leave();
    assert_eq!(made.done(), ["install 1.1.0 [7] and stay closed"]);
    // It did not work: the old version starts, and it does not go round for ever.
    let made = Made::new(&folder, Answers::Same(newer(), Ok(vec![7])));
    made.updates.start();
    made.pass(48 * HOUR);
    made.updates.leave();
    assert!(made.done().iter().all(|done| done == "look"));
    assert_eq!(made.updates.shown().now, Now::Found);
}
#[test]
fn after_a_shutdown_it_is_installed_at_the_next_start_which_opens_the_app() {
    let folder = Folder::new();
    let made = Made::new(&folder, Answers::Same(newer(), Ok(vec![7])));
    made.pass(HOUR);
    let made = Made::new(&folder, Answers::Same(newer(), Ok(vec![7])));
    made.updates.start();
    assert_eq!(made.done(), ["install 1.1.0 [7] and open"]);
}
#[test]
fn a_file_that_is_no_longer_good_is_thrown_away_and_not_started() {
    let folder = Folder::new();
    for (version, file) in [("1.0.0", &[7][..]), ("1.1.0", &[][..])] {
        let store = Store::new(folder.0.clone(), Box::new(WindowsVault));
        store.put(FILE, file).unwrap();
        store.write(KEPT, &offer(version, "", "")).unwrap();
        let made = Made::new(&folder, Answers::Same(Ok(None), Err(Fault::Answer)));
        made.updates.start();
        made.updates.leave();
        assert_eq!((made.done(), made.updates.shown().now), (vec![], Now::Unasked));
        assert!(!folder.0.join(FILE).exists() && !folder.0.join(KEPT).exists());
    }
}
#[test]
fn a_version_that_was_taken_back_is_not_installed() {
    let folder = Folder::new();
    let (made, look, load) = Made::slow(&folder);
    (look.send(newer()).unwrap(), load.send(Ok(vec![7])).unwrap());
    made.pass(HOUR);
    look.send(Ok(None)).unwrap();
    made.pass(24 * HOUR);
    made.done();
    made.updates.leave();
    assert_eq!((made.done(), made.updates.shown().now), (vec![], Now::Newest));
}
#[test]
fn what_goes_wrong_quietly_is_not_shown_and_is_tried_again_after_an_hour() {
    let folder = Folder::new();
    let made = Made::new(&folder, Answers::Same(Err(Fault::Unreached), Err(Fault::Unreached)));
    made.pass(5 * HOUR);
    assert_eq!(made.done().len(), 5);
    assert!(made.heard.try_recv().is_err());
    // The file does not come: the list is not asked for again.
    let made = Made::new(&folder, Answers::Same(newer(), Err(Fault::Unreached)));
    made.pass(3 * HOUR);
    assert_eq!(made.done(), ["look", "load 1.1.0", "load 1.1.0", "load 1.1.0"]);
    assert_eq!(made.updates.shown().now, Now::Found);
}
#[test]
fn a_refused_file_is_not_loaded_again_the_same_day() {
    let folder = Folder::new();
    let made = Made::new(&folder, Answers::Same(newer(), Err(Fault::Refused)));
    made.pass(20 * HOUR);
    made.updates.leave();
    assert_eq!(made.done(), LOADED);
}
#[test]
fn a_press_while_it_loads_quietly_shows_that_and_installs() {
    let folder = Folder::new();
    let (made, look, load) = Made::slow(&folder);
    look.send(newer()).unwrap();
    made.updates.tick();
    assert_eq!(made.next()["now"], "found");
    let own = made.updates.clone();
    let quiet = thread::spawn(move || own.tick());
    made.waits(|| made.done.lock().unwrap().len() == 2);
    made.updates.press(Press::Install).unwrap();
    assert_eq!(made.next()["now"], "loading");
    load.send(Ok(vec![7])).unwrap();
    quiet.join().unwrap();
    assert_eq!(made.done(), ["look", "load 1.1.0", "install 1.1.0 [7] and open"]);
}
#[test]
fn the_page_can_only_press() {
    for (word, press) in [
        ("look", Press::Look),
        ("install", Press::Install),
        ("on", Press::Auto(true)),
        ("off", Press::Auto(false)),
    ] {
        assert_eq!(Press::read(&json!(word)), Some(press));
    }
    for bad in [json!(null), json!("https://example.com"), json!(1), json!(true), json!({ "look": true })] {
        assert_eq!(Press::read(&bad), None, "{bad}");
    }
}
