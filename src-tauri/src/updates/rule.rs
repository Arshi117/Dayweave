//! When 自动更新 acts, decided from what is known now. The clock is the calendar's, so sleep and a
//! restart change nothing.

pub const MINUTE: i64 = 60_000;
const HOUR: i64 = 60 * MINUTE;
const DAY: i64 = 24 * HOUR;

/// Times in milliseconds since 1970.
#[derive(Clone, Debug, Default)]
pub struct Known {
    pub auto: bool,
    /// The last time somebody answered, whoever asked.
    pub looked: Option<i64>,
    /// The last time a quiet look or load did not work.
    pub failed: Option<i64>,
    /// A newer version is known whose file is not here, and which was not refused.
    pub wanted: bool,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Next {
    Look,
    Load,
    Nothing,
}
pub fn next(known: &Known, now: i64) -> Next {
    // A time that is still to come is from a clock that was wrong.
    let past = |then: Option<i64>, most: i64| then.is_none_or(|then| then > now || now - then >= most);
    if !known.auto || !past(known.failed, HOUR) {
        Next::Nothing
    } else if past(known.looked, DAY) {
        Next::Look
    } else if known.wanted {
        Next::Load
    } else {
        Next::Nothing
    }
}
/// Each version by itself once at most: one that does not work must not come back at every start.
pub fn may_install(auto: bool, kept: Option<&str>, tried: Option<&str>) -> bool {
    auto && kept.is_some() && kept != tried
}
