# Rust integration

Every Viso app is a Rust crate. Rust owns the entry point, the window and whatever talks to the outside world; `.vs` owns the views. This page covers the `Application` trait, the three macros that bring Viso code into Rust, the Rust builder API, and native libraries: Rust functions, types and capabilities your `.vs` code can call.

## The application

An app is a type implementing `Application`, run by `viso::run`. This is what `viso new` creates:

::: code-group

```rust [src/main.rs]
mod app;

use app::App;

fn main() {
    viso::run::<App>();
}
```

```rust [src/app.rs]
use viso::prelude::*;

/// The app, whose view is `app.vs`.
pub struct App;

impl Application for App {
    fn new(cx: &mut AppCx) -> Self {
        // Text renders with the faces in `assets/fonts/`, the same on every
        // platform and in headless snapshots; while it holds none, in the
        // platform's fonts.
        cx.use_packaged_fonts(viso::packaged_fonts!());
        App
    }

    fn build(&mut self, cx: &mut BuildCx<'_>) {
        viso::view!("app.vs")(cx);
    }
}
```

:::

`new` runs once at launch, before any window exists; `build` builds the window's content. The other methods have defaults and are there when you need them:

| Method | Called |
|---|---|
| `new(cx: &mut AppCx) -> Self` | once, at launch |
| `build(&mut self, cx: &mut BuildCx)` | to build the window's content |
| `window_config(&self) -> WindowConfig` | for the launch window's title, size and so on |
| `on_open_url(&mut self, cx: &mut EventCx, url: &str)` | for each link that opens the app (see [Navigation](/guide/navigation)) |
| `on_open_files(&mut self, cx: &mut EventCx, paths: &[PathBuf])` | for files of the app's [document types](/guide/packaging#files-that-open-the-app) it is asked to open |
| `on_lifecycle(&mut self, cx: &mut EventCx, event: Lifecycle)` | on `Suspended`, `Resumed` and `LowMemory` |
| `menu(&self)`, `on_menu_command(&mut self, cx: &mut EventCx, command)` | for the app's menu bar (see [Menus, Tray & Icons](/guide/desktop)) |
| `on_tray(&mut self, cx: &mut EventCx, event: TrayEvent)` | for clicks on the tray icon |
| `on_app_shortcut(&mut self, cx: &mut EventCx, id: &str)` | for a pick of one of the [shortcuts beside the app's icon](/guide/desktop#shortcuts-beside-the-app-s-icon) |
| `memory_budget()`, `image_loader()` | to tune memory and image loading |

```rust
fn window_config(&self) -> WindowConfig {
    WindowConfig {
        title: "Moonmint".to_owned(),
        size: (960.0, 600.0),
        ..WindowConfig::default()
    }
}
```

| `WindowConfig` field | Default | Meaning |
|---|---|---|
| `title` | `"Viso"` | the window's title |
| `size` | `(800.0, 600.0)` | its first size, in points |
| `chrome` | `WindowChrome::SelfDrawn` | `SelfDrawn`: the content fills the window to its top edge, with window buttons the framework draws (on macOS, the system's float over it); `Native`: the system's title bar |
| `caption` | `true` | with self-drawn chrome, a caption band with the title centered on it; `false` when the app draws its own title bar |
| `edge_to_edge` | `false` | on a phone or in a browser tab, `true` gives the content the whole screen, under the status bar, notch and home indicator; keep what must stay clear inside `env.safe_area` and `env.keyboard_inset`. `false` keeps all the content clear of them. Ignored on desktop |
| `persist` | `Some("main")` | the name the window's size, position and maximized state are kept under across launches; `None` keeps nothing |
| `material` | `WindowMaterial::None` | what the system shows behind the window where the app draws nothing; a view can switch it later (see [Styling](/guide/styling#behind-the-window)) |

`AppCx` is the launch context. It loads fonts: `use_packaged_fonts(viso::packaged_fonts!())` embeds the faces in `assets/fonts/` (while that folder is empty, text draws in the platform's fonts), and `load_font(bytes)` and `load_font_file(path)` add others. Read launch settings with `viso::platform::launch_var("NAME")`, which works on every platform including mobile.

## Mounting `.vs` files: `view!`

`viso::view!("file.vs")` compiles a `.vs` file when the crate compiles. The path is relative to the Rust file. It expands to a closure that builds the file's exported component (or its only one) into a `BuildCx`:

```rust
fn build(&mut self, cx: &mut BuildCx<'_>) {
    viso::view!("inbox.vs")(cx);
}
```

The root component's inputs can be passed from Rust by name:

```rust
viso::view!("app.vs", opened: self.source.clone(), muted: self.muted)(cx);
```

Scalars (`Bool`, `I32`, `F32`, `I64`, `F64`, `String`) are passed by value, and a `RouterView` becomes a `Navigator` input. A wrong type, an unknown name or a missing input without a default is a compile error.

The view's diagnostics are Rust compile errors pointing into the `.vs` file. The file, the catalogs in `i18n/` and `Viso.toml` are compile dependencies, so editing them rebuilds the crate. During `viso run` the files are also hot reloaded without a rebuild.

Named nodes the root component builds once come back as typed handles:

```rust
let view = viso::view!("editor.vs")(cx);
let save: Handle<kind::Button> = view.nodes.save_button;
```

## Inline Viso: `component!` and `ui!`

Small pieces can live in the Rust file. `component!` declares a whole component; `ui!` is a stateless view fragment:

::: code-group

```rust [component!]
viso::component! {
    Counter {
        state count = 0;
        view {
            Column {
                Text("{count}")
                Button("Add") {
                    on click { count += 1; }
                }
            }
        }
    }
}
```

```rust [ui!]
let page = viso::ui! {
    Column {
        Text("Counter")
        Counter {}
    }
};
```

:::

- `component!` expands to a struct with one `StateId` field per state, and `Counter::build(cx)` returns it together with the mounted view.
- `ui!` returns a `|cx| -> Handle` closure. It cannot declare state and does not read Rust variables. A node type that is not a widget is a Rust component in scope, mounted as is: here `Counter`, declared by the `component!` above. Such a node takes no properties, handlers or children.
- Rust's lexer reads `1em` as a broken number, so write `em` lengths in `.vs` files.
- Inline code updates by rebuilding; `viso run` restarts the app keeping its state.

`component!` hands its states to Rust, which reads and writes them through `State`:

```rust
viso::component! {
    Draft {
        @persist("draft.words")
        state words = 0;
        view {
            Text("{words} words") { width: 200dp; height: 40dp }
        }
    }
}

fn build(&mut self, cx: &mut BuildCx<'_>) {
    let (Draft { words }, _) = Draft::build(cx);
    self.words = Some(State::from_id(words));
}

fn on_lifecycle(&mut self, cx: &mut EventCx<'_>, event: Lifecycle) {
    if let (Lifecycle::Suspended, Some(words)) = (event, self.words) {
        words.set(cx, 41);
    }
}
```

## The builder API

Under the macros is a plain Rust API. You can build a whole view with it, or mix it with `.vs`:

```rust
use viso::prelude::*;

struct Counter {
    count: Option<State<i32>>,
}

impl Application for Counter {
    fn new(_cx: &mut AppCx) -> Self {
        Counter { count: None }
    }

    fn build(&mut self, cx: &mut BuildCx<'_>) {
        let count = cx.state_of(0);
        self.count = Some(count);

        cx.flex(
            FlexStyle {
                axis: Axis::Row,
                gap: 12.0,
                padding: Inset::all(16.0),
                size: Sizing::fill(),
                ..Default::default()
            },
            |cx| {
                // Clicking the button increments the count.
                cx.component(
                    &button("Count")
                        .size(Sizing::fixed(96.0, 48.0))
                        .on_click(move |ev| {
                            count.update(ev, |n| n + 1);
                        }),
                );

                // A bar that carries the count as its accessible label.
                let bar = cx.leaf(LeafStyle {
                    size: Sizing::fixed(160.0, 24.0),
                    style: BoxStyle::solid(Rgba { r: 0.15, g: 0.75, b: 0.45, a: 1.0 }),
                });
                let bar = cx.semantics(bar, Semantics::role(Role::Label).with_label("Count"));
                cx.bind(count, bar, DirtyClass::SEMANTICS);
                cx.bind(count, bar, DirtyClass::PAINT);
            },
        );
    }
}
```

| Call | Does |
|---|---|
| `cx.flex(style, \|cx\| ..)` | a container laid out by `FlexStyle` (axis, gap, padding, alignment, size) |
| `cx.leaf(style)` | a box with no children |
| `cx.masonry(MasonryStyle { .. }, \|cx\| ..)` | children packed into equal columns (`lanes`, or as many as `min_lane` allows), each under the column that ends soonest |
| `label("..")`, `button("..")` | widget builders; finish with `.build(cx)` or `cx.component(&..)` |
| `cx.state_of(initial)` | a reactive `State<T>` cell (`i32`, `f32`, `bool`, `Rgba` or `String`) |
| `cx.computed(\|cx\| ..)` | a `State<T>` holding what the closure makes of the states it reads, made again in the frame one of them changes |
| `label("").text_from(text)` | a label showing a `State<String>`, following it |
| `state.get(cx)`, `.set(cx, v)`, `.update(cx, f)` | read and write it from a handler; a write of another kind does not land |
| `cx.bind(state, node, DirtyClass::..)` | re-derive exactly that part of that node when the state changes |
| `cx.semantics(node, ..)` | its role and label for assistive technology |
| `cx.handle()` | a typed handle for a control, filled in when the control is built |
| `cx.owned(\|cx\| ..)` | build a part you will free and build again yourself: the states it makes and the bindings it adds go with its nodes |

Changing a state never rebuilds the tree: only the nodes bound to it, and only the dirty classes they were bound with, update. A computed is made again in the same frame's flush, before anything reads it, and a result equal to the last changes nothing downstream; its closure only reads. A state lives as long as the app, unless it was made inside `cx.owned` (or a list row, a page, a `.vs` region), which frees it with the nodes built there. `ev.spawn_then(future, |cx, value| ..)` runs a future from a handler and comes back on the UI with its value; `viso::time::sleep(d)` is the timer to await, and `cx.effect(node, |cx| ..)` runs again whenever a state it read changes, cancelling what its last run spawned (see [Async work](/guide/async#async-in-rust)).

### The widget library

The builders behind the `.vs` widgets, and many more that only Rust has yet, live in `viso::widgets`; the prelude brings in the common ones. Each is a `Component`: configure it, then build it with `cx.component(&..)` (or `.build(cx)` where it hands back a handle).

A control can hold its value in a state of yours: `toggle(..)` and `checkbox(..)` `.bind(State<bool>)`, `radio_group(..)`, `select(..)` and `tabs()` `.bind(State<i32>)` (the index, `-1` for none), `text_input(..)` `.bind(State<String>)`. A write to the state from elsewhere shows in the control without calling its `on_change`; a user's change writes the state and calls `on_change` once.

```rust
use viso::widgets::{breadcrumb, rating};

cx.component(&breadcrumb(["Home", "Photos", "Summer"]).on_select(|_ev, step| {
    // Go back to step `step`.
}));
cx.component(&rating(4).label("Your rating").on_change(|_ev, stars| {
    // Save `stars`.
}));
```

| Group | Builders |
|---|---|
| Choosing | `select`, `combo_box`, `multi_select`, `tree_select`, `tag_field`, `transfer`, `wheel_picker`, `rating`, `range_slider`, `date_picker`, `time_picker`, `calendar`, `hotkey_editor` |
| Actions | `split_button`, `speed_dial`, `toolbar` (tools fold by priority into a "more" menu), `menu`, `menu_bar`, `context_menu`, `radial_menu` |
| Structure | `accordion`, `breadcrumb`, `pagination`, `adaptive_navigation`, `adaptive_split`, `splitter`, `dock`, `file_tree`, `pager`, `carousel` |
| Data | `data_grid`, `lazy_grid`, `property_inspector`, `timeline` |
| Overlays and notices | `popup`, `popover`, `tooltip`, `tour`, `banner`, `empty_state`, `skeleton_rect`, `skeleton_text`, `skeleton_circle` |
| Display | `level_meter`, `needle_meter`, `waveform`, `voice_wave`, `qr_code`, `markdown`, `html` |

Commands give an app's actions names and shortcuts. A `Commands` registry holds each `command(id, title)`, its category, default shortcuts and what it runs; `rebind` swaps in the user's shortcuts and returns any conflicts, and `save`/`load` keep only what the user changed. `command_keys(&commands)` runs a command when its shortcut is pressed anywhere in the window, and `command_palette(&commands)` is a palette that finds commands by typing:

```rust
use viso::ui::Key;
use viso::widgets::{Commands, Shortcut, command};

let commands = Commands::new();
commands.add(command("file.save", "Save").category("File").shortcut(Shortcut::primary(Key::S)));
commands.add(command("file.save_all", "Save All").category("File"));
// Taking Ctrl/Cmd+S for "Save All" reports the clash with "Save".
let conflicts = commands.rebind("file.save_all", [Shortcut::primary(Key::S)]);
```

### Dialogs in a line {#dialogs-in-a-line}

`viso::dialog` asks for an alert, a confirmation or an action sheet from a handler. Spawn it with `spawn_then`: the window shows the platform's dialog, and the continuation gets the answer.

```rust
use viso::dialog::{action_sheet, confirm};

button("Delete").on_click(move |ev| {
    ev.spawn_then(
        confirm("Delete the album?").message("Its photos go too.").destructive("Delete"),
        move |cx, yes| {
            if yes {
                albums.set(cx, Vec::new());
            }
        },
    );
});
button("Photo").on_click(move |ev| {
    ev.spawn_then(
        action_sheet(["Take Photo", "Remove Photo"]).destructive(1),
        move |cx, picked: Option<usize>| {
            picked_photo.set(cx, picked);
        },
    );
});
```

`alert(title)` finishes with `()`, `confirm(title)` with whether the action was taken, and `action_sheet(options)` with the index picked (`None` when cancelled). Each has `.message(..)`; `.action(..)` and `.cancel(..)` rename the buttons. One shows at a time, in the order asked. Cancelling the task (`ev.cancel_task(id)`) closes its dialog. The same dialogs from `.vs` are in [`viso::dialog`](/reference/stdlib#viso-dialog).

### Drawing a view into an image

`viso::picture::render` draws a view off screen into an image, such as a card to share, a home screen widget's picture or a thumbnail. The view is built with the builder API in the app's first window, so it has the window's fonts, theme and images. Nothing of it shows on screen.

```rust
use viso::picture::{self, Picture};

let reply = picture::render(Picture::new(320.0, |cx| {
    label("Shared from my app").font_size(20.0).build(cx);
}));
ev.spawn(async move {
    if let Ok(image) = reply.await {
        let png = image.to_png();
        // Share or save `png`.
    }
});
```

- `Picture::new(width, view)` is `width` dp wide and as tall as its content. `.height(h)` makes it `h` dp tall, with its content from the top.
- `.scale(s)` sets the device pixels per dp. It defaults to the window's scale. Text is drawn at the window's scale, so at another scale it is resampled.
- The reply resolves a frame or a few later, once the view's text and images are ready.
- The image is straight-alpha RGBA, transparent where the view draws nothing. `to_png()` encodes it, and so does `to_jpeg(&JpegOptions::default())`, which drops the alpha.
- Drawing one costs about a frame of the view, plus a wait for the GPU, so the frame it is read back in is a little late. Draw pictures now and then, not every frame. A large image takes a while to encode, so encode it off the UI thread.
- It fails with `Unsupported` when no window is open, and on the web, where the GPU reads back only asynchronously. A picture larger than the device's largest texture fails with `Failed`.

## Native libraries

A native library is a set of Rust functions and types your `.vs` code imports. It is how a view calls into anything Rust can do: a network API, the file picker, your own engine.

**Declare the library** as a static, each function a `native!` whose Rust signature is its schema:

```rust [src/lib.rs]
use viso::native::{NativeLibrary, native};
use viso::prelude::*;

/// The app's native libraries: what its views import from `tv`.
pub static NATIVES: &[&NativeLibrary] = &[&TV];

static TV: NativeLibrary = NativeLibrary {
    path: "tv",
    version: 1,
    functions: &[
        // The system's picker; the path or URL the player opens, none when
        // the user cancels.
        native!(task "pick_video" async |_cx| -> Option<String> {
            let reply = pick::dialog();
            Ok(async move { Ok(pick::located(reply.await)) })
        }),
        // What a path or URL is called: its last segment.
        native!(fn "file_name" |_cx, path: String| -> String { Ok(pick::file_name(&path)) }),
    ],
    types: &[],
    traits: &[],
    derives: &[],
    widgets: &[],
    session: None,
};
```

| Kind | In `.vs` | Use for |
|---|---|---|
| `native!(fn ..)` | callable anywhere, including views and computed values | reading or computing without side effects |
| `native!(action ..)` | in actions and handlers | a synchronous side effect |
| `native!(task .. async ..)` | `await`ed in a task | anything that waits: the body returns a future, and dropping it cancels |

The body returns `Ok(value)`. An `Err(NativeError::new(..))` is a runtime fault that rolls back the current transaction, so report expected failures as a `Result` value instead: `-> Result<Profile, String>`, which `.vs` matches.

**Records and enums** a native takes or returns derive `NativeData` and are listed in `types`. `.vs` reads a record's fields and treats an enum like its own (variant names in snake case):

```rust
#[derive(Debug, Clone, PartialEq, NativeData)]
#[native(path = "osm::Place")]
pub struct Place {
    pub id: i64,
    pub name: String,
    pub lat: f64,
    pub lon: f64,
}
```

A native can also take or return a prelude record, which `.vs` writes as a literal like any record. `viso::native::KeyChord` is the prelude `KeyChord`, so a global-hotkey library takes the shortcut a view writes: `native!(task "register" async |_cx, chord: KeyChord| -> ..)`, called as `register(KeyChord { key: Key::char('k'), primary: true })`.

**Name the library in `Cargo.toml`**, with a JSON schema beside it for the tools (`viso check`, the language server) that compile `.vs` without building Rust:

```toml [Cargo.toml]
[package.metadata.viso.natives]
schema = "natives.json"
library = "NATIVES"
```

**Keep the schema in step** with a test. It fails when `natives.json` differs from the code; run it with `BLESS=1` to write the file:

```rust
#[cfg(test)]
mod tests {
    #[test]
    fn schema() {
        viso::native::check(super::NATIVES, "natives.json");
    }
}
```

**Import it in `.vs`** like a standard library. No registration code: `view!` finds the libraries of the app's package and its direct dependencies.

```vs
import tv::{pick_video, file_name}

task choose() -> Option<String> {
    await pick_video()
}
```

The app's own package can hold its libraries, as above (they go in its library target, `src/lib.rs`). A library several apps share goes in a crate of its own that depends on `viso` without default features, so it picks none for the app:

```toml
[dependencies]
viso = { version = "0", default-features = false }

[dev-dependencies]
viso = "0"
```

::: tip
`viso schema` shows the typed interface of everything a view can call, your natives included: `viso schema tv::file_name`, `viso schema --list natives`. See [Checking](/guide/checking).
:::

## Capabilities

A native that reaches outside the app declares the capability it needs, and the package grants it in `Viso.toml`:

```rust
native!(task "search" async |_cx, query: String| -> Result<Vec<Place>, String> {
    Ok(async move { Ok(osm::search(query).await) })
})
.requires(&["network.http"]),
```

```toml [Viso.toml]
[package]
name = "osm-map"
capabilities = ["network.http", "clipboard.write"]
```

| Capability | Needed by |
|---|---|
| `storage.persist` | `@persist` states |
| `network.http` | natives that use the network |
| `clipboard.read`, `clipboard.write` | `viso::clipboard` |
| `audio.play` | natives that play sound |

Calling a native outside the grant faults with `E6103`: the handler's writes roll back and the view keeps running. The grant is compiled into the module, so hot reload can never widen it.

A native that exists only on some platforms says so with `.only_on(&["ios", "android"])`. Calling it in a build for another platform is `E6104`, reported by `viso check <target>` and `viso build <target>`.

## Rust widgets and native views

A library can also carry widgets implemented in Rust, written in `.vs` like any other node, and Rust code can place platform views (a web view, a map) over a node. See [Native widgets](/guide/native-widgets).

Sources: [examples/hello_world](https://github.com/visoui/viso/tree/main/examples/hello_world), [examples/01-counter](https://github.com/visoui/viso/tree/main/examples/01-counter), [examples/video-player](https://github.com/visoui/viso/tree/main/examples/video-player), [examples/04-navigation](https://github.com/visoui/viso/tree/main/examples/04-navigation).
