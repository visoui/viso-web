# Ecosystem

Viso's core does one job: UI. Everything else ships as an optional package, so your app only carries what it uses. This page covers the three layers, how to add a package, and how to call one from `.vs`.

<LinkCards :items="[
  { icon: '🧩', title: 'Platform plugins', details: 'HTTP, secure storage, camera, location, share, video, push, BLE…', link: '/ecosystem/extensions' },
  { icon: '📈', title: 'Charts', details: 'Line, bar, candlestick, pie, funnel and radar charts, sparklines, pan and zoom.', link: '/ecosystem/charts' },
  { icon: '⌨️', title: 'Code editor', details: 'Multi-cursor editing, highlighting for 35 languages, diffs, folding, LSP.', link: '/ecosystem/code-editor' },
  { icon: '🗺️', title: 'Maps', details: 'A vector map view, tiles, GeoTIFF and GeoPackage, weather layers, routing.', link: '/ecosystem/map' },
  { icon: '🎮', title: 'Game', details: 'The game runtime, physics, race, weather, AI and vehicle kits, netcode.', link: '/ecosystem/game' }
]" />

## Three layers

| Layer | Where | What goes there |
|---|---|---|
| **Core** | the `viso` crate | Layout, text, widgets, the `.vs` language, rendering, hot reload, packaging. UI only. |
| **Extras** | `extras/` in the [viso repository](https://github.com/visoui/viso/tree/main/extras), published with the framework | Big pieces most apps don't need: charts, editors, a terminal, math typesetting, PDF, a web view, a map view, the game runtime, XR. |
| **Platform plugins** | the separate `viso-ext` repository | System services behind one cross-platform API: network, storage, camera, location, notifications, sensors… |

The rule is simple. If it's part of what your window shows, it's core or an extra. If it talks to the operating system behind the scenes, it's a plugin. An app that never opens the camera links no camera code, and an app that isn't a game carries no game runtime.

### Extras

| Crate | Path | What it gives you |
|---|---|---|
| `viso-charts` | `extras/charts` | [Charts](/ecosystem/charts): line, area, bar, scatter, candlestick, OHLC, bubble, pie, donut, radial bar, funnel and radar charts, sparklines |
| `viso-code-editor` | `extras/code-editor` | [A code editor](/ecosystem/code-editor) and a diff view, with a language-service hook and an LSP client |
| `viso-editors` | `extras/editors` | A rich text editor with a WYSIWYG Markdown mode, gradient, curve and easing editors, a step sequencer and a kanban board |
| `viso-terminal` | `extras/terminal` | A terminal view: a VT100/xterm-subset parser, a screen with scrollback, and a widget that draws it |
| `viso-latex` | `extras/math` | LaTeX math typeset with an OpenType math font, alone or inside Markdown documents |
| `viso-pdf` | `extras/pdf` | Views exported as vector PDFs with selectable text; PDFs read and shown in a viewer |
| `viso-webview` | `extras/webview` | The platform's own web view, placed over a node |
| `viso-map` | `extras/map` | [A vector map view](/ecosystem/map) that pans, zooms, rotates and tilts |
| `viso-game`, `viso-game-view`, … | `extras/game/*` | [The game runtime](/ecosystem/game) and its physics, kits and servers |
| `viso-xr` | `extras/xr` | OpenXR headsets on the GLES or Vulkan backend: each eye's frame, depth, panels showing views in the world, controllers and hands |
| `viso-woff2` | `extras/woff2` | A WOFF2 to TTF/OTF decompressor for web fonts |

#### Editors

Each editor in `viso-editors` is a builder that returns a `Copy` handle for reading and writing what it edits. Everything a pointer can edit also works from the keyboard and is exposed to assistive technology.

```rust
use viso_editors::{gradient_editor, markdown_editor};

markdown_editor("# Notes\n\nSome **bold** text.").build(cx);
gradient_editor("Background").build(cx);
```

`rich_text_editor(doc)` edits blocks (headings, lists, quotes, code) and marks (bold, italic, links, colors). `markdown_editor(src)` does the same over CommonMark text and writes it back unchanged for the subset it reads. `curve_editor`, `ease_editor`, `step_sequencer` and `kanban` cover the rest.

#### Terminal

`terminal()` draws a `Terminal` model and reports what the user types. Pair it with the `viso-pty` plugin to run a shell:

```rust
use viso_terminal::terminal;

let term = terminal()
    .on_input(move |cx, bytes| { /* write `bytes` to the pty */ })
    .build(cx);
// As the program writes: term.feed(cx, &output);
```

Only rows whose content changed are shaped again, and a scroll moves rows instead of redrawing them. The handle also resizes, scrolls through scrollback and reads the title.

#### Math

`viso_latex::math(source)` draws a formula as a node. `LatexMath` typesets a Markdown document's `$…$` and `$$…$$`:

```rust
use viso::widgets::markdown;
use viso_latex::{LatexMath, math};

math(r"\frac{-b \pm \sqrt{b^2-4ac}}{2a}").display().font_size(20.0).build(cx);
markdown("Euler: $e^{i\\pi} + 1 = 0$.").math(LatexMath::new()).build(cx);
```

It reads LaTeX and amsmath math (fractions, radicals, scripts and limits, matrices, `cases`, `aligned`, accents, math alphabets and more), lays it out the way TeX does, and ships New Computer Modern Math as its font.

#### PDF

```rust
use viso_pdf::{Margins, PageSize, Pdf};

let reply = viso_pdf::export(
    Pdf::new(|cx| {
        // Build the document's view, as any other.
    })
    .size(PageSize::A4)
    .margins(Margins::all(48.0))
    .title("Invoice 42"),
);
```

`export` answers with the file's bytes once the view's text and images are ready. Boxes, paths and gradients are vectors and text stays selectable. `page_break` and `keep_together` control pagination. `viso_pdf::read` opens PDF files, and `pdf_view(doc)` shows one with zoom and text selection.

#### Web view

`web_view(source)` shows WKWebView on macOS and iOS, `android.webkit.WebView` on Android, WebView2 on Windows, WebKitGTK on Linux under X11, and an iframe on the web. See [Native widgets](/guide/native-widgets#platform-views) for an example. Where there's no platform web view (headless, Wayland, Windows without the WebView2 runtime), the box stays empty and the first event is `WebEvent::Failed`.

#### Fonts

Viso's text engine reads TTF, OTF and collections only. Decompress a `.woff2` in `Application::new` first, then load the result:

```rust
let sfnt = viso_woff2::decompress(&woff2_bytes).expect("a WOFF2 font");
cx.load_font(sfnt);
```

### Platform plugins

`viso-ext` has more than twenty-five plugins. Each one wraps the platform's own API (URLSession, Camera2, WinRT, D-Bus portals, the browser…) behind a single Rust interface. The [plugin catalog](/ecosystem/extensions) lists them all with platform support and examples, and the [plugin tutorial](/tutorials/plugins) builds a small app on three of them, step by step.

## Add a package

The framework, its extras and the platform plugins are all on crates.io:

```toml [Cargo.toml]
[dependencies]
# Written by `viso new`, with the backends as `[features]`
viso = { version = "0.1.0", default-features = false }
# An extra
viso-charts = "0.1"
# Platform plugins
viso-net = { version = "0.1", features = ["json"] }
viso-secure-storage = "0.1"
```

To work against the plugins' source, clone [`viso-ext`](https://github.com/visoui/viso-ext) next to your app and point at it by path: `viso-net = { path = "../viso-ext/viso-net" }`. To work against a framework checkout instead, create the app with `viso new my_app --framework ../viso` and point extras at `../viso/extras/…` by path. A game created with `viso new my_game --template game` already depends on `viso-game-view`.

### Permissions

A plugin that needs something from the OS declares it itself. Its manifest entries, Info.plist keys, entitlements, Java code, Android libraries from Maven and service-worker script sit beside its code (`android/manifest.xml`, `android/maven.txt`, `ios/Info.plist`, `ios/entitlements.plist`, `web/worker.js`, …). `viso build`, `viso run` and `viso package` merge them into your app. You don't copy anything.

Your app only supplies what a user reads, which is *why* it asks. Put that under `[package.permissions]` in `Viso.toml`:

```toml [Viso.toml]
[package]
name = "notes"
bundle_id = "com.example.notes"
version = "1.0.0"

[package.permissions]
camera = "Scans receipts into notes"
location = "Tags a note with where you wrote it"
```

| Plugin | Permission to name | Also carried by the plugin |
|---|---|---|
| `viso-camera` | `camera` | |
| `viso-audio` (capture) | `microphone` | |
| `viso-geolocator` | `location` | |
| `viso-network` (Wi-Fi name) | `location` | Android Wi-Fi and network state |
| `viso-ble` | `bluetooth` | Android scan, connect and legacy permissions |
| `viso-local-notification` | `notifications` | |
| `viso-auth` | `biometrics` (Face ID's reason) | Android `USE_BIOMETRIC` |
| `viso-net` | `network` (Android release builds) | |
| `viso-push` | `notifications`, to show what arrives | APNs entitlement, background mode, FCM receiver, web worker |
| `viso-call` | `microphone`, and `camera` for video calls | iOS VoIP and audio background modes and push entitlement, Android Telecom permissions and services |
| `viso-background` | | iOS background modes, Android job service, web worker. Your app's `ios/Info.plist` lists its task ids. |
| `viso-file-picker`, `viso-share` | none | System pickers and share sheets run outside the app |

The [Packaging guide](/guide/packaging) explains how fragments merge and what each permission becomes on each platform.

### Capabilities

Capabilities aren't OS permissions. A capability is what your package grants its own `.vs` code. A native function that reaches the network declares `network.http`, and the package grants it:

```toml [Viso.toml]
[package]
name = "osm-map"
capabilities = ["network.http", "clipboard.write"]
```

See [Rust integration → Capabilities](/guide/rust-integration#capabilities).

## Use a plugin from `.vs` {#use-a-plugin-from-vs}

Plugins are Rust libraries. None of them puts functions into `.vs` directly. Your app exposes what it needs as a small [native library](/guide/rust-integration#native-libraries), with exactly the signatures your views want. Here's the share sheet as a `.vs` action:

```rust [src/lib.rs]
use viso::native::{NativeLibrary, native};
use viso_share::ShareSheet;

/// What the app's views import from `app`.
pub static NATIVES: &[&NativeLibrary] = &[&APP];

static APP: NativeLibrary = NativeLibrary {
    path: "app",
    version: 1,
    functions: &[
        // The system's share sheet, with a link.
        native!(action "share_link" |_cx, url: String| -> () {
            let _ = ShareSheet::new().set_title("Share").add_url(url).share();
            Ok(())
        }),
    ],
    types: &[],
    traits: &[],
    derives: &[],
    widgets: &[],
    session: None,
};
```

```toml [Cargo.toml]
[package.metadata.viso.natives]
schema = "natives.json"
library = "NATIVES"
```

```vs [src/app.vs]
import app::{share_link}

export component Article {
    input url: String

    view {
        Button("Share") {
            on click { share_link(url) }
        }
    }
}
```

Anything that waits becomes a `native!(task ..)` that your `.vs` code `await`s. The [plugin catalog](/ecosystem/extensions) has examples for storage, HTTP and location. Keep `natives.json` in step with the test described in [Rust integration](/guide/rust-integration#native-libraries).

## Plugin conventions

All plugins share a few conventions:

- **`Reply`**: every asynchronous call returns a one-shot future that needs no async runtime. Await it in a native task or in `ev.spawn_then(..)`, or poll it with `try_take()`. Dropping it cancels the request.
- **`ServiceError`**: failures come in the same shapes everywhere: `Cancelled`, `Denied`, `Disabled`, `TimedOut`, `Unsupported`, `Failed(reason)`. A platform without the service answers `Unsupported` instead of failing to build.
- **Mocks**: most plugins have `::mock(..)`, which answers from a script, so you can test permission flows and error paths headless.
- **Threads**: the OS answers on its own thread, and callbacks from `watch_*` run on a background thread. Calling from the UI thread never blocks it.
