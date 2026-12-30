//! The sources from the outside, as the page has them: what it is told, what is asked of the
//! network, and what is in the files for the next start. Nothing here is real but the folder.

use super::{
    google,
    names::invoke,
    net::{
        fake::{answer, Fake},
        Request, Response,
    },
    store::fake::{Folder, Vault},
    words::Fault,
    zone::{iso, read_iso, Zone, DAY},
    *,
};
use serde_json::json;
use std::{
    io::{Read, Write},
    net::TcpStream,
    sync::{
        atomic::{AtomicBool, AtomicI64, Ordering},
        mpsc, Barrier,
    },
};

type Answer = Result<Response, Fault>;
const LINK: &str = "https://calendar.example/private-1234/feed.ics";

/// One computer: its folder, network, clock and browser stay when the app starts again.
struct Bench {
    folder: Arc<Folder>,
    net: Arc<Fake>,
    clock: Arc<AtomicI64>,
    broken: Vault,
    told: Arc<Mutex<Vec<(&'static str, Value)>>>,
    browser: Arc<Mutex<Option<mpsc::Sender<Url>>>>,
    app: Arc<Sources>,
}
impl Bench {
    fn new() -> Bench {
        let net = Fake::new(|_| Err(Fault::Offline));
        let clock = Arc::new(AtomicI64::new(read_iso("2026-10-22T04:00:00Z").unwrap()));
        let (folder, broken, told, browser) = (Arc::new(Folder::new()), Vault::default(), Arc::default(), Arc::default());
        let app = Bench::start(&folder, &net, &clock, &broken, &told, &browser);
        Bench { folder, net, clock, broken, told, browser, app }
    }
    fn start(
        folder: &Arc<Folder>,
        net: &Arc<Fake>,
        clock: &Arc<AtomicI64>,
        vault: &Vault,
        told: &Arc<Mutex<Vec<(&'static str, Value)>>>,
        browser: &Arc<Mutex<Option<mpsc::Sender<Url>>>>,
    ) -> Arc<Sources> {
        let (clock, told, browser) = (clock.clone(), told.clone(), browser.clone());
        let clients = json!({
            "google": { "clientId": "test.apps.googleusercontent.com", "clientSecret": "app-word" },
            "microsoftClientId": "00000000-0000-4000-8000-000000000000"
        });
        let world = World {
            store: Store::new(folder.0.clone(), Box::new(vault.clone())),
            net: Box::new(net.clone()),
            browser: Box::new(move |page| browser.lock().unwrap().as_ref().is_some_and(|to| to.send(page.clone()).is_ok())),
            file: Box::new(|open| if open { Err(()) } else { Ok(None) }),
            now: Box::new(move || clock.load(Ordering::Relaxed)),
            zone: || Zone::named("Asia/Shanghai").unwrap(),
            page: Box::new(move |channel, state| told.lock().unwrap().push((channel, state))),
            telling: Mutex::default(),
        };
        Sources::new(world, Clients::read(clients.to_string().as_bytes()))
    }
    fn restart(&mut self) {
        let Bench { folder, net, clock, broken, told, browser, .. } = &*self;
        self.app = Bench::start(folder, net, clock, broken, told, browser);
    }
    fn later(&self) {
        self.clock.fetch_add(60_000, Ordering::Relaxed);
    }
    fn ask(&self, channel: &str, value: Value) -> Value {
        self.app.answer(channel, value).unwrap()
    }
    fn state(&self, channel: &str) -> Value {
        self.ask(channel, Value::Null)
    }
    fn file(&self, name: &str) -> Value {
        serde_json::from_str(&self.folder.read(name)).unwrap_or_default()
    }
}

fn titles(state: &Value) -> Vec<String> {
    let items = state["events"].as_array().into_iter().chain(state["tasks"].as_array()).flatten();
    let mut all: Vec<String> = items.map(|item| item["title"].as_str().unwrap().into()).collect();
    all.sort();
    all
}
fn sorted(names: &[&str]) -> Vec<String> {
    let mut names: Vec<String> = names.iter().map(|name| name.to_string()).collect();
    names.sort();
    names
}

// ---- links and files ----

fn feed(names: &[&str]) -> String {
    let event = |name: &&str| {
        format!("BEGIN:VEVENT\r\nUID:{name}\r\nDTSTART:20261023T020000Z\r\nDTEND:20261023T030000Z\r\nSUMMARY:{name}\r\nEND:VEVENT\r\n")
    };
    format!("BEGIN:VCALENDAR\r\n{}END:VCALENDAR", names.iter().map(event).collect::<String>())
}
fn add(bench: &Bench, link: &str) -> Value {
    bench.ask(invoke::LINKS_ADD, json!({ "url": link, "provider": "ical" }))
}
/// One link with two events, added a minute ago.
fn with_link() -> (Bench, String, Value) {
    let bench = Bench::new();
    bench.net.now(|_| answer(200, feed(&["数学", "排练"])));
    let state = add(&bench, LINK);
    assert_eq!(state["error"], "");
    let id = state["addedId"].as_str().unwrap().to_string();
    let shown = state["sources"][0]["snapshot"].clone();
    assert_eq!(titles(&shown), sorted(&["数学", "排练"]));
    bench.later();
    bench.net.asked();
    (bench, id, shown)
}
fn refresh_link(bench: &Bench, id: &str) -> Value {
    bench.ask(invoke::LINKS_REFRESH, json!(id))["sources"][0]["snapshot"].clone()
}

#[test]
fn a_new_download_replaces_the_plan_even_with_nothing() {
    let (bench, id, before) = with_link();
    bench.net.now(|_| answer(200, feed(&["物理"])));
    let state = refresh_link(&bench, &id);
    assert_eq!(titles(&state), ["物理"]);
    assert!(state["lastSynced"].as_i64() > before["lastSynced"].as_i64());
    bench.net.now(|_| answer(200, feed(&[])));
    let state = refresh_link(&bench, &id);
    assert!(titles(&state).is_empty());
    assert_eq!(state["error"], "");
}
#[test]
fn whatever_goes_wrong_the_plan_its_time_and_its_file_stay() {
    let failures: [(&str, fn() -> Answer); 6] = [
        ("没有网络，先显示上次的内容", || Err(Fault::Offline)),
        ("服务器没有回应，先显示上次的内容", || answer(503, "")),
        ("服务器没有回应，先显示上次的内容", || Err(Fault::Slow)),
        ("这是网页，不是日历链接", || answer(200, "<!doctype html><html></html>")),
        ("链接里不是日历，也不是 PDF 课表", || answer(200, feed(&["物理"]).replace("END:VCALENDAR", ""))),
        ("日历里有每分钟重复的日程，读不了", || {
            answer(200, feed(&["物理"]).replace("SUMMARY", "RRULE:FREQ=SECONDLY\r\nSUMMARY"))
        }),
    ];
    for (words, failure) in failures {
        let (mut bench, id, before) = with_link();
        let file = bench.file(&format!("{id}.json"));
        bench.net.now(move |_| failure());
        let state = refresh_link(&bench, &id);
        assert_eq!((titles(&state), &state["lastSynced"]), (sorted(&["数学", "排练"]), &before["lastSynced"]));
        assert_eq!((state["error"].as_str(), &state["refreshing"]), (Some(words), &json!(false)));
        assert_eq!(bench.file(&format!("{id}.json")), file);
        bench.net.now(|_| Err(Fault::Offline));
        bench.restart();
        let state = bench.state(invoke::LINKS_STATE)["sources"][0]["snapshot"].clone();
        assert_eq!((titles(&state), &state["lastSynced"]), (sorted(&["数学", "排练"]), &before["lastSynced"]));
    }
}
#[test]
fn another_week_is_looked_up_without_asking_and_is_no_sync() {
    let (bench, _, before) = with_link();
    let from = read_iso("2026-12-20T16:00:00Z").unwrap();
    let state = bench.ask(invoke::LINKS_RANGE, json!({ "from": from, "to": from + 7 * DAY }));
    let shown = &state["sources"][0]["snapshot"];
    assert_eq!((titles(shown), &shown["lastSynced"]), (sorted(&["数学", "排练"]), &before["lastSynced"]));
    assert_eq!((shown["range"]["from"].as_i64(), shown["error"].as_str()), (Some(from), Some("")));
    assert!(bench.net.asked().is_empty());
}
#[test]
fn a_week_chosen_while_a_link_is_read_counts() {
    let (bench, id, _) = with_link();
    let at = Arc::new(Barrier::new(2));
    let own = at.clone();
    bench.net.now(move |_| {
        own.wait();
        own.wait();
        answer(200, feed(&["物理"]))
    });
    let from = read_iso("2026-12-20T16:00:00Z").unwrap();
    thread::scope(|scope| {
        let reading = scope.spawn(|| refresh_link(&bench, &id));
        at.wait();
        bench.ask(invoke::LINKS_RANGE, json!({ "from": from, "to": from + 7 * DAY }));
        at.wait();
        assert_eq!(reading.join().unwrap()["range"]["from"].as_i64(), Some(from));
    });
}
#[test]
fn a_link_removed_while_it_is_read_does_not_come_back() {
    let (mut bench, id, _) = with_link();
    let at = Arc::new(Barrier::new(2));
    let own = at.clone();
    bench.net.now(move |_| {
        own.wait();
        own.wait();
        answer(200, feed(&["物理"]))
    });
    thread::scope(|scope| {
        let reading = scope.spawn(|| refresh_link(&bench, &id));
        at.wait();
        assert_eq!(bench.ask(invoke::LINKS_REMOVE, json!(id))["sources"], json!([]));
        at.wait();
        reading.join().unwrap();
    });
    assert_eq!(bench.state(invoke::LINKS_STATE)["sources"], json!([]));
    assert_eq!(bench.folder.read(&format!("{id}.json")), "");
    bench.restart();
    assert_eq!(bench.state(invoke::LINKS_STATE), json!({ "sources": [], "error": "" }));
}
#[test]
fn an_address_is_never_told_and_never_readable_in_a_file() {
    let (bench, id, _) = with_link();
    bench.net.now(|_| answer(403, "private-1234"));
    let state = refresh_link(&bench, &id);
    assert_eq!(state["error"], "没有权限读取，请检查账号，或下载文件再导入");
    let told = json!(*bench.told.lock().unwrap()).to_string();
    assert!(told.contains("数学") && !told.contains("private-1234"));
    assert!(!bench.folder.all().contains("private-1234"));
}
#[test]
fn a_link_is_added_once_and_a_failure_leaves_the_others_alone() {
    let (bench, id, _) = with_link();
    let again = add(&bench, "webcal://calendar.example/private-1234/feed.ics");
    assert_eq!((again["addedId"].as_str(), again["sources"].as_array().unwrap().len()), (Some(id.as_str()), 1));
    assert_eq!(bench.net.asked(), [format!("GET {LINK}")]);
    bench.net.now(|request| match request.url.path() {
        "/page" => answer(200, "<html>Login</html>"),
        "/no" => answer(403, ""),
        _ => Err(Fault::NoSuchHost),
    });
    for (link, words) in [
        ("https://school.example/page", "这是网页，不是日历链接"),
        ("https://school.example/no", "没有权限读取，请检查账号，或下载文件再导入"),
        ("https://school.example/x", "找不到这个网站，请检查链接"),
        ("http://school.example/x", "链接不完整，请复制从 https:// 开始的整段"),
    ] {
        let state = add(&bench, link);
        assert_eq!((state["error"].as_str(), state["sources"].as_array().unwrap().len()), (Some(words), 1));
    }
}
#[test]
fn a_pdf_goes_to_the_page_and_nothing_of_it_is_kept() {
    let bench = Bench::new();
    bench.net.now(|_| answer(200, "%PDF-1.7\nfixture"));
    let state = add(&bench, "https://school.example/pdf?key=1");
    assert_eq!((state["pdf"]["name"].as_str(), state["error"].as_str()), (Some("课表.pdf"), Some("")));
    assert_eq!((state["sources"].clone(), bench.folder.all()), (json!([]), String::new()));
}
#[test]
fn ten_links_are_the_most() {
    let bench = Bench::new();
    bench.net.now(|_| answer(200, feed(&["数学"])));
    for number in 0..10 {
        assert_eq!(add(&bench, &format!("https://school.example/{number}"))["error"], "");
    }
    let state = add(&bench, "https://school.example/10");
    assert_eq!((state["error"].as_str(), state["sources"].as_array().unwrap().len()), (Some("最多 10 个，先移除不用的"), 10));
}
#[test]
fn nothing_is_half_added_where_nothing_can_be_locked_up() {
    let bench = Bench::new();
    bench.broken.0.store(true, Ordering::Relaxed);
    bench.net.now(|_| answer(200, feed(&["数学"])));
    let state = add(&bench, LINK);
    assert_eq!((state["error"].as_str(), state["sources"].clone()), (Some("没存上，请再试一次"), json!([])));
    assert_eq!(bench.folder.all(), "");
}

fn preview(bench: &Bench, name: &str, text: &str, instead: Option<&str>) -> Value {
    let mut file = json!({ "name": name, "text": text });
    if let Some(id) = instead {
        file["replaceId"] = json!(id);
    }
    bench.ask(invoke::FILE_PREVIEW, file)
}
#[test]
fn a_look_at_a_file_lists_all_it_holds_once() {
    let bench = Bench::new();
    let names: Vec<String> = (0..80).map(|at| format!("例会 {at}")).collect();
    let many = preview(&bench, "多.ics", &feed(&names.iter().map(String::as_str).collect::<Vec<_>>()), None);
    assert_eq!((&many["eventCount"], many["events"].as_array().unwrap().len()), (&json!(80), 80));

    // A repeat without an end, one time of it moved and one called off, is one line at its first time.
    let event = |lines: &str| format!("BEGIN:VEVENT\r\nUID:a\r\n{lines}\r\nEND:VEVENT\r\n");
    let text = [
        event("RECURRENCE-ID:20200106T020000Z\r\nDTSTART:20191230T020000Z\r\nDURATION:PT1H\r\nSUMMARY:提前"),
        event("DTSTART:20191230T020000Z\r\nDURATION:PT1H\r\nRRULE:FREQ=WEEKLY\r\nSUMMARY:周会"),
        event("RECURRENCE-ID:20200113T020000Z\r\nDTSTART:20200113T020000Z\r\nDURATION:PT1H\r\nSTATUS:CANCELLED\r\nSUMMARY:周会"),
    ];
    let endless = preview(&bench, "周会.ics", &format!("BEGIN:VCALENDAR\r\n{}END:VCALENDAR", text.concat()), None);
    let line = json!([{ "title": "周会", "start": 1_577_671_200_000i64, "allDay": false }]);
    assert_eq!((&endless["error"], &endless["eventCount"], &endless["events"]), (&json!(""), &json!(1), &line));

    // Only to-dos; what is done already is not taken in and not counted.
    let todo = |name: &str, more: &str| format!("BEGIN:VTODO\r\nUID:{name}\r\nSUMMARY:{name}\r\n{more}END:VTODO\r\n");
    let text = format!("BEGIN:VCALENDAR\r\n{}{}END:VCALENDAR", todo("还书", ""), todo("报名", "STATUS:COMPLETED\r\n"));
    let todos = preview(&bench, "待办.ics", &text, None);
    assert_eq!((&todos["eventCount"], &todos["taskCount"], &todos["tasks"]), (&json!(0), &json!(1), &json!(["还书"])));
}
#[test]
fn a_file_is_looked_at_taken_in_replaced_and_removed() {
    let mut bench = Bench::new();
    let seen = preview(&bench, "课表.ics", &feed(&["数学"]), None);
    assert_eq!((seen["error"].as_str(), &seen["eventCount"], titles(&seen)), (Some(""), &json!(1), sorted(&["数学"])));
    // Looking leaves nothing behind, and after cancelling it is over.
    assert_eq!((bench.state(invoke::LINKS_STATE)["sources"].clone(), bench.folder.all()), (json!([]), String::new()));
    bench.state(invoke::FILE_CANCEL);
    assert_eq!(bench.ask(invoke::FILE_COMMIT, seen["token"].clone())["error"], "等得太久了，请重新选择文件");

    let seen = preview(&bench, "课表.ics", &feed(&["数学"]), None);
    let state = bench.ask(invoke::FILE_COMMIT, seen["token"].clone());
    let id = state["addedId"].as_str().unwrap().to_string();
    assert_eq!((state["sources"][0]["kind"].as_str(), state["sources"][0]["snapshot"]["calendarName"].as_str()), (Some("file"), Some("课表")));
    assert!(!bench.folder.read(&format!("{id}.json")).contains("数学"));
    let twice = preview(&bench, "另一个名字.ics", &feed(&["数学"]), None);
    assert_eq!((twice["error"].as_str(), twice["existingId"].as_str()), (Some("这份文件已经导入过"), Some(id.as_str())));

    bench.restart();
    let mark = bench.state(invoke::LINKS_STATE)["sources"][0]["snapshot"]["events"][0]["id"].clone();
    assert!(mark.as_str().unwrap().starts_with(&id));
    let other = preview(&bench, "其他课.ics", &feed(&["英语"]), None);
    bench.ask(invoke::FILE_COMMIT, other["token"].clone());
    assert_eq!(preview(&bench, "无效.ics", "<html>登录</html>", Some(&id))["error"], "这不是日历文件。请选 .ics 或 PDF 课表");

    // The new file takes the old one's place, and what is ticked off stays so.
    let new = feed(&["数学"]).replace("SUMMARY:数学", "SUMMARY:调整后数学");
    let seen = preview(&bench, "新课表.ics", &new, Some(&id));
    let state = bench.ask(invoke::FILE_COMMIT, seen["token"].clone());
    assert_eq!((state["addedId"].as_str(), state["sources"].as_array().unwrap().len()), (Some(id.as_str()), 2));
    let event = &state["sources"][0]["snapshot"]["events"][0];
    assert_eq!((event["title"].as_str(), &event["id"]), (Some("调整后数学"), &mark));

    let state = bench.ask(invoke::LINKS_REMOVE, json!(id));
    assert_eq!((state["sources"].as_array().unwrap().len(), titles(&state["sources"][0]["snapshot"])), (1, sorted(&["英语"])));
    assert_eq!(bench.folder.read(&format!("{id}.json")), "");
    assert!(bench.net.asked().is_empty(), "a file is never asked for");
}
#[test]
fn files_that_are_none_are_refused_and_leave_nothing() {
    let bench = Bench::new();
    let big = "x".repeat((8 << 20) + 1);
    for (name, text) in [
        ("../secret.ics", feed(&["数学"]).as_str()),
        ("large.ics", &big),
        ("empty.ics", &feed(&[])),
        ("网页.ics", "<html>Login</html>"),
    ] {
        assert_ne!(preview(&bench, name, text, None)["error"], "", "{name}");
    }
    assert_ne!(preview(&bench, "a.ics", &feed(&["数学"]), Some("link-x"))["error"], "");
    assert_eq!((bench.state(invoke::LINKS_STATE)["sources"].clone(), bench.folder.all()), (json!([]), String::new()));
}
#[test]
fn a_file_that_cannot_be_opened_any_more_says_so() {
    let mut bench = Bench::new();
    let seen = preview(&bench, "课表.ics", &feed(&["数学"]), None);
    let id = bench.ask(invoke::FILE_COMMIT, seen["token"].clone())["addedId"].as_str().unwrap().to_string();
    std::fs::write(bench.folder.0.join(format!("{id}.json")), "{ half").unwrap();
    bench.restart();
    let state = bench.state(invoke::LINKS_STATE);
    assert_eq!(state["sources"][0]["snapshot"]["error"], "文件读不出来了，请换成新文件");
    // It can still be replaced or removed.
    let seen = preview(&bench, "课表.ics", &feed(&["数学"]), Some(&id));
    assert_eq!(bench.ask(invoke::FILE_COMMIT, seen["token"].clone())["error"], "");
}

#[test]
fn an_address_of_the_first_versions_stays_in_its_old_file() {
    let mut bench = Bench::new();
    let store = Store::new(bench.folder.0.clone(), Box::new(Vault::default()));
    let old = |link: &str| json!({ "address": store.seal(&Secret::new(link)).unwrap(), "events": [], "lastSynced": 5 });
    store.write("calendar-subscription.json", &old(LINK)).unwrap();
    store.write("ticktick-subscription.json", &old("https://ticktick.example/a.ics")).unwrap();
    bench.restart();
    assert_eq!(bench.state(invoke::SUBSCRIPTION_STATE)["sourceLabel"], "calendar.example");
    bench.net.now(|_| answer(200, feed(&["数学"])));
    let state = add(&bench, LINK);
    assert_eq!((state["addedId"].as_str(), state["sources"].clone()), (Some("legacy"), json!([])));
    assert_eq!(add(&bench, "https://ticktick.example/a.ics")["addedId"], "ticktick");
    let ticktick = bench.state(invoke::TICK_TICK_STATE);
    assert_eq!((&ticktick["events"][0]["provider"], &ticktick["events"][0]["calendarName"]), (&json!("ticktick"), &json!("TickTick")));
    bench.net.now(|_| answer(404, ""));
    assert_eq!(bench.state(invoke::TICK_TICK_REFRESH)["error"], "没读出来，请在 TickTick 里重新复制“订阅到其他日历”的链接");
    assert_eq!(bench.state(invoke::SUBSCRIPTION_REMOVE)["configured"], false);
    assert_eq!(bench.folder.read("calendar-subscription.json"), "");
}

// ---- accounts ----

/// Google and Microsoft behave the same here, so one set of tests covers both.
struct Kind {
    /// Names of calendars or lists, with what is in them or how they fail.
    reply: fn(&Request, &[(&str, Result<Vec<&str>, u16>)]) -> Answer,
    cache: &'static str,
    login: &'static str,
    state: &'static str,
    refresh: &'static str,
    select: &'static str,
    connect: &'static str,
    cancel: &'static str,
    disconnect: &'static str,
}
fn body(value: Value) -> Answer {
    answer(200, value.to_string())
}
fn part<'a>(request: &Request, parts: &'a [(&str, Result<Vec<&str>, u16>)]) -> &'a Result<Vec<&'a str>, u16> {
    let id = request.url.path().rsplit('/').nth(1).unwrap();
    let id = super::download::unescape(id).unwrap();
    &parts.iter().find(|part| part.0 == id).unwrap().1
}
const TOKEN: &str = r#"{ "access_token": "access-1", "refresh_token": "refresh-1", "expires_in": 3600 }"#;
const GOOGLE: Kind = Kind {
    reply: |request, parts| match request.url.path() {
        "/token" => answer(200, TOKEN),
        "/revoke" => answer(200, ""),
        "/calendar/v3/users/me/calendarList" => body(json!({ "items": parts.iter().map(|(id, _)| json!({
            "id": id, "summary": id, "accessRole": "reader", "selected": true })).collect::<Vec<_>>() })),
        _ => match part(request, parts) {
            Err(status) => answer(*status, "{}"),
            Ok(names) => body(json!({ "items": names.iter().map(|name| json!({
                "id": name, "summary": name,
                "start": { "dateTime": "2026-10-23T10:00:00+08:00" }, "end": { "dateTime": "2026-10-23T11:00:00+08:00" }
            })).collect::<Vec<_>>() })),
        },
    },
    cache: "google-calendar-cache.json",
    login: "google-authorization.json",
    state: invoke::GOOGLE_STATE,
    refresh: invoke::GOOGLE_REFRESH,
    select: invoke::GOOGLE_SELECT,
    connect: invoke::GOOGLE_CONNECT,
    cancel: invoke::GOOGLE_CANCEL,
    disconnect: invoke::GOOGLE_DISCONNECT,
};
const MICROSOFT: Kind = Kind {
    reply: |request, parts| match request.url.path() {
        "/common/oauth2/v2.0/token" => answer(200, TOKEN),
        "/v1.0/me/todo/lists" => body(json!({ "value": parts.iter().map(|(id, _)| json!({ "id": id, "displayName": id })).collect::<Vec<_>>() })),
        _ => match part(request, parts) {
            Err(status) => answer(*status, "{}"),
            Ok(names) => body(json!({ "value": names.iter().map(|name| json!({
                "id": name, "title": name, "status": "notStarted" })).collect::<Vec<_>>() })),
        },
    },
    cache: "microsoft-tasks.json",
    login: "microsoft-authorization.json",
    state: invoke::MICROSOFT_STATE,
    refresh: invoke::MICROSOFT_REFRESH,
    select: invoke::MICROSOFT_SELECT,
    connect: invoke::MICROSOFT_CONNECT,
    cancel: invoke::MICROSOFT_CANCEL,
    disconnect: invoke::MICROSOFT_DISCONNECT,
};
type Parts = Vec<(&'static str, Result<Vec<&'static str>, u16>)>;
impl Kind {
    fn now(&'static self, bench: &Bench, parts: Parts) {
        bench.net.now(move |request| (self.reply)(request, &parts));
    }
    /// Signed in before, and read a minute ago: 课程 with 数学, 社团 with 排练.
    fn connected(&'static self) -> (Bench, Value) {
        let mut bench = Bench::new();
        let store = Store::new(bench.folder.0.clone(), Box::new(Vault::default()));
        let tokens = Secret::new(json!({ "accessToken": "a", "refreshToken": "refresh-0", "expiresAt": 0 }).to_string());
        store.write(self.login, &json!({ "encrypted": store.seal(&tokens).unwrap() })).unwrap();
        bench.restart();
        self.now(&bench, vec![("课程", Ok(vec!["数学"])), ("社团", Ok(vec!["排练"]))]);
        let state = bench.state(self.refresh);
        assert_eq!((titles(&state), state["error"].as_str()), (sorted(&["数学", "排练"]), Some("")));
        bench.later();
        bench.net.asked();
        bench.net.sent();
        (bench, state)
    }
    fn saved(&self, bench: &Bench) -> Vec<String> {
        titles(&bench.file(self.cache))
    }
}
static KINDS: [&Kind; 2] = [&GOOGLE, &MICROSOFT];

#[test]
fn an_account_that_loads_replaces_the_plan_also_with_nothing() {
    for kind in KINDS {
        let (bench, before) = kind.connected();
        kind.now(&bench, vec![("课程", Ok(vec![])), ("社团", Ok(vec!["演出"]))]);
        let state = bench.state(kind.refresh);
        assert_eq!((titles(&state), kind.saved(&bench)), (sorted(&["演出"]), sorted(&["演出"])));
        assert!(state["lastSynced"].as_i64() > before["lastSynced"].as_i64());
        assert_eq!(state["error"], "");
    }
}
#[test]
fn a_part_that_fails_keeps_its_old_items_beside_the_new_ones() {
    for kind in KINDS {
        let (bench, before) = kind.connected();
        kind.now(&bench, vec![("课程", Ok(vec!["物理"])), ("社团", Err(503))]);
        let state = bench.state(kind.refresh);
        assert_eq!((titles(&state), kind.saved(&bench)), (sorted(&["物理", "排练"]), sorted(&["物理", "排练"])));
        assert!(state["lastSynced"].as_i64() > before["lastSynced"].as_i64());
        assert_eq!((state["error"].as_str(), &state["refreshing"]), (Some("社团：服务器没有回应"), &json!(false)));
    }
}
#[test]
fn an_account_that_cannot_be_reached_keeps_the_plan_also_after_a_restart() {
    for kind in KINDS {
        for network in [false, true] {
            let (mut bench, before) = kind.connected();
            if network {
                kind.now(&bench, vec![("课程", Err(503)), ("社团", Err(503))]);
            } else {
                bench.net.now(|_| Err(Fault::Offline));
            }
            let state = bench.state(kind.refresh);
            assert_eq!((titles(&state), &state["lastSynced"]), (sorted(&["数学", "排练"]), &before["lastSynced"]));
            assert_ne!(state["error"], "");
            bench.restart();
            let state = bench.state(kind.state);
            assert_eq!((titles(&state), &state["lastSynced"]), (sorted(&["数学", "排练"]), &before["lastSynced"]));
        }
    }
}
#[test]
fn an_authorization_that_is_over_keeps_the_plan_and_asks_for_the_user() {
    for kind in KINDS {
        let (bench, before) = kind.connected();
        bench.net.now(|_| answer(401, "{}"));
        let state = bench.state(kind.refresh);
        assert_eq!((titles(&state), &state["lastSynced"]), (sorted(&["数学", "排练"]), &before["lastSynced"]));
        assert_eq!((&state["reconnectRequired"], state["error"].as_str()), (&json!(true), Some("要重新登录")));
        // It is not tried again and again.
        bench.net.asked();
        bench.app.refresh(5);
        thread::sleep(Duration::from_millis(50));
        assert!(bench.net.asked().is_empty());
    }
}
#[test]
fn a_token_that_is_over_early_is_renewed_once() {
    for kind in KINDS {
        let (bench, _) = kind.connected();
        let first = AtomicBool::new(true);
        bench.net.now(move |request| {
            if request.method == "GET" && first.swap(false, Ordering::Relaxed) {
                return answer(401, "{}");
            }
            (kind.reply)(request, &[("课程", Ok(vec!["物理"]))])
        });
        let state = bench.state(kind.refresh);
        assert_eq!((titles(&state), state["error"].as_str()), (sorted(&["物理"]), Some("")));
        assert_eq!(bench.net.asked().iter().filter(|line| line.starts_with("POST")).count(), 1);
        assert!(!bench.folder.all().contains("refresh-1") && !bench.folder.all().contains("access-1"));
    }
}
#[test]
fn turning_a_part_off_takes_its_items_away_and_they_do_not_come_back() {
    for kind in KINDS {
        let (bench, _) = kind.connected();
        kind.now(&bench, vec![("课程", Err(503)), ("社团", Ok(vec!["排练"]))]);
        assert_eq!(titles(&bench.ask(kind.select, json!(["课程"]))), ["数学"]);
        let state = bench.ask(kind.select, json!([]));
        assert!(titles(&state).is_empty() && kind.saved(&bench).is_empty());
        assert_eq!(state["error"], "");
    }
}
#[test]
fn a_refresh_overtaken_by_a_disconnect_is_dropped() {
    for kind in KINDS {
        let (mut bench, _) = kind.connected();
        let at = Arc::new(Barrier::new(2));
        let (own, first) = (at.clone(), AtomicBool::new(true));
        bench.net.now(move |request| {
            if request.method == "GET" && first.swap(false, Ordering::Relaxed) {
                own.wait();
                own.wait();
            }
            (kind.reply)(request, &[("课程", Ok(vec!["数学"]))])
        });
        thread::scope(|scope| {
            let reading = scope.spawn(|| bench.state(kind.refresh));
            at.wait();
            assert_eq!(bench.state(kind.disconnect)["connected"], false);
            at.wait();
            reading.join().unwrap();
        });
        let state = bench.state(kind.state);
        assert_eq!((titles(&state).len(), &state["connected"], &state["error"]), (0, &json!(false), &json!("")));
        assert_eq!((bench.folder.read(kind.cache), bench.folder.read(kind.login)), (String::new(), String::new()));
        bench.restart();
        assert_eq!(bench.state(kind.state)["connected"], false);
    }
}
#[test]
fn what_cannot_be_saved_is_not_shown_either() {
    for kind in KINDS {
        let (bench, before) = kind.connected();
        std::fs::create_dir(bench.folder.0.join(format!("{}.tmp", kind.cache))).unwrap();
        kind.now(&bench, vec![("课程", Ok(vec!["物理"]))]);
        let state = bench.state(kind.refresh);
        assert_eq!((titles(&state), &state["lastSynced"]), (sorted(&["数学", "排练"]), &before["lastSynced"]));
        assert_eq!((&state["refreshing"], kind.saved(&bench)), (&json!(false), sorted(&["数学", "排练"])));
        assert!(state["error"].as_str().unwrap().starts_with("没存上"), "{}", state["error"]);
    }
}
#[test]
fn disconnecting_connecting_and_refreshing_at_once_ends_in_one_whole_state() {
    for kind in KINDS {
        for _ in 0..10 {
            let (bench, _) = kind.connected();
            thread::scope(|scope| {
                for channel in [kind.refresh, kind.disconnect, kind.refresh, kind.state] {
                    let bench = &bench;
                    scope.spawn(move || bench.state(channel));
                }
            });
            let state = bench.state(kind.state);
            assert_eq!((titles(&state).len(), &state["connected"], &state["refreshing"]), (0, &json!(false), &json!(false)));
            assert_eq!((&state["reconnectRequired"], state["error"].as_str()), (&json!(false), Some("")));
            assert_eq!(bench.folder.read(kind.cache), "");
        }
    }
}
#[test]
fn accounts_are_only_ever_read() {
    for (kind, token) in [(&GOOGLE, "https://oauth2.googleapis.com/token"), (&MICROSOFT, microsoft::SERVICE.token)] {
        let (bench, _) = kind.connected();
        bench.clock.fetch_add(7_200_000, Ordering::Relaxed);
        bench.state(kind.refresh);
        bench.ask(kind.select, json!([]));
        let asked = bench.net.asked();
        assert!(asked.len() > 4);
        assert!(asked.iter().all(|line| line.starts_with("GET ") || line == &format!("POST {token}")), "{asked:?}");
    }
    assert!(google::SERVICE.scopes.iter().all(|scope| scope.ends_with(".readonly")));
    assert_eq!(microsoft::SERVICE.scopes, ["https://graph.microsoft.com/Tasks.Read", "offline_access"]);
}
#[test]
fn disconnecting_google_gives_the_authorization_back_and_says_if_it_could_not() {
    let (bench, _) = GOOGLE.connected();
    assert_eq!(bench.state(invoke::GOOGLE_DISCONNECT)["error"], "");
    assert_eq!((bench.net.asked(), bench.net.sent()), (vec!["POST https://oauth2.googleapis.com/revoke".into()], vec!["token=refresh-1".into()]));
    let (bench, _) = GOOGLE.connected();
    bench.net.now(|_| Err(Fault::Offline));
    let state = bench.state(invoke::GOOGLE_DISCONNECT);
    assert_eq!((&state["connected"], state["events"].clone()), (&json!(false), json!([])));
    assert!(state["error"].as_str().unwrap().contains("没撤销成功"));
}
#[test]
fn a_new_copy_of_an_event_wins_over_the_one_kept_after_a_failure() {
    let (bench, _) = GOOGLE.connected();
    let twice = |a: Value, b: Option<Value>| {
        move |request: &Request| {
            let item = |more: &Value| {
                let mut item = json!({ "id": "x", "iCalUID": "shared",
                    "start": { "dateTime": "2026-10-23T10:00:00+08:00" }, "end": { "dateTime": "2026-10-23T11:00:00+08:00" } });
                item.as_object_mut().unwrap().extend(more.as_object().unwrap().clone());
                body(json!({ "items": [item] }))
            };
            match request.url.path() {
                path if path.contains("%E7%94%B2") => item(&a),
                path if path.contains("%E4%B9%99") => b.as_ref().map_or_else(|| answer(503, "{}"), item),
                _ => (GOOGLE.reply)(request, &[("甲", Ok(vec![])), ("乙", Ok(vec![]))]),
            }
        }
    };
    // A copy that only says "busy" never hides the name, and the place is kept.
    bench.net.now(twice(json!({ "summary": "旧标题", "location": "3F" }), Some(json!({}))));
    let state = bench.state(invoke::GOOGLE_REFRESH);
    assert_eq!((titles(&state), &state["events"][0]["location"]), (sorted(&["旧标题"]), &json!("3F")));
    bench.net.now(twice(json!({}), Some(json!({ "summary": "旧标题" }))));
    assert_eq!(titles(&bench.state(invoke::GOOGLE_REFRESH)), ["旧标题"]);
    bench.net.now(twice(json!({ "summary": "新标题" }), None));
    assert_eq!(titles(&bench.state(invoke::GOOGLE_REFRESH)), ["新标题"]);
}
#[test]
fn a_list_that_breaks_halfway_keeps_exactly_its_old_tasks() {
    let (bench, _) = MICROSOFT.connected();
    bench.net.now(|request| match request.url.path() {
        path if path.ends_with("/tasks") => body(json!({ "value": [
            { "id": "a", "title": "新作业" },
            { "id": "b", "title": "作业三", "dueDateTime": { "dateTime": "not a date", "timeZone": "UTC" } }] })),
        _ => (MICROSOFT.reply)(request, &[("课程", Ok(vec![]))]),
    });
    let state = bench.state(invoke::MICROSOFT_REFRESH);
    assert_eq!((titles(&state), state["error"].as_str()), (sorted(&["数学"]), Some("课程：微软给的内容读不懂，请再试一次")));
}
#[test]
fn an_authorization_never_follows_a_link_out_of_its_list() {
    for link in ["https://example.com/v1.0/me/todo/lists?$skip=1", "https://graph.microsoft.com/v1.0/me/messages", "http://graph.microsoft.com/v1.0/me/todo/lists"] {
        let (bench, _) = MICROSOFT.connected();
        bench.net.now(move |request| match request.url.path() {
            "/v1.0/me/todo/lists" => body(json!({ "value": [], "@odata.nextLink": link })),
            _ => (MICROSOFT.reply)(request, &[]),
        });
        let state = bench.state(invoke::MICROSOFT_REFRESH);
        assert_eq!((titles(&state), state["error"].as_str()), (sorted(&["数学", "排练"]), Some("微软给的内容读不懂，请再试一次")));
        assert_eq!(bench.net.asked().len(), 1, "{link}");
    }
}
#[test]
fn lists_that_come_in_pages_are_read_to_the_end() {
    let (bench, _) = GOOGLE.connected();
    bench.net.now(|request| {
        let page = request.url.query_pairs().find(|(name, _)| name == "pageToken").map(|(_, page)| page.into_owned());
        match (request.url.path().ends_with("/events"), page.as_deref()) {
            (true, None) => {
                let answer = (GOOGLE.reply)(request, &[("课程", Ok(vec!["一"]))])?;
                let mut value = answer.json().unwrap();
                value["nextPageToken"] = json!("2 &");
                body(value)
            }
            (true, Some("2 &")) => (GOOGLE.reply)(request, &[("课程", Ok(vec!["二"]))]),
            _ => (GOOGLE.reply)(request, &[("课程", Ok(vec![]))]),
        }
    });
    assert_eq!(titles(&bench.state(invoke::GOOGLE_REFRESH)), sorted(&["一", "二"]));
    let asked = bench.net.asked();
    assert!(asked[1].contains("timeMin=2026-08-23T16%3A00%3A00.000Z&timeMax=2027-01-17T16%3A00%3A00.000Z"), "{}", asked[1]);
}
#[test]
fn a_week_outside_is_read_as_well() {
    let (bench, _) = GOOGLE.connected();
    let from = read_iso("2027-01-23T16:00:00Z").unwrap();
    let state = bench.ask(invoke::GOOGLE_RANGE, json!({ "from": from, "to": from + 7 * DAY }));
    assert_eq!(state["range"], json!({ "from": from, "to": from + 7 * DAY }));
    let far = iso(from).replace(':', "%3A");
    assert_eq!(bench.net.asked().iter().filter(|line| line.contains(&far)).count(), 2);
    // The same week again asks nobody.
    bench.ask(invoke::GOOGLE_RANGE, json!({ "from": from, "to": from + 7 * DAY }));
    assert!(bench.net.asked().is_empty());
}

// ---- weeks that are kept ready (DW-042, D-05) ----

/// The page's week, so many before or after this one.
fn week(by: i64) -> Value {
    let from = read_iso("2026-10-18T16:00:00Z").unwrap() + by * 7 * DAY;
    json!({ "from": from, "to": from + 7 * DAY })
}
/// Two calendars with so many events on every day; as a server does, it gives those of the time it is asked for.
fn full(each_day: i64) -> impl Fn(&Request) -> Answer + Send + Sync + Clone {
    move |request| {
        if !request.url.path().ends_with("/events") {
            return (GOOGLE.reply)(request, &[("课程", Ok(vec![])), ("社团", Ok(vec![]))]);
        }
        let at = |name| read_iso(&field(&request.url, name)).unwrap();
        let (from, to) = (at("timeMin"), at("timeMax"));
        let days = from.div_euclid(DAY)..=to.div_euclid(DAY);
        let starts = days.flat_map(|day| (0..each_day).map(move |n| day * DAY + n * 60_000));
        let name = if first_calendar(request) { "课程" } else { "社团" };
        let items = starts.filter(|start| (from..to).contains(start)).map(|start| json!({
            "id": format!("{name}{start}"), "summary": name,
            "start": { "dateTime": iso(start) }, "end": { "dateTime": iso(start + 60_000) } }));
        body(json!({ "items": items.collect::<Vec<_>>() }))
    }
}
fn first_calendar(request: &Request) -> bool {
    request.url.path().contains("%E8%AF%BE%E7%A8%8B")
}
/// The first question waits twice at the barrier, so that something else can happen meanwhile.
fn held(at: &Arc<Barrier>, answer: impl Fn(&Request) -> Answer + Send + Sync) -> impl Fn(&Request) -> Answer + Send + Sync {
    let (at, first) = (at.clone(), AtomicBool::new(true));
    move |request| {
        if first.swap(false, Ordering::Relaxed) {
            at.wait();
            at.wait();
        }
        answer(request)
    }
}
/// How many events the page has of that week.
fn count(state: &Value, week: &Value) -> usize {
    let (from, to) = (week["from"].as_i64().unwrap(), week["to"].as_i64().unwrap());
    let all = state["events"].as_array().unwrap().iter();
    all.filter(|event| (from..to).contains(&event["start"].as_i64().unwrap())).count()
}
fn begins(week: &Value) -> String {
    format!("timeMin={}", iso(week["from"].as_i64().unwrap()).replace(':', "%3A"))
}
fn with_full(each_day: i64) -> Bench {
    let (bench, _) = GOOGLE.connected();
    bench.net.now(full(each_day));
    let state = bench.state(invoke::GOOGLE_REFRESH);
    assert_eq!(state["error"], "");
    bench.net.asked();
    bench
}
#[test]
fn eight_weeks_back_and_twelve_ahead_are_there_and_nobody_is_asked() {
    let mut bench = with_full(1);
    for start in ["read just now", "from the file"] {
        bench.net.now(|_| Err(Fault::Slow));
        for by in (-8..=0).rev().chain(1..=12) {
            // The page has them before it says which week it looks at.
            assert_eq!(count(&bench.state(invoke::GOOGLE_STATE), &week(by)), 14, "{by}, {start}");
            let state = bench.ask(invoke::GOOGLE_RANGE, week(by));
            assert_eq!((&state["range"], state["error"].as_str()), (&week(by), Some("")));
        }
        assert!(bench.net.asked().is_empty(), "{start}");
        bench.restart();
    }
}
#[test]
fn a_week_further_away_is_asked_for_alone_and_once() {
    let bench = with_full(1);
    let synced = bench.state(invoke::GOOGLE_STATE)["lastSynced"].clone();
    bench.later();
    for by in [-9, -10] {
        let state = bench.ask(invoke::GOOGLE_RANGE, week(by));
        assert_eq!((count(&state, &week(by)), &state["range"], &state["lastSynced"]), (14, &week(by), &synced));
        let asked = bench.net.asked();
        assert!(asked.len() == 2 && asked.iter().all(|line| line.contains(&begins(&week(by)))), "{asked:?}");
    }
    for by in [-8, -9, 0, -10] {
        assert_eq!(count(&bench.ask(invoke::GOOGLE_RANGE, week(by)), &week(by)), 14);
    }
    assert!(bench.net.asked().is_empty());
    // It is read again with everything while it is looked at.
    bench.net.now(full(2));
    assert_eq!(count(&bench.state(invoke::GOOGLE_REFRESH), &week(-10)), 28);
}
#[test]
fn a_week_that_cannot_be_read_says_so_and_is_asked_for_again() {
    let bench = with_full(1);
    bench.net.now(|_| Err(Fault::Offline));
    let state = bench.ask(invoke::GOOGLE_RANGE, week(-9));
    assert_eq!((state["error"].as_str(), &state["refreshing"]), (Some("没有网络，先显示上次的内容"), &json!(false)));
    assert_eq!((count(&state, &week(-9)), count(&state, &week(0))), (0, 14));
    // There is nothing wrong with a week that is kept.
    assert_eq!(bench.ask(invoke::GOOGLE_RANGE, week(-8))["error"], "");
    bench.net.now(|request| if first_calendar(request) { answer(503, "{}") } else { full(1)(request) });
    let state = bench.ask(invoke::GOOGLE_RANGE, week(-9));
    assert_eq!((state["error"].as_str(), count(&state, &week(-9))), (Some("课程：服务器没有回应"), 7));
    bench.net.asked();
    // Only the calendar that is missing is asked again.
    bench.net.now(full(1));
    let state = bench.ask(invoke::GOOGLE_RANGE, week(-9));
    assert_eq!((state["error"].as_str(), count(&state, &week(-9)), bench.net.asked().len()), (Some(""), 14, 1));
}
#[test]
fn more_than_5000_in_the_wide_span_are_no_fault() {
    let bench = with_full(30);
    let state = bench.state(invoke::GOOGLE_STATE);
    assert_eq!((count(&state, &week(0)), count(&state, &week(-8))), (2 * 30 * 7, 0));
    // From now on only the few weeks are asked for, not all of it every five minutes.
    assert_eq!(bench.state(invoke::GOOGLE_REFRESH)["error"], "");
    let asked = bench.net.asked();
    assert!(asked.len() == 3 && asked[1..].iter().all(|line| line.contains("timeMin=2026-10-17T16")), "{asked:?}");
    let state = bench.ask(invoke::GOOGLE_RANGE, week(-8));
    assert_eq!((state["error"].as_str(), count(&state, &week(-8)), bench.net.asked().len()), (Some(""), 420, 2));
    // With fewer calendars the wide span is tried again.
    let state = bench.ask(invoke::GOOGLE_SELECT, json!(["课程"]));
    assert_eq!((state["error"].as_str(), count(&state, &week(-7))), (Some(""), 210));
}
#[test]
fn a_week_that_makes_it_too_many_leaves_the_few_weeks_and_itself() {
    let bench = with_full(17);
    assert_eq!(count(&bench.state(invoke::GOOGLE_STATE), &week(-8)), 238);
    let state = bench.ask(invoke::GOOGLE_RANGE, week(-9));
    assert_eq!((state["error"].as_str(), count(&state, &week(-9)), count(&state, &week(0))), (Some(""), 238, 238));
}
#[test]
fn fast_steps_while_a_refresh_runs_show_what_is_there_and_ask_for_the_last() {
    let bench = with_full(1);
    let at = Arc::new(Barrier::new(2));
    bench.net.now(held(&at, full(1)));
    let state = thread::scope(|scope| {
        let reading = scope.spawn(|| bench.state(invoke::GOOGLE_REFRESH));
        at.wait();
        let steps = (-8..0).rev().map(|by| bench.ask(invoke::GOOGLE_RANGE, week(by))).collect::<Vec<_>>();
        for by in [-9, -10, -11] {
            bench.ask(invoke::GOOGLE_RANGE, week(by));
        }
        at.wait();
        // After the barrier, so that a step that fails does not leave the other thread waiting.
        for (by, state) in (-8..0).rev().zip(steps) {
            assert_eq!((&state["range"], count(&state, &week(by)), &state["refreshing"]), (&week(by), 14, &json!(true)));
        }
        reading.join().unwrap()
    });
    assert_eq!((&state["range"], count(&state, &week(-11)), &state["refreshing"]), (&week(-11), 14, &json!(false)));
    let asked = bench.net.asked();
    let has = |by: i64| asked.iter().any(|line| line.contains(&begins(&week(by))));
    assert!(has(-11) && !has(-9) && !has(-10), "{asked:?}");
    assert_eq!(asked.iter().filter(|line| line.contains("calendarList")).count(), 1);
}
#[test]
fn a_refresh_asked_for_while_a_week_is_read_comes_after_it() {
    let bench = with_full(1);
    let at = Arc::new(Barrier::new(2));
    bench.net.now(held(&at, full(2)));
    let state = thread::scope(|scope| {
        let reading = scope.spawn(|| bench.ask(invoke::GOOGLE_RANGE, week(-9)));
        at.wait();
        bench.state(invoke::GOOGLE_REFRESH);
        at.wait();
        reading.join().unwrap()
    });
    assert_eq!((count(&state, &week(0)), &state["refreshing"]), (28, &json!(false)));
    assert_eq!(bench.net.asked().iter().filter(|line| line.contains("calendarList")).count(), 1);
}
#[test]
fn what_is_kept_of_a_calendar_goes_with_it() {
    let bench = with_full(1);
    bench.ask(invoke::GOOGLE_RANGE, week(-9));
    bench.ask(invoke::GOOGLE_RANGE, week(0));
    bench.ask(invoke::GOOGLE_SELECT, json!(["课程"]));
    assert_eq!(count(&bench.ask(invoke::GOOGLE_RANGE, week(-9)), &week(-9)), 7);
    bench.state(invoke::GOOGLE_DISCONNECT);
    let state = bench.ask(invoke::GOOGLE_RANGE, week(-8));
    assert_eq!((state["events"].clone(), bench.folder.read(GOOGLE.cache)), (json!([]), String::new()));
}
/// A file of version 0.4.0 has three weeks and does not say so.
#[test]
fn a_file_that_does_not_say_what_it_covers_is_not_trusted_for_other_weeks() {
    let mut bench = with_full(1);
    let store = Store::new(bench.folder.0.clone(), Box::new(Vault::default()));
    let mut old = bench.file(GOOGLE.cache);
    old.as_object_mut().unwrap().remove("span");
    old["events"].as_array_mut().unwrap().retain(|event| event["start"].as_i64() > week(0)["from"].as_i64());
    old["range"] = week(0);
    store.write(GOOGLE.cache, &old).unwrap();
    bench.restart();
    assert_eq!(count(&bench.state(invoke::GOOGLE_STATE), &week(1)), 14);
    assert_eq!(count(&bench.ask(invoke::GOOGLE_RANGE, week(-8)), &week(-8)), 14);
    assert!(!bench.net.asked().is_empty());
}

/// A lesson and a to-do every day, without an end.
fn daily() -> String {
    let event = |name: &str, length: &str| {
        format!("BEGIN:VEVENT\r\nUID:{name}\r\nDTSTART:20260101T020000Z\r\nDURATION:{length}\r\nRRULE:FREQ=DAILY\r\nSUMMARY:{name}\r\nEND:VEVENT\r\n")
    };
    format!("BEGIN:VCALENDAR\r\n{}{}END:VCALENDAR", event("课", "PT1H"), event("背单词", "PT0S"))
}
fn look_at(bench: &Bench, week: &Value) -> Value {
    bench.ask(invoke::LINKS_RANGE, week.clone())["sources"][0]["snapshot"].clone()
}
#[test]
fn a_link_has_the_same_weeks_ready_also_after_a_restart_with_a_slow_server() {
    let (mut bench, id, _) = with_link();
    bench.net.now(|_| answer(200, daily()));
    refresh_link(&bench, &id);
    bench.net.asked();
    for start in ["read just now", "from the file"] {
        bench.net.now(|_| Err(Fault::Slow));
        for by in (-8..=0).rev().chain(1..=12) {
            assert_eq!(count(&bench.state(invoke::LINKS_STATE)["sources"][0]["snapshot"], &week(by)), 7, "{by}, {start}");
            let state = look_at(&bench, &week(by));
            assert_eq!((&state["range"], state["error"].as_str()), (&week(by), Some("")));
        }
        assert!(bench.net.asked().is_empty(), "{start}");
        bench.restart();
    }
    // Further away the calendar itself is needed, once.
    bench.net.now(|_| answer(200, daily()));
    for by in [-9, -10, -9] {
        assert_eq!(count(&look_at(&bench, &week(by)), &week(by)), 7);
    }
    assert_eq!(bench.net.asked().len(), 1);
}
#[test]
fn a_to_do_that_repeats_does_not_fill_the_panel() {
    let (bench, id, _) = with_link();
    bench.net.now(|_| answer(200, daily()));
    let state = refresh_link(&bench, &id);
    let mut days: Vec<&str> = state["tasks"].as_array().unwrap().iter().map(|task| task["dueDate"].as_str().unwrap()).collect();
    days.sort();
    // Three weeks from Sunday, and the first moment of the day after, as before.
    assert_eq!((days.len(), days[0], days[20]), (21, "2026-10-18", "2026-11-07"));
    assert_eq!(state["events"].as_array().unwrap().len(), 21 * 7);
}
#[test]
fn a_link_with_more_than_5000_in_the_wide_span_shows_the_few_weeks() {
    let (bench, id, _) = with_link();
    let hourly = |n: i32| format!("BEGIN:VEVENT\r\nUID:{n}\r\nDTSTART:20260101T000000Z\r\nDURATION:PT1H\r\nRRULE:FREQ=HOURLY\r\nSUMMARY:x\r\nEND:VEVENT\r\n");
    let text = format!("BEGIN:VCALENDAR\r\n{}END:VCALENDAR", (0..4).map(hourly).collect::<String>());
    bench.net.now(move |_| answer(200, text.clone()));
    let state = refresh_link(&bench, &id);
    assert_eq!((state["error"].as_str(), count(&state, &week(0)), count(&state, &week(-8))), (Some(""), 4 * 24 * 7, 0));
    let state = look_at(&bench, &week(-8));
    assert_eq!((state["error"].as_str(), count(&state, &week(-8))), (Some(""), 4 * 24 * 7));
}

// ---- signing in ----

fn knock(back: &str, query: &str) -> String {
    let url: Url = format!("{back}?{query}").parse().unwrap();
    let host = format!("{}:{}", url.host_str().unwrap(), url.port().unwrap());
    let mut line = TcpStream::connect(("127.0.0.1", url.port().unwrap())).unwrap();
    write!(line, "GET {}?{} HTTP/1.1\r\nHost: {host}\r\n\r\n", url.path(), url.query().unwrap()).unwrap();
    let mut answer = String::new();
    let _ = line.read_to_string(&mut answer);
    answer
}
fn field(url: &Url, name: &str) -> String {
    url.query_pairs().find(|(own, _)| own == name).unwrap().1.into_owned()
}
fn sent(body: &str, name: &str) -> String {
    field(&format!("http://x/?{body}").parse().unwrap(), name)
}
#[test]
fn signing_in_counts_only_with_the_apps_own_word_and_reads_the_account() {
    use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
    use sha2::Digest;
    for kind in KINDS {
        let bench = Bench::new();
        kind.now(&bench, vec![("课程", Ok(vec!["数学"]))]);
        let (to, page) = mpsc::channel();
        *bench.browser.lock().unwrap() = Some(to);
        thread::scope(|scope| {
            let connecting = scope.spawn(|| bench.state(kind.connect));
            let page = page.recv_timeout(Duration::from_secs(5)).unwrap();
            assert_eq!(bench.state(kind.state)["authorizing"], true);
            let (back, state) = (field(&page, "redirect_uri"), field(&page, "state"));
            // A line that says nothing does not hold up the others.
            let _silent = TcpStream::connect(("127.0.0.1", back.parse::<Url>().unwrap().port().unwrap())).unwrap();
            assert!(knock(&back, "code=evil&state=guess").starts_with("HTTP/1.1 400"));
            assert!(knock(&back, "code=evil").starts_with("HTTP/1.1 400"));
            assert!(knock(&back.replace("oauth2callback", "other"), &format!("code=evil&state={state}")).starts_with("HTTP/1.1 404"));
            let good = knock(&back, &format!("state={state}&code=good%2F1"));
            assert!(good.starts_with("HTTP/1.1 200") && good.contains("登录好了") && good.contains("default-src 'none'"));
            let state = connecting.join().unwrap();
            assert_eq!((titles(&state), &state["connected"], &state["authorizing"]), (sorted(&["数学"]), &json!(true), &json!(false)));
            let body = &bench.net.sent()[0];
            assert_eq!((sent(body, "code"), sent(body, "redirect_uri")), ("good/1".into(), back));
            let challenge = URL_SAFE_NO_PAD.encode(sha2::Sha256::digest(sent(body, "code_verifier")));
            assert_eq!(field(&page, "code_challenge"), challenge);
            assert!(!page.as_str().contains("app-word"));
        });
        let told = json!(*bench.told.lock().unwrap()).to_string() + &bench.folder.all();
        assert!(!["access-1", "refresh-1", "good/1", "app-word"].iter().any(|secret| told.contains(secret)));
    }
}
/// ADR 0008, step 4: `old` puts such a file there.
#[test]
fn what_was_chosen_in_the_old_app_counts_once_the_account_is_connected() {
    for (kind, list) in [(&GOOGLE, "calendars"), (&MICROSOFT, "lists")] {
        let (bench, state) = kind.connected();
        let mut chosen = state[list].clone();
        chosen[1]["selected"] = json!(false);
        let mut fresh = Bench::new();
        let store = Store::new(fresh.folder.0.clone(), Box::new(Vault::default()));
        store.write(kind.cache, &json!({ list: chosen })).unwrap();
        fresh.restart();
        // Nothing of it is shown before.
        assert_eq!(fresh.state(kind.state)[list], json!([]));
        kind.now(&fresh, vec![("课程", Ok(vec!["数学"])), ("社团", Ok(vec!["排练"])), ("新的", Ok(vec!["新"]))]);
        let (to, page) = mpsc::channel();
        *fresh.browser.lock().unwrap() = Some(to);
        thread::scope(|scope| {
            let connecting = scope.spawn(|| fresh.state(kind.connect));
            let page = page.recv_timeout(Duration::from_secs(5)).unwrap();
            knock(&field(&page, "redirect_uri"), &format!("state={}&code=good", field(&page, "state")));
            assert_eq!(titles(&connecting.join().unwrap()), sorted(&["数学", "新"]));
        });
        drop(bench);
    }
}
#[test]
fn a_sign_in_that_is_cancelled_or_refused_leaves_the_last_connection() {
    for kind in KINDS {
        let (bench, _) = kind.connected();
        let (to, page) = mpsc::channel();
        *bench.browser.lock().unwrap() = Some(to);
        for (refusal, words) in [(None, "已取消"), (Some("access_denied"), "没有登录成功")] {
            thread::scope(|scope| {
                let connecting = scope.spawn(|| bench.state(kind.connect));
                let page = page.recv_timeout(Duration::from_secs(5)).unwrap();
                match refusal {
                    None => drop(bench.state(kind.cancel)),
                    Some(why) => {
                        knock(&field(&page, "redirect_uri"), &format!("error={why}&state={}", field(&page, "state")));
                    }
                }
                let state = connecting.join().unwrap();
                assert!(state["error"].as_str().unwrap().starts_with(words), "{}", state["error"]);
                assert_eq!((titles(&state), &state["connected"], &state["authorizing"]), (sorted(&["数学", "排练"]), &json!(true), &json!(false)));
            });
        }
        assert_eq!(bench.state(kind.refresh)["error"], "");
    }
}
#[test]
fn without_a_registration_nobody_is_asked() {
    let folder = Folder::new();
    let net = Fake::new(|_| Err(Fault::Offline));
    let world = World {
        store: Store::new(folder.0.clone(), Box::new(Vault::default())),
        net: Box::new(net.clone()),
        browser: Box::new(|_| panic!("no browser")),
        file: Box::new(|_| panic!("no file window")),
        now: Box::new(|| 0),
        zone: || Zone::UTC,
        page: Box::new(|_, _| ()),
        telling: Mutex::default(),
    };
    let app = Sources::new(world, Clients::read(br#"{ "google": { "clientId": "x.example.com" }, "microsoftClientId": 5 }"#));
    for channel in [invoke::GOOGLE_CONNECT, invoke::MICROSOFT_CONNECT] {
        let state = app.answer(channel, Value::Null).unwrap();
        assert_eq!((&state["configured"], &state["authorizing"]), (&json!(false), &json!(false)));
    }
    app.refresh(0);
    thread::sleep(Duration::from_millis(50));
    assert!(net.asked().is_empty());
}

// ---- the page's questions ----

#[test]
fn an_argument_of_the_wrong_form_is_refused_before_anything_happens() {
    let bench = Bench::new();
    let long = |length: usize| "a".repeat(length);
    for (channel, value) in [
        (invoke::GOOGLE_STATE, json!(1)),
        (invoke::GOOGLE_RANGE, json!(null)),
        (invoke::GOOGLE_RANGE, json!({ "from": 0, "to": 9 * DAY })),
        (invoke::LINKS_RANGE, json!({ "from": 5, "to": 1 })),
        (invoke::SUBSCRIPTION_RANGE, json!({ "from": 0, "to": 1, "more": 1 })),
        (invoke::TICK_TICK_RANGE, json!({ "from": "0", "to": 1 })),
        (invoke::GOOGLE_SELECT, json!("课程")),
        (invoke::GOOGLE_SELECT, json!(vec!["a"; 21])),
        (invoke::MICROSOFT_SELECT, json!([long(2001)])),
        (invoke::LINKS_ADD, json!(LINK)),
        (invoke::LINKS_ADD, json!({ "url": long(8193), "provider": "ical" })),
        (invoke::LINKS_ADD, json!({ "url": LINK, "provider": "google" })),
        (invoke::LINKS_REFRESH, json!(long(101))),
        (invoke::LINKS_REMOVE, json!(null)),
        (invoke::FILE_CHOOSE, json!(null)),
        (invoke::FILE_CHOOSE, json!({ "open": true })),
        (invoke::FILE_PREVIEW, json!({ "name": "a.ics" })),
        (invoke::FILE_COMMIT, json!(5)),
        ("focus:no-such", json!(null)),
    ] {
        assert!(bench.app.answer(channel, value.clone()).is_err(), "{channel} {value}");
    }
    assert!(bench.net.asked().is_empty() && bench.folder.all().is_empty());
}
#[test]
fn every_source_tells_on_its_own_channel() {
    let (mut bench, _) = GOOGLE.connected();
    bench.net.now(|_| Err(Fault::Offline));
    let store = Store::new(bench.folder.0.clone(), Box::new(Vault::default()));
    for file in ["calendar-subscription.json", "ticktick-subscription.json"] {
        store.write(file, &json!({ "address": store.seal(&Secret::new(LINK)).unwrap() })).unwrap();
    }
    bench.restart();
    bench.told.lock().unwrap().clear();
    bench.state(invoke::SUBSCRIPTION_REFRESH);
    bench.state(invoke::TICK_TICK_REFRESH);
    bench.state(invoke::GOOGLE_REFRESH);
    bench.state(invoke::MICROSOFT_DISCONNECT);
    bench.ask(invoke::LINKS_REMOVE, json!("link-x"));
    let seen = preview(&bench, "a.ics", &feed(&["数学"]), None);
    bench.ask(invoke::FILE_COMMIT, seen["token"].clone());
    let mut channels: Vec<_> = bench.told.lock().unwrap().iter().map(|(channel, _)| *channel).collect();
    channels.dedup();
    assert_eq!(channels, [event::SUBSCRIPTION, event::TICK_TICK, event::GOOGLE, event::MICROSOFT, event::LINKS]);
}
#[test]
fn ticktick_is_asked_every_minute_and_the_others_every_five() {
    let (mut bench, _, _) = with_link();
    let store = Store::new(bench.folder.0.clone(), Box::new(Vault::default()));
    let old = json!({ "address": store.seal(&Secret::new("https://ticktick.example/a.ics")).unwrap() });
    store.write("ticktick-subscription.json", &old).unwrap();
    bench.restart();
    bench.app.load();
    let mut asked = vec![];
    for minute in 0..6 {
        bench.app.refresh(minute);
        // Each works on its own; wait until all are done.
        let busy = || {
            let links = bench.state(invoke::LINKS_STATE)["sources"][0]["snapshot"]["refreshing"] == true;
            links || bench.state(invoke::TICK_TICK_STATE)["refreshing"] == true
        };
        thread::sleep(Duration::from_millis(60));
        while busy() {
            thread::sleep(Duration::from_millis(5));
        }
        asked.push(bench.net.asked().len());
    }
    assert_eq!(asked, [2, 1, 1, 1, 1, 2]);
}
