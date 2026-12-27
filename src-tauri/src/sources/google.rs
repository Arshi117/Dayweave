//! Google Calendar: the user's calendars and the events of those that are chosen.

use super::{
    kinds::{cut, mark, read_list, windows, Event, Range, MOST},
    lock,
    login::{at, plain, Account, Client, Service, Trouble, Turn},
    settle::{settle, Part},
    words::while_last_shows,
    zone::{iso, read_iso, Moment},
    World,
};
use crate::log::{self, Fact};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    collections::HashSet,
    sync::{
        atomic::{AtomicUsize, Ordering},
        Arc, Mutex,
    },
    thread,
};
use url::Url;

pub const SERVICE: Service = Service {
    page: "https://accounts.google.com/o/oauth2/v2/auth",
    token: "https://oauth2.googleapis.com/token",
    scopes: &SCOPES,
    host: "127.0.0.1",
    extra: &[("access_type", "offline"), ("prompt", "consent select_account")],
    scopes_again: false,
    enough: |scope| SCOPES.iter().all(|own| scope.split(' ').any(|given| given == *own)),
    file: "google-authorization.json",
};
const SCOPES: [&str; 2] = [
    "https://www.googleapis.com/auth/calendar.events.readonly",
    "https://www.googleapis.com/auth/calendar.calendarlist.readonly",
];
const CACHE: &str = "google-calendar-cache.json";
const CHOSEN: usize = 20;
const NAMELESS: &str = "忙碌（名称未提供）";

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Calendar {
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub selected: bool,
    #[serde(default)]
    pub primary: bool,
    pub access_role: String,
}
#[derive(Clone, Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct State {
    pub configured: bool,
    pub connected: bool,
    pub authorizing: bool,
    pub refreshing: bool,
    pub reconnect_required: bool,
    pub calendars: Vec<Calendar>,
    pub events: Vec<Event>,
    pub last_synced: Option<Moment>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub range: Option<Range>,
    pub error: String,
}
pub struct Google {
    world: Arc<World>,
    account: Account,
    state: Mutex<State>,
    /// What was chosen in the old app, until the account is connected again.
    chosen: Mutex<Vec<Calendar>>,
    viewed: Mutex<Option<Range>>,
    channel: &'static str,
}

fn words(trouble: Trouble) -> &'static str {
    match trouble {
        Trouble::App => "这个版本连不了 Google，请更新应用，或粘贴日历链接",
        Trouble::Denied => "没有登录成功，请再试一次",
        Trouble::Closed => "学校没有开放，需要管理员允许",
        Trouble::Again | Trouble::Http(401) => "要重新登录",
        Trouble::Permission => "登录时请勾选两项日历权限，再登录一次",
        Trouble::TooManyLists => "最多选 20 个，先去掉一个",
        Trouble::TooMuch => "日程太多，请少选几个日历",
        Trouble::Http(403) => "没有权限读取，请检查账号",
        Trouble::Http(404) => "这个日历已经不在了，请去掉它",
        Trouble::Http(429) => "读得太频繁，过一会儿再试",
        Trouble::Http(500..) | Trouble::Slow => "服务器没有回应",
        Trouble::Http(_) | Trouble::Unreadable => "没读出来",
        Trouble::LoginSlow => "等得太久了，请重新登录",
        Trouble::Cancelled => "已取消",
        Trouble::Storage => "没存上，请再试一次",
        Trouble::Offline => "没有网络",
    }
}
fn can_read(role: &str) -> bool {
    matches!(role, "reader" | "writer" | "writerWithoutPrivateAccess" | "owner")
}

impl Google {
    pub fn new(world: Arc<World>, client: Option<Client>, channel: &'static str) -> Google {
        let account = Account::new(world.clone(), &SERVICE, client);
        Google { world, account, state: Mutex::default(), chosen: Mutex::default(), viewed: Mutex::default(), channel }
    }
    pub fn state(&self) -> State {
        lock(&self.state).clone()
    }
    fn change(&self, act: impl FnOnce(&mut State)) -> State {
        act(&mut lock(&self.state));
        self.world.tell(self.channel, || json!(self.state()));
        self.state()
    }
    pub fn load(&self) {
        self.account.load();
        let (known, connected) = (self.account.known(), self.account.connected());
        let mut state = lock(&self.state);
        (state.configured, state.connected) = (known, connected);
        let cache = self.world.store.read(CACHE);
        if let (false, Some(cache)) = (connected, &cache) {
            *lock(&self.chosen) = read_list(&cache["calendars"], 1000, |_: &Calendar| true);
        }
        if let (true, Some(cache)) = (connected, cache) {
            state.calendars = read_list(&cache["calendars"], 1000, |_: &Calendar| true);
            state.events = read_list(&cache["events"], MOST, |event: &Event| event.good() && event.calendar_id.is_some());
            state.range = serde_json::from_value(cache["range"].clone()).ok().filter(Range::good);
            state.last_synced = cache["lastSynced"].as_i64();
        }
    }
    /// Whether it can be asked without the user.
    pub fn is_live(&self) -> bool {
        let state = lock(&self.state);
        state.connected && !state.reconnect_required
    }
    pub fn connect(&self) -> State {
        let turn = self.account.begin(|| {
            let mut state = lock(&self.state);
            let may = !state.authorizing && state.configured;
            if may {
                (state.authorizing, state.refreshing) = (true, false);
                state.error.clear();
            }
            may
        });
        let Some(turn) = turn else { return self.state() };
        self.change(|_| ());
        let done = self.account.sign_in(&turn).and_then(|()| {
            self.account.if_mine(&turn, || {
                // Another account may have signed in; nothing of the last one stays.
                let calendars = std::mem::take(&mut *lock(&self.chosen));
                self.replace(State { configured: true, connected: true, calendars, ..Default::default() })
            })
        });
        match done {
            Ok(()) => self.refresh(),
            Err(trouble) => {
                self.report("google.connect-failed", trouble);
                // The last connection, if there is one, goes on as before.
                let _ = self.account.if_mine(&turn, || {
                    let mut state = lock(&self.state);
                    state.authorizing = false;
                    state.error = words(trouble).into();
                    Ok(())
                });
                self.change(|_| ())
            }
        }
    }
    pub fn cancel(&self) -> State {
        if lock(&self.state).authorizing {
            self.account.cancel();
        }
        self.state()
    }
    fn report(&self, event: &'static str, trouble: Trouble) {
        log::warn(event, &[("why", Fact::Word(trouble.name())), ("status", Fact::Number(trouble.status()))]);
    }
    /// Saved first: what is shown is also there at the next start.
    fn replace(&self, next: State) -> Result<(), Trouble> {
        let body = json!({
            "calendars": next.calendars, "events": next.events,
            "lastSynced": next.last_synced, "range": next.range,
        });
        self.world.store.write(CACHE, &body)?;
        *lock(&self.state) = next;
        Ok(())
    }

    fn calendars(&self, turn: &Turn) -> Result<Vec<Calendar>, Trouble> {
        let before = lock(&self.state).calendars.clone();
        let mut all = vec![];
        self.pages(at("https://www.googleapis.com/calendar/v3/users/me/calendarList"), &[
            ("maxResults", "250"),
            ("showHidden", "true"),
            ("fields", "nextPageToken,items(id,summary,summaryOverride,selected,primary,accessRole,deleted)"),
        ], turn, |item| {
            let text = |name: &str| item[name].as_str().filter(|text| !text.is_empty());
            let Some(id) = item["id"].as_str().filter(|_| item["deleted"] != true) else { return Ok(()) };
            let role = cut(text("accessRole").unwrap_or_default(), 100);
            let primary = item["primary"] == true;
            let chosen = before.iter().find(|own| own.id == id).map(|own| own.selected);
            all.push(Calendar {
                id: id.into(),
                name: cut(text("summaryOverride").or(text("summary")).unwrap_or("未命名日历"), 200).into(),
                primary,
                selected: can_read(role) && chosen.or(item["selected"].as_bool()).unwrap_or(primary),
                access_role: role.into(),
            });
            if all.len() > 1000 { Err(Trouble::TooManyLists) } else { Ok(()) }
        })?;
        Ok(all)
    }
    fn events(&self, calendar: &Calendar, ranges: &[Range], turn: &Turn) -> Result<Vec<Event>, Trouble> {
        let mut list = at("https://www.googleapis.com/calendar/v3/calendars");
        // The identifier is one piece of the path, whatever signs it has.
        list.path_segments_mut().expect("a path").extend([&calendar.id, "events"]);
        let mut all: Vec<Event> = vec![];
        let mut places = std::collections::HashMap::new();
        for range in ranges {
            let (from, to) = (iso(range.from), iso(range.to));
            self.pages(list.clone(), &[
                ("timeMin", &from),
                ("timeMax", &to),
                ("singleEvents", "true"),
                ("showDeleted", "false"),
                ("orderBy", "startTime"),
                ("maxResults", "2500"),
                ("fields", "nextPageToken,items(id,iCalUID,summary,description,location,status,start,end)"),
            ], turn, |item| {
                if let Some(event) = event(item, calendar) {
                    match places.get(&event.id) {
                        Some(at) => all[*at] = event,
                        None => {
                            places.insert(event.id.clone(), all.len());
                            all.push(event);
                        }
                    }
                }
                if all.len() > MOST { Err(Trouble::TooMuch) } else { Ok(()) }
            })?;
        }
        Ok(all)
    }
    /// Every item of a list that comes in pages.
    fn pages(
        &self,
        list: Url,
        fields: &[(&str, &str)],
        turn: &Turn,
        mut take: impl FnMut(&Value) -> Result<(), Trouble>,
    ) -> Result<(), Trouble> {
        let mut seen = HashSet::new();
        let mut page = String::new();
        loop {
            let mut url = list.clone();
            url.query_pairs_mut().extend_pairs(fields);
            if !page.is_empty() {
                url.query_pairs_mut().append_pair("pageToken", &page);
            }
            let answer = self.account.get(&url, turn)?;
            for item in answer["items"].as_array().into_iter().flatten() {
                take(item)?;
            }
            page = answer["nextPageToken"].as_str().unwrap_or_default().to_string();
            if page.is_empty() {
                return Ok(());
            }
            if !seen.insert(page.clone()) || seen.len() > 20 {
                return Err(Trouble::TooMuch);
            }
        }
    }

    pub fn refresh(&self) -> State {
        let turn = self.account.begin(|| {
            let mut state = lock(&self.state);
            let may = state.connected && !state.authorizing && !state.refreshing;
            if may {
                state.refreshing = true;
                state.error.clear();
            }
            may
        });
        let Some(turn) = turn else { return self.state() };
        self.change(|_| ());
        while match self.work(&turn) {
            Ok(again) => again,
            Err(trouble) => {
                self.report("google.refresh-failed", trouble);
                let _ = self.account.if_mine(&turn, || {
                    let mut state = lock(&self.state);
                    state.refreshing = false;
                    state.error = while_last_shows(words(trouble), state.last_synced.is_some());
                    state.reconnect_required = trouble.needs_login();
                    Ok(())
                });
                false
            }
        } {}
        self.change(|_| ())
    }
    /// Whether another week is looked at by now.
    fn work(&self, turn: &Turn) -> Result<bool, Trouble> {
        let calendars = self.calendars(turn)?;
        self.account.if_mine(turn, || {
            lock(&self.state).calendars = calendars.clone();
            Ok(())
        })?;
        self.change(|_| ());
        let chosen: Vec<&Calendar> = calendars.iter().filter(|calendar| calendar.selected).collect();
        if chosen.len() > CHOSEN {
            return Err(Trouble::TooManyLists);
        }
        let viewed = *lock(&self.viewed);
        let ranges = windows((self.world.now)(), viewed, &(self.world.zone)());
        // Three at a time.
        let (next, loaded) = (AtomicUsize::new(0), Mutex::new(vec![None; chosen.len()]));
        thread::scope(|scope| {
            for _ in 0..chosen.len().min(3) {
                scope.spawn(|| loop {
                    let at = next.fetch_add(1, Ordering::Relaxed);
                    let Some(calendar) = chosen.get(at) else { return };
                    let events = self.events(calendar, &ranges, turn);
                    // What concerns the whole account ends the rest.
                    if events.as_ref().is_err_and(|why| ends_all(*why)) {
                        next.store(chosen.len(), Ordering::Relaxed);
                    }
                    lock(&loaded)[at] = Some(events);
                });
            }
        });
        let mut parts = vec![];
        for (calendar, loaded) in chosen.iter().zip(lock(&loaded).drain(..).collect::<Vec<_>>()) {
            parts.push(match loaded {
                Some(Ok(events)) => Part::Loaded(events),
                Some(Err(why)) if ends_all(why) => return Err(why),
                Some(Err(why)) => {
                    self.report("google.calendar-failed", why);
                    Part::Failed(format!("{}：{}", calendar.name, words(why)))
                }
                None => Part::Failed(String::new()),
            });
        }
        self.account.if_mine(turn, || {
            let mut next = self.state();
            let old = |at: usize| {
                let own = |event: &&Event| event.calendar_id.as_deref() == Some(chosen[at].id.as_str());
                next.events.iter().filter(own).cloned().collect()
            };
            let done = settle(parts, old, next.last_synced, (self.world.now)());
            next.events = merge(done.parts)?;
            next.reconnect_required = false;
            next.last_synced = done.last_synced;
            if done.errors.is_empty() {
                next.range = viewed;
            }
            next.error = done.errors.first().cloned().unwrap_or_default();
            // Held until `refreshing` is over, so a week chosen right now is not forgotten.
            let now_viewed = lock(&self.viewed);
            next.refreshing = done.errors.is_empty() && *now_viewed != viewed;
            let again = next.refreshing;
            self.replace(next)?;
            Ok(again)
        })
    }
    pub fn select(&self, ids: &[String]) -> State {
        {
            let mut state = lock(&self.state);
            if state.authorizing || state.refreshing {
                return state.clone();
            }
            if ids.len() > CHOSEN {
                drop(state);
                return self.change(|state| state.error = words(Trouble::TooManyLists).into());
            }
            for calendar in &mut state.calendars {
                calendar.selected = can_read(&calendar.access_role) && ids.contains(&calendar.id);
            }
        }
        self.change(|_| ());
        self.refresh()
    }
    pub fn set_range(&self, range: Range) -> State {
        {
            let mut viewed = lock(&self.viewed);
            if *viewed == Some(range) && lock(&self.state).range == Some(range) {
                return self.state();
            }
            *viewed = Some(range);
        }
        self.refresh()
    }
    pub fn disconnect(&self) -> State {
        let (token, cleared) = self.account.forget(|| {
            let mut state = lock(&self.state);
            *state = State { configured: state.configured, ..Default::default() };
            lock(&self.chosen).clear();
            self.world.store.clear(CACHE)
        });
        let done = cleared.map_err(Trouble::from).and_then(|()| match &token {
            // Asked for only when the user disconnects.
            Some(token) => self.account.revoke("https://oauth2.googleapis.com/revoke", token),
            None => Ok(()),
        });
        if let Err(trouble) = done {
            self.report("google.disconnect-failed", trouble);
            lock(&self.state).error = "这里已经断开。Google 账号里的授权没撤销成功，可以到账号的“第三方应用”里撤销".into();
        }
        self.change(|_| ())
    }
}
fn ends_all(trouble: Trouble) -> bool {
    trouble.needs_login() || matches!(trouble, Trouble::TooMuch | Trouble::Cancelled)
}

/// A timed event that takes place, or nothing: whole days are not planned by the hour.
pub fn event(item: &Value, calendar: &Calendar) -> Option<Event> {
    let when = |name: &str| read_iso(item[name]["dateTime"].as_str()?);
    let (start, end, id) = (when("start")?, when("end")?, item["id"].as_str()?);
    if item["status"] == "cancelled" || end <= start {
        return None;
    }
    let text = |name: &str, most: usize| cut(item[name].as_str().unwrap_or_default(), most).to_string();
    // The identity calendars share: the same event read through a link before keeps its mark.
    let shared = text("iCalUID", 1000);
    let identity = if shared.is_empty() { format!("{}:{id}", calendar.id) } else { shared };
    let title = text("summary", 300);
    Some(Event {
        id: format!("subscription:{}", mark(&format!("{identity}:{start}"))),
        title: if title.is_empty() { NAMELESS.into() } else { title },
        start,
        end,
        source: "subscription".into(),
        calendar_id: Some(calendar.id.clone()),
        calendar_name: Some(calendar.name.clone()),
        description: Some(cut(&plain(&text("description", 20_000)), 12_000).into()),
        location: Some(text("location", 2000)),
        ..Default::default()
    })
}
/// An event can be in several calendars and is shown once. A new copy wins over a kept one, and
/// one with a name over one that only says "busy".
fn merge(parts: Vec<(Vec<Event>, bool)>) -> Result<Vec<Event>, Trouble> {
    let busy = |event: &Event| matches!(event.title.trim().to_lowercase().as_str(), "busy" | "忙碌" | NAMELESS);
    let mut all: Vec<Event> = vec![];
    let mut places = std::collections::HashMap::new();
    for kept in [true, false] {
        for event in parts.iter().filter(|part| part.1 == kept).flat_map(|part| &part.0) {
            let Some(at) = places.get(&event.id).copied() else {
                places.insert(event.id.clone(), all.len());
                all.push(event.clone());
                continue;
            };
            let old: &mut Event = &mut all[at];
            if busy(old) && !busy(event) {
                *old = event.clone();
            } else if busy(old) || !busy(event) {
                let some = |new: &Option<String>, old: &Option<String>| {
                    new.clone().filter(|text| !text.is_empty()).or(old.clone())
                };
                let (description, location) = (some(&event.description, &old.description), some(&event.location, &old.location));
                *old = Event { description, location, ..event.clone() };
            }
        }
    }
    if all.len() > MOST {
        return Err(Trouble::TooMuch);
    }
    all.sort_by_key(|event| event.start);
    Ok(all)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn calendar(id: &str) -> Calendar {
        Calendar { id: id.into(), name: "工作".into(), selected: true, primary: true, access_role: "owner".into() }
    }
    fn item(changes: Value) -> Value {
        let mut item = json!({ "id": "one", "summary": "评审",
            "start": { "dateTime": "2026-12-17T10:00:00+08:00" }, "end": { "dateTime": "2026-12-17T11:00:00+08:00" } });
        for (name, value) in changes.as_object().unwrap() {
            item[name] = value.clone();
        }
        item
    }

    #[test]
    fn an_event_comes_with_its_calendar_and_a_lasting_identity() {
        let own = event(&item(json!({ "description": "a<br>b &amp; c<p>d</p>" })), &calendar("1")).unwrap();
        let mark = own.id.strip_prefix("subscription:").unwrap();
        assert!(mark.len() == 32 && mark.bytes().all(|letter| letter.is_ascii_hexdigit()));
        assert_eq!((own.title.as_str(), own.calendar_name.as_deref()), ("评审", Some("工作")));
        assert_eq!(own.description.as_deref(), Some("a\nb & cd\n"));
        assert_eq!(own.end - own.start, 3_600_000);
        // The same event in another calendar, and through a link, is the same.
        let shared = |id: &str, from: &str| event(&item(json!({ "iCalUID": "uid@x", "id": id })), &calendar(from)).unwrap().id;
        assert_eq!(shared("one", "1"), shared("other", "2"));
    }
    #[test]
    fn what_does_not_take_place_by_the_hour_is_left_out() {
        for changes in [
            json!({ "status": "cancelled" }),
            json!({ "start": { "date": "2026-12-17" }, "end": { "date": "2026-12-18" } }),
            json!({ "end": { "dateTime": "2026-12-17T09:00:00+08:00" } }),
            json!({ "id": 42 }),
        ] {
            assert_eq!(event(&item(changes.clone()), &calendar("1")), None, "{changes}");
        }
        assert_eq!(event(&Value::Null, &calendar("1")), None);
    }
    #[test]
    fn a_copy_with_a_name_wins_over_one_that_only_says_busy() {
        let busy = event(&item(json!({ "summary": "" })), &calendar("1")).unwrap();
        assert_eq!(busy.title, NAMELESS);
        let named = Event { title: "评审".into(), location: Some("3F".into()), ..busy.clone() };
        let bare = Event { location: Some(String::new()), ..named.clone() };
        for copies in [vec![busy.clone(), named.clone(), bare.clone()], vec![named.clone(), busy, bare]] {
            let Ok(all) = merge(vec![(copies, false)]) else { panic!("too many") };
            assert_eq!(all, [named.clone()], "with its name and its place");
        }
    }
}
