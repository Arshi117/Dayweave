//! What a calendar file means for the page: its events and tasks in the weeks that are shown.
//! Decides everything from the text, the time and the zone it is given, and asks nothing.

use super::{
    ics::{Component, Property, When, Zones},
    kinds::{cut, mark, Event, Range, Span, Task, MOST},
    rule::{Rule, Until},
    words::Fault,
    zone::{day_key, Moment, Zone, DAY},
};
use serde::Serialize;
use std::collections::{BTreeMap, HashMap};

/// Whose calendar it is. TickTick writes tasks as events: a whole day means a task due then.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Provider {
    Ical,
    TickTick,
}
impl Provider {
    pub fn name(self) -> &'static str {
        match self {
            Provider::Ical => "ical",
            Provider::TickTick => "ticktick",
        }
    }
    pub fn read(name: &str) -> Option<Provider> {
        [Provider::Ical, Provider::TickTick].into_iter().find(|provider| provider.name() == name)
    }
}
#[derive(Debug, Default)]
pub struct Content {
    /// The name the calendar gives itself.
    pub name: String,
    pub events: Vec<Event>,
    pub tasks: Vec<Task>,
    pub warnings: Vec<String>,
    /// All there are in the file, in whatever week.
    pub event_count: usize,
    pub task_count: usize,
    /// One line for each event that can be read, at its first time, however often it repeats.
    pub lines: Vec<Line>,
    /// The names of what is still to be done.
    pub open: Vec<String>,
    /// The events of it are all there, but for the week that is shown beside it.
    pub span: Range,
}
/// One event as the page lists it before a file is taken in.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Line {
    pub title: String,
    pub start: Moment,
    pub all_day: bool,
}

/// One `VEVENT` or `VTODO`.
struct Item<'a> {
    part: &'a Component,
    /// Where it stands in the file.
    place: usize,
    uid: String,
    sequence: i64,
    start: Option<When>,
    /// In milliseconds, or whole days of them.
    length: Option<i64>,
    changes: Option<When>,
}
impl<'a> Item<'a> {
    fn read(place: usize, part: &'a Component, zones: &Zones) -> Item<'a> {
        let when = |name: &str| part.property(name).and_then(|own| zones.when(own, &own.value));
        let start = when("DTSTART");
        let length = match (&start, part.property("DTEND")) {
            (None, _) => None,
            (Some(start), Some(_)) => when("DTEND").and_then(|end| {
                let length = match (start, end) {
                    (When::At(start, _), When::At(end, _)) => end - start,
                    (When::At(start, zone), When::Day(end)) => zone.midnight(end) - start,
                    (When::Day(start), When::Day(end)) => (end - start) * DAY,
                    (When::Day(start), When::At(end, zone)) => (zone.day(end) - start) * DAY,
                };
                (length >= 0).then_some(length)
            }),
            (Some(start), None) => {
                let given = part.property("DURATION").map(|own| duration(&own.value).unwrap_or(0).max(0));
                Some(given.unwrap_or(if matches!(start, When::Day(_)) { DAY } else { 0 }))
            }
        };
        Item {
            uid: part.text("UID").or_else(|| part.text("SUMMARY")).unwrap_or_default(),
            sequence: part.text("SEQUENCE").and_then(|text| text.trim().parse().ok()).unwrap_or(0),
            changes: when("RECURRENCE-ID"),
            start,
            length,
            part,
            place,
        }
    }
    fn status(&self, name: &str) -> bool {
        self.part.property("STATUS").is_some_and(|own| own.value.trim().eq_ignore_ascii_case(name))
    }
    fn cancelled(&self) -> bool {
        self.status("CANCELLED")
    }
    fn done(&self) -> bool {
        self.status("COMPLETED")
            || self.part.property("COMPLETED").is_some()
            || self.part.property("PERCENT-COMPLETE").is_some_and(|own| own.value.trim() == "100")
    }
    fn is_day(&self) -> bool {
        matches!(self.start, Some(When::Day(_)))
    }
}
/// Everything with one identifier: the item itself, and single repeats of it that were changed.
#[derive(Default)]
struct Series<'a> {
    own: Option<Item<'a>>,
    changed: Vec<Item<'a>>,
}
/// One time a series takes place.
struct Turn<'a, 'b> {
    item: &'b Item<'a>,
    start: Moment,
    end: Moment,
    day: Option<i64>,
}

fn duration(text: &str) -> Option<i64> {
    let text = text.trim().to_ascii_uppercase();
    let (sign, text) = match text.strip_prefix('-') {
        Some(rest) => (-1, rest),
        None => (1, text.strip_prefix('+').unwrap_or(&text)),
    };
    let (mut sum, mut number, mut clock, mut any) = (0i64, String::new(), false, false);
    for letter in text.strip_prefix('P')?.chars() {
        let unit = match letter {
            '0'..='9' if number.len() < 10 => {
                number.push(letter);
                continue;
            }
            'T' if number.is_empty() => {
                clock = true;
                continue;
            }
            'W' => 7 * DAY,
            'D' => DAY,
            'H' if clock => 3_600_000,
            'M' if clock => 60_000,
            'S' if clock => 1000,
            _ => return None,
        };
        sum += number.parse::<i64>().ok()?.checked_mul(unit)?;
        number.clear();
        any = true;
    }
    (any && number.is_empty()).then_some(sign * sum)
}

impl<'a> Series<'a> {
    fn add(&mut self, item: Item<'a>) {
        if item.changes.is_none() {
            // The same one again is a newer version of it.
            if self.own.as_ref().is_none_or(|own| item.sequence >= own.sequence) {
                self.own = Some(item);
            }
            return;
        }
        let same = |a: &When, b: &When| match (a, b) {
            (When::Day(a), When::Day(b)) => a == b,
            (When::At(a, _), When::At(b, _)) => a == b,
            _ => false,
        };
        let old = self.changed.iter().position(|old| same(old.changes.as_ref().unwrap(), item.changes.as_ref().unwrap()));
        match old {
            Some(at) if item.sequence >= self.changed[at].sequence => self.changed[at] = item,
            Some(_) => {}
            None => self.changed.push(item),
        }
    }
    fn repeats(&self) -> bool {
        self.own.as_ref().is_some_and(|own| own.part.property("RRULE").is_some())
    }
    /// Every time it takes place that touches the range. `Err` for a rule nobody can read.
    fn turns(&self, range: Range, zones: &Zones) -> Result<Vec<Turn<'a, '_>>, Fault> {
        let local = zones.local();
        let turn = |item, start: &When, length: i64| match start {
            When::At(at, _) => Turn { item, start: *at, end: at + length, day: None },
            When::Day(day) => {
                let end = day + ((length + DAY / 2) / DAY).max(1);
                Turn { item, start: local.midnight(*day), end: local.midnight(end), day: Some(*day) }
            }
        };
        let mut turns = vec![];
        if let Some(own) = &self.own {
            if let (Some(start), Some(length)) = (&own.start, own.length) {
                let times = match own.part.property("RRULE") {
                    None => vec![start.clone()],
                    Some(rule) => {
                        let rule = Rule::read(&rule.value).ok_or(Fault::Parse)?;
                        repeats(rule, start, length, range, local).ok_or(Fault::Parse)?
                    }
                };
                let left_out: Vec<When> = own
                    .part
                    .properties
                    .iter()
                    .filter(|property| property.name == "EXDATE" && self.repeats())
                    .flat_map(|property| property.value.split(',').filter_map(|value| zones.when(property, value)))
                    .collect();
                let gone = |time: &When| {
                    let changed = self.changed.iter().filter_map(|item| item.changes.as_ref());
                    left_out.iter().chain(changed).any(|other| means(other, time))
                };
                turns.extend(times.iter().filter(|time| !gone(time)).map(|time| turn(own, time, length)));
            }
        }
        for item in &self.changed {
            if let Some(start) = &item.start {
                let own = || self.own.as_ref().and_then(|own| own.length);
                let given = item.part.property("DTEND").is_some() || item.part.property("DURATION").is_some();
                if let Some(length) = if given { item.length } else { own().or(item.length) } {
                    turns.push(turn(item, start, length));
                }
            }
        }
        turns.retain(|turn| turn.end >= range.from && turn.start <= range.to);
        turns.sort_by_key(|turn| turn.start);
        Ok(turns)
    }
    /// A text of the changed repeat, or of the series where it says nothing.
    fn text(&self, item: &Item, name: &str) -> Option<String> {
        item.part.text(name).or_else(|| self.own.as_ref()?.part.text(name))
    }
}
/// Whether an exception, a day or a time, means this repeat.
fn means(other: &When, time: &When) -> bool {
    match (other, time) {
        (When::Day(a), When::Day(b)) => a == b,
        (When::At(a, _), When::At(b, _)) => a == b,
        (When::Day(day), When::At(at, zone)) | (When::At(at, zone), When::Day(day)) => zone.day(*at) == *day,
    }
}
fn repeats(mut rule: Rule, start: &When, length: i64, range: Range, local: &Zone) -> Option<Vec<When>> {
    match start {
        When::At(at, zone) => {
            // Hours are counted as they pass, days as the clock shows them.
            let clock = if rule.hourly() { Zone::Fixed(zone.offset(*at)) } else { zone.clone() };
            let first = clock.wall(*at);
            rule.last = rule.until.map(|until| match until {
                Until::Day(day) => (day + 1) * DAY - 1,
                Until::Wall(wall) => wall,
                Until::Utc(at) => clock.wall(at),
            });
            let (from, to) = (clock.wall(range.from) - length - DAY, clock.wall(range.to) + DAY);
            let walls = rule.between(first, from, to)?;
            Some(walls.into_iter().map(|wall| When::At(clock.moment(wall), zone.clone())).collect())
        }
        When::Day(first) => {
            rule.last = rule.until.map(|until| match until {
                Until::Day(day) => day * DAY,
                Until::Wall(wall) => wall,
                // Midnight in the east is the day before in world time; the first day always counts.
                Until::Utc(at) if at < first * DAY && first * DAY - at < DAY => first * DAY,
                Until::Utc(at) => at,
            });
            let (from, to) = (local.day(range.from) * DAY - length - DAY, (local.day(range.to) + 1) * DAY);
            let days = rule.between(first * DAY, from, to)?;
            Some(days.into_iter().map(|at| When::Day(at.div_euclid(DAY))).collect())
        }
    }
}

pub fn read(
    text: &str,
    now: Moment,
    (span, shown): (Span, Option<Range>),
    provider: Provider,
    list: &str,
    local: Zone,
) -> Result<Content, Fault> {
    if !text.contains("BEGIN:VCALENDAR") || !text.contains("END:VCALENDAR") {
        return Err(if super::download::looks_like_page(text) { Fault::Page } else { Fault::Format });
    }
    let root = Component::read(text);
    let calendars = &root.parts;
    if calendars.iter().flat_map(|calendar| &calendar.parts).any(every_minute) {
        return Err(Fault::EveryMinute);
    }
    let ranges = span.windows(now, shown, &local);
    // In the wide span a to-do that repeats would fill the panel with itself.
    let near = Span::Near.windows(now, shown, &local);
    let zones = Zones::new(calendars, local);
    let parts = |name: &'static str| calendars.iter().flat_map(|calendar| &calendar.parts).filter(move |part| part.name == name);
    let placed = |name: &'static str| {
        let all = calendars.iter().flat_map(|calendar| &calendar.parts).enumerate();
        all.filter(move |(_, part)| part.name == name)
    };
    let events = gather(placed("VEVENT"), &zones);
    let mut content = Content {
        name: calendars.iter().find_map(|calendar| calendar.text("X-WR-CALNAME")).map(|name| cut(name.replace('\n', " ").trim(), 200).to_string()).unwrap_or_default(),
        event_count: parts("VEVENT").count(),
        task_count: parts("VTODO").count(),
        span: ranges[0],
        ..Default::default()
    };
    let list = if content.name.is_empty() || provider == Provider::TickTick { list } else { &content.name };
    let known = ["VEVENT", "VTODO", "VTIMEZONE"];
    let other = calendars.iter().flat_map(|calendar| &calendar.parts).filter(|part| !known.contains(&part.name.as_str())).count();
    if other > 0 {
        content.warnings.push(format!("另有 {other} 条日志、忙闲或扩展记录，保留在完整源文件中，不会作为时间块显示。"));
    }

    // ---- events ----
    let mut found: HashMap<String, Event> = HashMap::new();
    let mut unread = 0;
    for series in &events {
        if series.own.as_ref().is_some_and(Item::cancelled) {
            continue;
        }
        let all = series.own.iter().chain(&series.changed);
        unread += all.clone().filter(|item| item.start.is_none() || item.length.is_none()).count();
        // Without the event itself, the first of its changed repeats.
        let first = all.filter(|item| !item.cancelled() && item.length.is_some()).filter_map(|item| match &item.start {
            Some(When::At(at, _)) => Some((item, *at)),
            Some(When::Day(day)) => Some((item, zones.local().midnight(*day))),
            None => None,
        });
        if let Some((item, start)) = first.min_by_key(|(item, start)| (item.changes.is_some(), *start)) {
            let title = describe(&series.text(item, "SUMMARY").unwrap_or_default(), "", "").title;
            content.lines.push(Line { title, start, all_day: item.is_day() });
        }
        let own_done = provider == Provider::TickTick && series.own.as_ref().is_some_and(|own| own.is_day() || own.done());
        if own_done {
            continue;
        }
        for range in &ranges {
            for turn in series.turns(*range, &zones)? {
                let hidden = provider == Provider::TickTick && (turn.day.is_some() || turn.item.done());
                let touches = turn.end > turn.start && turn.end > range.from && turn.start < range.to;
                if turn.item.cancelled() || hidden || !touches {
                    continue;
                }
                let mut event = describe(
                    &series.text(turn.item, "SUMMARY").unwrap_or_default(),
                    &series.text(turn.item, "DESCRIPTION").unwrap_or_default(),
                    &series.text(turn.item, "LOCATION").unwrap_or_default(),
                );
                event.id = format!("subscription:{}", mark(&format!("{}:{}", turn.item.uid, turn.start)));
                (event.start, event.end) = (turn.start, turn.end);
                event.all_day = turn.day.map(|_| true);
                found.insert(event.id.clone(), event);
                if found.len() > MOST {
                    return Err(Fault::TooMany);
                }
            }
        }
    }
    if unread > 0 {
        content.warnings.push(format!("有 {unread} 项日程的日期认不了，没有显示"));
    }
    content.events = found.into_values().collect();
    content.events.sort_by(|a, b| (a.start, &a.id).cmp(&(b.start, &b.id)));

    content.lines.sort_by_key(|line| line.start);

    // ---- tasks ----
    let mut tasks = Tasks { provider, list, zones: &zones, found: BTreeMap::new() };
    for series in &events {
        let Some(own) = series.own.as_ref().filter(|own| !own.cancelled() && !own.done()) else { continue };
        let point = matches!(own.start, Some(When::At(..))) && own.length == Some(0);
        if !(point || own.is_day() && own.length.is_some() && provider == Provider::TickTick) {
            continue;
        }
        if !series.repeats() {
            tasks.add(series, own, own.start.as_ref())?;
            continue;
        }
        for range in &near {
            for turn in series.turns(*range, &zones)?.iter().filter(|turn| !turn.item.cancelled()) {
                let due = match turn.day {
                    Some(day) => When::Day(day),
                    None => When::At(turn.start, Zone::UTC),
                };
                tasks.add(series, turn.item, Some(&due))?;
            }
        }
    }
    for series in &gather(placed("VTODO"), &zones) {
        let Some(own) = series.own.as_ref().or(series.changed.first()) else { continue };
        if own.cancelled() || own.done() {
            continue;
        }
        let warning = "重复的待办只显示当前这一项";
        if own.part.property("RRULE").is_some() && !content.warnings.iter().any(|old| old == warning) {
            content.warnings.push(warning.into());
        }
        let title = series.text(own, "SUMMARY").unwrap_or_default();
        content.open.push(if title.is_empty() { "未命名任务".into() } else { cut(&title, 300).into() });
        let due = own.part.property("DUE").and_then(|due: &Property| zones.when(due, &due.value));
        tasks.add(series, own, due.as_ref())?;
    }
    let mut all: Vec<((usize, usize), Task)> = tasks.found.into_values().collect();
    all.sort_by_key(|(at, _)| *at);
    content.tasks = all.into_iter().map(|(_, task)| task).collect();
    Ok(content)
}
fn every_minute(part: &Component) -> bool {
    part.property("RRULE").is_some_and(|rule| {
        let rule = rule.value.to_ascii_uppercase();
        rule.split(';').any(|part| matches!(part.trim(), "FREQ=SECONDLY" | "FREQ=MINUTELY"))
    })
}
/// In the order of the file.
fn gather<'a>(parts: impl Iterator<Item = (usize, &'a Component)>, zones: &Zones) -> Vec<Series<'a>> {
    let mut places = HashMap::new();
    let mut all: Vec<Series> = vec![];
    for (place, part) in parts {
        let item = Item::read(place, part, zones);
        let at = *places.entry(item.uid.clone()).or_insert_with(|| {
            all.push(Series::default());
            all.len() - 1
        });
        all[at].add(item);
    }
    all
}

struct Tasks<'a, 'b> {
    provider: Provider,
    list: &'a str,
    zones: &'a Zones<'b>,
    found: BTreeMap<String, ((usize, usize), Task)>,
}
impl Tasks<'_, '_> {
    fn add(&mut self, series: &Series, item: &Item, due: Option<&When>) -> Result<(), Fault> {
        let (due_date, due_at) = match due {
            Some(When::Day(day)) => (Some(day_key(*day)), None),
            Some(When::At(at, _)) => (Some(day_key(self.zones.local().day(*at))), Some(*at)),
            None => (None, None),
        };
        let when = due_at.map(|at| at.to_string()).or(due_date.clone()).unwrap_or_default();
        let ticktick = self.provider == Provider::TickTick;
        let id = format!("{}:{}", if ticktick { "ticktick-task" } else { "ical-task" }, mark(&format!("{}:{when}", item.uid)));
        let title = series.text(item, "SUMMARY").unwrap_or_default();
        let title = cut(&title, 300);
        let task = Task {
            id: id.clone(),
            title: if title.is_empty() { "未命名任务".into() } else { title.into() },
            provider: self.provider.name().into(),
            list_id: if ticktick { "ticktick-feed" } else { "calendar-feed" }.into(),
            list_name: self.list.into(),
            description: cut(&item.part.text("DESCRIPTION").unwrap_or_default(), 12_000).into(),
            due_date,
            due_at,
        };
        let first = series.own.iter().chain(&series.changed).map(|item| item.place).min();
        let place = (first.unwrap_or(0), self.found.len());
        self.found.entry(id).and_modify(|(_, old)| *old = task.clone()).or_insert((place, task));
        if self.found.len() > MOST {
            return Err(Fault::TooMany);
        }
        Ok(())
    }
}

/// School calendars put the course and its group into the first line of the description, while the
/// title is only a short form: `CS101_LEC_01_2026, 程序设计, 1班`.
fn course(line: &str) -> Option<String> {
    let mut parts = line.split(',').map(str::trim);
    let (code, name, group) = (parts.next()?, parts.next()?, parts.next()?);
    let mut pieces = code.split('_');
    let number = pieces.next()?;
    let letters = number.bytes().take_while(u8::is_ascii_alphabetic).count();
    let digits = number.len() - letters;
    let fits = parts.next().is_none()
        && (2..=6).contains(&letters)
        && (3..=6).contains(&digits)
        && number.as_bytes()[letters..].iter().all(u8::is_ascii_digit)
        && pieces.clone().count() >= 2
        && pieces.all(|piece| !piece.is_empty() && piece.bytes().all(|byte| byte.is_ascii_alphanumeric() || byte == b'-'))
        && (1..=60).contains(&name.encode_utf16().count())
        && (1..=30).contains(&group.encode_utf16().count());
    fits.then(|| format!("{} · {name} {group}", number.to_ascii_uppercase()))
}
fn describe(summary: &str, description: &str, location: &str) -> Event {
    let clean = |text: &str, most: usize| cut(text.replace("\r\n", "\n").replace('\r', "\n").trim(), most).to_string();
    let some = |text: String| (!text.is_empty()).then_some(text);
    let description = clean(description, 12_000);
    let title = course(description.split('\n').next().unwrap_or_default())
        .or_else(|| some(clean(summary, 300)))
        .unwrap_or_else(|| "未命名日程".into());
    Event {
        title,
        source: "subscription".into(),
        description: some(description),
        location: some(clean(location, 2000)),
        ..Default::default()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::sources::zone::iso;
    use serde::Deserialize;
    use serde_json::{json, Value};

    /// The answers of the old app (node-ical), written down before it goes: tests/golden/calendar.json.
    /// Another file with more of them can be named in DAYWEAVE_OLD_ANSWERS.
    #[test]
    fn every_calendar_means_what_it_meant_in_the_old_app() {
        let file = std::env::var("DAYWEAVE_OLD_ANSWERS").unwrap_or("tests/golden/calendar.json".into());
        let cases: Vec<Value> = serde_json::from_slice(&std::fs::read(file).unwrap()).unwrap();
        let mut wrong = vec![];
        for case in &cases {
            let range = Option::<Range>::deserialize(&case["range"]).unwrap();
            let provider = Provider::read(case["provider"].as_str().unwrap()).unwrap();
            let zone = Zone::named(case["zone"].as_str().unwrap()).unwrap();
            let text = case["text"].as_str().unwrap();
            let answer = match read(text, case["now"].as_i64().unwrap(), (Span::Near, range), provider, case["list"].as_str().unwrap(), zone) {
                Ok(content) => json!({
                    "name": content.name, "warnings": content.warnings,
                    "events": content.events, "tasks": content.tasks
                }),
                Err(fault) => json!({ "error": fault.name() }),
            };
            if answer != case["answer"] {
                wrong.push(json!({ "case": case, "now": answer }));
            }
        }
        assert!(cases.len() > 40);
        if let Ok(file) = std::env::var("DAYWEAVE_WRONG") {
            std::fs::write(file, serde_json::to_vec(&wrong).unwrap()).unwrap();
        }
        let names: Vec<&Value> = wrong.iter().map(|wrong| &wrong["case"]["name"]).collect();
        assert!(names.is_empty(), "{} of {}: {:#?}", names.len(), cases.len(), &names[..names.len().min(20)]);
    }

    /// What the page makes of a timetable (tests/golden.mjs): the classes stand where the page put them.
    #[test]
    fn a_term_written_by_the_page_is_read_as_it_was_meant() {
        let texts: Value = serde_json::from_slice(&std::fs::read("tests/golden/timetable.json").unwrap()).unwrap();
        let week = |name: &str, monday: &str| {
            let from = iso_read(monday);
            let range = Some(Range { from, to: from + 7 * DAY });
            // A computer elsewhere: the classes stay in China's time.
            read(texts[name].as_str().unwrap(), from, (Span::Near, range), Provider::Ical, "L", Zone::named("Europe/Berlin").unwrap()).unwrap()
        };
        let term = week("term", "2026-09-06T16:00:00Z");
        assert_eq!((term.event_count, term.task_count, term.warnings.len()), (8, 0, 0));
        assert_eq!((iso(term.events[0].start), iso(term.events[0].end)), ("2026-09-07T00:05:00.000Z".into(), "2026-09-07T01:40:00.000Z".into()));
        assert_eq!(term.events[0].location.as_deref(), Some("教学楼 301"));
        assert!(!term.events.iter().any(|event| iso(event.start).starts_with("2026-09-14")), "odd weeks only");

        let injected = week("injection", "2026-09-06T16:00:00Z");
        assert_eq!((injected.event_count, injected.events[0].title.as_str()), (1, "线性代数, A;B\nBEGIN:VEVENT"));

        let recognised = week("recognised", "2026-09-13T16:00:00Z");
        assert_eq!((recognised.event_count, recognised.tasks.len()), (164, 1));
        assert_eq!((&recognised.tasks[0].due_at, &recognised.tasks[0].due_date), (&None, &None));
        let evening = recognised.events.iter().find(|event| event.title == "跨页晚课").unwrap();
        assert_eq!(iso(evening.start), "2026-09-14T10:30:00.000Z");
        assert!(evening.description.as_ref().unwrap().contains("跨页课程说明后半段"));
    }

    fn event(lines: &str) -> String {
        format!("BEGIN:VEVENT\n{lines}\nEND:VEVENT")
    }
    fn starts(parts: &[String], zone: &str) -> Vec<String> {
        let text = format!("BEGIN:VCALENDAR\n{}\nEND:VCALENDAR", parts.join("\n"));
        let now = iso_read("2026-10-22T04:00:00Z");
        let content = read(&text, now, (Span::Near, None), Provider::Ical, "L", Zone::named(zone).unwrap()).unwrap();
        content.events.iter().map(|event| format!("{} {}", &iso(event.start)[5..16], event.title)).collect()
    }
    fn iso_read(text: &str) -> Moment {
        crate::sources::zone::read_iso(text).unwrap()
    }

    #[test]
    fn a_time_without_a_zone_keeps_its_day_and_its_hour() {
        // The old app took the weekdays of world time, and forgot the change of clocks.
        let lesson = event("UID:a\nDTSTART:20261020T071500\nDURATION:PT45M\nRRULE:FREQ=WEEKLY;BYDAY=TH\nSUMMARY:x");
        assert_eq!(starts(&[lesson.clone()], "Asia/Shanghai"), ["10-21T23:15 x", "10-28T23:15 x", "11-04T23:15 x"]);
        assert_eq!(starts(&[lesson], "Europe/Berlin"), ["10-22T05:15 x", "10-29T06:15 x", "11-05T06:15 x"]);
    }
    #[test]
    fn an_exception_that_only_names_the_day_means_the_day_where_the_event_is() {
        let early = event("UID:a\nDTSTART;TZID=Asia/Shanghai:20261020T070000\nDURATION:PT1H\nRRULE:FREQ=DAILY;COUNT=4\nEXDATE;VALUE=DATE:20261021\nSUMMARY:x");
        assert_eq!(starts(&[early], "Asia/Shanghai"), ["10-19T23:00 x", "10-21T23:00 x", "10-22T23:00 x"]);
    }
    #[test]
    fn a_changed_repeat_is_shown_even_if_its_series_is_not_in_the_file() {
        let one = |day: &str| event(&format!("UID:a\nRECURRENCE-ID:202610{day}T090000Z\nDTSTART:202610{day}T100000Z\nDTEND:202610{day}T110000Z\nSUMMARY:x"));
        assert_eq!(starts(&[one("23"), one("24")], "Asia/Shanghai"), ["10-23T10:00 x", "10-24T10:00 x"]);
    }
    #[test]
    fn one_damaged_date_does_not_cost_the_other_events() {
        let bad = event("UID:a\nDTSTART:20261024T090000Z\nDTSTART:20261024T090000Z\nDTEND:nonsense\nSUMMARY:bad");
        let good = event("UID:b\nDTSTART:20261024T090000Z\nDTEND:20261024T100000Z\nSUMMARY:good");
        assert_eq!(starts(&[bad, good], "Asia/Shanghai"), ["10-24T09:00 good"]);
    }
    #[test]
    fn too_many_events_are_an_error_and_not_a_slow_page() {
        let hourly = |n: i32| event(&format!("UID:u{n}\nDTSTART:20200101T000000Z\nDURATION:PT1H\nRRULE:FREQ=HOURLY"));
        let text = format!("BEGIN:VCALENDAR\n{}\nEND:VCALENDAR", (0..12).map(hourly).collect::<Vec<_>>().join("\n"));
        let answer = read(&text, iso_read("2026-10-22T04:00:00Z"), (Span::Near, None), Provider::Ical, "", Zone::UTC);
        assert_eq!(answer.err(), Some(Fault::TooMany));
    }
    /// Whatever stands in a file, it is read or refused, and never stops the app.
    #[test]
    fn a_damaged_file_never_stops_the_app() {
        let cases: Vec<Value> = serde_json::from_slice(&std::fs::read("tests/golden/calendar.json").unwrap()).unwrap();
        let mut seed = 7u64;
        let mut next = |most: usize| {
            seed = seed.wrapping_mul(6_364_136_223_846_793_005).wrapping_add(1_442_695_040_888_963_407);
            (seed >> 33) as usize % most.max(1)
        };
        for case in cases.iter().cycle().take(3000) {
            let mut letters: Vec<char> = case["text"].as_str().unwrap().chars().collect();
            for _ in 0..next(6) {
                let at = next(letters.len());
                match next(4) {
                    0 => { letters.remove(at); }
                    1 => letters.insert(at, ['9', ':', ';', '-', '字', '\n', ','][next(7)]),
                    2 => letters.truncate(at.max(20)),
                    _ => letters[at] = ['0', '9', '=', 'Z', 'T', ' '][next(6)],
                }
            }
            let text = letters.into_iter().collect::<String>() + "\nBEGIN:VCALENDAR\nEND:VCALENDAR";
            let _ = read(&text, iso_read("2026-10-22T04:00:00Z"), (Span::Wide, None), Provider::TickTick, "", Zone::UTC);
        }
    }
}
