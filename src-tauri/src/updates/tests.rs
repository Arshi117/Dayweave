use super::{plugin::Plugin, *};
use serde_json::json;
use std::{
    io::{Read, Write},
    net::TcpListener,
    sync::mpsc::{channel, Receiver, Sender},
    time::Duration,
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

// ---- what the page is told ----
type Looked = Result<Option<Offer>, Fault>;
/// Answers when the test says so, and writes down what it was asked for. It never ends the app.
struct Slow {
    looks: Mutex<Receiver<Looked>>,
    loads: Mutex<Receiver<Result<Vec<u8>, Fault>>>,
    done: Arc<Mutex<Vec<String>>>,
}
impl Way for Slow {
    fn look(&self) -> Looked {
        self.looks.lock().unwrap().recv().unwrap()
    }
    fn load(&self, offer: &Offer, step: &mut dyn FnMut(u8)) -> Result<Vec<u8>, Fault> {
        self.done.lock().unwrap().push(format!("load {}", offer.version));
        [0, 40, 40, 100].into_iter().for_each(step);
        self.loads.lock().unwrap().recv().unwrap()
    }
    fn install(&self, offer: &Offer, file: &[u8], again: bool) -> Fault {
        self.done.lock().unwrap().push(format!("install {} {file:?} {again}", offer.version));
        Fault::Refused
    }
}
struct Made {
    updates: Arc<Updates>,
    look: Sender<Looked>,
    load: Sender<Result<Vec<u8>, Fault>>,
    heard: Receiver<Shown>,
    done: Arc<Mutex<Vec<String>>>,
}
impl Made {
    fn new() -> Made {
        let ((look, looks), (load, loads), (told, heard)) = (channel(), channel(), channel());
        let done = Arc::default();
        let (told, way) = (Mutex::new(told), Slow { looks: looks.into(), loads: loads.into(), done: Arc::clone(&done) });
        let updates = Updates::new(way, move |shown| told.lock().unwrap().send(shown).unwrap());
        Made { updates, look, load, heard, done }
    }
    fn next(&self) -> Value {
        serde_json::to_value(self.heard.recv_timeout(Duration::from_secs(5)).unwrap()).unwrap()
    }
    fn done(&self) -> Vec<String> {
        std::mem::take(&mut self.done.lock().unwrap())
    }
}
#[test]
fn an_update_shows_how_far_it_is_and_opens_the_app_again() {
    let made = Made::new();
    made.updates.press(Press::Install);
    assert!(made.heard.try_recv().is_err(), "nothing was found yet");
    made.look.send(Ok(Some(offer("1.1.0", "", "")))).unwrap();
    made.updates.press(Press::Look);
    assert_eq!((made.next()["now"].take(), made.next()["now"].take()), ("asking".into(), "found".into()));
    for (loaded, now, done) in [
        (Err(Fault::Unreached), "failed", vec!["load 1.1.0"]),
        (Err(Fault::Refused), "refused", vec!["load 1.1.0"]),
        (Ok(vec![7]), "refused", vec!["load 1.1.0", "install 1.1.0 [7] true"]),
    ] {
        made.updates.press(Press::Install);
        made.updates.press(Press::Install);
        made.updates.press(Press::Look);
        for percent in [0, 40, 100] {
            assert_eq!(made.next(), json!({ "auto": true, "now": "loading", "percent": percent }));
        }
        made.load.send(loaded).unwrap();
        assert_eq!(made.next()["now"], now);
        assert_eq!(made.done(), done);
        // 重试.
        made.look.send(Ok(Some(offer("1.1.0", "", "")))).unwrap();
        made.updates.press(Press::Look);
        assert_eq!((made.next()["now"].take(), made.next()["version"].take()), ("asking".into(), "1.1.0".into()));
    }
}
#[test]
fn a_press_shows_that_it_looks_then_what_it_found_and_a_second_one_waits() {
    let Made { updates, look: answer, heard, .. } = Made::new();
    let next = || heard.recv_timeout(Duration::from_secs(5)).unwrap();
    assert_eq!(serde_json::to_value(updates.shown()).unwrap(), json!({ "auto": true, "now": "unasked" }));
    let offer = offer("1.1.0", "", "");
    for (said, now) in [(Err(Fault::Unreached), "failed"), (Ok(None), "newest"), (Ok(Some(offer)), "found")] {
        updates.press(Press::Look);
        updates.press(Press::Look);
        assert_eq!(next().now, Now::Asking);
        answer.send(said).unwrap();
        assert_eq!(serde_json::to_value(next()).unwrap()["now"], now);
    }
    assert_eq!(updates.shown().version.as_deref(), Some("1.1.0"));
    assert!(heard.try_recv().is_err(), "the second presses did nothing");
}
#[test]
fn the_page_can_only_press() {
    assert_eq!(Press::read(&json!("look")), Some(Press::Look));
    assert_eq!(Press::read(&json!("install")), Some(Press::Install));
    for bad in [json!(null), json!("https://example.com"), json!(1), json!({ "look": true })] {
        assert_eq!(Press::read(&bad), None, "{bad}");
    }
}
