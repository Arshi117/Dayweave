//! Clicks pass through every clear part of the window (ADR 0008 A-16, invariant 4).
//!
//! Windows gives a click to the topmost window under it, clear or not, unless that window is
//! marked as letting the pointer through. The mark must be right before Windows looks, so a
//! mouse hook sets it: Windows calls the hook first and then decides whose the click is.
//! The hook has a thread of its own, so a busy page cannot hold up the mouse, and it is only
//! there while something is open: closed, nothing runs (A-20).

use std::{
    cell::{Cell, RefCell},
    sync::mpsc::{channel, Receiver, Sender},
    thread,
};
use windows::{
    core::Result,
    Win32::{
        Foundation::{HWND, LPARAM, LRESULT, POINT, WPARAM},
        System::{LibraryLoader::GetModuleHandleW, Threading::GetCurrentThreadId},
        UI::{
            Input::KeyboardAndMouse::{
                GetAsyncKeyState, VK_LBUTTON, VK_MBUTTON, VK_RBUTTON, VK_XBUTTON1, VK_XBUTTON2,
            },
            WindowsAndMessaging::*,
        },
    },
};

use crate::shell::pieces::Piece;

/// Mends what the hook missed: a pointer put somewhere by a program, or a hook Windows took away.
const SAFETY_LOOK_MS: u32 = 100;
const WAKE: u32 = WM_APP + 1;
const LOOK: u32 = WM_APP + 2;

/// The window and its pieces in screen pixels; `None` while nothing is open.
type Order = Option<(isize, Vec<Piece>)>;

pub struct Pointer {
    orders: Sender<Order>,
    thread: u32,
}

impl Pointer {
    pub fn start() -> std::io::Result<Pointer> {
        let (orders, inbox) = channel();
        let (ready, started) = channel();
        thread::Builder::new().name("pointer".into()).spawn(move || {
            unsafe {
                // Makes the message queue, so that no wake-up is lost.
                let _ = PeekMessageW(&mut MSG::default(), None, WM_USER, WM_USER, PM_NOREMOVE);
                let _ = ready.send(GetCurrentThreadId());
            }
            follow(inbox)
        })?;
        let thread = started.recv().map_err(std::io::Error::other)?;
        Ok(Pointer { orders, thread })
    }

    /// From now on only these pieces of the window take the mouse. Call it again after every
    /// move, new size or show.
    pub fn watch(&self, window: HWND, pieces: Vec<Piece>) {
        self.send(Some((window.0 as isize, pieces)));
    }

    /// The window is closed.
    #[allow(dead_code)] // used from step 2 of the task, when the panel can close
    pub fn rest(&self) {
        self.send(None);
    }

    fn send(&self, order: Order) {
        if self.orders.send(order).is_ok() {
            unsafe {
                let _ = PostThreadMessageW(self.thread, WAKE, WPARAM(0), LPARAM(0));
            }
        }
    }
}

thread_local! {
    static PIECES: RefCell<Vec<Piece>> = const { RefCell::new(Vec::new()) };
    static WINDOW: Cell<isize> = const { Cell::new(0) };
    /// A button went down on a piece and is not up yet: a drag may leave the piece.
    static HELD: Cell<bool> = const { Cell::new(false) };
    /// The hook was called since the last safety look.
    static HEARD: Cell<bool> = const { Cell::new(false) };
}

fn follow(inbox: Receiver<Order>) {
    let (mut hook, mut timer) = (None, 0);
    let mut message = MSG::default();
    unsafe {
        while GetMessageW(&mut message, None, 0, 0).as_bool() {
            if message.message == LOOK {
                settle(POINT { x: message.wParam.0 as i32, y: message.lParam.0 as i32 });
                continue;
            }
            if message.message == WM_TIMER {
                // Right after the hook, Windows still names the place before: only a pointer
                // that the hook has not heard of for a whole round is looked up.
                if !HEARD.replace(false) {
                    look();
                }
                continue;
            }
            // Only the last order counts.
            let Some(order) = inbox.try_iter().last() else { continue };
            let Some((window, pieces)) = order else {
                WINDOW.set(0);
                HELD.set(false);
                PIECES.with_borrow_mut(Vec::clear);
                if let Some(hook) = hook.take() {
                    let _ = UnhookWindowsHookEx(hook);
                }
                let _ = KillTimer(None, timer);
                timer = 0;
                continue;
            };
            WINDOW.set(window);
            PIECES.with_borrow_mut(|now| *now = pieces);
            if hook.is_none() {
                hook = set_hook().ok();
            }
            if timer == 0 {
                timer = SetTimer(None, 0, SAFETY_LOOK_MS, None);
            }
            look();
        }
    }
}

unsafe fn set_hook() -> Result<HHOOK> {
    SetWindowsHookExW(WH_MOUSE_LL, Some(on_mouse), Some(GetModuleHandleW(None)?.into()), 0)
}

unsafe extern "system" fn on_mouse(code: i32, message: WPARAM, data: LPARAM) -> LRESULT {
    if code == HC_ACTION as i32 {
        HEARD.set(true);
        let at = (*(data.0 as *const MSLLHOOKSTRUCT)).pt;
        match message.0 as u32 {
            WM_LBUTTONDOWN | WM_RBUTTONDOWN | WM_MBUTTONDOWN | WM_XBUTTONDOWN => {
                settle(at);
                if on_piece(at) {
                    HELD.set(true);
                }
            }
            // The mark waits until this event is on its way, so that the button's end reaches the page.
            WM_LBUTTONUP | WM_RBUTTONUP | WM_MBUTTONUP | WM_XBUTTONUP => {
                HELD.set(false);
                let _ = PostThreadMessageW(
                    GetCurrentThreadId(),
                    LOOK,
                    WPARAM(at.x as u32 as usize),
                    LPARAM(at.y as isize),
                );
            }
            _ => settle(at),
        }
    }
    CallNextHookEx(None, code, message, data)
}

fn on_piece(at: POINT) -> bool {
    PIECES.with_borrow(|pieces| pieces.iter().any(|piece| piece.holds(at.x, at.y)))
}

unsafe fn look() {
    let down = |key: i32| GetAsyncKeyState(key) < 0;
    if ![VK_LBUTTON, VK_RBUTTON, VK_MBUTTON, VK_XBUTTON1, VK_XBUTTON2].iter().any(|key| down(key.0 as i32)) {
        HELD.set(false);
    }
    let mut at = POINT::default();
    if GetCursorPos(&mut at).is_ok() {
        settle(at);
    }
}

/// Sets the mark for a pointer at this place. Borrows nothing while it talks to the window:
/// Windows may call the hook again meanwhile.
unsafe fn settle(at: POINT) {
    let window = HWND(WINDOW.get() as *mut _);
    if window.is_invalid() || HELD.get() {
        return;
    }
    let through = !on_piece(at);
    // Read each time: the window's own code writes these styles too.
    let now = GetWindowLongPtrW(window, GWL_EXSTYLE);
    // Windows wants both to let a click through to another program. Only the first one changes:
    // switching the second makes Windows set the window up anew.
    let (mark, layered) = (WS_EX_TRANSPARENT.0 as isize, WS_EX_LAYERED.0 as isize);
    let next = layered | if through { now | mark } else { now & !mark };
    if next != now {
        SetWindowLongPtrW(window, GWL_EXSTYLE, next);
    }
}
