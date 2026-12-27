//! The pieces on screen: the panel and the sheet. Page, glass and pointer all get their
//! rectangles from here (ADR 0008, invariant 1).

/// A rounded rectangle, in screen pixels.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Piece {
    pub x: f32,
    pub y: f32,
    pub width: f32,
    pub height: f32,
    pub radius: f32,
}

impl Piece {
    /// Whether the middle of this screen pixel is on the piece. What the corner cuts off is not.
    pub fn holds(&self, x: i32, y: i32) -> bool {
        let (x, y) = (x as f32 + 0.5 - self.x, y as f32 + 0.5 - self.y);
        if x < 0.0 || y < 0.0 || x >= self.width || y >= self.height {
            return false;
        }
        let r = self.radius.min(self.width / 2.0).min(self.height / 2.0);
        let dx = (r - x).max(x - (self.width - r)).max(0.0);
        let dy = (r - y).max(y - (self.height - r)).max(0.0);
        dx * dx + dy * dy <= r * r
    }

    pub fn moved(&self, dx: f32, dy: f32) -> Piece {
        Piece { x: self.x + dx, y: self.y + dy, ..*self }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const PANEL: Piece = Piece { x: 100.0, y: 50.0, width: 450.0, height: 600.0, radius: 27.0 };

    #[test]
    fn the_inside_belongs_to_the_piece_up_to_its_last_pixel() {
        for (x, y) in [(300, 300), (100, 300), (549, 300), (300, 50), (300, 649)] {
            assert!(PANEL.holds(x, y), "{x} {y}");
        }
        for (x, y) in [(99, 300), (550, 300), (300, 49), (300, 650)] {
            assert!(!PANEL.holds(x, y), "{x} {y}");
        }
    }

    #[test]
    fn what_the_corner_cuts_off_is_outside() {
        for (x, y) in [(100, 50), (549, 50), (100, 649), (549, 649), (106, 56)] {
            assert!(!PANEL.holds(x, y), "{x} {y}");
        }
        assert!(PANEL.holds(109, 59));
    }

    #[test]
    fn an_empty_piece_holds_nothing() {
        assert!(!Piece { width: 0.0, height: 0.0, ..PANEL }.holds(100, 50));
    }
}
