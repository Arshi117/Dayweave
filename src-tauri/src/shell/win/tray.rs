//! The small clock by the system's clock. A press opens the panel; a right click has 退出 and
//! nothing else (P-05). The picture comes from the page (src/shared/tray-icon.ts).

use crate::shell::{press, Spot};
use tauri::{
    image::Image,
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIcon, TrayIconBuilder, TrayIconEvent},
    AppHandle, Wry,
};

pub struct Tray {
    icon: TrayIcon,
    menu: Menu<Wry>,
}

impl Tray {
    pub fn new(app: &AppHandle) -> tauri::Result<Tray> {
        let menu = Menu::with_items(app, &[&MenuItem::with_id(app, "quit", "退出", true, None::<&str>)?])?;
        app.on_menu_event(|app, event| {
            if event.id() == "quit" {
                app.exit(0);
            }
        });
        let mut icon = TrayIconBuilder::with_id("clock")
            .tooltip("Dayweave")
            .menu(&menu)
            .show_menu_on_left_click(false)
            // At the button's way down, as in the Electron app: the second press of a double
            // press comes as a message of its own.
            .on_tray_icon_event(|icon, event| match event {
                TrayIconEvent::Click {
                    button: MouseButton::Left,
                    button_state: MouseButtonState::Down,
                    ..
                } => press(icon.app_handle(), "icon"),
                TrayIconEvent::DoubleClick { button: MouseButton::Left, .. } => {
                    press(icon.app_handle(), "icon-twice")
                }
                _ => {}
            });
        // Until the page has drawn its own.
        if let Some(image) = app.default_window_icon() {
            icon = icon.icon(image.clone());
        }
        Ok(Tray { icon: icon.build(app)?, menu })
    }

    pub fn show(&self, pixels: Vec<u8>, size: u32, tip: &str) {
        let _ = self.icon.set_icon(Some(Image::new_owned(pixels, size, size)));
        let _ = self.icon.set_tooltip(Some(tip));
    }
    pub fn menu(&self) -> Menu<Wry> {
        self.menu.clone()
    }
    /// The middle of the icon on the screen, in real pixels.
    pub fn middle(&self) -> Option<Spot> {
        let rect = self.icon.rect().ok()??;
        let (at, size) = (rect.position.to_physical::<f64>(1.0), rect.size.to_physical::<f64>(1.0));
        Some(Spot { x: at.x + size.width / 2.0, y: at.y + size.height / 2.0 })
    }
}
