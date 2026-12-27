//! Glass of our own under the page (ADR 0008 A-15, A-19): a blurred picture of what is behind
//! the window, cut to the pieces. It reads no pixels; Windows draws it.

use std::cell::RefCell;
use windows::{
    core::{h, implement, Interface, Result, GUID, HSTRING, PCWSTR},
    Foundation::{IPropertyValue, PropertyValue, TimeSpan},
    Graphics::Effects::{
        IGraphicsEffect, IGraphicsEffectSource, IGraphicsEffectSource_Impl, IGraphicsEffect_Impl,
    },
    System::{DispatcherQueue, DispatcherQueueController},
    Win32::{
        Foundation::{E_BOUNDS, E_INVALIDARG, HWND},
        Graphics::{
            Direct2D::{CLSID_D2D1GaussianBlur, CLSID_D2D1Saturation},
            Dwm::{DwmSetWindowAttribute, DWMWA_USE_HOSTBACKDROPBRUSH},
        },
        System::WinRT::{
            Composition::ICompositorDesktopInterop,
            CreateDispatcherQueueController, DispatcherQueueOptions,
            Graphics::Direct2D::{
                IGraphicsEffectD2D1Interop, IGraphicsEffectD2D1Interop_Impl,
                GRAPHICS_EFFECT_PROPERTY_MAPPING,
            },
            DQTAT_COM_NONE, DQTYPE_THREAD_CURRENT,
        },
    },
    UI::Composition::{
        AnimationDelayBehavior, CompositionEffectSourceParameter, CompositionRoundedRectangleGeometry, Compositor,
        ContainerVisual, Desktop::DesktopWindowTarget, KeyFrameAnimation, SpriteVisual,
    },
};
use windows_numerics::{Vector2, Vector3};

use crate::shell::{
    layer::{Act, Layer, Look, Tempo},
    pieces::Piece,
};

/// The mocks' `backdrop-filter: blur(30px) saturate(1.6)`.
const BLUR: f32 = 30.0;
const SATURATION: f32 = 1.6;

/// One of Direct2D's effects, described for the compositor.
#[implement(IGraphicsEffect, IGraphicsEffectSource, IGraphicsEffectD2D1Interop)]
struct Effect {
    id: GUID,
    name: RefCell<HSTRING>,
    source: IGraphicsEffectSource,
    values: Vec<IPropertyValue>,
}

impl IGraphicsEffectSource_Impl for Effect_Impl {}
impl IGraphicsEffect_Impl for Effect_Impl {
    fn Name(&self) -> Result<HSTRING> {
        Ok(self.name.borrow().clone())
    }
    fn SetName(&self, name: &HSTRING) -> Result<()> {
        *self.name.borrow_mut() = name.clone();
        Ok(())
    }
}
impl IGraphicsEffectD2D1Interop_Impl for Effect_Impl {
    fn GetEffectId(&self) -> Result<GUID> {
        Ok(self.id)
    }
    fn GetNamedPropertyMapping(
        &self,
        _name: &PCWSTR,
        _index: *mut u32,
        _mapping: *mut GRAPHICS_EFFECT_PROPERTY_MAPPING,
    ) -> Result<()> {
        // Nothing here is animated by name.
        Err(E_INVALIDARG.into())
    }
    fn GetPropertyCount(&self) -> Result<u32> {
        Ok(self.values.len() as u32)
    }
    fn GetProperty(&self, index: u32) -> Result<IPropertyValue> {
        self.values.get(index as usize).cloned().ok_or_else(|| E_BOUNDS.into())
    }
    fn GetSource(&self, _index: u32) -> Result<IGraphicsEffectSource> {
        Ok(self.source.clone())
    }
    fn GetSourceCount(&self) -> Result<u32> {
        Ok(1)
    }
}

struct Pane {
    /// Stands where the piece is; what is in it moves.
    place: ContainerVisual,
    visual: SpriteVisual,
    shape: CompositionRoundedRectangleGeometry,
}

/// The layer of one window. Lives on the thread of that window.
pub struct Glass {
    panes: Vec<Pane>,
    // Kept alive: the glass is gone when these are dropped.
    _root: ContainerVisual,
    _target: DesktopWindowTarget,
    compositor: Compositor,
    _queue: Option<DispatcherQueueController>,
}

impl Glass {
    /// `count` panes, all hidden, under the page of this window.
    pub fn attach(window: HWND, scale: f32, count: usize) -> Result<Glass> {
        // The compositor needs a queue on its thread; it must outlive the compositor.
        let queue = match DispatcherQueue::GetForCurrentThread() {
            Ok(_) => None,
            Err(_) => Some(unsafe {
                CreateDispatcherQueueController(DispatcherQueueOptions {
                    dwSize: size_of::<DispatcherQueueOptions>() as u32,
                    threadType: DQTYPE_THREAD_CURRENT,
                    apartmentType: DQTAT_COM_NONE,
                })?
            }),
        };
        let compositor = Compositor::new()?;
        let on = 1i32;
        unsafe {
            DwmSetWindowAttribute(
                window,
                DWMWA_USE_HOSTBACKDROPBRUSH,
                &on as *const i32 as *const _,
                size_of::<i32>() as u32,
            )?
        };
        let target = unsafe {
            compositor.cast::<ICompositorDesktopInterop>()?.CreateDesktopWindowTarget(window, false)?
        };
        let root = compositor.CreateContainerVisual()?;
        root.SetRelativeSizeAdjustment(Vector2 { X: 1.0, Y: 1.0 })?;
        target.SetRoot(&root)?;

        let saturation: IGraphicsEffectSource = Effect {
            id: CLSID_D2D1Saturation,
            name: RefCell::default(),
            source: CompositionEffectSourceParameter::Create(h!("behind"))?.cast()?,
            values: vec![PropertyValue::CreateSingle(SATURATION)?.cast()?],
        }
        .into();
        let blur: IGraphicsEffect = Effect {
            id: CLSID_D2D1GaussianBlur,
            name: RefCell::default(),
            source: saturation,
            // Deviation; optimisation "balanced"; border "hard", as `backdrop-filter` does it.
            values: vec![
                PropertyValue::CreateSingle(BLUR * scale)?.cast()?,
                PropertyValue::CreateUInt32(1)?.cast()?,
                PropertyValue::CreateUInt32(1)?.cast()?,
            ],
        }
        .into();
        let factory = compositor.CreateEffectFactory(&blur)?;

        let mut panes = Vec::with_capacity(count);
        for _ in 0..count {
            let visual = compositor.CreateSpriteVisual()?;
            let brush = factory.CreateBrush()?;
            brush.SetSourceParameter(h!("behind"), &compositor.CreateHostBackdropBrush()?)?;
            visual.SetBrush(&brush)?;
            let shape = compositor.CreateRoundedRectangleGeometry()?;
            visual.SetClip(&compositor.CreateGeometricClipWithGeometry(&shape)?)?;
            visual.SetOpacity(0.0)?;
            let place = compositor.CreateContainerVisual()?;
            place.SetIsVisible(false)?;
            place.Children()?.InsertAtTop(&visual)?;
            root.Children()?.InsertAtTop(&place)?;
            panes.push(Pane { place, visual, shape });
        }
        Ok(Glass { panes, _root: root, _target: target, compositor, _queue: queue })
    }
}

impl Layer for Glass {
    fn put(&self, index: usize, piece: Option<Piece>) -> Result<()> {
        let Pane { place, visual, shape } = &self.panes[index];
        if let Some(Piece { x, y, width, height, radius }) = piece {
            let size = Vector2 { X: width, Y: height };
            place.SetOffset(Vector3 { X: x, Y: y, Z: 0.0 })?;
            visual.SetSize(size)?;
            shape.SetSize(size)?;
            shape.SetCornerRadius(Vector2 { X: radius, Y: radius })?;
        }
        place.SetIsVisible(piece.is_some())
    }

    fn play(&self, index: usize, Act { from, to, middle }: Act, tempo: Tempo) -> Result<()> {
        let visual = &self.panes[index].visual;
        visual.SetCenterPoint(Vector3 { X: middle.x, Y: middle.y, Z: 0.0 })?;
        let scale = |look: Look| Vector3 { X: look.scale, Y: look.scale, Z: 1.0 };
        let shift = |look: Look| Vector3 { X: look.x, Y: 0.0, Z: 0.0 };
        if tempo.ms == 0 {
            for name in [h!("Opacity"), h!("Scale"), h!("Offset")] {
                visual.StopAnimation(name)?;
            }
            visual.SetOpacity(to.opacity)?;
            visual.SetScale(scale(to))?;
            return visual.SetOffset(shift(to));
        }
        let c = &self.compositor;
        let [x1, y1, x2, y2] = tempo.curve;
        let curve =
            c.CreateCubicBezierEasingFunction(Vector2 { X: x1, Y: y1 }, Vector2 { X: x2, Y: y2 })?;
        let start = |name: &HSTRING, animation: KeyFrameAnimation| -> Result<()> {
            let time = |ms: u32| TimeSpan { Duration: i64::from(ms) * 10_000 };
            animation.SetDuration(time(tempo.ms))?;
            animation.SetDelayTime(time(tempo.delay))?;
            animation.SetDelayBehavior(AnimationDelayBehavior::SetInitialValueBeforeDelay)?;
            visual.StartAnimation(name, &animation)
        };
        let opacity = c.CreateScalarKeyFrameAnimation()?;
        opacity.InsertKeyFrame(0.0, from.opacity)?;
        opacity.InsertKeyFrameWithEasingFunction(1.0, to.opacity, &curve)?;
        start(h!("Opacity"), opacity.cast()?)?;
        for (name, a, b) in [
            (h!("Scale"), scale(from), scale(to)),
            (h!("Offset"), shift(from), shift(to)),
        ] {
            let way = c.CreateVector3KeyFrameAnimation()?;
            way.InsertKeyFrame(0.0, a)?;
            way.InsertKeyFrameWithEasingFunction(1.0, b, &curve)?;
            start(name, way.cast()?)?;
        }
        Ok(())
    }
}
