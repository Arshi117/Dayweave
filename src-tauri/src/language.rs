//! The language of the few words that the page does not draw itself: 退出 under the icon, the
//! file window, the browser's page after a sign-in. The page says which (src/shared/language.ts);
//! all other words of Rust go to the page in Chinese, which translates them there.

use std::sync::atomic::{AtomicBool, Ordering};

static ENGLISH: AtomicBool = AtomicBool::new(false);
/// Chinese, then English.
pub type Words = (&'static str, &'static str);

pub fn set(english: bool) {
    ENGLISH.store(english, Ordering::Relaxed);
}
pub fn pick((chinese, english): Words) -> &'static str {
    if ENGLISH.load(Ordering::Relaxed) {
        english
    } else {
        chinese
    }
}
