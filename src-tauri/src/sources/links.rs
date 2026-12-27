//! The calendar links and files the user added: at most ten, listed in `calendar-links.json`,
//! each with a file of its own. The file comes first and the list after it, so a crash between
//! them leaves nothing half added; removing goes the other way round and can be done again.

use super::{
    calendar::Provider,
    download::{address, download, Resource},
    kinds::{Event, Range, Snapshot},
    link::{good_file, read, Link, Text, TIME},
    lock,
    net::Stop,
    store::new_id,
    words::Fault,
    zone::DAY,
    World,
};
use crate::log::{self, Fact};
use serde::Serialize;
use serde_json::{json, Value};
use std::{
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex, Weak,
    },
    thread,
};

const MOST: usize = 10;
/// The old app's links can come on top of ten new ones (`old`); none of them is dropped.
const LISTED: usize = 30;
const FILE: &str = "calendar-links.json";
const BUSY: &str = "上一个还没读完，请等一下";
const FULL: &str = "最多 10 个，先移除不用的";

#[derive(Debug, Serialize)]
pub struct Item {
    pub id: String,
    provider: &'static str,
    pub kind: &'static str,
    pub snapshot: Snapshot,
}
#[derive(Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct State {
    pub sources: Vec<Item>,
    pub error: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub added_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub pdf: Option<Pdf>,
}
#[derive(Debug, Serialize)]
pub struct Pdf {
    pub name: String,
    pub base64: String,
}
/// What a file holds, before it is taken in.
#[derive(Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Preview {
    pub token: String,
    pub name: String,
    pub event_count: usize,
    pub task_count: usize,
    pub examples: Vec<Event>,
    pub warnings: Vec<String>,
    pub error: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub existing_id: Option<String>,
}
struct Draft {
    token: String,
    name: String,
    text: String,
    /// The import it replaces.
    instead: Option<String>,
    id: String,
}
#[derive(Default)]
struct Inner {
    all: Vec<(String, Arc<Link>)>,
    /// On its way in: not listed yet, but told the week.
    adding: Option<Arc<Link>>,
    range: Option<Range>,
    draft: Option<Draft>,
    drafts: u64,
    error: String,
}
pub struct Links {
    world: Arc<World>,
    me: Weak<Links>,
    inner: Mutex<Inner>,
    busy: AtomicBool,
    channel: &'static str,
}
/// One addition, import or removal at a time.
struct Turn<'a>(&'a Links);
impl Drop for Turn<'_> {
    fn drop(&mut self) {
        lock(&self.0.inner).adding = None;
        self.0.busy.store(false, Ordering::Release);
    }
}

impl Links {
    pub fn new(world: Arc<World>, channel: &'static str) -> Arc<Links> {
        Arc::new_cyclic(|me| Links {
            world,
            me: me.clone(),
            inner: Mutex::default(),
            busy: AtomicBool::new(false),
            channel,
        })
    }
    fn begin(&self) -> Option<Turn<'_>> {
        (!self.busy.swap(true, Ordering::AcqRel)).then_some(Turn(self))
    }
    pub fn state(&self) -> State {
        let inner = lock(&self.inner);
        let item = |(id, link): &(String, Arc<Link>)| Item {
            id: id.clone(),
            provider: link.provider().name(),
            kind: if link.is_import() { "file" } else { "feed" },
            snapshot: link.state(),
        };
        State { sources: inner.all.iter().map(item).collect(), error: inner.error.clone(), ..Default::default() }
    }
    fn failed(&self, error: impl Into<String>) -> State {
        State { error: error.into(), ..self.state() }
    }
    fn publish(&self) {
        self.world.tell(self.channel, || json!(self.state()));
    }
    fn create(&self, id: &str, provider: Provider, import: bool) -> Arc<Link> {
        let me = self.me.clone();
        let changed = move |_: &Link| {
            if let Some(links) = me.upgrade() {
                links.publish();
            }
        };
        Arc::new(Link::new(self.world.clone(), provider, format!("{id}.json"), import.then(|| id.into()), changed))
    }
    fn list(all: &[(String, Arc<Link>)]) -> Value {
        let item = |(id, link): &(String, Arc<Link>)| {
            json!({ "id": id, "provider": link.provider().name(), "kind": if link.is_import() { "file" } else { "feed" } })
        };
        json!({ "sources": all.iter().map(item).collect::<Vec<_>>() })
    }
    pub fn load(&self) {
        let file = self.world.store.read(FILE).unwrap_or_default();
        let mut all: Vec<(String, Arc<Link>)> = vec![];
        for item in file["sources"].as_array().into_iter().flatten().take(LISTED) {
            let (id, provider) = (item["id"].as_str().unwrap_or_default(), item["provider"].as_str().unwrap_or_default());
            let known = all.iter().any(|(own, _)| own == id);
            if let (true, false, Some(provider)) = (good_id(id), known, Provider::read(provider)) {
                all.push((id.into(), self.create(id, provider, item["kind"] == "file")));
            }
        }
        for (_, link) in &all {
            link.load();
        }
        lock(&self.inner).all = all;
    }
    pub fn each(&self) -> Vec<Arc<Link>> {
        lock(&self.inner).all.iter().map(|(_, link)| link.clone()).collect()
    }
    fn find(&self, id: &str) -> Option<Arc<Link>> {
        lock(&self.inner).all.iter().find(|(own, _)| own == id).map(|(_, link)| link.clone())
    }
    /// Lists it, or leaves nothing of it.
    fn take_in(&self, id: &str, link: &Arc<Link>) -> Result<(), Fault> {
        let mut inner = lock(&self.inner);
        let mut all = inner.all.clone();
        all.push((id.into(), link.clone()));
        if let Err(fault) = self.world.store.write(FILE, &Links::list(&all)) {
            drop(inner);
            let _ = link.remove();
            return Err(fault);
        }
        inner.all = all;
        inner.error.clear();
        Ok(())
    }

    pub fn add(&self, link: &str, provider: Provider) -> State {
        let Some(_turn) = self.begin() else { return self.failed(BUSY) };
        let url = match address(link) {
            Ok(url) => url,
            Err(fault) => return self.failed(fault.words()),
        };
        // Read before anything is made of it: a PDF timetable goes back to the page.
        let resource = download(&*self.world.net, url.clone(), true, &Stop::after(TIME));
        let text = match resource {
            Ok(Resource::Calendar(text)) => text,
            Ok(Resource::Pdf { name, base64 }) => {
                return State { pdf: Some(Pdf { name, base64 }), error: String::new(), ..self.state() }
            }
            Err(fault) => {
                log::warn("links.add-failed", &[("why", Fact::Word(fault.name()))]);
                return self.failed(fault.words());
            }
        };
        let (known, full, range) = {
            let inner = lock(&self.inner);
            let known = inner.all.iter().find(|(_, own)| own.leads_to(&url)).cloned();
            (known, inner.all.len() >= MOST, inner.range)
        };
        if let Some((id, own)) = known {
            let error = own.renew(Some(url), Text::Given(text)).error;
            return State { added_id: Some(id), error, ..self.state() };
        }
        if full {
            return self.failed(FULL);
        }
        let id = format!("link-{}", new_id());
        let own = self.create(&id, provider, false);
        lock(&self.inner).adding = Some(own.clone());
        if let Some(range) = range {
            own.set_range(range);
        }
        let shown = own.renew(Some(url), Text::Given(text));
        if !shown.error.is_empty() || !shown.configured {
            let _ = own.remove();
            return self.failed(if shown.error.is_empty() { "日历没读出来，请再试一次".into() } else { shown.error });
        }
        if let Err(fault) = self.take_in(&id, &own) {
            log::warn("links.add-failed", &[("why", Fact::Word(fault.name()))]);
            return self.failed(fault.words());
        }
        self.publish();
        State { added_id: Some(id), ..self.state() }
    }

    pub fn preview(&self, name: &str, text: String, instead: Option<&str>) -> Preview {
        let failed = |error: &str| Preview { error: error.into(), ..Default::default() };
        let Some(_turn) = self.begin() else { return failed(BUSY) };
        self.cancel();
        if !good_file(name, &text) {
            return failed("这不是日历文件，或超过 8 MB");
        }
        let (mine, same, full) = {
            let inner = lock(&self.inner);
            let same = inner.all.iter().find(|(_, own)| own.holds(&text)).map(|(id, _)| id.clone());
            (inner.drafts, same, inner.all.len() >= MOST)
        };
        if instead.is_some_and(|id| !self.find(id).is_some_and(|own| own.is_import())) {
            return failed("只有文件能换成新文件");
        }
        if same.is_some() && same.as_deref() != instead {
            return Preview { existing_id: same, ..failed("这份文件已经导入过") };
        }
        if instead.is_none() && full {
            return failed(FULL);
        }
        let id = instead.map_or_else(|| format!("link-{}", new_id()), str::to_string);
        // The week of its first event says most about a file.
        let now = (self.world.now)();
        let read = |range| read(&text, name, range, Provider::Ical, Some(&id), now, &self.world);
        let seen = read(None).and_then(|(shown, content)| match content.first {
            Some(first) => read(Some(Range { from: first, to: first + 7 * DAY })),
            None => Ok((shown, content)),
        });
        let (mut shown, content) = match seen {
            Ok(seen) => seen,
            Err(fault) => return failed(fault.file_words()),
        };
        shown.events.truncate(8);
        let mut inner = lock(&self.inner);
        if inner.drafts != mine {
            return failed("已取消");
        }
        let token = new_id();
        inner.draft = Some(Draft { token: token.clone(), name: name.into(), text, instead: instead.map(str::to_string), id });
        Preview {
            token,
            name: name.into(),
            event_count: content.event_count,
            task_count: content.task_count,
            examples: shown.events,
            warnings: shown.import_warnings,
            ..Default::default()
        }
    }
    pub fn cancel(&self) {
        let mut inner = lock(&self.inner);
        inner.draft = None;
        inner.drafts += 1;
    }
    pub fn commit(&self, token: &str) -> State {
        let late = "等得太久了，请重新选择文件";
        let Some(_turn) = self.begin() else { return self.failed(late) };
        let (id, name, text, instead, range) = {
            let inner = lock(&self.inner);
            let Some(draft) = inner.draft.as_ref().filter(|draft| draft.token == token) else {
                drop(inner);
                return self.failed(late);
            };
            (draft.id.clone(), draft.name.clone(), draft.text.clone(), draft.instead.is_some(), inner.range)
        };
        let old = self.find(&id).filter(|own| own.is_import());
        if instead && old.is_none() {
            return self.failed("原来的文件已经移除，请重新导入");
        }
        let own = old.unwrap_or_else(|| self.create(&id, Provider::Ical, true));
        lock(&self.inner).adding = Some(own.clone());
        if let Some(range) = range {
            own.set_range(range);
        }
        let done = own.import(&name, text).and_then(|()| if instead { Ok(()) } else { self.take_in(&id, &own) });
        if let Err(fault) = done {
            log::warn("links.import-failed", &[("why", Fact::Word(fault.name()))]);
            return self.failed(fault.file_words());
        }
        self.cancel();
        self.publish();
        State { added_id: Some(id), ..self.state() }
    }

    pub fn refresh(&self, id: &str) -> State {
        if let Some(link) = self.find(id) {
            link.refresh();
        }
        self.state()
    }
    pub fn remove(&self, id: &str) -> State {
        let Some(_turn) = self.begin() else { return self.failed(BUSY) };
        let Some(link) = self.find(id) else { return self.state() };
        let done = link.remove().and_then(|()| {
            let mut inner = lock(&self.inner);
            let all: Vec<_> = inner.all.iter().filter(|(own, _)| own != id).cloned().collect();
            self.world.store.write(FILE, &Links::list(&all))?;
            inner.all = all;
            Ok(())
        });
        lock(&self.inner).error = match done {
            Ok(()) => String::new(),
            Err(fault) => {
                log::warn("links.remove-failed", &[("why", Fact::Word(fault.name()))]);
                "没有移除成功，请再试一次".into()
            }
        };
        self.publish();
        self.state()
    }
    pub fn set_range(&self, range: Range) -> State {
        let all: Vec<Arc<Link>> = {
            let mut inner = lock(&self.inner);
            inner.range = Some(range);
            inner.all.iter().map(|(_, link)| link).chain(&inner.adding).cloned().collect()
        };
        // One that has to be asked again does not keep the others waiting.
        thread::scope(|scope| {
            for link in &all {
                scope.spawn(|| link.set_range(range));
            }
        });
        self.state()
    }
}
/// Such an identifier becomes the name of a file.
pub fn good_id(id: &str) -> bool {
    id.strip_prefix("link-").is_some_and(|rest| {
        rest.len() == 36 && rest.bytes().all(|byte| byte.is_ascii_hexdigit() && !byte.is_ascii_uppercase() || byte == b'-')
    })
}
