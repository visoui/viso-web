# Comparison

How Viso compares with four other Rust UI frameworks: [Makepad](https://github.com/makepad/makepad), [Rune](https://github.com/anomalyco/rune), [Native Shell (NSH)](https://github.com/longbridge/nsh) and [GPUI](https://github.com/zed-industries/gpui), the framework Zed is built on. The first part is measurements: the same scenes built in each framework and run on the same machine. Then come features, and the ecosystem around each.

Each framework was asked to do the same thing in the way its own users would write it, with the fastest public API it offers, not an API forced into a common style. All five are young and move fast, so treat these numbers as a snapshot of the versions listed below, not a final verdict.

## How it was measured

| | |
|---|---|
| Machine | Apple silicon Mac, macOS 27.2 |
| Display | 165 Hz, 2560x1600, 1× scale |
| Build | release: opt-level 3, thin LTO, one codegen unit, symbols stripped, the system allocator |
| Runs | 3 runs per framework and scene, interleaved; tables show the minimum and the median |
| Versions | Viso `1e1ea608`, Makepad `15cf31c3a`, Rune `657207501`, NSH `91e788570`, GPUI `a923622d` |

Each app calls the same small harness once per update or frame, on the thread that builds the UI. It reads the process's and the thread's CPU time, wall time and peak memory, then prints one line. Process CPU counts every thread the framework runs: rendering, compositing and text included. The window stays frontmost and the machine otherwise idle.

## UI updates

What one state change costs, the frame it causes included. Every 30 ms a timer fires and changes something; after 120 warm-up updates, 600 are measured.

| Scene | What changes every 30 ms |
|---|---|
| `noop` | nothing: the timer fires and changes no state |
| `counter` | one label's text |
| `list` | a 10,000-row virtual list scrolls down one row |
| `dash-one` | a grid of 600 cells; only the header's text |
| `dash-all` | the same grid; every cell's text and the header's |

### Process CPU per update (ms, min / median) {#process-cpu-per-update}

| Scene | Viso | Makepad | Rune | NSH | GPUI |
|---|---:|---:|---:|---:|---:|
| `noop` | 0.51 / 0.52 | 0.13 / 0.13 | 0.15 / 0.16 | **0.06 / 0.07** | 0.11 / 0.11 |
| `counter` | 1.96 / 1.98 | 3.03 / 3.05 | 2.72 / 2.74 | **1.00 / 1.00** | 1.90 / 1.91 |
| `list` | 2.19 / 2.23 | 2.80 / 2.86 | 3.09 / 3.09 | **1.82 / 1.83** | 1.92 / 1.93 |
| `dash-one` | 2.17 / 2.20 | 6.72 / 6.76 | 3.75 / 3.77 | **0.90 / 0.91** | 3.14 / 3.16 |
| `dash-all` | **7.29 / 7.30** | 12.78 / 12.79 | 11.14 / 11.39 | 9.66 / 9.70 | 8.57 / 8.69 |

### UI thread CPU per update (ms, min / median) {#ui-thread-cpu-per-update}

| Scene | Viso | Makepad | Rune | NSH | GPUI |
|---|---:|---:|---:|---:|---:|
| `noop` | 0.39 / 0.40 | 0.07 / 0.07 | 0.15 / 0.15 | 0.06 / 0.06 | 0.05 / 0.05 |
| `counter` | 0.97 / 0.97 | 1.70 / 1.71 | 1.82 / 1.83 | 0.51 / 0.52 | 0.85 / 0.85 |
| `list` | 1.20 / 1.21 | 1.38 / 1.42 | 2.32 / 2.32 | 0.72 / 0.73 | 0.87 / 0.87 |
| `dash-one` | 1.13 / 1.14 | 5.42 / 5.45 | 2.95 / 2.96 | 0.44 / 0.45 | 2.07 / 2.09 |
| `dash-all` | 5.76 / 5.79 | 12.27 / 12.31 | 10.50 / 10.73 | 2.60 / 2.63 | 7.75 / 7.87 |

### Interval between updates and peak memory (median) {#interval-and-memory}

A 30 ms timer should fire every 30 ms; a longer interval means the framework delivered it late.

| Scene | Viso | Makepad | Rune | NSH | GPUI |
|---|---:|---:|---:|---:|---:|
| `noop` | 30.3 ms，92 MiB | 31.9 ms，151 MiB | 31.9 ms，88 MiB | 31.9 ms，91 MiB | 31.9 ms，89 MiB |
| `counter` | 30.3 ms，92 MiB | 32.2 ms，156 MiB | 31.8 ms，88 MiB | 31.9 ms，94 MiB | 31.7 ms，89 MiB |
| `list` | 30.3 ms，93 MiB | 32.0 ms，161 MiB | 31.7 ms，91 MiB | 31.9 ms，101 MiB | 31.7 ms，89 MiB |
| `dash-one` | 30.3 ms，98 MiB | 32.6 ms，172 MiB | 31.7 ms，94 MiB | 31.9 ms，109 MiB | 31.7 ms，99 MiB |
| `dash-all` | 30.3 ms，110 MiB | 42.6 ms，179 MiB | 33.3 ms，95 MiB | 32.1 ms，165 MiB | 31.7 ms，99 MiB |

## Rendering

What a frame costs when the whole scene changes every frame, paced by the display (165 Hz here). 600 frames are measured.

| Scene | What is drawn |
|---|---|
| `rects` | 20,000 rounded rectangles, each moving |
| `text` | 2,000 labels, every one a new string each frame |
| `paths` | 400 stars, filled and stroked, their shape changing each frame |
| `cubes` | 10,000 lit cubes in 3D, each turning |

### Frames per second

| Scene | Viso | Makepad | Rune | NSH | GPUI |
|---|---:|---:|---:|---:|---:|
| `rects` | 163.9 | 164.5 | 160.3 | 16.4 | 164.1
| `text` | 164.0 | 164.8 | 81.9 | 88.5 | 163.9
| `paths` | 164.4 | 164.5 | 158.2 | 164.5 | 164.3
| `cubes` | 163.7 | 164.0 | — | — | - |
### Process CPU per frame (ms, min / median) {#process-cpu-per-frame}

| Scene | Viso | Makepad | Rune | NSH | GPUI |
|---|---:|---:|---:|---:|---:|
| `rects` | **3.00 / 3.01** | 3.73 / 3.93 | 5.49 / 5.54 | 60.18 / 60.23 | 6.28 / 6.29 |
| `text` | **5.36 / 5.37** | 6.55 / 6.55 | 7.37 / 7.38 | 9.35 / 9.38 | 9.23 / 9.26 |
| `paths` | 4.40 / 4.45 | 5.45 / 5.49 | **4.32 / 4.37** | 5.75 / 5.77 | 5.24 / 5.30 |
| `cubes` | **2.31 / 2.33** | 3.12 / 3.20 | — | — | — |

### UI thread CPU per frame (ms, min / median) {#ui-thread-cpu-per-frame}

| Scene | Viso | Makepad | Rune | NSH | GPUI |
|---|---:|---:|---:|---:|---:|
| `rects` | 2.20 / 2.22 | 2.40 / 2.64 | 5.19 / 5.23 | 1.07 / 1.09 | 5.96 / 5.97 |
| `text` | 3.82 / 3.85 | 6.21 / 6.22 | 7.10 / 7.11 | 0.12 / 0.12 | 9.00 / 9.04 |
| `paths` | 3.77 / 3.83 | 4.14 / 4.16 | 3.62 / 3.67 | 0.28 / 0.29 | 4.92 / 4.97 |
| `cubes` | 1.41 / 1.41 | 1.46 / 1.51 | — | — | — |

### GPU time per frame (ms) {#gpu-time-per-frame}

Measured from a Metal System Trace.

| Scene | Viso | Makepad | Rune | NSH | GPUI |
|---|---:|---:|---:|---:|---:|
| `rects` | **2.44** | 2.60 | 5.56 | — | 4.78 |
| `text` | **0.85** | 6.20 | 0.96 | — | 0.97 |
| `paths` | **1.09** | 1.93 | 6.19 | — | 4.75 |
| `cubes` | **1.58**| 2.05 | — | — | — |

### Launch to first frame (ms, min / median) {#launch-to-first-frame}

From the process starting to its first frame being built.

| Scene | Viso | Makepad | Rune | NSH | GPUI |
|---|---:|---:|---:|---:|---:|
| `rects` | 132 / 133 | 662 / 662 | **104 / 106** | 268 / 283 | 128 / 134 |
| `text` | 136 / 138 | 667 / 668 | **80 / 103** | 185 / 202 | 128 / 129 |
| `paths` | 137 / 145 | 660 / 661 | **80 / 108** | 195 / 195 | 117 / 126 |
| `cubes` | **129 / 139** | 657 / 658 | — | — | — |

### Peak memory (MiB, median) {#peak-memory}

| Scene | Viso | Makepad | Rune | NSH | GPUI |
|---|---:|---:|---:|---:|---:|
| `rects` | **94** | 164 | 99 | 221 | 118 |
| `text` | 139 | 175 | 113 | 111 | **93** |
| `paths` | 100 | 161 | **89** | 185 | 97 |
| `cubes` | **97** | 164 | — | — | — |

## Binary size

The same release settings, stripped.

| Binary | Viso | Makepad | Rune | NSH | GPUI |
|---|---:|---:|---:|---:|---:|
| UI bench app | 11.1 MiB | 27.2 MiB | 32.2 MiB | 18.4 MiB | **5.8 MiB** |
| Render bench app | 12.1 MiB | 27.2 MiB | 32.1 MiB | 18.4 MiB | **5.7 MiB** |

## Reading the numbers

- **Small UI updates.** NSH is cheapest when one label changes: its views are the platform's own, and AppKit redraws only that label. GPUI and Viso come next, about 1.9–2.2 ms in `counter` and `list`. In `dash-one` Viso redraws only the header (2.2 ms); GPUI rebuilds its element tree from the root every frame, and even with the grid as a cached view its frame costs 3.1 ms. Makepad, which re-renders the header through its draw lists, costs the most there.
- **Bulk UI updates.** When all 600 cells change at once (`dash-all`), Viso costs the least process CPU: 7.3 ms, against 8.7 for GPUI, 9.7 for NSH, 11.4 for Rune and 12.8 for Makepad. Makepad cannot keep up with the 30 ms timer there and updates every 43 ms.
- **An update that changes nothing.** Viso runs every task continuation inside a frame, so a timer that changes no state (`noop`) still costs one frame. That frame draws nothing, but waking the display link and the run loop costs about 0.4 ms. The others skip the frame when nothing changed. This is Viso's weakest number here.
- **Timers.** Viso delivers a 30 ms timer every 30.3 ms; the others take 30.4–32 ms.
- **Rendering CPU.** Viso costs the least process CPU in `rects`, `text` and `cubes`; Rune costs the least in `paths`. Rune's `text` updates 2,000 live labels and falls to about 80 fps.
- **GPU time.** Viso's GPU time is lowest in `rects`, `text` and `paths`; Makepad's is lowest in `cubes`. Rune and GPUI spend 4.7–6.2 ms of GPU time on the 400 stars, Makepad 6.2 ms on the 2,000 labels (it draws glyphs from their curves on the GPU).
- **NSH draws on the CPU.** Its canvas is recorded on the engine thread and replayed through CoreGraphics on other threads, so its UI-thread column is low but its process CPU is high: 20,000 rectangles run at 18.8 fps and take 221 MiB. It does no GPU work of its own to trace.
- **Not quite the same pictures.** Rune strokes paths with round joins (a capsule per segment); the others use miter joins. Rune, NSH and GPUI have no 3D API, so they have no `cubes`.
- **Startup and size.** Rune shows its first frame in about 0.1 s, GPUI and Viso in about 0.13 s, NSH in 0.2–0.3 s and Makepad in about 0.66 s. GPUI builds the smallest binaries, 5.8 MiB; Viso's are about twice that, Rune's the largest at 32 MiB.

The bench apps and scripts are not part of Viso's repository; the numbers above are their raw output.

## Features

Gathered from each framework's own repository and documentation at the versions above. "—" means not built in.

| | Viso | Makepad | Rune | NSH | GPUI |
|---|---|---|---|---|---|
| Platforms | macOS, Windows, Linux, iOS, Android, web, embedded Linux | macOS, Windows, Linux, iOS, tvOS, Android, web, Meta Quest | macOS, Windows, Linux, iOS, Android, web | macOS, Windows, Linux, iOS, Android, web, terminal, inside GPUI apps | macOS, Windows, Linux, FreeBSD, web; iOS experimental |
| How it draws | Its own GPU renderer, one native backend per target: Metal, Direct3D 12, Vulkan, WebGPU; OpenGL ES 3 and a CPU raster where those are missing | Its own GPU renderer: Metal, Direct3D 11, Vulkan or OpenGL, WebGL | Its own GPU renderer with its own backends: Metal, Direct3D 12, Vulkan, WebGPU; a CPU renderer as fallback | The platform's native views: AppKit, UIKit, Android views, Win32 and Direct2D, GTK 4, HTML; GPUI; a terminal's character cells | Its own GPU renderer: Metal, Direct3D 11, wgpu (Vulkan or OpenGL) |
| In the browser | The renderer on WebGPU, the view as DOM elements, or a DOM page with a GPU-drawn island | WebGL | WebGPU, falling back to its CPU renderer | A WebAssembly runtime over HTML and CSS | WebAssembly on WebGPU or WebGL 2 |
| Writing UI | The `.vs` language, typed and compiled, AOT to Rust in release; or Rust builders | Splash, a dynamic script inside `script_mod!`, evaluated at run time | Rust builders; optional sandboxed JS/TS scripts | Rust, or TSX on QuickJS | Rust: views and components styled with Tailwind-like methods |
| Updates | Compiled bindings on a retained tree: a change re-measures and repaints only what reads it | Imperative: a handler looks a widget up and sets it | The view function runs again and its result is diffed; live values skip the rebuild | Signals: a write re-runs the bindings that read it | `cx.notify()` re-renders the view; the element tree is rebuilt each frame, cached views reused until notified |
| Layout | Its own: rows, columns, flex, wrap, grid, stack, absolute | Its own single-pass flow: right (with wrap), down, overlay; fill and fit sizes | Its own: flexbox, grid, block | Taffy: flexbox, grid, block | Taffy: flexbox, grid, block |
| Text | Its own runtime: rustybuzz shaping, BiDi, ICU line breaking, glyph atlas | rustybuzz shaping, glyphs drawn from their curves on the GPU | Its own shaping and line breaking, Knuth–Plass justification | The platform's: CoreText, DirectWrite, Pango, StaticLayout | CoreText on Apple, DirectWrite on Windows, cosmic-text elsewhere |
| Accessibility | Every platform's API and the web's DOM; roles and labels checked by the compiler | Its own tree, bridged to macOS, iOS, Windows, Linux, Android and the web | Its own tree, bridged to macOS, iOS, Windows, Linux and Android; a DOM mirror on the web | The native views' own | AccessKit on macOS, Windows and Linux |
| IME | Every platform | Every platform | Every platform | Native | macOS, Windows, Wayland, X11, iOS, web |
| Hot reload | `.vs` edits compiled and checked on your machine, then applied in place, state kept; an edit that fails never reaches the app | Splash edits re-applied in place; Rust edits hot-patched through a JIT | Rust function bodies hot-patched; otherwise watch and restart | TSX hot updates; a Rust change restarts the app | Rust hot-patching through `dx serve --hot-patch` |
| Custom shaders | Written in `.vs`, compiled at build time to MSL, HLSL, SPIR-V or WGSL | Written in Splash, compiled to Metal, HLSL, GLSL, SPIR-V or WGSL | WGSL in effect and compositor slots, translated to MSL, HLSL or SPIR-V | One WGSL fragment function | — |
| 3D and games | An official game runtime: deterministic fixed-tick systems, 3D scenes, physics, audio, networking, replays | A 3D renderer with PBR, glTF and Gaussian splats; Box3D and Rapier physics | — (a compositor GPU hook) | — (app-written wgpu views) | — |
| Widgets | About 50 standard ones; charts, a code editor, maps, PDF and a web view as extensions | A large set: dock, data grid, charts, markdown, PDF, maps, video, a web view | rune-kit: controls, forms, overlays, app shell, tree, table, charts; plus markdown, diff and Mermaid | About 65 elements: unstyled base controls, code and rich-text editors, data table, plot, dock, terminal, web view | Elements only (div, text, image, SVG, canvas, lists, native views); widget sets come from third parties |
| Testing | A headless backend: input tapes, layout and semantics dumps, image goldens | Playwright-style locators over a remote socket | A headless runtime with snapshots and scripts | Headless user steps in Rust or TS; traces | Test contexts with simulated input, a headless renderer, an image catalog per platform |
| Tooling | One `viso` CLI: new, check, fmt, run, test, inspect, profile, package, export; JSON output; a language server | `cargo makepad` builds, runs and bundles per platform; `makepad run`, `check`, `inspect` | `rune new`, `dev`, `check`, `doctor`, `bundle`; plug-in subcommands | `nsh` init, run, dev, check, test, build, package, publish, sign | — (cargo; `dx` for hot patching) |
| Packaging | `.app`, `.dmg`, `.msix`, `.zip`, `.tar.gz`, `.ipa`, `.apk`, `.aab`, web | iOS and tvOS, Android APK and AAB, wasm, a signed macOS `.app` | `.app`, `.dmg`, `.zip`, `.msix`, `.tar.gz`, `.deb`, `.AppImage`, signed and notarized; Android APK | `.ipa`, `.apk`, `.aab`, `.app`, `.tar.gz`, `.zip`, `setup.exe`, a static web site | — |
| License | MIT or Apache-2.0 | MIT | MIT | Apache-2.0 | Apache-2.0 |

## Ecosystem

What surrounds each framework, from its repositories, sites and package registries, checked on December 22, 2026. Stars and downloads change daily; read them as orders of magnitude.

| | Viso | Makepad | Rune | NSH | GPUI |
|---|---|---|---|---|---|
| Public since | 2026 | 2019 | 2026 | 2026 | 2021, inside Zed; its own repository since 2022 |
| GitHub stars | 12 | 7.7k | 13.6k | 5.4k | 8.3k (Zed: 97k) |
| How you get it | crates.io: `viso` 0.3, the `viso` CLI, every extra and plugin a crate | crates.io: `makepad-widgets` 1.0; the build tool from the repository | a pinned git revision; development snapshots on crates.io | crates.io 0.10, matching the CLI; the CLI from Homebrew, Scoop, mise or a script | crates.io: `gpui` and `gpui_platform` 0.3, about 950k downloads |
| Documentation | viso.im, in English and Chinese; API docs on docs.rs | the repository's README and guides | the repository's READMEs, a live component gallery | nsh.dev, in English and Chinese, with `llms.txt` | gpui.rs, docs.rs, talks |
| Community | GitHub | Discord | GitHub issues (pull requests not accepted) | Discord, X | the Zed Discord's `#gpui`, GitHub Discussions |
| Apps in production | none yet; full example apps and demos in the repository | about 40 apps in the repository: a code editor, mail, PDF, a window manager… | OpenCode's coding-agent app | Longbridge's mobile apps | Zed, Delta, Longbridge Pro |
| Component libraries | official extras: charts, code and rich-text editors, maps, PDF, a terminal, a web view, games, XR | in the repository | rune-kit | `nsh/base`, `nsh-extra` | GPUI Kit (Longbridge's, 23.7k stars) and the projects in Awesome GPUI |
| Native services | about 40 plugin crates: HTTP, SQLite, camera, Bluetooth, push, WebRTC, LiveKit, in-app purchase, a terminal, an updater… | built in: AI model backends, maps, voice | CLI plug-ins | Rust modules added with `nsh add`; signed extension packages with over-the-air updates | any Rust crate; native views embedded in a window |
| Editor support | a language server; VS Code and Zed extensions (built from source for now) | its own code editor | rust-analyzer | generated TypeScript declarations | rust-analyzer |
| Working with AI agents | JSON output from every CLI command; headless inspect and image tests | live AI editing of a running app; an MCP server | headless snapshots, tree dumps and scripted input | agent skills, an MCP server, `llms.txt` | every docs page also served as Markdown |

GPUI has the deepest ecosystem of the five: a widely used editor ships on it, its main third-party widget kit has more stars than any framework here, and its crates have close to a million downloads. Makepad has had the longest time to grow and ships the most in its own repository. NSH, Rune and Viso are all from 2026; Viso's community is the smallest, and its answer so far is to ship what an app needs in the box: one CLI, official extras and plugin crates for the native services.

Each has something the others do not. Makepad ships the most widgets and apps, in-house AI model inference and live AI editing of a running app. Rune owns its whole stack, from GPU backends to text and layout, and starts fastest. NSH uses the platform's own controls, so its apps look and behave exactly like native ones, and it can load signed TSX modules at run time. GPUI is proven in a large production editor, builds the smallest binaries and has the widest third-party ecosystem. Viso's edge is the combination: a typed, compiled UI language with transactional hot reload, the same app on every target including the browser and embedded boards, and games in the same language.
