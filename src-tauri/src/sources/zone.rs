//! Days, clocks and time zones. The zones are those Windows has and keeps current (its ICU), or
//! the ones a calendar file describes itself, so no table of ours can grow old.
//!
//! `Wall` is what a clock on the wall shows, `Moment` a point in time; both count milliseconds.

use super::rule::Rule;
use std::{cell::RefCell, collections::HashMap, ffi::c_void, rc::Rc};
use windows::{
    core::PCSTR,
    Win32::{
        Globalization::{
            ucal_close, ucal_get, ucal_getCanonicalTimeZoneID, ucal_getTimeZoneIDForWindowsID,
            ucal_open, ucal_setMillis, UCAL_DEFAULT, UCAL_DST_OFFSET, UCAL_ZONE_OFFSET,
            U_ZERO_ERROR,
        },
        System::Time::{GetDynamicTimeZoneInformation, DYNAMIC_TIME_ZONE_INFORMATION},
    },
};

pub type Moment = i64;
pub type Wall = i64;
pub const MINUTE: i64 = 60_000;
pub const HOUR: i64 = 60 * MINUTE;
pub const DAY: i64 = 24 * HOUR;

/// Days since 1970-01-01, or nothing for a date that does not exist.
pub fn day_number(year: i64, month: i64, day: i64) -> Option<i64> {
    if !(1..=12).contains(&month) || day < 1 || day > days_in(year, month) {
        return None;
    }
    let y = if month <= 2 { year - 1 } else { year };
    let era = y.div_euclid(400);
    let of_era = y - era * 400;
    let of_year = (153 * ((month + 9) % 12) + 2) / 5 + day - 1;
    Some(era * 146_097 + of_era * 365 + of_era / 4 - of_era / 100 + of_year - 719_468)
}
/// Year, month and day of a day number.
pub fn date_of(day: i64) -> (i64, i64, i64) {
    let z = day + 719_468;
    let era = z.div_euclid(146_097);
    let of_era = z - era * 146_097;
    let year = (of_era - of_era / 1460 + of_era / 36_524 - of_era / 146_096) / 365;
    let of_year = of_era - (365 * year + year / 4 - year / 100);
    let m = (5 * of_year + 2) / 153;
    let month = if m < 10 { m + 3 } else { m - 9 };
    (year + era * 400 + i64::from(month <= 2), month, of_year - (153 * m + 2) / 5 + 1)
}
pub fn days_in(year: i64, month: i64) -> i64 {
    match month {
        2 if year % 4 == 0 && (year % 100 != 0 || year % 400 == 0) => 29,
        2 => 28,
        4 | 6 | 9 | 11 => 30,
        _ => 31,
    }
}
/// 0 for Monday to 6 for Sunday.
pub fn weekday(day: i64) -> i64 {
    (day + 3).rem_euclid(7)
}
/// `2026-12-26`.
pub fn day_key(day: i64) -> String {
    let (year, month, date) = date_of(day);
    format!("{year:04}-{month:02}-{date:02}")
}
/// `2026-12-26T08:00:00.000Z`.
pub fn iso(at: Moment) -> String {
    let rest = at.rem_euclid(DAY);
    format!(
        "{}T{:02}:{:02}:{:02}.{:03}Z",
        day_key(at.div_euclid(DAY)),
        rest / HOUR,
        rest / MINUTE % 60,
        rest / 1000 % 60,
        rest % 1000
    )
}
/// `2026-12-17T10:00:00+08:00` and its like. A time without a zone is none.
pub fn read_iso(text: &str) -> Option<Moment> {
    let (wall, rest) = read_iso_wall(text)?;
    if rest == "Z" || rest == "z" {
        return Some(wall);
    }
    Some(wall - read_offset(rest)?)
}
/// The clock part of an ISO time, and what stands behind it.
pub fn read_iso_wall(text: &str) -> Option<(Wall, &str)> {
    let head = text.get(..19)?;
    let shape = head.bytes().enumerate().all(|(at, byte)| match at {
        4 | 7 => byte == b'-',
        10 => byte == b'T',
        13 | 16 => byte == b':',
        _ => byte.is_ascii_digit(),
    });
    if !shape {
        return None;
    }
    let number = |from: usize, to: usize| head[from..to].parse::<i64>().ok();
    let day = day_number(number(0, 4)?, number(5, 7)?, number(8, 10)?)?;
    let (hour, minute, second) = (number(11, 13)?, number(14, 16)?, number(17, 19)?);
    if hour > 23 || minute > 59 || second > 59 {
        return None;
    }
    let mut rest = &text[19..];
    let mut part = 0;
    if let Some(digits) = rest.strip_prefix('.') {
        let end = digits.bytes().take_while(u8::is_ascii_digit).count();
        if end == 0 {
            return None;
        }
        part = format!("{:0<3}", &digits[..end.min(3)]).parse().ok()?;
        rest = &digits[end..];
    }
    Some((day * DAY + hour * HOUR + minute * MINUTE + second * 1000 + part, rest))
}
/// `+08:00`, `-0530`, `UTC+2`, `(GMT-04:00)` as milliseconds.
pub fn read_offset(text: &str) -> Option<i64> {
    let mut text = text.trim().trim_start_matches('(');
    if text.get(..3).is_some_and(|head| head.eq_ignore_ascii_case("utc") || head.eq_ignore_ascii_case("gmt")) {
        text = text[3..].trim_start();
    }
    let text = text.trim_end_matches(')');
    let sign = match text.bytes().next()? {
        b'+' => 1,
        b'-' => -1,
        _ => return None,
    };
    let digits: String = text[1..].chars().filter(|letter| *letter != ':').collect();
    if digits.is_empty() || digits.len() > 6 || !digits.bytes().all(|byte| byte.is_ascii_digit()) {
        return None;
    }
    let (hours, minutes) = if digits.len() <= 2 {
        (digits.parse::<i64>().ok()?, 0)
    } else {
        let cut = if digits.len() % 2 == 1 { 1 } else { 2 };
        (digits[..cut].parse().ok()?, digits[cut..cut + 2].parse::<i64>().ok()?)
    };
    (minutes < 60 && hours * 60 + minutes <= 14 * 60).then_some(sign * (hours * HOUR + minutes * MINUTE))
}

/// One of Windows' own zones, open for questions.
pub struct Known(*mut *mut c_void);
impl Known {
    fn open(name: &str) -> Option<Rc<Known>> {
        thread_local! {
            static OPEN: RefCell<HashMap<String, Option<Rc<Known>>>> = RefCell::new(HashMap::new());
        }
        OPEN.with(|open| {
            open.borrow_mut()
                .entry(name.to_string())
                .or_insert_with(|| {
                    let id: Vec<u16> = name.encode_utf16().collect();
                    let (mut code, mut system, mut found) = (U_ZERO_ERROR, 0i8, [0u16; 128]);
                    // An unknown name would silently mean Greenwich.
                    unsafe {
                        ucal_getCanonicalTimeZoneID(
                            id.as_ptr(),
                            id.len() as i32,
                            found.as_mut_ptr(),
                            found.len() as i32,
                            &mut system,
                            &mut code,
                        );
                        if code.0 > 0 || system == 0 {
                            return None;
                        }
                        let zone = ucal_open(id.as_ptr(), id.len() as i32, PCSTR::null(), UCAL_DEFAULT, &mut code);
                        (code.0 <= 0 && !zone.is_null()).then(|| Rc::new(Known(zone)))
                    }
                })
                .clone()
        })
    }
    fn offset(&self, at: Moment) -> i64 {
        let mut code = U_ZERO_ERROR;
        unsafe {
            ucal_setMillis(self.0, at as f64, &mut code);
            let zone = ucal_get(self.0 as *const _, UCAL_ZONE_OFFSET, &mut code);
            let summer = ucal_get(self.0 as *const _, UCAL_DST_OFFSET, &mut code);
            i64::from(zone) + i64::from(summer)
        }
    }
}
impl Drop for Known {
    fn drop(&mut self) {
        unsafe { ucal_close(self.0) }
    }
}

#[derive(Clone)]
pub enum Zone {
    Known(Rc<Known>),
    Fixed(i64),
    /// From the calendar file: when each offset begins, in order, and the offset before all of them.
    Written(Rc<(i64, Vec<(Moment, i64)>)>),
}
/// `STANDARD` or `DAYLIGHT` of a `VTIMEZONE`.
pub struct Observance {
    pub start: Wall,
    pub from: i64,
    pub to: i64,
    pub rule: Option<Rule>,
}
impl Zone {
    pub const UTC: Zone = Zone::Fixed(0);
    /// `Asia/Shanghai`.
    pub fn named(name: &str) -> Option<Zone> {
        Known::open(name).map(Zone::Known)
    }
    /// `China Standard Time`, as Microsoft writes it.
    pub fn of_windows(name: &str) -> Option<Zone> {
        let id: Vec<u16> = name.encode_utf16().collect();
        let (mut code, mut found) = (U_ZERO_ERROR, [0u16; 128]);
        let length = unsafe {
            ucal_getTimeZoneIDForWindowsID(
                id.as_ptr(),
                id.len() as i32,
                PCSTR::null(),
                found.as_mut_ptr(),
                found.len() as i32,
                &mut code,
            )
        };
        if code.0 > 0 || !(1..=128).contains(&length) {
            return None;
        }
        Zone::named(&String::from_utf16_lossy(&found[..length as usize]))
    }
    /// The zone this computer is set to now.
    pub fn local() -> Zone {
        let mut set = DYNAMIC_TIME_ZONE_INFORMATION::default();
        unsafe { GetDynamicTimeZoneInformation(&mut set) };
        let end = set.TimeZoneKeyName.iter().position(|letter| *letter == 0).unwrap_or(0);
        let fixed = Zone::Fixed(-i64::from(set.Bias) * MINUTE);
        if set.DynamicDaylightTimeDisabled {
            return fixed;
        }
        Zone::of_windows(&String::from_utf16_lossy(&set.TimeZoneKeyName[..end])).unwrap_or(fixed)
    }
    pub fn written(parts: &[Observance]) -> Option<Zone> {
        // Enough for every week anybody looks at; older rules only give the last offset before it.
        let (from, to) = (day_number(1970, 1, 1)? * DAY, day_number(2100, 1, 1)? * DAY);
        let first = parts.iter().min_by_key(|part| part.start)?;
        let mut begins: Vec<(Moment, i64)> = Vec::new();
        for part in parts {
            begins.push((part.start - part.from, part.to));
            if let Some(rule) = &part.rule {
                begins.extend(rule.between(part.start, from, to)?.into_iter().map(|at| (at - part.from, part.to)));
            }
        }
        begins.sort_unstable();
        Some(Zone::Written(Rc::new((first.from, begins))))
    }
    /// What is added to world time here at that moment.
    pub fn offset(&self, at: Moment) -> i64 {
        match self {
            Zone::Known(known) => known.offset(at),
            Zone::Fixed(offset) => *offset,
            Zone::Written(zone) => {
                let after = zone.1.partition_point(|(begin, _)| *begin <= at);
                after.checked_sub(1).map_or(zone.0, |last| zone.1[last].1)
            }
        }
    }
    pub fn wall(&self, at: Moment) -> Wall {
        at + self.offset(at)
    }
    /// The moment a clock here shows this. Shown twice in autumn: the first time. Never shown in
    /// spring: as if the clock had not been changed yet (RFC 5545 3.3.5).
    pub fn moment(&self, wall: Wall) -> Moment {
        let (before, after) = (self.offset(wall - DAY), self.offset(wall + DAY));
        let (early, late) = (wall - before.max(after), wall - before.min(after));
        [early, late].into_iter().find(|at| self.wall(*at) == wall).unwrap_or(wall - before)
    }
    /// The day it is here.
    pub fn day(&self, at: Moment) -> i64 {
        self.wall(at).div_euclid(DAY)
    }
    /// When a day begins here.
    pub fn midnight(&self, day: i64) -> Moment {
        self.moment(day * DAY)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn wall(text: &str) -> Wall {
        read_iso_wall(text).unwrap().0
    }

    #[test]
    fn days_and_dates_are_each_others_reverse() {
        assert_eq!(day_number(1970, 1, 1), Some(0));
        assert_eq!(day_number(2026, 2, 29), None);
        assert_eq!(day_number(2026, 13, 1), None);
        for day in -800_000..80_000 {
            let (year, month, date) = date_of(day);
            assert_eq!(day_number(year, month, date), Some(day));
        }
        assert_eq!(weekday(day_number(2026, 12, 26).unwrap()), 5);
    }

    #[test]
    fn times_with_a_zone_are_read_and_others_are_not() {
        assert_eq!(read_iso("2026-12-17T10:00:00+08:00"), read_iso("2026-12-17T02:00:00Z"));
        assert_eq!(read_iso("2026-12-17T02:00:00.5Z").map(iso).as_deref(), Some("2026-12-17T02:00:00.500Z"));
        for bad in ["", "2026-12-17", "2026-12-17T10:00:00", "2026-02-30T10:00:00Z", "2026-12-17T25:00:00Z", "字2026-12-17T10:00:00Z"] {
            assert_eq!(read_iso(bad), None, "{bad}");
        }
    }

    #[test]
    fn offsets_are_read_in_the_ways_calendars_write_them() {
        for (text, minutes) in [("+08:00", 480), ("-0530", -330), ("UTC+2", 120), ("(GMT-04:00)", -240), ("+0800", 480)] {
            assert_eq!(read_offset(text), Some(minutes * MINUTE), "{text}");
        }
        for bad in ["", "8", "+15:00", "+08:75", "Asia/Shanghai", "UTC"] {
            assert_eq!(read_offset(bad), None, "{bad}");
        }
    }

    #[test]
    fn zones_go_by_their_own_name_and_by_microsofts() {
        let summer = read_iso("2026-07-01T12:00:00Z").unwrap();
        assert_eq!(Zone::named("Asia/Shanghai").unwrap().offset(summer), 8 * HOUR);
        assert_eq!(Zone::of_windows("China Standard Time").unwrap().offset(summer), 8 * HOUR);
        assert_eq!(Zone::of_windows("Eastern Standard Time").unwrap().offset(summer), -4 * HOUR);
        assert!(Zone::named("Mars/Olympus").is_none());
        assert!(Zone::of_windows("Mars Standard Time").is_none());
    }

    #[test]
    fn a_clock_that_is_changed_shows_one_time_twice_and_one_never() {
        let zone = Zone::named("America/New_York").unwrap();
        assert_eq!(iso(zone.moment(wall("2026-11-01T01:30:00"))), "2026-11-01T05:30:00.000Z");
        assert_eq!(iso(zone.moment(wall("2026-03-08T02:30:00"))), "2026-03-08T07:30:00.000Z");
        assert_eq!(iso(zone.moment(wall("2026-07-04T09:00:00"))), "2026-07-04T13:00:00.000Z");
    }
}
