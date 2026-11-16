# Ecosystem

Viso's core does one job: UI. Everything else ships as an optional package, so your app only carries what it uses. This page covers the three layers, how to add a package, and how to call one from `.vs`.

<LinkCards :items="[
  { icon: '🧩', title: 'Platform plugins', details: 'HTTP, secure storage, camera, location, share, web view, push, BLE…', link: '/ecosystem/extensions' },
  { icon: '📈', title: 'Charts', details: 'Line, area, bar and scatter charts, and sparklines.', link: '/ecosystem/charts' },
  { icon: '⌨️', title: 'Code editor', details: 'Multi-cursor editing, highlighting, folding, find and replace, LSP.', link: '/ecosystem/code-editor' },
  { icon: '🗺️', title: 'Maps', details: 'A vector map view, tiles, offline search, routing and navigation.', link: '/ecosystem/map' },
  { icon: '🎮', title: 'Game', details: 'The game runtime, rigid-body physics, race and weather kits, netcode.', link: '/ecosystem/game' }
]" />

## Three layers

| Layer | Where | What goes there |
|---|---|---|
| **Core** | the `viso` crate | Layout, text, widgets, the `.vs` language, rendering, hot reload, packaging. UI only. |
| **Extras** | `extras/` in the [viso repository](https://github.com/visoui/viso/tree/main/extras) | Big UI pieces most apps don't need: charts, a code editor, a map view, the game runtime, a WOFF2 decoder. |
| **Platform plugins** | the separate `viso-ext` repository | System services behind one cross-platform API: network, storage, camera, location, notifications, sensors… |

The rule is simple. If it draws, it's core or an extra. If it talks to the operating system, it's a plugin. An app that never opens the camera links no camera code, and an app that isn't a game carries no game runtime.

### Extras

| Crate | Path | What it gives you |
|---|---|---|
| `viso-charts` | `extras/charts` | [Charts](/ecosystem/charts): line, area, bar, scatter, sparklines |
| `viso-code-editor` | `extras/code-editor` | [A code editor](/ecosystem/code-editor) with a language-service hook and an LSP client |
| `viso-map` | `extras/map` | [A vector map view](/ecosystem/map) that pans, zooms, rotates and tilts |
| `viso-game`, `viso-game-view`, … | `extras/game/*` | [The game runtime](/ecosystem/game) and its physics, kits and servers |
| `viso-woff2` | `extras/woff2` | A WOFF2 to TTF/OTF decompressor for web fonts |

Viso's text engine reads TTF, OTF and collections only. Decompress a `.woff2` in `Application::new` first, then load the result:

```rust
let sfnt = viso_woff2::decompress(&woff2_bytes).expect("a WOFF2 font");
cx.load_font(sfnt);
```

### Platform plugins

`viso-ext` has more than twenty plugins. Each one wraps the platform's own API (URLSession, Camera2, WinRT, D-Bus portals, the browser…) behind a single Rust interface. The [plugin catalog](/ecosystem/extensions) lists them all with platform support and examples.

## Add a package

Viso isn't on crates.io yet, so packages come from checkouts. Keep them next to each other:

```text
code/
├── viso/        the framework, with extras/ inside
├── viso-ext/    the platform plugins
└── my_app/      your app (viso new my_app --framework ../viso)
```

Then add path dependencies:

```toml [Cargo.toml]
[dependencies]
viso = { path = "../viso/crates/viso" }
# An extra
viso-charts = { path = "../viso/extras/charts" }
# Platform plugins
viso-net = { path = "../viso-ext/viso-net", features = ["json"] }
viso-secure-storage = { path = "../viso-ext/viso-secure-storage" }
```

A game created with `viso new my_game --template game` already depends on `viso-game-view`.

### Permissions

A plugin that needs something from the OS declares it itself. Its manifest entries, Info.plist keys, entitlements, Java code and service-worker script sit beside its code (`android/manifest.xml`, `ios/Info.plist`, `ios/entitlements.plist`, `web/worker.js`, …). `viso build`, `viso run` and `viso package` merge them into your app. You don't copy anything.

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
