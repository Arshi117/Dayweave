//! The one rule for what a refresh keeps (P-06): a part that failed keeps its old content, and
//! only a part that loaded may replace it, even with nothing. A part is a calendar or a list.

#[derive(Clone, Debug)]
pub enum Part<T> {
    Loaded(Vec<T>),
    /// What the user is told.
    Failed(String),
}
pub struct Settled<T> {
    /// In the given order; `true` marks old content.
    pub parts: Vec<(Vec<T>, bool)>,
    /// Goes on when anything loaded, or when there is nothing to load.
    pub last_synced: Option<i64>,
    pub errors: Vec<String>,
}
pub fn settle<T>(parts: Vec<Part<T>>, old: impl Fn(usize) -> Vec<T>, before: Option<i64>, now: i64) -> Settled<T> {
    let count = parts.len();
    let mut errors = vec![];
    let parts = parts.into_iter().enumerate().map(|(at, part)| match part {
        Part::Loaded(items) => (items, false),
        Part::Failed(why) => {
            errors.push(why);
            (old(at), true)
        }
    });
    let parts = parts.collect();
    let last_synced = if count > 0 && errors.len() == count { before } else { Some(now) };
    Settled { parts, last_synced, errors }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn told(parts: Vec<Part<i32>>) -> (Vec<Vec<i32>>, Option<i64>, usize) {
        let done = settle(parts, |at| vec![at as i32 * 10], Some(1), 2);
        (done.parts.into_iter().map(|part| part.0).collect(), done.last_synced, done.errors.len())
    }
    #[test]
    fn a_part_that_failed_keeps_its_old_content_and_the_others_go_on() {
        let failed = || Part::Failed("x".into());
        assert_eq!(told(vec![Part::Loaded(vec![1]), failed()]), (vec![vec![1], vec![10]], Some(2), 1));
        assert_eq!(told(vec![Part::Loaded(vec![]), failed()]), (vec![vec![], vec![10]], Some(2), 1));
        assert_eq!(told(vec![failed(), failed()]), (vec![vec![0], vec![10]], Some(1), 2));
        assert_eq!(told(vec![]), (vec![], Some(2), 0));
    }
}
