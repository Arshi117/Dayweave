//! What the glass has to do, and what happens when it cannot (ADR 0008 A-19, invariant 3):
//! the app goes on without it, and the page draws its solid version.

use super::pieces::Piece;
use serde::Deserialize;
use windows::core::Result;

/// How a piece is drawn; `Look` in src/shared/stage.ts, with `x` in real pixels.
#[derive(Clone, Copy, Debug, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Look {
    pub opacity: f32,
    pub scale: f32,
    pub x: f32,
}
#[derive(Clone, Copy, Debug, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Spot {
    pub x: f32,
    pub y: f32,
}
#[derive(Clone, Copy, Debug, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Act {
    pub from: Look,
    pub to: Look,
    /// What the piece grows out of, seen from its own corner.
    pub middle: Spot,
}
/// `ms` 0: no motion, at once.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Tempo {
    pub delay: u32,
    pub ms: u32,
    pub curve: [f32; 4],
}

pub trait Layer {
    /// Puts a piece of glass at this place in the window, or takes it away.
    fn put(&self, index: usize, piece: Option<Piece>) -> Result<()>;
    fn play(&self, index: usize, act: Act, tempo: Tempo) -> Result<()>;
    /// How strong the colours behind the glass are; 1 is as they are.
    fn colour(&self, saturation: f32) -> Result<()>;
}

/// The glass, or nothing. A fault takes it away for good; nothing else stops.
#[derive(Default)]
pub struct Under {
    layer: Option<Box<dyn Layer>>,
}

impl Under {
    /// The error is for the log.
    pub fn new(attached: Result<Box<dyn Layer>>) -> (Under, Option<windows::core::Error>) {
        match attached {
            Ok(layer) => (Under { layer: Some(layer) }, None),
            Err(error) => (Under::default(), Some(error)),
        }
    }
    pub fn is_on(&self) -> bool {
        self.layer.is_some()
    }
    pub fn put(&mut self, index: usize, piece: Option<Piece>) {
        self.with(|layer| layer.put(index, piece));
    }
    pub fn play(&mut self, index: usize, act: Act, tempo: Tempo) {
        self.with(|layer| layer.play(index, act, tempo));
    }
    pub fn colour(&mut self, saturation: f32) {
        self.with(|layer| layer.colour(saturation));
    }
    fn with(&mut self, what: impl Fn(&dyn Layer) -> Result<()>) {
        if self.layer.as_deref().is_some_and(|layer| what(layer).is_err()) {
            self.layer = None;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{cell::RefCell, rc::Rc};
    use windows::Win32::Foundation::E_FAIL;

    #[derive(Default)]
    struct Recording {
        said: Rc<RefCell<Vec<String>>>,
        broken: bool,
    }
    impl Layer for Recording {
        fn put(&self, index: usize, piece: Option<Piece>) -> Result<()> {
            self.said.borrow_mut().push(format!("put {index} {}", piece.is_some()));
            if self.broken { Err(E_FAIL.into()) } else { Ok(()) }
        }
        fn play(&self, index: usize, act: Act, _: Tempo) -> Result<()> {
            self.said.borrow_mut().push(format!("play {index} {}", act.to.opacity));
            Ok(())
        }
        fn colour(&self, saturation: f32) -> Result<()> {
            self.said.borrow_mut().push(format!("colour {saturation}"));
            Ok(())
        }
    }
    const PIECE: Piece = Piece { x: 0.0, y: 0.0, width: 9.0, height: 9.0, radius: 1.0 };
    const HERE: Look = Look { opacity: 1.0, scale: 1.0, x: 0.0 };
    const ACT: Act = Act { from: HERE, to: HERE, middle: Spot { x: 0.0, y: 0.0 } };
    const TEMPO: Tempo = Tempo { delay: 0, ms: 0, curve: [0.0, 0.0, 1.0, 1.0] };

    #[test]
    fn without_glass_the_app_goes_on() {
        let (mut under, error) = Under::new(Err(E_FAIL.into()));
        assert!(error.is_some() && !under.is_on());
        under.put(0, Some(PIECE));
        under.play(0, ACT, TEMPO);
        assert!(!under.is_on());
    }

    #[test]
    fn a_glass_that_fails_later_is_taken_away_and_not_asked_again() {
        let said = Rc::default();
        let layer = Recording { said: Rc::clone(&said), broken: true };
        let (mut under, _) = Under::new(Ok(Box::new(layer)));
        assert!(under.is_on());
        under.put(1, Some(PIECE));
        assert!(!under.is_on());
        under.play(1, ACT, TEMPO);
        assert_eq!(*said.borrow(), ["put 1 true"]);
    }

    #[test]
    fn a_good_glass_is_told_everything() {
        let said = Rc::default();
        let (mut under, error) =
            Under::new(Ok(Box::new(Recording { said: Rc::clone(&said), broken: false })));
        under.put(0, None);
        under.play(1, ACT, TEMPO);
        under.colour(3.0);
        assert!(error.is_none() && under.is_on());
        assert_eq!(*said.borrow(), ["put 0 false", "play 1 1", "colour 3"]);
    }
}
