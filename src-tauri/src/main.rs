#![windows_subsystem = "windows"]
//! Dayweave on Windows (ADR 0008). For now: the clear window with its two pieces of glass, and
//! a trial page to click on.

mod shell;

use shell::{
    pieces::Piece,
    win::{glass::Glass, pointer::Pointer},
};
use std::io::Write;
use tauri::{webview::PageLoadEvent, PhysicalPosition, WebviewUrl, WebviewWindowBuilder};

// The approved places, in the design's pixels; the same numbers are in `trial/trial.css`.
const PANEL: (f64, f64) = (300.0, 490.0);
const SHEET: (f64, f64) = (770.0, 614.0);
const GAP: f64 = 10.0;
const EDGE: f64 = 14.0;
const RADIUS: f64 = 18.0;
/// Room for the shadow around the pieces.
const ROOM: f64 = 48.0;

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let pointer = Pointer::start()?;
            let (width, height) = (ROOM + SHEET.0 + GAP + PANEL.0 + ROOM, ROOM + SHEET.1 + ROOM);
            // The check measures the glass without the page's tint and shadow over it.
            let plain = std::env::var_os("DAYWEAVE_PLAIN").is_some();
            let window = WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                .initialization_script(if plain {
                    "addEventListener('DOMContentLoaded', () => document.body.classList.add('plain'))"
                } else {
                    ""
                })
                .title("Dayweave Tauri")
                .inner_size(width, height)
                .decorations(false)
                .transparent(true)
                .shadow(false)
                .always_on_top(true)
                .skip_taskbar(true)
                .resizable(false)
                .visible(false)
                .focused(false)
                .on_page_load(move |window, load| {
                    if load.event() != PageLoadEvent::Finished {
                        return;
                    }
                    let shown = (|| -> Result<(), Box<dyn std::error::Error>> {
                        window.show()?;
                        let (scale, at, handle) =
                            (window.scale_factor()?, window.outer_position()?, window.hwnd()?);
                        let on_screen = |piece: Piece| piece.moved(at.x as f32, at.y as f32);
                        let [sheet, panel] = pieces(scale).map(on_screen);
                        pointer.watch(handle, vec![sheet, panel]);
                        // For `examples/check_shell.rs`, which starts the app with a pipe.
                        let _ = writeln!(
                            std::io::stdout(),
                            "SHOWN {} {sheet:?} {panel:?}",
                            handle.0 as isize
                        );
                        Ok(())
                    })();
                    if let Err(error) = shown {
                        let _ = writeln!(std::io::stdout(), "ERROR {error}");
                    }
                })
                .build()?;
            let scale = window.scale_factor()?;
            // `DAYWEAVE_AT=x,y` puts it somewhere else, for the check.
            let asked = std::env::var("DAYWEAVE_AT").ok().and_then(|at| {
                let (x, y) = at.split_once(',')?;
                Some(PhysicalPosition::new(x.parse().ok()?, y.parse().ok()?))
            });
            let at = match (asked, window.primary_monitor()?) {
                (Some(at), _) => at,
                (None, Some(screen)) => {
                    let area = screen.work_area();
                    let corner = |start: i32, size: u32, own: f64| {
                        start + size as i32 - ((own - ROOM + EDGE) * scale).round() as i32
                    };
                    PhysicalPosition::new(
                        corner(area.position.x, area.size.width, width),
                        corner(area.position.y, area.size.height, height),
                    )
                }
                (None, None) => PhysicalPosition::new(0, 0),
            };
            window.set_position(at)?;
            match Glass::attach(window.hwnd()?, scale as f32, 2) {
                Ok(glass) => {
                    for (index, piece) in pieces(scale).into_iter().enumerate() {
                        glass.set(index, Some(piece))?;
                    }
                    // For as long as the app runs.
                    std::mem::forget(glass);
                }
                Err(error) => {
                    let _ = writeln!(std::io::stdout(), "NO GLASS {error}");
                }
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("the app could not start");
}

/// The sheet and the panel in the window, feet level.
fn pieces(scale: f64) -> [Piece; 2] {
    let piece = |x: f64, y: f64, (width, height): (f64, f64)| Piece {
        x: (x * scale).round() as f32,
        y: (y * scale).round() as f32,
        width: (width * scale).round() as f32,
        height: (height * scale).round() as f32,
        radius: (RADIUS * scale) as f32,
    };
    [
        piece(ROOM, ROOM, SHEET),
        piece(ROOM + SHEET.0 + GAP, ROOM + SHEET.1 - PANEL.1, PANEL),
    ]
}
