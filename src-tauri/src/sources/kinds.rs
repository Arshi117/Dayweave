//! What the page is given: events, tasks and the state of each source, as `src/shared/focus.ts`
//! and `imports.ts` have them. Fields the page never reads are not made any more.

use super::zone::{Moment, Zone, DAY};
use serde::{de::DeserializeOwned, Deserialize, Serialize};
use serde_json::Value;
use sha2::{Digest, Sha256};

/// More than this is no plan any more, and would make the page slow.
pub const MOST: usize = 5000;

#[derive(Clone, Copy, Debug, Default, Deserialize, Eq, Hash, PartialEq, Serialize)]
pub struct Range {
    pub from: Moment,
    pub to: Moment,
}
impl Range {
    /// A week the page shows: in order, at most eight days, in years there are.
    pub fn good(&self) -> bool {
        let far = 400_000 * DAY;
        let there = |at| (-far..far).contains(&at);
        there(self.from) && there(self.to) && self.to > self.from && self.to - self.from <= 8 * DAY
    }
    pub fn covers(&self, other: &Range) -> bool {
        self.from <= other.from && self.to >= other.to
    }
    /// Read from a file, where it may be damaged: in order, and no longer than a span is.
    pub fn read(value: &Value) -> Option<Range> {
        let all = (BACK + 1 + AHEAD + 1) * 7 * DAY;
        Range::deserialize(value).ok().filter(|range| (1..=all).contains(&range.to.saturating_sub(range.from)))
    }
}
/// How many weeks before and after this one are kept ready (DW-042, D-05).
const BACK: i64 = 8;
const AHEAD: i64 = 12;
/// What is always there of a source, without asking anybody.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub enum Span {
    #[default]
    Wide,
    /// Three weeks from this Sunday: for to-dos that repeat, and for a source with more than
    /// `MOST` items in the wide one.
    Near,
}
impl Span {
    pub fn around(self, now: Moment, local: &Zone) -> Range {
        let today = local.day(now);
        let weekday = super::zone::weekday(today);
        let (first, days) = match self {
            // The page's weeks begin on Monday, also on a Sunday.
            Span::Wide => (today - weekday - BACK * 7, (BACK + 1 + AHEAD) * 7),
            Span::Near => (today - (weekday + 1) % 7, 21),
        };
        Range { from: local.midnight(first), to: local.midnight(first + days) }
    }
    /// The span, and the week that is shown if it lies outside.
    pub fn windows(self, now: Moment, shown: Option<Range>, local: &Zone) -> Vec<Range> {
        let own = self.around(now, local);
        [own].into_iter().chain(shown.filter(|shown| !own.covers(shown))).collect()
    }
}

#[derive(Clone, Debug, Default, Deserialize, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Event {
    pub id: String,
    pub title: String,
    pub start: Moment,
    pub end: Moment,
    /// Always `subscription`; the page has events of its own beside these.
    pub source: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub all_day: Option<bool>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub provider: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub calendar_id: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub calendar_name: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub location: Option<String>,
}
impl Event {
    pub fn good(&self) -> bool {
        self.end > self.start && self.source == "subscription"
    }
}
#[derive(Clone, Debug, Default, Deserialize, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Task {
    pub id: String,
    pub title: String,
    pub provider: String,
    #[serde(default)]
    pub list_id: String,
    #[serde(default)]
    pub list_name: String,
    #[serde(default)]
    pub description: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub due_date: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub due_at: Option<Moment>,
}

/// A calendar link or an imported file.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Snapshot {
    pub configured: bool,
    pub source_label: String,
    pub calendar_name: String,
    pub events: Vec<Event>,
    pub tasks: Vec<Task>,
    pub last_synced: Option<Moment>,
    pub refreshing: bool,
    pub error: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub range: Option<Range>,
    pub import_warnings: Vec<String>,
}

/// The items of a saved list that are whole; the others are left out.
pub fn read_list<T: DeserializeOwned>(value: &Value, most: usize, good: impl Fn(&T) -> bool) -> Vec<T> {
    let items = value.as_array().map(Vec::as_slice).unwrap_or_default();
    items.iter().filter_map(|item| T::deserialize(item).ok()).filter(good).take(most).collect()
}
/// The first letters of a text, counted as the page counts them.
pub fn cut(text: &str, most: usize) -> &str {
    let mut length = 0;
    for (at, letter) in text.char_indices() {
        length += letter.len_utf16();
        if length > most {
            return &text[..at];
        }
    }
    text
}
/// The end of an identifier: what is ticked off or running is remembered by it, so it must come
/// out the same after every refresh and in every version.
pub fn mark(text: &str) -> String {
    Sha256::digest(text).iter().take(16).map(|byte| format!("{byte:02x}")).collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::sources::zone::{iso, read_iso, HOUR};

    #[test]
    fn three_weeks_from_sunday_and_the_shown_week_beside_them() {
        let local = Zone::Fixed(8 * HOUR);
        let at = |text: &str| read_iso(text).unwrap();
        let now = at("2026-12-17T15:00:00+08:00");
        let windows = |now, shown| Span::Near.windows(now, shown, &local);
        let own = windows(now, None);
        assert_eq!(own.len(), 1);
        assert_eq!(iso(own[0].from), iso(at("2026-12-13T00:00:00+08:00")));
        assert_eq!(iso(own[0].to), iso(at("2027-01-03T00:00:00+08:00")));
        let inside = Range { from: at("2026-12-20T00:00:00+08:00"), to: at("2026-12-27T00:00:00+08:00") };
        assert_eq!(windows(now, Some(inside)).len(), 1);
        let later = Range { from: at("2027-01-10T00:00:00+08:00"), to: at("2027-01-17T00:00:00+08:00") };
        assert_eq!(windows(now, Some(later))[1], later);
        let sunday = at("2026-12-13T00:00:00+08:00");
        assert_eq!(windows(sunday, None)[0].from, sunday);
    }
    #[test]
    fn eight_weeks_back_and_twelve_ahead_are_whole_on_every_day() {
        let zone = Zone::named("Europe/Berlin").unwrap();
        let monday = zone.day(read_iso("2026-10-19T10:00:00Z").unwrap());
        for day in monday..monday + 7 {
            let own = Span::Wide.around(zone.midnight(day) + 9 * HOUR, &zone);
            let week = |by: i64| Range { from: zone.midnight(monday + by * 7), to: zone.midnight(monday + by * 7 + 7) };
            assert!((-8..=12).all(|by| own.covers(&week(by))), "{}", day - monday);
            assert!(!own.covers(&week(-9)) && !own.covers(&week(13)));
            assert_eq!(Range::read(&serde_json::json!(own)), Some(own));
        }
    }
    #[test]
    fn a_damaged_span_covers_nothing() {
        for value in [serde_json::json!(null), serde_json::json!({ "from": 5, "to": 1 }), serde_json::json!({ "from": i64::MIN, "to": i64::MAX })] {
            assert_eq!(Range::read(&value), None, "{value}");
        }
    }
    #[test]
    fn a_shown_week_is_short_and_in_order() {
        assert!(Range { from: 0, to: 8 * DAY }.good());
        for (from, to) in [(0, 0), (5, 1), (0, 9 * DAY), (i64::MIN, 0), (i64::MAX - 5, i64::MAX)] {
            assert!(!Range { from, to }.good());
        }
    }
    #[test]
    fn a_text_is_cut_between_letters() {
        assert_eq!(cut("高等数学", 2), "高等");
        assert_eq!(cut("a😀b", 2), "a");
        assert_eq!(cut("abc", 3), "abc");
    }
    #[test]
    fn saved_items_that_are_damaged_are_left_out() {
        let saved = serde_json::json!([null, 5, { "id": "a" },
            { "id": "a", "title": "甲", "start": 1, "end": 2, "source": "subscription", "sourceDetails": [] },
            { "id": "b", "title": "乙", "start": 2, "end": 2, "source": "subscription" }]);
        let events = read_list(&saved, MOST, Event::good);
        assert_eq!(events.len(), 1);
        assert_eq!(events[0].title, "甲");
        assert!(read_list::<Event>(&serde_json::json!({}), MOST, Event::good).is_empty());
    }
}
