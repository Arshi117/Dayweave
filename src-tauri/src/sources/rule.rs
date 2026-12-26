//! Repeat rules (`RRULE`, RFC 5545 3.3.10) on wall clocks. Each period of the rule gives all its
//! days, every `BY…` part takes days away, and what is left is counted in order.

use super::zone::{date_of, day_number, days_in, weekday, Wall, DAY, HOUR, MINUTE};

#[derive(Clone, Copy, Debug, PartialEq)]
enum Every {
    Year,
    Month,
    Week,
    Day,
    Hour,
}
/// `UNTIL` as it is written; whoever knows the zone makes it a wall clock.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Until {
    Day(i64),
    Wall(Wall),
    Utc(i64),
}
#[derive(Clone, Debug, PartialEq)]
pub struct Rule {
    every: Every,
    interval: i64,
    count: Option<u32>,
    pub until: Option<Until>,
    /// The last time that counts, on the wall.
    pub last: Option<Wall>,
    seconds: Vec<i64>,
    minutes: Vec<i64>,
    hours: Vec<i64>,
    /// The how manyth, or 0 for all, and the weekday.
    days: Vec<(i64, i64)>,
    month_days: Vec<i64>,
    year_days: Vec<i64>,
    weeks: Vec<i64>,
    months: Vec<i64>,
    places: Vec<i64>,
    week_start: i64,
}
/// Rules nobody means, such as 30 February, end here instead of never.
const LAST_YEAR: i64 = 2200;

fn weekday_of(name: &str) -> Option<i64> {
    ["MO", "TU", "WE", "TH", "FR", "SA", "SU"].iter().position(|day| day.eq_ignore_ascii_case(name)).map(|at| at as i64)
}
/// `20261031`, `20261031T090000` or with a `Z`.
pub fn read_until(text: &str) -> Option<Until> {
    let digits = |part: &str| part.bytes().all(|byte| byte.is_ascii_digit()).then(|| part.parse::<i64>().ok()).flatten();
    let number = |from: usize, to: usize| text.get(from..to).and_then(digits);
    let day = day_number(number(0, 4)?, number(4, 6)?, number(6, 8)?)?;
    if text.len() == 8 {
        return Some(Until::Day(day));
    }
    let (hour, minute, second) = (number(9, 11)?, number(11, 13)?, number(13, 15)?);
    if text.as_bytes()[8] != b'T' || hour > 23 || minute > 59 || second > 60 {
        return None;
    }
    let wall = day * DAY + hour * HOUR + minute * MINUTE + second * 1000;
    match &text[15..] {
        "" => Some(Until::Wall(wall)),
        "Z" => Some(Until::Utc(wall)),
        _ => None,
    }
}

impl Rule {
    pub fn read(text: &str) -> Option<Rule> {
        fn list(value: &str, low: i64, high: i64) -> Option<Vec<i64>> {
            let one = |part: &str| part.trim().parse::<i64>().ok().filter(|n| (low..=high).contains(n));
            value.split(',').map(one).collect()
        }
        // Counted from the front or from the end; there is no 0.
        let both = |value: &str, high: i64| list(value, -high, high).filter(|all| !all.contains(&0));
        let mut every = None;
        let mut rule = Rule {
            every: Every::Day,
            interval: 1,
            count: None,
            until: None,
            last: None,
            seconds: vec![],
            minutes: vec![],
            hours: vec![],
            days: vec![],
            month_days: vec![],
            year_days: vec![],
            weeks: vec![],
            months: vec![],
            places: vec![],
            week_start: 0,
        };
        for part in text.split(';').filter(|part| !part.trim().is_empty()) {
            let (name, value) = part.split_once('=')?;
            match name.trim().to_ascii_uppercase().as_str() {
                "FREQ" => {
                    every = Some(match value.to_ascii_uppercase().as_str() {
                        "YEARLY" => Every::Year,
                        "MONTHLY" => Every::Month,
                        "WEEKLY" => Every::Week,
                        "DAILY" => Every::Day,
                        "HOURLY" => Every::Hour,
                        _ => return None,
                    })
                }
                "INTERVAL" => rule.interval = value.parse().ok().filter(|n| (1..=100_000).contains(n))?,
                "COUNT" => rule.count = Some(value.parse().ok()?),
                "UNTIL" => rule.until = Some(read_until(value)?),
                "BYSECOND" => rule.seconds = list(value, 0, 59)?,
                "BYMINUTE" => rule.minutes = list(value, 0, 59)?,
                "BYHOUR" => rule.hours = list(value, 0, 23)?,
                "BYDAY" => {
                    for day in value.split(',').map(str::trim) {
                        let cut = day.len().checked_sub(2)?;
                        let (which, name) = (day.get(..cut)?, day.get(cut..)?);
                        let which = if which.is_empty() { 0 } else { which.parse().ok().filter(|n| *n != 0)? };
                        rule.days.push((which, weekday_of(name)?));
                    }
                }
                "BYMONTHDAY" => rule.month_days = both(value, 31)?,
                "BYYEARDAY" => rule.year_days = both(value, 366)?,
                "BYWEEKNO" => rule.weeks = both(value, 53)?,
                "BYMONTH" => rule.months = list(value, 1, 12)?,
                "BYSETPOS" => rule.places = both(value, 366)?,
                "WKST" => rule.week_start = weekday_of(value)?,
                // Unknown parts are for programs that know them.
                _ => {}
            }
        }
        rule.every = every?;
        Some(rule)
    }

    pub fn hourly(&self) -> bool {
        self.every == Every::Hour
    }
    /// Whether a day is one of the rule's, with what the start fills in where the rule is silent.
    fn takes(&self, day: i64, start: (i64, i64, i64)) -> bool {
        let (year, month, date) = date_of(day);
        let length = days_in(year, month);
        let in_list = |list: &[i64], n: i64, all: i64| list.is_empty() || list.contains(&n) || list.contains(&(n - all - 1));
        if !self.months.is_empty() && !self.months.contains(&month) {
            return false;
        }
        if !in_list(&self.month_days, date, length) {
            return false;
        }
        let first = day_number(year, 1, 1).unwrap_or(day);
        let year_length = if days_in(year, 2) == 29 { 366 } else { 365 };
        if !in_list(&self.year_days, day - first + 1, year_length) || !self.takes_week(day) {
            return false;
        }
        if !self.days.is_empty() {
            let counted = match self.every {
                Every::Month => Some((date, length)),
                Every::Year if !self.months.is_empty() => Some((date, length)),
                Every::Year if self.weeks.is_empty() => Some((day - first + 1, year_length)),
                _ => None,
            };
            let right = |&(which, name): &(i64, i64)| {
                name == weekday(day)
                    && match counted {
                        Some((at, _)) if which > 0 => (at - 1) / 7 + 1 == which,
                        Some((at, all)) if which < 0 => (all - at) / 7 + 1 == -which,
                        _ => true,
                    }
            };
            return self.days.iter().any(right);
        }
        let silent = self.month_days.is_empty() && self.year_days.is_empty() && self.weeks.is_empty();
        match self.every {
            Every::Year if silent => date == start.2 && (!self.months.is_empty() || month == start.1),
            Every::Year if !self.weeks.is_empty() && self.month_days.is_empty() && self.year_days.is_empty() => {
                day_number(start.0, start.1, start.2).is_some_and(|first| weekday(first) == weekday(day))
            }
            Every::Month if silent => date == start.2,
            Every::Week if silent => {
                day_number(start.0, start.1, start.2).is_some_and(|first| weekday(first) == weekday(day))
            }
            _ => true,
        }
    }
    /// Weeks are numbered in the year that has most of their days.
    fn takes_week(&self, day: i64) -> bool {
        if self.weeks.is_empty() {
            return true;
        }
        let begin = day - (weekday(day) - self.week_start).rem_euclid(7);
        let year = date_of(begin + 3).0;
        let first_of = |year: i64| {
            let fourth = day_number(year, 1, 4).unwrap_or(0);
            fourth - (weekday(fourth) - self.week_start).rem_euclid(7)
        };
        let (first, next) = (first_of(year), first_of(year + 1));
        let (number, all) = ((begin - first) / 7 + 1, (next - first) / 7);
        self.weeks.contains(&number) || self.weeks.contains(&(number - all - 1))
    }

    /// All times from `from` to `to`, both included. Nothing if the start itself makes no sense.
    pub fn between(&self, start: Wall, from: Wall, to: Wall) -> Option<Vec<Wall>> {
        let first_day = start.div_euclid(DAY);
        let date = date_of(first_day);
        let clock = start.rem_euclid(DAY);
        let or = |list: &[i64], own: i64| if list.is_empty() { vec![own] } else { sorted(list) };
        let hours = or(&self.hours, clock / HOUR);
        let minutes = or(&self.minutes, clock / MINUTE % 60);
        let seconds = or(&self.seconds, clock / 1000 % 60);
        let to = self.last.map_or(to, |last| last.min(to));
        let mut found = vec![];
        let mut left = self.count.unwrap_or(u32::MAX);
        // Without a count nothing before `from` matters.
        let skip = |length: i64| match self.count {
            None if from > start => ((from - start) / (length * self.interval) - 1).max(0),
            _ => 0,
        };
        let mut step = match self.every {
            Every::Hour => skip(HOUR),
            Every::Day => skip(DAY),
            Every::Week => skip(7 * DAY),
            Every::Year | Every::Month => 0,
        };
        loop {
            let on = step * self.interval;
            step += 1;
            let (begin, length) = match self.every {
                Every::Year => {
                    let year = date.0 + on;
                    (day_number(year, 1, 1)?, if days_in(year, 2) == 29 { 366 } else { 365 })
                }
                Every::Month => {
                    let month = date.1 - 1 + on;
                    let (year, month) = (date.0 + month.div_euclid(12), month.rem_euclid(12) + 1);
                    (day_number(year, month, 1)?, days_in(year, month))
                }
                Every::Week => (first_day - (weekday(first_day) - self.week_start).rem_euclid(7) + on * 7, 7),
                Every::Day => (first_day + on, 1),
                Every::Hour => ((start + on * HOUR).div_euclid(DAY), 1),
            };
            let period = if self.every == Every::Hour { start - clock % HOUR + on * HOUR } else { begin * DAY };
            if period > to || date_of(begin).0 > LAST_YEAR {
                return Some(found);
            }
            let mut set = vec![];
            for day in (begin..begin + length).filter(|day| self.takes(*day, date)) {
                let hour_now = [period.rem_euclid(DAY) / HOUR];
                let hours = match self.every {
                    Every::Hour if !self.hours.is_empty() && !self.hours.contains(&hour_now[0]) => &[][..],
                    Every::Hour => &hour_now[..],
                    _ => &hours[..],
                };
                for hour in hours {
                    for minute in &minutes {
                        set.extend(seconds.iter().map(|second| day * DAY + hour * HOUR + minute * MINUTE + second * 1000));
                    }
                }
            }
            if !self.places.is_empty() {
                let all = set.len() as i64;
                let at = |place: &i64| if *place > 0 { place - 1 } else { all + place };
                let places: Vec<i64> = self.places.iter().map(at).filter(|at| (0..all).contains(at)).collect();
                set = sorted(&places).into_iter().map(|at| set[at as usize]).collect();
            }
            for at in set {
                if at < start {
                    continue;
                }
                if at > to || left == 0 {
                    return Some(found);
                }
                left -= 1;
                if at >= from {
                    found.push(at);
                }
            }
        }
    }
}
fn sorted(list: &[i64]) -> Vec<i64> {
    let mut list = list.to_vec();
    list.sort_unstable();
    list.dedup();
    list
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::sources::zone::{iso, read_iso_wall};

    fn at(text: &str) -> Wall {
        read_iso_wall(text).unwrap().0
    }
    /// The first days a rule gives, as `MM-DD`.
    fn days(rule: &str, start: &str, how_many: usize) -> Vec<String> {
        let start = at(start);
        let all = Rule::read(rule).unwrap().between(start, start, start + 4000 * DAY).unwrap();
        all.iter().take(how_many).map(|at| iso(*at)[2..10].to_string()).collect()
    }

    // The examples of RFC 5545 3.8.5.3, all from 2 September 1997 at 9.
    #[test]
    fn the_standards_own_examples_come_out_as_it_says() {
        let from = "1997-09-02T09:00:00";
        for (rule, expected) in [
            ("FREQ=DAILY;COUNT=3", "97-09-02 97-09-03 97-09-04"),
            ("FREQ=DAILY;INTERVAL=10;COUNT=5", "97-09-02 97-09-12 97-09-22 97-10-02 97-10-12"),
            ("FREQ=WEEKLY;INTERVAL=2;COUNT=4;WKST=SU;BYDAY=TU,TH", "97-09-02 97-09-04 97-09-16 97-09-18"),
            ("FREQ=MONTHLY;COUNT=3;BYMONTHDAY=2,15", "97-09-02 97-09-15 97-10-02"),
            ("FREQ=MONTHLY;BYDAY=TU,WE,TH;BYSETPOS=3;COUNT=3", "97-09-04 97-10-07 97-11-06"),
            ("FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-2;COUNT=3", "97-09-29 97-10-30 97-11-27"),
            ("FREQ=MONTHLY;BYDAY=FR;BYMONTHDAY=13;COUNT=3", "98-02-13 98-03-13 98-11-13"),
            ("FREQ=YEARLY;COUNT=4;BYMONTH=6,7", "98-06-02 98-07-02 99-06-02 99-07-02"),
            ("FREQ=YEARLY;INTERVAL=3;COUNT=3;BYYEARDAY=1,100,200", "00-01-01 00-04-09 00-07-18"),
            ("FREQ=YEARLY;BYDAY=20MO;COUNT=2", "98-05-18 99-05-17"),
            ("FREQ=YEARLY;BYWEEKNO=20;BYDAY=MO;COUNT=3", "98-05-11 99-05-17 00-05-15"),
            ("FREQ=YEARLY;BYMONTH=11;BYDAY=1TU;COUNT=2", "97-11-04 98-11-03"),
        ] {
            assert_eq!(days(rule, from, 9).join(" "), expected, "{rule}");
        }
        // The first day of the week matters when weeks are left out.
        assert_eq!(days("FREQ=WEEKLY;INTERVAL=2;COUNT=4;BYDAY=TU,SU;WKST=MO", "1997-08-05T09:00:00", 9).join(" "), "97-08-05 97-08-10 97-08-19 97-08-24");
        assert_eq!(days("FREQ=WEEKLY;INTERVAL=2;COUNT=4;BYDAY=TU,SU;WKST=SU", "1997-08-05T09:00:00", 9).join(" "), "97-08-05 97-08-17 97-08-19 97-08-31");
    }

    #[test]
    fn days_a_month_does_not_have_are_left_out() {
        assert_eq!(days("FREQ=MONTHLY;COUNT=3", "2026-01-31T09:00:00", 9).join(" "), "26-01-31 26-03-31 26-05-31");
        assert_eq!(days("FREQ=YEARLY;COUNT=2", "2024-02-29T09:00:00", 9).join(" "), "24-02-29 28-02-29");
        assert!(days("FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=30", "2024-02-01T09:00:00", 9).is_empty());
    }

    #[test]
    fn a_look_at_a_late_week_gives_the_same_as_going_all_the_way() {
        for text in ["FREQ=DAILY;INTERVAL=3", "FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,FR", "FREQ=HOURLY;INTERVAL=5", "FREQ=MONTHLY;BYDAY=-1FR"] {
            let (start, rule) = (at("2020-01-01T08:00:00"), Rule::read(text).unwrap());
            let (from, to) = (start + 2500 * DAY, start + 2540 * DAY);
            let all: Vec<Wall> = rule.between(start, start, to).unwrap().into_iter().filter(|at| *at >= from).collect();
            assert!(!all.is_empty());
            assert_eq!(rule.between(start, from, to).unwrap(), all, "{text}");
        }
    }

    #[test]
    fn a_rule_that_cannot_be_read_is_none() {
        for bad in ["", "FREQ=SOMETIMES", "INTERVAL=2", "FREQ=DAILY;INTERVAL=0", "FREQ=DAILY;COUNT=x", "FREQ=WEEKLY;BYDAY=XX", "FREQ=WEEKLY;BYDAY=字", "FREQ=DAILY;UNTIL=2026", "FREQ=MONTHLY;BYMONTHDAY=0"] {
            assert_eq!(Rule::read(bad), None, "{bad}");
        }
    }
}
