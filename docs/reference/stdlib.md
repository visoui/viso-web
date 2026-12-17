# Standard Library

The libraries every Viso app can import, with each function's signature. They come with the framework: nothing goes in `Cargo.toml`, and an import names exactly what it uses.

```vs
import viso::math::{sqrt, clamp}
import viso::time
```

The first form brings names in; the second brings the library, so its names read `time::sleep(..)`. A library a package adds (a game's `viso::game`, a plugin's) imports the same way; see [Games](/guide/game) and the [Game API](/reference/game).

| Library | What it has |
| --- | --- |
| [`viso::text`](#viso-text) | Changing case, trimming, measuring and searching strings |
| [`viso::math`](#viso-math) | Number functions, vectors and quaternions |
| [`viso::color`](#viso-color) | Wide-gamut, perceptual and bright colors |
| [`viso::time`](#viso-time) | Waiting, the clock and stopwatches |
| [`viso::url`](#viso-url) | The parts of a URL: scheme, host, path, query |
| [`viso::clipboard`](#viso-clipboard) | Reading and writing the clipboard's text |
| [`viso::shell`](#viso-shell) | The window's title, a badge and shortcuts on the app's icon |
| [`viso::dialog`](#viso-dialog) | Alerts, confirmations and action sheets in one line |
| [`viso::appearance`](#viso-appearance) | Light and dark, and what shows behind the window |
| [`viso::i18n`](#viso-i18n) | Translated messages |
| [`viso::input`](#viso-input) | A game's keys, buttons and sticks |
| [`viso::event`](#viso-event) | Stopping an event or its default |
| [`viso::nav`](#viso-nav) | A navigation stack |

A function marked **action** changes something outside the app, or reads something that changes, so it is called from an action, a handler or an `effect`; a `fn` or a `computed` calling one is an error (`E2501`, `E2502`). A **task** is awaited in a task. The rest are pure and can be called anywhere. See [Async work](/guide/async).

## viso::text {#viso-text}

| Function | Returns |
| --- | --- |
| `upper(text: String) -> String` | `text` in upper case |
| `lower(text: String) -> String` | `text` in lower case |
| `trim(text: String) -> String` | `text` without the white space at either end |
| `len(text: String) -> I64` | The number of Unicode scalar values in `text` |
| `contains(text: String, part: String) -> Bool` | Whether `part` appears in `text` |
| `parse_int(text: String) -> Option<I64>` | The whole number `text` writes in decimal, its sign optional; `None` for anything else, spaces included, and for one past `I64` |

Strings also have methods of their own, such as `s.len()` and `s.is_empty()`, and `+` joins them; see [Types](/reference/dsl/types).

## viso::math {#viso-math}

Every function takes and returns `F64`. Angles are in radians.

| Function | Returns |
| --- | --- |
| `sqrt(x)`, `abs(x)`, `floor(x)`, `round(x)` | The square root, the absolute value, `x` rounded down, `x` rounded to the nearest whole number |
| `min(a, b)`, `max(a, b)` | The smaller, the larger |
| `clamp(x, low, high)` | `x` kept between `low` and `high` |
| `sin(x)`, `cos(x)`, `tan(x)` | The trigonometric functions |
| `atan(x)`, `atan2(y, x)` | The arc tangent; `atan2` is the angle of the point (`x`, `y`) |
| `exp(x)`, `log(x)`, `pow(x, y)` | e to the `x`, the natural logarithm, `x` to the `y` |
| `hypot(x, y)` | The length of (`x`, `y`): `sqrt(x * x + y * y)` without overflow |

### Vectors and quaternions

`Vec2F32`, `Vec3F32` and `Vec4F32` hold two to four `F32`s. They are what a game's places, directions and colors are, and what a [shader](/guide/shaders) reads.

| Method | Does |
| --- | --- |
| `VecNF32::new(x, y, ..)` | A vector from its parts |
| `.x()`, `.y()`, `.z()`, `.w()` | One part |
| `.add(other)`, `.sub(other)` | The sum, the difference |
| `.scale(factor)` | Every part times `factor` |
| `.length()` | The length (`Vec2F32`, `Vec3F32`) |
| `.dot(other)` | The dot product (`Vec4F32`) |

A `QuatF32` is a rotation:

| Method | Does |
| --- | --- |
| `QuatF32::identity()` | No rotation |
| `QuatF32::axis_angle(axis, radians)` | A turn of `radians` about `axis` |
| `.mul(other)` | `other`'s rotation, then this one |
| `.rotate(v)` | `v` turned by the rotation |
| `.inverse()` | The rotation that undoes it |
| `.x()`, `.y()`, `.z()`, `.w()` | Its parts |

```vs
import viso::math::{hypot, atan2, QuatF32, Vec3F32}

// How far the point (`x`, `y`) is from the origin, and at what angle.
fn polar(x: F64, y: F64) -> (F64, F64) {
    (hypot(x, y), atan2(y, x))
}

// `v` turned a quarter round the vertical.
fn quarter_turn(v: Vec3F32) -> Vec3F32 {
    let up = Vec3F32::new(0.0f32, 1.0f32, 0.0f32)
    QuatF32::axis_angle(up, 1.5708f32).rotate(v)
}
```

## viso::color {#viso-color}

A color literal such as `#3b6cf0` is sRGB. These functions give the colors a literal can't:

| Function | Returns |
| --- | --- |
| `p3(r: F32, g: F32, b: F32) -> Color` | A Display P3 color, each channel 0 to 1: the deeper reds and greens of a wide-gamut screen |
| `oklch(l: F32, c: F32, h: F32) -> Color` | A color by lightness (0 to 1), chroma and hue (in degrees). Equal steps of `l` look equally far apart, so a ramp of `oklch` colors is even |
| `linear(r: F32, g: F32, b: F32) -> Color` | A color in linear light, with no upper bound: 1 is the white of ordinary content, and above it is brighter on an HDR screen |
| `alpha(color: Color, a: F32) -> Color` | `color` at opacity `a`, 0 to 1 |
| `brightness(color: Color) -> F32` | The brightest channel, against the white of ordinary content: above 1 is HDR |

A screen that can't show a color draws the nearest one it can, with the same hue.

```vs
import viso::color::{p3, oklch, linear, alpha}

export component Swatches {
    view {
        Row {
            gap: 8dp
            Stack { width: 48dp; height: 48dp; background: p3(1.0, 0.2, 0.1) }
            Stack { width: 48dp; height: 48dp; background: oklch(0.7, 0.15, 250.0) }
            Stack { width: 48dp; height: 48dp; background: linear(2.0, 1.6, 0.8) }
            Stack { width: 48dp; height: 48dp; background: alpha(#3b6cf0, 0.5) }
        }
    }
}
```

## viso::time {#viso-time}

| Function | Kind | Does |
| --- | --- | --- |
| `sleep(duration: Duration)` | task | Waits for `duration` (`100ms`, `3s`) |
| `now() -> F64` | action | The seconds the host clock has run |
| `Stopwatch::start() -> Stopwatch` | action | Starts a stopwatch |
| `.elapsed_ms() -> F64` | action | The milliseconds since it started |

`sleep` keeps the frame clock's time, so a headless test runs it without waiting. [Async work](/guide/async#timers-and-clocks) builds a repeating timer from it.

```vs
import viso::time::Stopwatch

export component Reaction {
    state watch: Option<Stopwatch> = None
    state took = 0.0

    view {
        Column {
            gap: 8dp
            Button("Start") { on click { watch = Some(Stopwatch::start()) } }
            Button("Stop") {
                on click {
                    match watch {
                        Some(w) => { took = w.elapsed_ms() }
                        None => {}
                    }
                }
            }
            Text("{took}")
        }
    }
}
```

## viso::url {#viso-url}

Pure functions that take a URL apart, for the links an app is opened with (see [Navigation](/guide/navigation#deep-links)).

| Function | Returns |
| --- | --- |
| `scheme(url: String) -> String` | The scheme, in lower case: `notes` |
| `host(url: String) -> String` | The host, in lower case, without a user or port: `item` |
| `path(url: String) -> List<String>` | The path's segments, empty ones left out: `["42"]` |
| `query(url: String, name: String) -> Option<String>` | The value of the query's first `name`; `None` when it has none |
| `fragment(url: String) -> String` | What follows `#` |

The examples are for `notes://item/42?tab=info#top`. Each part is percent-decoded, and in the query `+` is a space. A URL without `//` has no host: `notes:item/42` has the path `["item", "42"]`. A part the URL lacks is empty.

```vs
import viso::text::parse_int
import viso::url::{host, path, query}

export component Opener {
    state shown = "nothing"
    view {
        Column {
            on open_url(e) {
                // notes://item/42?tab=info → "item 42, info"
                let id = parse_int(path(e.url).first() ?? "") ?? 0
                shown = "{host(e.url)} {id}, {query(e.url, "tab") ?? "main"}"
            }
            Text(shown)
        }
    }
}
```

## viso::clipboard {#viso-clipboard}

| Function | Kind | Does | Capability |
| --- | --- | --- | --- |
| `read_text() -> Option<String>` | task | The clipboard's text, or `None` when it holds none | `clipboard.read` |
| `write_text(text: String)` | action | Puts `text` on the clipboard | `clipboard.write` |

A package grants the capabilities in [Viso.toml](/reference/viso-toml); a call without its capability is a compile error:

```toml [Viso.toml]
[package]
name = "share"
capabilities = ["clipboard.read", "clipboard.write"]
```

```vs
import viso::clipboard::{read_text, write_text}

export component Share {
    state link = "https://viso.im"
    state pasted = ""

    task paste() -> Option<String> {
        await read_text()
    }

    action fetch() {
        start paste() as pasting {
            success (text) { pasted = text ?? "" }
        }
    }

    view {
        Column {
            gap: 8dp
            Row {
                gap: 8dp
                Button("Copy link") { on click { write_text(link) } }
                Button("Paste") { on click { fetch() } }
            }
            Text(pasted)
        }
    }
}
```

Text fields copy, cut and paste on their own; these are for everything else.

## viso::shell {#viso-shell}

The app beyond what its views draw: the title of the window the view is in, a badge on the app's icon, and the shortcuts beside the icon.

| Function | Kind | Does |
| --- | --- | --- |
| `set_window_title(title: String)` | action | Shows `title` as the title of the window the view is in. On the web it is the page's title |
| `set_badge(count: I64)` | action | Shows `count` on the app's icon; zero or less clears it |
| `set_badge_label(label: String)` | action | Shows a short label on the app's icon; an empty one clears it |
| `clear_badge()` | action | Clears the badge |
| `badge_supported() -> Bool` | | Whether the platform shows a badge |
| `set_app_shortcuts(shortcuts: List<AppShortcut>)` | action | Offers `shortcuts` beside the app's icon, in place of those offered |
| `app_shortcuts_supported() -> Bool` | | Whether the platform shows them |

An `AppShortcut` is `AppShortcut::new(id, title)`, optionally followed by `.subtitle(text)`. A node hears a pick as `on app_shortcut(e)`, where `e.id` is the shortcut's id.

```vs
import viso::shell::{AppShortcut, set_app_shortcuts, set_badge, set_window_title}

export component Mail {
    state unread = 0

    effect offer {
        set_app_shortcuts([
            AppShortcut::new("compose", "New message"),
            AppShortcut::new("inbox", "Inbox").subtitle("Unread first"),
        ])
    }

    view {
        Column {
            on app_shortcut(e) { set_window_title("Mail: {e.id}") }
            Button("Got mail") {
                on click {
                    unread = unread + 1
                    set_badge(unread)
                }
            }
        }
    }
}
```

Shortcuts need the facade's `app-shortcuts` feature; without it, `app_shortcuts_supported()` is `false` and the platform gets none. Shortcuts from `.vs` take no icon. Where each platform shows the badge and the shortcuts is in [Menus, Tray & Icons](/guide/desktop#a-badge-on-the-app-s-icon). In the HTML export, the title is `document.title`, the badge is an installed app's icon badge, and there are no shortcuts.

## viso::dialog {#viso-dialog}

An alert, a confirmation or an action sheet, asked in one line and drawn the platform's way: an iOS alert, a macOS card, a Material dialog or bottom sheet.

| Function | Kind | Does |
| --- | --- | --- |
| `alert(dialog: AlertDialog)` | task | Shows a message with one button and finishes when it is pressed |
| `confirm(dialog: ConfirmDialog) -> Bool` | task | Asks before an action; `true` when the action was taken |
| `action_sheet(sheet: ActionSheet) -> Option<I64>` | task | Offers options; the index of the one picked, `None` when cancelled |

Each takes a record whose fields after the first have defaults, so you write only what differs:

| Record | Fields |
| --- | --- |
| `AlertDialog` | `title: String`, `message = ""`, `action = ""` (the system's "OK" when empty) |
| `ConfirmDialog` | `title: String`, `message = ""`, `action = ""`, `cancel = ""`, `destructive = false` |
| `ActionSheet` | `options: List<String>`, `title = ""`, `message = ""`, `destructive: Option<I64> = None`, `cancel = ""` |

```vs
import viso::dialog::{alert, confirm, action_sheet}

export component Album {
    state said = ""

    task remove() -> Bool {
        await confirm({ title: "Delete the album?", action: "Delete", destructive: true })
    }
    task photo() -> Option<I64> {
        await action_sheet({ options: ["Take Photo", "Choose Photo", "Remove Photo"], destructive: Some(2) })
    }

    view {
        Column {
            gap: 8dp
            Button("Delete") { on click { start remove() { success(yes) { said = if yes { "deleted" } else { "kept" } } } } }
            Button("Photo") { on click { start photo() { success(i) { said = "picked {i ?? -1}" } } } }
            Text(said)
        }
    }
}
```

One dialog shows at a time, in the order they were asked, above everything else. Focus goes to the default button, or to Cancel when the action is destructive. Escape and the system back button cancel. If the task stops while its dialog shows (`stop`, or its owner goes away), the dialog closes with it.

`tr` reads the locale, so it is not allowed in a task. To translate the text, build the record in the handler and pass it to the task:

```vs
task ask(asked: ConfirmDialog) -> Bool { await confirm(asked) }

Button(tr("settings.reset")) {
    on click {
        let asked = ConfirmDialog { title: tr("settings.reset_title"), action: tr("settings.reset"), destructive: true }
        start ask(asked) { success(yes) { if yes { emit reset_data() } } }
    }
}
```

From Rust, `viso::dialog` has the same three as builders; see [Rust integration](/guide/rust-integration#dialogs-in-a-line). In the HTML export, each is a modal `<dialog>`.

## viso::appearance {#viso-appearance}

| Function | Does |
| --- | --- |
| `prefer_light()`, `prefer_dark()` | Draws the app in the light or the dark theme, whatever the system's scheme |
| `follow_system()` | Follows the system's scheme again (the default) |
| `set_window_material(material: WindowMaterial)` | What shows behind the window: `none`, `mica`, `mica_alt`, `acrylic`, `vibrancy`, `blur` or `transparent` |
| `set_window_blur(radius: F32)` | How far `blur` blurs the desktop, in points |
| `system_window_blur()` | The system's blur radius again |

All are actions. [Styling](/guide/styling#light-and-dark) shows each in use, and which platforms draw the materials.

## viso::i18n {#viso-i18n}

`tr(key, ..)` looks up a message in the app's catalogs and formats it for the reader's language: `tr("app.clicks", count: clicks)`. The key and each named argument are checked against the catalogs when the app compiles. See [Localization](/guide/i18n).

## viso::input {#viso-input}

A game's controls. A package declares at most one `InputMap` constant, evaluated when it compiles; [Games](/guide/game#input) shows one in full.

| Method | Binds |
| --- | --- |
| `InputMap::new()` | Nothing yet |
| `.key(key: Key, action)` | A key to an action |
| `.pad(button: PadButton, action)` | A gamepad button to an action |
| `.touch(button: TouchButton, action)` | One of the on-screen buttons a touch screen shows |
| `.move_axes(keys: KeySet, stick: PadStick)` | Four keys and a stick to the move vector |
| `.dead_zone(radius: F64)` | How far a stick moves before it counts, from 0 up to (not including) 1. The default is 0.2; past it the stick's reach maps onto 0 to 1 |

A `KeySet` is `KeySet::wasd()`, `KeySet::arrows()` or `KeySet::of(up, left, down, right)`. An action may have many bindings; it is held while any of them is.

| Type | Values |
| --- | --- |
| `Key` | `A` to `Z`, `Digit0` to `Digit9`, `Space`, `Enter`, `Escape`, `Tab`, `Backspace`, `ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight`, `ShiftLeft`, `ShiftRight`, `ControlLeft`, `ControlRight`, `AltLeft`, `AltRight` |
| `PadButton` | `South`, `East`, `West`, `North`, `LeftShoulder`, `RightShoulder`, `LeftTrigger`, `RightTrigger`, `Select`, `Start`, `Home`, `LeftThumb`, `RightThumb`, `DpadUp`, `DpadDown`, `DpadLeft`, `DpadRight` |
| `PadStick` | `Left`, `Right` |
| `TouchButton` | `Primary`, `Secondary`, `Tertiary`, `Quaternary` |
| `InputAction` | The default actions, used without a map: `jump`, `fire`, `interact`, `pause` |
| `InputAxis` | The analog values `frame.input.axis(..)` reads: `move_x`, `move_z`, `look_x`, `look_y`, `left_trigger`, `right_trigger`, `steering`, `gas`, `brake`, `clutch`, `roll`, `pitch`, `yaw`, `throttle` |

```vs
import viso::input::{InputMap, Key, KeySet, PadButton, PadStick, TouchButton}

@derive(Eq, Hash, InputAction)
export enum Act {
    Jump
    Dash
}

export const CONTROLS: InputMap<Act> = InputMap::new()
    .key(Key::Space, Act::Jump)
    .pad(PadButton::South, Act::Jump)
    .touch(TouchButton::Primary, Act::Jump)
    .key(Key::ShiftLeft, Act::Dash)
    .pad(PadButton::East, Act::Dash)
    .touch(TouchButton::Secondary, Act::Dash)
    .move_axes(KeySet::wasd(), PadStick::Left)
    .dead_zone(0.15)
```

## viso::event {#viso-event}

| Function | Does |
| --- | --- |
| `stop_propagation()` | The event goes no further up the tree once this node's handlers have run |
| `stop_immediate_propagation()` | As `stop_propagation`, and this node's handlers that haven't run yet are skipped too |
| `prevent_default()` | What the event does once its handlers have run is skipped: a `back_requested` no longer pops the page, a link no longer opens in the browser |

All three are actions that act on the event being handled, the same as the payload's `e.stop_propagation()` and `e.prevent_default()`. See [Views](/guide/views#event-handlers).

## viso::nav {#viso-nav}

`Navigator<R>` is a stack of routes of your own type `R`, made in Rust and handed to a view as an input. It needs no import.

| Method | Kind | Does |
| --- | --- | --- |
| `current() -> R` | | The route on top |
| `can_pop() -> Bool` | | Whether there is a route under it |
| `depth() -> I64` | | How many routes are on the stack |
| `push(route: R)` | action | Goes to `route` |
| `replace(route: R)` | action | Puts `route` in place of the top one |
| `pop() -> Bool` | action | Goes back one; `false` on the last route |
| `reset(route: R)` | action | Leaves `route` alone on the stack |

[Navigation](/guide/navigation) builds a whole app on it.
