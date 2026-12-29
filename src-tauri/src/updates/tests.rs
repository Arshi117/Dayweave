use super::{plugin::Plugin, *};
use serde_json::json;
use std::{
    io::{Read, Write},
    net::TcpListener,
    sync::mpsc::{channel, Receiver},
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

/// Answers when the test says so.
struct Slow(Mutex<Receiver<Result<Option<Offer>, Fault>>>);
impl Way for Slow {
    fn look(&self) -> Result<Option<Offer>, Fault> {
        self.0.lock().unwrap().recv().unwrap()
    }
}
#[test]
fn a_press_shows_that_it_looks_then_what_it_found_and_a_second_one_waits() {
    let (answer, answers) = channel();
    let (told, heard) = channel();
    let told = Mutex::new(told);
    let updates = Updates::new(Slow(Mutex::new(answers)), move |shown| told.lock().unwrap().send(shown).unwrap());
    let next = || heard.recv_timeout(Duration::from_secs(5)).unwrap();
    assert_eq!(serde_json::to_value(updates.shown()).unwrap(), json!({ "auto": true, "now": "unasked" }));
    let offer = Offer { version: "1.1.0".into(), list: Value::Null };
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
    for bad in [json!(null), json!("https://example.com"), json!(1), json!({ "look": true })] {
        assert_eq!(Press::read(&bad), None, "{bad}");
    }
}
