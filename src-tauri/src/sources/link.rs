//! One calendar link or imported file: its address or text, what it says, and what the page is
//! shown of it. A refresh that fails keeps the last good content (P-06).

use super::{
    calendar::{self, Provider},
    download::{address, download, Resource},
    kinds::{cut, read_list, Event, Range, Snapshot, Span, Task, MOST},
    lock,
    net::Stop,
    store::Secret,
    words::{while_last_shows, Fault},
    zone::Moment,
    World,
};
use crate::log::{self, Fact};
use serde_json::json;
use std::{
    sync::{Arc, Mutex},
    time::Duration,
};
use url::Url;

pub const TIME: Duration = Duration::from_secs(20);
const UNREADABLE: &str = "文件读不出来了，请换成新文件";

pub struct Link {
    world: Arc<World>,
    provider: Provider,
    file: String,
    /// Imported from a file: read once, never asked for again. Its items carry its own mark, so
    /// that two files do not mix.
    import: Option<String>,
    changed: Box<dyn Fn(&Link) + Send + Sync>,
    state: Mutex<State>,
}
#[derive(Default)]
struct State {
    /// The link, or for an import the name of its file.
    from: Secret,
    /// The calendar as it came, to look at another week without asking again.
    text: Option<Arc<Secret>>,
    /// Where all its events are in what is shown.
    span: Option<Range>,
    viewed: Option<Range>,
    /// Counts what replaces the content; work of an older turn is dropped.
    turn: u64,
    stop: Option<Stop>,
    shown: Snapshot,
}
/// Where a refresh takes the calendar from.
pub enum Text {
    Asked,
    /// The last one, if there is one.
    Kept,
    Given(String),
}

impl Link {
    pub fn new(
        world: Arc<World>,
        provider: Provider,
        file: String,
        import: Option<String>,
        changed: impl Fn(&Link) + Send + Sync + 'static,
    ) -> Link {
        Link { world, provider, file, import, changed: Box::new(changed), state: Mutex::default() }
    }
    pub fn provider(&self) -> Provider {
        self.provider
    }
    pub fn is_import(&self) -> bool {
        self.import.is_some()
    }
    pub fn state(&self) -> Snapshot {
        lock(&self.state).shown.clone()
    }
    pub fn leads_to(&self, link: &Url) -> bool {
        !self.is_import() && lock(&self.state).from.open() == link.as_str()
    }
    pub fn holds(&self, text: &str) -> bool {
        self.is_import() && lock(&self.state).text.as_ref().is_some_and(|own| own.open() == text)
    }
    /// Whether it can be asked again.
    pub fn is_live(&self) -> bool {
        !self.is_import() && !lock(&self.state).from.is_empty()
    }

    /// The last good content, before anything is asked.
    pub fn load(&self) {
        let file = self.world.store.read(&self.file);
        if self.is_import() {
            let saved = file.and_then(|file| {
                let text = self.world.store.open(&file["encrypted"])?;
                let name = file["name"].as_str().filter(|name| good_file(name, text.open()))?.to_string();
                let (mut shown, span) = self.read(text.open(), &name, None).ok()?;
                shown.last_synced = file["importedAt"].as_i64();
                Some((Secret::new(name), text, shown, span))
            });
            let mut state = lock(&self.state);
            match saved {
                Some((name, text, shown, span)) => {
                    *state = State { from: name, text: Some(Arc::new(text)), shown, span: Some(span), ..Default::default() }
                }
                None => state.shown.error = UNREADABLE.into(),
            }
            return;
        }
        // No file, or a damaged one: nothing is connected here.
        let Some(file) = file else { return };
        let Some(link) = self.world.store.open(&file["address"]).and_then(|own| address(own.open()).ok()) else { return };
        let mut state = lock(&self.state);
        state.shown = Snapshot {
            configured: true,
            source_label: link.host_str().unwrap_or_default().into(),
            calendar_name: cut(file["calendarName"].as_str().unwrap_or_default(), 200).into(),
            events: read_list(&file["events"], MOST, Event::good),
            tasks: read_list(&file["tasks"], MOST, |task: &Task| task.provider == self.provider.name()),
            last_synced: file["lastSynced"].as_i64(),
            range: serde_json::from_value(file["range"].clone()).ok().filter(Range::good),
            import_warnings: read_list(&file["importWarnings"], 100, |_: &String| true),
            ..Default::default()
        };
        state.span = Range::read(&file["span"]);
        state.from = Secret::new(link);
    }
    pub fn refresh(&self) -> Snapshot {
        self.renew(None, Text::Asked)
    }
    /// The week the page looks at. What is on its way takes it into account.
    pub fn set_range(&self, range: Range) -> Snapshot {
        {
            let mut state = lock(&self.state);
            if state.viewed == Some(range) && state.shown.range == Some(range) {
                return state.shown.clone();
            }
            state.viewed = Some(range);
            // Before the first download of this start: what was saved is enough for this week.
            if state.text.is_none() && state.span.is_some_and(|span| span.covers(&range)) {
                state.shown.range = Some(range);
                drop(state);
                (self.changed)(self);
                return self.state();
            }
        }
        self.renew(None, Text::Kept)
    }
    /// `to`: another link than the own one.
    pub fn renew(&self, to: Option<Url>, text: Text) -> Snapshot {
        let (from, mine, stop) = {
            let mut state = lock(&self.state);
            let from = to.map_or_else(|| state.from.clone(), Secret::new);
            if from.is_empty() || state.shown.refreshing {
                return state.shown.clone();
            }
            let stop = Stop::after(TIME);
            state.turn += 1;
            state.stop = Some(stop.clone());
            state.shown.refreshing = true;
            state.shown.error.clear();
            (from, state.turn, stop)
        };
        (self.changed)(self);
        let done = self.work(from, mine, text, &stop);
        if let Err(fault) = done {
            log::warn("link.refresh-failed", &[("provider", Fact::Word(self.provider.name())), ("why", Fact::Word(fault.name()))]);
        }
        {
            let mut state = lock(&self.state);
            if state.turn == mine {
                state.shown.refreshing = false;
                if let Err(fault) = done {
                    state.shown.error = while_last_shows(self.words(fault), state.shown.last_synced.is_some());
                }
            }
        }
        (self.changed)(self);
        self.state()
    }
    fn words(&self, fault: Fault) -> &'static str {
        match (self.provider, fault) {
            (Provider::TickTick, Fault::Http(_)) => "没读出来，请在 TickTick 里重新复制“订阅到其他日历”的链接",
            (Provider::TickTick, Fault::EveryMinute) => "有重复待办的格式读不了",
            _ => fault.words(),
        }
    }
    fn work(&self, from: Secret, mine: u64, text: Text, stop: &Stop) -> Result<(), Fault> {
        let kept = match text {
            Text::Kept => lock(&self.state).text.clone(),
            _ => None,
        };
        let link = if self.is_import() { None } else { Some(address(from.open())?) };
        let (text, synced) = match (kept, text, &link) {
            (Some(text), ..) => (text, None),
            (_, Text::Given(text), _) => (Arc::new(Secret::new(text)), Some((self.world.now)())),
            (_, _, None) => match lock(&self.state).text.clone() {
                Some(text) => (text, None),
                None => return Ok(()),
            },
            (_, _, Some(link)) => match download(&*self.world.net, link.clone(), false, stop)? {
                Resource::Calendar(text) => (Arc::new(Secret::new(text)), Some((self.world.now)())),
                Resource::Pdf { .. } => return Err(Fault::Format),
            },
        };
        let label = link.as_ref().map_or(from.open(), |link| link.host_str().unwrap_or_default());
        loop {
            let viewed = lock(&self.state).viewed;
            let (mut next, span) = self.read(text.open(), label, viewed)?;
            // Saved and shown in one go, so nothing that was removed meanwhile comes back.
            let mut state = lock(&self.state);
            if state.turn != mine {
                return Ok(());
            }
            if state.viewed != viewed {
                continue;
            }
            next.last_synced = synced.or(state.shown.last_synced);
            self.save(&from, &text, &next, span)?;
            (state.shown, state.span) = (next, Some(span));
            state.from = from;
            state.text = Some(text);
            return Ok(());
        }
    }
    fn save(&self, from: &Secret, text: &Secret, next: &Snapshot, span: Range) -> Result<(), Fault> {
        let store = &self.world.store;
        if self.is_import() {
            let body = json!({ "name": from.open(), "importedAt": next.last_synced, "encrypted": store.seal(text)? });
            return store.write(&self.file, &body);
        }
        let body = json!({
            "address": store.seal(from)?,
            "events": next.events,
            "tasks": next.tasks,
            "lastSynced": next.last_synced,
            "calendarName": next.calendar_name,
            "range": next.range,
            "span": span,
            "importWarnings": next.import_warnings,
        });
        store.write(&self.file, &body)
    }
    /// What the page is shown of a calendar, and where all its events are in it.
    fn read(&self, text: &str, label: &str, range: Option<Range>) -> Result<(Snapshot, Range), Fault> {
        read(text, label, range, self.provider, self.import.as_deref(), (self.world.now)(), &self.world).map(|(shown, content)| (shown, content.span))
    }
    /// A new file takes the place of the content.
    pub fn import(&self, name: &str, text: String) -> Result<(), Fault> {
        let mine = {
            let mut state = lock(&self.state);
            state.turn += 1;
            state.shown.refreshing = false;
            state.turn
        };
        self.work(Secret::new(name), mine, Text::Given(text), &Stop::after(TIME))?;
        (self.changed)(self);
        Ok(())
    }
    pub fn remove(&self) -> Result<(), Fault> {
        {
            let mut state = lock(&self.state);
            if let Some(stop) = &state.stop {
                stop.now();
            }
            // The turn goes on first: work under way cannot write after this.
            *state = State { turn: state.turn + 1, viewed: state.viewed, ..Default::default() };
            self.world.store.clear(&self.file)?;
        }
        (self.changed)(self);
        Ok(())
    }
}
pub fn good_file(name: &str, text: &str) -> bool {
    let length = name.encode_utf16().count();
    (1..=255).contains(&length) && !name.contains(['\r', '\n', '\0', '/', '\\']) && text.len() <= 8 << 20
}
/// The snapshot, and when the first event begins.
pub fn read(
    text: &str,
    label: &str,
    range: Option<Range>,
    provider: Provider,
    import: Option<&str>,
    now: Moment,
    world: &World,
) -> Result<(Snapshot, calendar::Content), Fault> {
    let list = if provider == Provider::TickTick { "TickTick" } else { label };
    let read = |span| calendar::read(text, now, (span, range), provider, list, (world.zone)());
    let mut content = match read(Span::Wide) {
        Err(Fault::TooMany) => read(Span::Near)?,
        other => other?,
    };
    if let Some(mark) = import {
        if content.event_count + content.task_count == 0 {
            return Err(Fault::Format);
        }
        for event in &mut content.events {
            event.id = format!("{mark}:{}", event.id);
            event.provider = Some("ical".into());
        }
        for task in &mut content.tasks {
            task.id = format!("{mark}:{}", task.id);
        }
        if content.name.is_empty() {
            let lower = label.to_lowercase();
            let ending = [".ics", ".ical"].into_iter().find(|ending| lower.ends_with(ending)).map_or(0, str::len);
            content.name = label.get(..label.len() - ending).unwrap_or(label).into();
        }
    } else if provider == Provider::TickTick {
        for event in &mut content.events {
            event.id = format!("ticktick:{}", event.id);
            event.provider = Some("ticktick".into());
            event.calendar_name = Some("TickTick".into());
        }
    }
    let shown = Snapshot {
        configured: true,
        source_label: label.into(),
        calendar_name: content.name.clone(),
        events: std::mem::take(&mut content.events),
        tasks: std::mem::take(&mut content.tasks),
        range,
        import_warnings: std::mem::take(&mut content.warnings),
        ..Default::default()
    };
    Ok((shown, content))
}
