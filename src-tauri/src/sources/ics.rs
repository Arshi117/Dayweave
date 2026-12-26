//! Calendar files (RFC 5545) as they are written: components, their properties, and the dates in
//! them with their zones. Forgiving where calendars in the wild are careless.

use super::{
    rule::{read_until, Rule, Until},
    zone::{Moment, Observance, Zone, DAY},
};
use std::{cell::RefCell, collections::HashMap};

#[derive(Debug, Default)]
pub struct Property {
    pub name: String,
    params: Vec<(String, String)>,
    pub value: String,
}
#[derive(Debug, Default)]
pub struct Component {
    pub name: String,
    pub properties: Vec<Property>,
    pub parts: Vec<Component>,
}
#[derive(Clone)]
pub enum When {
    /// A whole day, wherever one is.
    Day(i64),
    At(Moment, Zone),
}

impl Property {
    /// `NAME;PARAM="a:b";PARAM=c:value`.
    fn read(line: &str) -> Option<Property> {
        let mut quoted = false;
        let mut cuts = vec![];
        let end = line.char_indices().find_map(|(at, letter)| {
            match letter {
                '"' => quoted = !quoted,
                ';' if !quoted => cuts.push(at),
                ':' if !quoted => return Some(at),
                _ => {}
            }
            None
        })?;
        cuts.push(end);
        let name = &line[..cuts[0]];
        if name.is_empty() || !name.bytes().all(|byte| byte.is_ascii_alphanumeric() || byte == b'-' || byte == b'_') {
            return None;
        }
        let params = cuts.windows(2).filter_map(|cut| line[cut[0] + 1..cut[1]].split_once('='));
        let mut property = Property {
            name: name.to_ascii_uppercase(),
            params: params.map(|(name, value)| (name.to_ascii_uppercase(), value.replace('"', ""))).collect(),
            value: line[end + 1..].to_string(),
        };
        // Outlook writes the zone `tzone://Microsoft/Utc` without quotes, so its colon looks like the end.
        if let Some(zone) = property.params.iter_mut().find(|(name, value)| name == "TZID" && value == "tzone") {
            if let Some((rest, value)) = property.value.split_once(':') {
                zone.1 = format!("tzone:{rest}");
                property.value = value.to_string();
            }
        }
        Some(property)
    }
    pub fn param(&self, name: &str) -> Option<&str> {
        self.params.iter().find(|(own, _)| own == name).map(|(_, value)| value.as_str())
    }
    /// `TEXT` without its backslashes.
    pub fn text(&self) -> String {
        let mut text = String::with_capacity(self.value.len());
        let mut letters = self.value.chars();
        while let Some(letter) = letters.next() {
            if letter != '\\' {
                text.push(letter);
                continue;
            }
            match letters.next() {
                Some('n' | 'N') => text.push('\n'),
                Some(letter @ (',' | ';' | '\\')) => text.push(letter),
                Some(letter) => text.extend(['\\', letter]),
                None => text.push('\\'),
            }
        }
        match text.strip_prefix('"').and_then(|text| text.strip_suffix('"')) {
            Some(inside) => inside.to_string(),
            None => text,
        }
    }
    pub fn is_day(&self) -> bool {
        match self.param("VALUE") {
            Some(kind) if kind.eq_ignore_ascii_case("DATE") => true,
            Some(kind) if kind.eq_ignore_ascii_case("DATE-TIME") => false,
            _ => self.value.len() == 8 && self.value.bytes().all(|byte| byte.is_ascii_digit()),
        }
    }
}

impl Component {
    /// Everything in the text, below a component without a name.
    pub fn read(text: &str) -> Component {
        let mut open = vec![Component::default()];
        let mut take = |line: &str| {
            let Some(property) = Property::read(line) else { return };
            match property.name.as_str() {
                "BEGIN" => {
                    let name = property.value.trim().to_ascii_uppercase();
                    open.push(Component { name, ..Default::default() });
                }
                "END" if open.len() > 1 => {
                    let done = open.pop().unwrap_or_default();
                    open.last_mut().unwrap().parts.push(done);
                }
                "END" => {}
                _ => open.last_mut().unwrap().properties.push(property),
            }
        };
        let mut line = String::new();
        for next in text.split('\n').map(|line| line.strip_suffix('\r').unwrap_or(line)) {
            if let Some(more) = next.strip_prefix([' ', '\t']) {
                line.push_str(more);
                continue;
            }
            take(&line);
            line.clear();
            line.push_str(next);
        }
        take(&line);
        while open.len() > 1 {
            let done = open.pop().unwrap_or_default();
            open.last_mut().unwrap().parts.push(done);
        }
        open.pop().unwrap_or_default()
    }
    pub fn property(&self, name: &str) -> Option<&Property> {
        self.properties.iter().find(|property| property.name == name)
    }
    pub fn text(&self, name: &str) -> Option<String> {
        self.property(name).map(Property::text)
    }
}

/// The zones of one calendar: its own descriptions, and what the names in it mean.
pub struct Zones<'a> {
    local: Zone,
    written: Vec<(String, &'a Component)>,
    known: RefCell<HashMap<String, Zone>>,
}
impl<'a> Zones<'a> {
    pub fn new(calendars: &'a [Component], local: Zone) -> Self {
        let zones = calendars.iter().flat_map(|calendar| &calendar.parts).filter(|part| part.name == "VTIMEZONE");
        let written = zones.filter_map(|zone| Some((zone.text("TZID")?, zone))).collect();
        Zones { local, written, known: RefCell::default() }
    }
    pub fn local(&self) -> &Zone {
        &self.local
    }
    fn named(&self, name: &str) -> Zone {
        if let Some(zone) = self.known.borrow().get(name) {
            return zone.clone();
        }
        let own = || {
            let (_, zone) = self.written.iter().find(|(own, _)| own == name)?;
            read_zone(zone)
        };
        // A short name such as `CST` means many things, so the file's own description goes first.
        let plain = |name: &str| (name.contains('/') || name.eq_ignore_ascii_case("UTC")).then(|| Zone::named(name)).flatten();
        let utc = || name.to_ascii_lowercase().ends_with("microsoft/utc").then_some(Zone::UTC);
        let offset = || super::zone::read_offset(name.split(')').next().unwrap_or(name)).map(Zone::Fixed);
        let zone = plain(name)
            .or_else(|| Zone::of_windows(name))
            .or_else(own)
            .or_else(|| Zone::named(name))
            .or_else(utc)
            .or_else(offset)
            .unwrap_or_else(|| self.local.clone());
        self.known.borrow_mut().insert(name.to_string(), zone.clone());
        zone
    }
    /// The zone of times that name none. By the standard that is wherever one is; calendars that
    /// describe exactly one zone and never name it mean that one.
    fn silent(&self) -> Zone {
        match self.written.first() {
            Some((name, _)) => self.named(name),
            None => self.local.clone(),
        }
    }
    /// One date, or nothing if it is none. `value` may be one of several in the property.
    pub fn when(&self, property: &Property, value: &str) -> Option<When> {
        let value = value.trim();
        if property.is_day() {
            return match read_until(value.get(..8)?)? {
                Until::Day(day) => Some(When::Day(day)),
                _ => None,
            };
        }
        match read_until(value)? {
            Until::Day(day) => Some(When::Day(day)),
            Until::Utc(at) => Some(When::At(at, Zone::UTC)),
            Until::Wall(wall) => {
                let zone = property.param("TZID").map_or_else(|| self.silent(), |name| self.named(name));
                Some(When::At(zone.moment(wall), zone))
            }
        }
    }
}
fn read_zone(zone: &Component) -> Option<Zone> {
    let parts: Option<Vec<Observance>> = zone
        .parts
        .iter()
        .filter(|part| part.name == "STANDARD" || part.name == "DAYLIGHT")
        .map(|part| {
            let offset = |name: &str| super::zone::read_offset(&part.property(name)?.value);
            let start = match read_until(part.property("DTSTART")?.value.trim())? {
                Until::Day(day) => day * DAY,
                Until::Wall(wall) | Until::Utc(wall) => wall,
            };
            let from = offset("TZOFFSETFROM").or_else(|| offset("TZOFFSETTO"))?;
            let rule = match part.property("RRULE") {
                Some(rule) => {
                    let mut rule = Rule::read(&rule.value)?;
                    rule.last = rule.until.map(|until| match until {
                        Until::Day(day) => (day + 1) * DAY - 1,
                        Until::Wall(wall) => wall,
                        Until::Utc(at) => at + from,
                    });
                    Some(rule)
                }
                None => None,
            };
            Some(Observance { start, from, to: offset("TZOFFSETTO")?, rule })
        })
        .collect();
    Zone::written(&parts?)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::sources::zone::{iso, HOUR};

    #[test]
    fn lines_are_unfolded_and_backslashes_read_once() {
        let calendar = Component::read("BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nSUMMARY:线性\r\n 代数\\, A\\;B\\\\n\\nC\r\nX-Odd\r\nDTSTART;TZID=\"A:B\":1\r\nEND:VEVENT\r\nEND:VCALENDAR");
        let event = &calendar.parts[0].parts[0];
        assert_eq!(event.text("SUMMARY").unwrap(), "线性代数, A;B\\n\nC");
        assert_eq!(event.property("DTSTART").unwrap().param("TZID"), Some("A:B"));
        assert_eq!(event.properties.len(), 2);
    }

    fn moment(zone: &str, name: &str, value: &str) -> String {
        let text = format!("BEGIN:VCALENDAR\n{zone}\nEND:VCALENDAR");
        let calendar = Component::read(&text);
        let zones = Zones::new(&calendar.parts, Zone::Fixed(8 * HOUR));
        let property = Property::read(&format!("DTSTART{name}:{value}")).unwrap();
        match zones.when(&property, &property.value) {
            Some(When::At(at, _)) => iso(at)[..16].to_string(),
            Some(When::Day(day)) => format!("day {day}"),
            None => "none".into(),
        }
    }
    const CUSTOM: &str = "BEGIN:VTIMEZONE\nTZID:Customized Time Zone\nBEGIN:STANDARD\nDTSTART:16010101T030000\nTZOFFSETFROM:+0200\nTZOFFSETTO:+0100\nRRULE:FREQ=YEARLY;BYDAY=-1SU;BYMONTH=10\nEND:STANDARD\nBEGIN:DAYLIGHT\nDTSTART:16010101T020000\nTZOFFSETFROM:+0100\nTZOFFSETTO:+0200\nRRULE:FREQ=YEARLY;BYDAY=-1SU;BYMONTH=3\nEND:DAYLIGHT\nEND:VTIMEZONE";

    #[test]
    fn a_time_is_read_in_the_zone_it_names() {
        assert_eq!(moment("", ";TZID=Asia/Tokyo", "20260701T090000"), "2026-07-01T00:00");
        assert_eq!(moment("", ";TZID=China Standard Time", "20260701T090000"), "2026-07-01T01:00");
        assert_eq!(moment("", ";TZID=\"(UTC+08:00) Beijing, Chongqing\"", "20260701T090000"), "2026-07-01T01:00");
        assert_eq!(moment("", ";TZID=tzone://Microsoft/Utc", "20260701T090000"), "2026-07-01T09:00");
        assert_eq!(moment("", "", "20260701T090000Z"), "2026-07-01T09:00");
        assert_eq!(moment("", "", "20260701T090000"), "2026-07-01T01:00", "wherever one is");
        assert_eq!(moment("", ";TZID=Nowhere", "20260701T090000"), "2026-07-01T01:00");
    }
    #[test]
    fn a_zone_the_file_describes_is_followed_in_summer_and_winter() {
        assert_eq!(moment(CUSTOM, ";TZID=Customized Time Zone", "20260701T090000"), "2026-07-01T07:00");
        assert_eq!(moment(CUSTOM, ";TZID=Customized Time Zone", "20261201T090000"), "2026-12-01T08:00");
        assert_eq!(moment(CUSTOM, "", "20260701T090000"), "2026-07-01T07:00", "the only zone it describes");
    }
    #[test]
    fn days_and_nonsense() {
        assert!(moment("", ";VALUE=DATE", "20260701").starts_with("day "));
        assert!(moment("", "", "20260701").starts_with("day "));
        for bad in ["20260230", "20260701T250000", "soon", "", "2026字"] {
            assert_eq!(moment("", "", bad), "none", "{bad}");
        }
    }
}
