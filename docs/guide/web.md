# Web

A Viso app runs in the browser in three ways: with the full Viso renderer on WebGPU, as a real DOM page, or as a DOM page with GPU-drawn islands. This page explains how to choose, how to develop with hot reload in a browser, and how to build a site you can deploy.

## The web targets

| Target | What it is | Pick it for |
|---|---|---|
| `web-gpu` | The Viso renderer in the browser: WebAssembly and WebGPU, pixel-for-pixel what the desktop draws | apps, tools, games, custom shaders |
| `web-dom` | Your root view lowered to HTML and CSS, laid out by the browser, its behavior running in WebAssembly | content pages, browser-native text, accessibility and search engines |
| `web-hybrid` | A `web-dom` page with GPU islands the Viso renderer draws | a DOM page around a chart, a canvas, a 3D viewer |

To hand a view to an existing web project as source code instead, see [Export](/guide/export).

## What you need

All three need the `wasm32-unknown-unknown` Rust target. `viso doctor` checks it, and `--fix` adds it:

```bash
viso doctor web-gpu --fix
```

You don't install `wasm-bindgen` yourself. A web build uses the version your app's `Cargo.lock` pins: the `wasm-bindgen` on your `PATH` if it is that version, otherwise a copy the first build installs once under `~/.viso/tools/wasm-bindgen/<version>/` (with `cargo install wasm-bindgen-cli --locked`) and every later build reuses:

```text
installing wasm-bindgen 0.2.128, the version `Cargo.lock` pins, into `~/.viso/tools/wasm-bindgen/0.2.128`
```

With `--offline` nothing is downloaded, so that first install needs the network once.

Optimized builds also need `wasm-opt` from Binaryen. `web-gpu` needs a browser with WebGPU, on a secure context — `localhost` is one.

## Run it in a browser

```bash
viso run web-gpu                    # build, serve, open the default browser
viso run web-gpu --browser chrome   # chrome, safari or firefox
viso run web-gpu --browser none     # serve only; open the printed URL yourself
viso run web-dom
viso run web-hybrid
```

Hot reload works in the browser too:

- **`web-gpu`**: a saved `.vs` edit patches the page in place, keeping its state; a Rust edit rebuilds and reloads.
- **`web-dom`**: a `.vs`, catalog or asset edit rewrites the page and reloads it, without recompiling Rust.
- **`web-hybrid`**: a `.vs` edit rebuilds the app and reloads the page.

You can run several web targets — and the desktop — side by side in one session. Each edit is compiled once for all of them:

```bash
viso run web-gpu web-dom            # both pages, one server: /web-gpu/ and /web-dom/
viso run web-gpu --desktop          # the browser and a native window together
```

## `viso serve`

`viso serve` is the same dev session without a browser of its own — for opening the page elsewhere, or on other devices:

```bash
viso serve web-gpu                  # http://127.0.0.1:8000/
viso serve web-gpu --open           # and open it
viso serve web-gpu --port 9000
viso serve web-gpu --lan            # to the other devices on your network
viso serve web-gpu --host 0.0.0.0 --lan
viso serve                          # the target [web] default_target names
```

It listens on the loopback interface only, unless you pass `--lan`. A busy default port moves to the next free one and says so; a busy `--port` is an error. Set defaults in `Viso.toml`:

```toml [Viso.toml]
[web]
default_target = "web-gpu"

[web.serve]
port = 9000
open = true
```

::: warning `--lan` exposes the session
With `--lan`, any device on your network can load the page and drive the dev session — `viso serve` warns you. Note that other devices' browsers offer WebGPU only on a secure context, which a plain-HTTP page on a LAN address is not; `web-dom` pages work fine.
:::

The dev server sends `X-Content-Type-Options: nosniff`, a same-origin resource policy and a Content Security Policy that limits script sources (your app's own requests, images and fonts are not restricted). Requests whose `Host` is not the address being served are refused, which stops DNS rebinding.

### Preview a release or shipping build

To see what you will ship — and how big it is — serve another profile:

```bash
viso serve web-gpu --profile release
viso serve web-gpu --profile shipping --open
```

This builds that profile once and serves its `dist/web/` bundle the way a host would: the `.br` or `.gz` copy the browser accepts, the cross-origin isolation headers a threaded bundle needs, and the same security headers as above. There is no dev session — no hot reload, no reconnect — so edits need another run. Before it serves, it reports what the page downloads:

```text
[viso] the page downloads 841 KiB at startup, 1.14 MiB more as the app needs it (6.42 MiB uncompressed)
[viso] serving at http://127.0.0.1:8000/
```

Each file counts at its smallest copy; the "more as the app needs it" part is the lazily loaded module of a [split](#how-each-profile-builds-for-the-web) build. A preview serves one target at a time, and `--no-hot-reload` does not apply to it. Ctrl-C stops it.

## DOM pages

With `web-dom`, the page is your root `.vs` view — the component `src/app.vs` exports — turned into semantic HTML and CSS. Its state, handlers, lists, computed values, effects and tasks run on the Viso VM in WebAssembly. Text that never changes is rendered straight into the HTML.

Not everything a GPU draws has a DOM equivalent. `viso check web-dom` lowers the page and tells you, at the line, about anything it cannot express — a `ShaderView`, a 3D viewport, a Rust-built widget, a router or a game — and what to do instead:

```bash
viso check web-dom
```

## Hybrid pages and islands

`web-hybrid` lets you keep a DOM page and draw part of it with the Viso renderer. Wrap the GPU part in an `Island`:

```vs [src/app.vs]
component Chart {
    input title: String
    event picked(at: I64)
    state hits = 0
    view {
        Column {
            width: 200dp
            height: 100dp
            Text("{title}") {
                on click { hits += 1; emit picked(hits) }
            }
        }
    }
}

export component App {
    state name = "Sales"
    state last = 0
    view {
        Column {
            Text("picked {last}")
            Island {
                width: 200dp
                height: 100dp
                Chart { title: name; on picked(event) { last = event.at } }
            }
        }
    }
}
```

The page around the island is DOM; the island's component is drawn on a canvas. Inputs flow from the page into the island, and the island's events run the page's handlers. On targets that do not split a view, `Island` is just a stack around its child.

::: warning Current limits
An island holds exactly one component declared in the same file, and a page has one island for now. `viso check web-hybrid` reports a second island, or one inside a list or conditional.
:::

## Build a site

```bash
viso build web-gpu                       # dev
viso build web-gpu --profile shipping    # optimized for size, precompressed
viso build web-dom --profile shipping
```

The bundle in `dist/web/` is a static site:

```text
index.html
sw.js                        when a linked package carries a service worker
<app>.<hash>.js
<app>_bg.<hash>.wasm
<app>_bg.<hash>.wasm.br      shipping: Brotli and gzip copies
<app>_bg.<hash>.wasm.gz
```

A `web-dom` or `web-hybrid` bundle also has the page's `styles.<hash>.css` and `page.<hash>.js`.

Files are named by their content, so a server can cache them forever and revalidate only `index.html` and `sw.js`. Serve `.wasm` as `application/wasm`, and the `.br` / `.gz` copies to clients that accept them.

### How each profile builds for the web

All keys live under `[profile.<name>.web]` in `Viso.toml`:

| Key | Values | `dev` | `release` | `shipping` |
|---|---|---|---|---|
| `optimize` | `none`, `speed`, `size` (through `wasm-opt`) | `none` | `speed` | `size` |
| `strip` | remove name and producers sections | follows the profile's `strip` | ← | ← |
| `source_maps` | keep debug info for the browser's debugger | follows the profile's `source_maps` | ← | ← |
| `brotli`, `gzip` | precompressed copies | `false` | `false` | `true` |
| `fonts` | `full` embeds fonts; `subset` embeds a startup subset and fetches the rest on demand | `full` | `subset` | `subset` |
| `font_prefetch` | fetch whole font files right after the first frame | `true` | `true` | `true` |
| `split` | `auto`, `on`, `off`: split the module into a startup part and a lazily loaded part | `auto` | `auto` | `auto` |
| `threads` | `auto`, `on`, `off`: a shared-memory, multi-threaded module | `auto` | `auto` | `auto` |

```toml [Viso.toml]
[profile.shipping.web]
optimize = "size"
brotli = true
```

A shipping web build needs `wasm-opt`; without it, dev and release builds warn and keep the module unoptimized.

::: tip Why the dev module is so large
A dev `.wasm` is unoptimized and keeps its debug info, so the browser's debugger can show Rust source and function names — most of its size (a few hundred MB for a small app) is that DWARF. Nothing is minified or compressed in dev. Set `source_maps = false` under `[profile.dev.web]` for a much smaller dev module, or [preview a shipping build](#preview-a-release-or-shipping-build) to see the real download size.
:::

::: details Splitting and threads
`split = "auto"` splits shipping builds without debug info: a headless Chromium (`VISO_CHROME`) loads the page once to learn which functions startup calls, and everything else moves to a lazily loaded module. Without the tools it warns and ships one module. It does the same when the lazy part would be over 8 MiB: Chrome instantiates a module that large only asynchronously, and a lazy part must be instantiable on the spot.

`threads = "on"` builds a shared-memory module on a nightly toolchain, so background work and game audio run on workers. Such a page must be served with `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` (`viso serve` sends them), which blocks cross-origin resources without CORP or CORS — that is why `auto` means off.
:::

## Package it

```bash
viso package web-gpu
```

writes the same bundle as `dist/web/site/` plus `<name>-<version>-web-gpu.zip`. See [Packaging](/guide/packaging).

## Next

- [Export a view as HTML or a SolidJS component](/guide/export)
- [`viso serve` options](/reference/cli#viso-serve)
- [`[web]` in Viso.toml](/reference/viso-toml#web)
