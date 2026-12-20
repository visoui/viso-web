# Native widgets

When the built-in widgets are not enough, bring your own from Rust. There are two kinds: **Rust widgets**, drawn by Viso and written in `.vs` like any node, and **platform views**, where the operating system's own view (a browser, a video surface) shows over a node's box.

| | Rust widget | Platform view |
|---|---|---|
| Drawn by | Viso, from nodes the widget builds | the OS, over the node |
| Used from | `.vs` (and Rust) | Rust |
| Clipping, transforms, overlays | like any node | follows the box and its clip; draws over everything in the box |
| Example | a gauge, a video player, a map | `viso-webview` |

## Rust widgets

A Rust widget is declared in a native library with its own properties and events, implemented by a type that builds content into its box. The `11-native-widget` example has a gauge in a package of its own and a `.vs` panel that uses it.

### Use it from `.vs`

```vs [src/panel.vs]
export component Panel {
    state level: F32 = 0.25
    state presses = 0

    view {
        Column {
            padding: 16dp
            gap: 12dp

            Gauge {
                label: "Volume"
                bind level <=> level
                width: 200dp
                corner_radius: 6dp
                on pressed(at) { presses += 1 }
            }
            Text("{presses}")
        }
    }
}
```

No import is needed: the app depends on the package, and the widget's name resolves. Besides its own properties (`label`, `level`) and events (`pressed`), a Rust widget takes everything every node has: layout, transforms, focus, `semantics.*`, transitions, look (`corner_radius`, `background`, …) and the standard events. It takes no children.

### Declare it

The package lists the widget in its library, with its properties and events by position:

```rust [gauge/src/lib.rs]
use viso::native::{
    NativeLibrary, NativeWidget, RustWidget, Value, WidgetEvent, WidgetEvents, WidgetImpl,
    WidgetProperty,
};

/// The package's native libraries: the gauge's schema.
pub static NATIVES: &[&NativeLibrary] = &[&DIALS];

/// The package's Rust widgets.
pub static WIDGETS: &[WidgetImpl] = &[WidgetImpl {
    name: "Gauge",
    new: || Box::<Gauge>::default(),
}];

static DIALS: NativeLibrary = NativeLibrary {
    path: "dials",
    session: None,
    version: 1,
    functions: &[],
    types: &[],
    traits: &[],
    derives: &[],
    widgets: &[NativeWidget::rust("Gauge")
        .properties(&[&PROPERTIES])
        .events(&[&EVENTS])],
};

/// Its own properties, by place.
static PROPERTIES: [WidgetProperty; 2] = [
    WidgetProperty::new("level", "F32").two_way(),
    WidgetProperty::new("label", "String").localizable(),
];
const LEVEL: usize = 0;
const LABEL: usize = 1;

/// Its own events, by place: a press sets the level, and reports where.
static EVENTS: [WidgetEvent; 2] = [
    WidgetEvent::new("level_changed", "F32"),
    WidgetEvent::new("pressed", "F32"),
];
const LEVEL_CHANGED: usize = 0;
const PRESSED: usize = 1;
```

A two-way property `p` is written back by an event named `p_changed` whose payload is the new value, which is what `bind level <=> level` listens to. `.localizable()` marks a property that shows user-facing text, so the [localization](/guide/i18n) checks apply to it.

The manifest names the library, the widgets and the schema file:

```toml [gauge/Cargo.toml]
[dependencies]
viso = { workspace = true, default-features = false }

[package.metadata.viso.natives]
schema = "natives.json"
library = "NATIVES"
widgets = "WIDGETS"
```

### Implement it

`RustWidget` has two required methods. `build` runs the first time the node shows and builds content inside the widget's box; `set` receives each of its own properties whenever the value changes (equal values are not delivered again):

```rust [gauge/src/lib.rs]
impl RustWidget for Gauge {
    fn build(&mut self, cx: &mut BuildCx<'_>, _node: NodeId, events: &WidgetEvents) {
        // TRACK and FILL are the gauge's two colors.
        let filled = |weight: f32, color: Rgba| LeafStyle {
            size: Sizing {
                width: Length::Fill { weight },
                height: Length::Fill { weight: 1.0 },
            },
            style: BoxStyle::solid(color),
        };
        let (mut fill, mut rest) = (None, None);
        let track = cx.flex(
            FlexStyle {
                axis: Axis::Row,
                size: Sizing {
                    width: Length::Fill { weight: 1.0 },
                    height: Length::Fixed(12.0),
                },
                style: BoxStyle::solid(TRACK),
                ..FlexStyle::default()
            },
            |cx| {
                fill = Some(cx.leaf(filled(0.0, FILL)).id());
                rest = Some(cx.leaf(filled(1.0, TRACK)).id());
            },
        );
        let id = track.id();
        let events = events.clone();
        cx.on_pointer(track, move |ev| {
            if ev.phase() == DispatchPhase::Capture {
                return;
            }
            let (Some(p), Some(rect)) = (ev.pointer().copied(), ev.rect_of(id)) else {
                return;
            };
            if p.phase != PointerPhase::Down || rect.w <= 0.0 {
                return;
            }
            let level = ((p.x - rect.x) / rect.w).clamp(0.0, 1.0);
            events.fire(ev, LEVEL_CHANGED, Value::Float(f64::from(level)));
            events.fire(ev, PRESSED, Value::Float(f64::from(level)));
        });
        cx.semantics(track, Semantics::role(Role::Slider));
        (self.track, self.fill, self.rest) = (Some(id), fill, rest);
    }

    fn set(&mut self, cx: &mut StructureCx<'_>, property: usize, value: &Value) {
        match property {
            LEVEL => {
                self.level = value.as_float().unwrap_or_default().clamp(0.0, 1.0) as f32;
                if let (Some(fill), Some(rest)) = (self.fill, self.rest) {
                    cx.store.set_flex_child_weight(fill, Axis::Row, self.level);
                    cx.store.set_flex_child_weight(rest, Axis::Row, 1.0 - self.level);
                }
            }
            LABEL => self.label = value.as_str().unwrap_or_default().to_owned(),
            _ => return,
        }
        // Names the track by its label and level, for assistive technology.
        self.describe(cx);
    }
}
```

`events.fire(cx, index, payload)` runs the view's handler for that event. Handlers are attached directly, not routed through the tree, so a Rust widget's events cannot be caught in a `capture` phase. Hot reload keeps the widget instance and the values it was given.

A property declared with the type `Shader` arrives through a third, optional method, `set_shader(cx, property, program, value)`, instead of `set`: it is given the compiled brush program and the parameter values the view wrote, once built and again as either changes. The game viewport takes its post-processing passes this way.

A widget that builds part of itself again when its properties change does that in another optional method, `settled(cx)`, rather than in `set`. It runs after the round of `set` calls that follows `build`, and again after each later round that delivered any value, so a frame that changes several properties rebuilds once. A widget whose build depends on its first values can build there.

### Test it

Two tests keep the package honest: the schema file matches the code, and every declared widget has an implementation.

```rust
#[cfg(test)]
mod tests {
    #[test]
    fn schema() {
        viso::native::check(super::NATIVES, "natives.json");
    }

    #[test]
    fn widgets() {
        viso::native::check_widgets(super::NATIVES, super::WIDGETS);
    }
}
```

The video-player example's `Player` is a bigger Rust widget: it wraps the framework's video playback and adds the properties and events its page needs (`url`, `bind playing`, `on progress(at)`, `on ended(..)`).

::: info
The HTML exporter does not support Rust widgets; use a web build. See [Export](/guide/export).
:::

## Platform views

A platform view is the OS's own view placed over a node. The `viso-webview` crate is one: WKWebView on macOS and iOS, `android.webkit.WebView` on Android, WebView2 on Windows, WebKitGTK on Linux under X11, and an iframe on the web.

```rust
use viso_webview::{WebEvent, WebSource, WebViewHandle, web_view};

let browser: WebViewHandle = cx.handle();
button("Back").on_click(move |ev| browser.go_back(ev)).build(cx);
web_view(WebSource::url("https://viso.im/"))
    .on_event(move |event, states| {
        if let WebEvent::Title(title) = event {
            // Show the page's title.
        }
    })
    .handle(browser)
    .build(cx);
```

The web view fills the room it is given (`.size(..)` changes that), follows its box as layout and scrolling move it, hides while the box is hidden and goes away with the node. It takes the input inside its box itself, so scrolling, text entry and links behave as in the platform's browser. Its events (`Started`, `Progress`, `Loaded`, `Failed`, `Title`, `History`) arrive at the next frame boundary; the handle loads pages, goes back and forward, reloads, stops and runs scripts with `eval`.

::: warning
A platform view draws over everything the window draws in its box, Viso popups and menus included. Keep overlays out of its area.
:::

Where there is no platform web view (headless builds, Linux under Wayland or without WebKitGTK, Windows without the WebView2 runtime), the box stays empty and the first event is `WebEvent::Failed`. On the web, a page from another origin cannot be scripted or stepped through.

### Writing your own

A platform view is a type implementing `NativeView`, attached to a node with `cx.native_view`. After each frame's layout, when the node's place changed, Viso calls `place` with where the node is:

```rust
use viso::ui::native::{NativePlace, NativeView};

struct Shown(Rc<RefCell<os::Browser>>);

impl NativeView for Shown {
    fn place(&mut self, place: &NativePlace) {
        self.0.borrow_mut().place(place);
    }
}

let node = cx.leaf(LeafStyle {
    size: Sizing::fill(),
    ..Default::default()
});
cx.native_view(node, Shown(browser));
```

| `NativePlace` field | Meaning |
|---|---|
| `window` | the window's raw handle, to put the platform view in |
| `frame` | the node's box in logical points from the window's top-left |
| `clip` | the part of `frame` left by the clips above it; empty when it shows nowhere |
| `scale` | device pixels per logical point |
| `shown` | whether it shows: not hidden, not transparent, and `clip` not empty |

To report back, `cx.native_events(node, |event, states| ..)` returns a `NativeSender`. Any thread may `send`; the handler runs at the next frame boundary with the state store to write. Once the node is freed, the view is dropped (taking the platform view down) and `send` returns `false`.

Sources: [examples/11-native-widget](https://github.com/visoui/viso/tree/main/examples/11-native-widget), [examples/video-player](https://github.com/visoui/viso/tree/main/examples/video-player). The `viso-webview` crate is one of the framework's extras: [extras/webview](https://github.com/visoui/viso/tree/main/extras/webview).
