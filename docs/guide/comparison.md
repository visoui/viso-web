# Comparison

How Viso compares with three other Rust UI frameworks: [Makepad](https://github.com/makepad/makepad), [Rune](https://github.com/anomalyco/rune) and [Native Shell (NSH)](https://github.com/longbridge/nsh). The first half is measurements: the same scenes built in each framework and run on the same machine. The second half compares features.

Each framework was asked to do the same thing in the way its own users would write it, with the fastest public API it offers, not an API forced into a common style. All four are young and move fast, so treat these numbers as a snapshot of the versions listed below, not a final verdict.

## How it was measured

| | |
|---|---|
| Machine | Apple silicon Mac, macOS 27.2 |
| Display | external, 165 Hz, 1× scale |
| Build | release: opt-level 3, thin LTO, one codegen unit, symbols stripped, the system allocator |
| Runs | 3 runs per framework and scene, interleaved; tables show the minimum and the median |
| Versions | Viso `aee9b41b` (UI) and `60b62ba6` (rendering), Makepad `2b6b6b996`, Rune `f3713f11d`, NSH `9c7c67df3` |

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

| Scene | Viso | Makepad | Rune | NSH |
|---|---:|---:|---:|---:|
| `noop` | 0.69 / 0.70 | 0.13 / 0.14 | 0.12 / 0.12 | **0.06 / 0.06** |
| `counter` | 2.18 / 2.22 | 3.08 / 3.10 | 1.93 / 1.94 | **0.99 / 1.00** |
| `list` | 2.36 / 2.38 | 2.77 / 2.78 | 2.73 / 2.83 | **2.21 / 2.21** |
| `dash-one` | 2.53 / 2.55 | 6.40 / 6.43 | 3.60 / 3.61 | **0.84 / 0.87** |
| `dash-all` | **7.50 / 7.67** | 11.88 / 12.14 | 9.23 / 9.75 | 13.43 / 13.56 |

### UI thread CPU per update (ms, min / median) {#ui-thread-cpu-per-update}

| Scene | Viso | Makepad | Rune | NSH |
|---|---:|---:|---:|---:|
| `noop` | 0.50 / 0.51 | 0.08 / 0.08 | 0.11 / 0.11 | 0.06 / 0.06 |
| `counter` | 1.16 / 1.18 | 1.70 / 1.71 | 1.12 / 1.12 | 0.52 / 0.52 |
| `list` | 1.34 / 1.35 | 1.33 / 1.35 | 1.96 / 2.04 | 0.64 / 0.65 |
| `dash-one` | 1.51 / 1.52 | 5.03 / 5.08 | 2.83 / 2.84 | 0.43 / 0.44 |
| `dash-all` | 5.94 / 6.00 | 11.32 / 11.59 | 8.64 / 9.08 | 4.34 / 4.39 |

### Interval between updates and peak memory (median) {#interval-and-memory}

A 30 ms timer should fire every 30 ms; a longer interval means the framework delivered it late.

| Scene | Viso | Makepad | Rune | NSH |
|---|---:|---:|---:|---:|
| `noop` | 30.3 ms, 101 MiB | 31.8 ms, 166 MiB | 31.7 ms, 99 MiB | 31.8 ms, 106 MiB |
| `counter` | 30.3 ms, 102 MiB | 32.1 ms, 172 MiB | 30.5 ms, 100 MiB | 31.7 ms, 106 MiB |
| `list` | 30.3 ms, 103 MiB | 31.8 ms, 177 MiB | 30.4 ms, 104 MiB | 31.5 ms, 113 MiB |
| `dash-one` | 30.3 ms, 110 MiB | 31.8 ms, 187 MiB | 30.4 ms, 110 MiB | 30.9 ms, 122 MiB |
| `dash-all` | 30.3 ms, 123 MiB | 41.8 ms, 190 MiB | 30.4 ms, 111 MiB | 31.5 ms, 130 MiB |

## Rendering

What a frame costs when the whole scene changes every frame, paced by the display (165 Hz here). 600 frames are measured.

| Scene | What is drawn |
|---|---|
| `rects` | 20,000 rounded rectangles, each moving |
| `text` | 2,000 labels, every one a new string each frame |
| `paths` | 400 stars, filled and stroked, their shape changing each frame |
| `cubes` | 10,000 lit cubes in 3D, each turning |

### Frames per second

| Scene | Viso | Makepad | Rune | NSH |
|---|---:|---:|---:|---:|
| `rects` | 162.1 | 164.2 | 139.7 | 15.6 |
| `text` | 161.3 | 162.9 | 54.9 | 90.5 |
| `paths` | 161.8 | 164.2 | 162.1 | 164.0 |
| `cubes` | 161.8 | 164.2 | — | — |

### Process CPU per frame (ms, min / median) {#process-cpu-per-frame}

| Scene | Viso | Makepad | Rune | NSH |
|---|---:|---:|---:|---:|
| `rects` | **1.69 / 1.72** | 2.74 / 2.81 | 2.63 / 3.25 | 69.81 / 70.33 |
| `text` | **3.30 / 3.47** | 4.09 / 4.87 | 10.15 / 10.18 | 10.52 / 10.52 |
| `paths` | 2.91 / 2.92 | 3.19 / 3.39 | **2.25 / 2.72** | 3.36 / 3.37 |
| `cubes` | **1.32 / 1.65** | 2.00 / 2.40 | — | — |

### UI thread CPU per frame (ms, min / median) {#ui-thread-cpu-per-frame}

| Scene | Viso | Makepad | Rune | NSH |
|---|---:|---:|---:|---:|
| `rects` | 1.16 / 1.18 | 1.75 / 1.83 | 2.31 / 2.85 | 1.72 / 1.72 |
| `text` | 2.31 / 2.40 | 3.84 / 4.47 | 9.84 / 9.90 | 0.10 / 0.10 |
| `paths` | 2.38 / 2.38 | 2.23 / 2.43 | 1.74 / 2.16 | 0.18 / 0.18 |
| `cubes` | 0.77 / 1.02 | 0.96 / 1.15 | — | — |

### GPU time per frame (ms) {#gpu-time-per-frame}

Measured from a Metal System Trace.

| Scene | Viso | Makepad | Rune | NSH |
|---|---:|---:|---:|---:|
| `rects` | 1.34 | **1.03** | 2.87 | — |
| `text` | **0.38** | 1.03 | 1.57 | — |
| `paths` | **0.33** | 0.66 | 1.92 | — |
| `cubes` | **0.98** | 0.99 | — | — |

### Launch to first frame (ms, min / median) {#launch-to-first-frame}

From the process starting to its first frame being built.

| Scene | Viso | Makepad | Rune | NSH |
|---|---:|---:|---:|---:|
| `rects` | **113** / 138 | 675 / 726 | 123 / **127** | 301 / 335 |
| `text` | 128 / 139 | 660 / 667 | **120 / 128** | 202 / 214 |
| `paths` | 141 / 144 | 680 / 685 | **130 / 131** | 220 / 222 |
| `cubes` | **139 / 143** | 669 / 686 | — | — |

### Peak memory (MiB, median) {#peak-memory}

| Scene | Viso | Makepad | Rune | NSH |
|---|---:|---:|---:|---:|
| `rects` | **107** | 179 | 127 | 555 |
| `text` | 151 | 190 | 132 | **122** |
| `paths` | 113 | 179 | **105** | 125 |
| `cubes` | **108** | 180 | — | — |

## Binary size

The same release settings, stripped.

| Binary | Viso | Makepad | Rune | NSH |
|---|---:|---:|---:|---:|
| UI bench app | **13.3 MiB** | 27.0 MiB | 24.1 MiB | 20.0 MiB |
| Render bench app | **12.3 MiB** | 27.0 MiB | 24.1 MiB | 20.0 MiB |

## Reading the numbers

- **Small UI updates.** NSH is cheapest when one label changes: its views are the platform's own, and AppKit redraws only that label. Viso and Rune come next, and Makepad, which re-renders the dashboard header through its draw lists, costs the most in `dash-one`.
- **Bulk UI updates.** When all 600 cells change at once (`dash-all`), Viso costs the least process CPU: 7.7 ms against 9.8 for Rune, 12.1 for Makepad and 13.6 for NSH, whose 600 native text views are redrawn on the main thread. Makepad cannot keep up with the 30 ms timer there and updates every 42 ms.
- **An update that changes nothing.** Viso runs every task continuation inside a frame, so a timer that changes no state (`noop`) still costs one frame. That frame draws nothing, but waking the display link and the run loop costs about 0.5 ms. The others skip the frame when nothing changed. This is Viso's weakest number here.
- **Timers.** Viso delivers a 30 ms timer every 30.3 ms; the others take 30.4–32 ms.
- **Rendering CPU.** Viso costs the least process CPU in `rects`, `text` and `cubes`; Rune costs the least in `paths`. Rune's `text` updates 2,000 live labels and falls to 55 fps.
- **GPU time.** Viso's GPU time is lowest in `text`, `paths` and `cubes`. Makepad's is lowest in `rects`, where Viso's partial redraw cannot help because every rectangle moves.
- **NSH draws on the CPU.** Its canvas is recorded on the engine thread and replayed through CoreGraphics on other threads, so its UI-thread column is low but its process CPU is high: 20,000 rectangles run at 15.6 fps and take 555 MiB. It does no GPU work of its own to trace. Its `text` scene draws the labels on one canvas; 2,000 native text views ran at about 36 fps.
- **Not quite the same pictures.** Rune strokes paths with round joins (a capsule per segment); the others use miter joins. Rune and NSH have no 3D API, so they have no `cubes`.
- **Startup.** Viso and Rune show their first frame in about 0.13 s, NSH in 0.2–0.3 s and Makepad in about 0.7 s.

The bench apps and scripts are not part of Viso's repository; the numbers above are their raw output.

## Features

Gathered from each framework's own repository and documentation at the versions above. "—" means not built in.

| | Viso | Makepad | Rune | NSH |
|---|---|---|---|---|
| Platforms | macOS, Windows, Linux, iOS, Android, web, embedded Linux | macOS, Windows, Linux, iOS, tvOS, Android, web, Meta Quest | macOS, Windows, Linux, iOS, Android, web (experimental) | macOS, Windows, Linux, iOS, Android, web, terminal |
| How it draws | Its own GPU renderer, one native backend per target: Metal, Direct3D 12, Vulkan, WebGPU; OpenGL ES 3 and a CPU raster where those are missing | Its own GPU renderer: Metal, Direct3D 11, Vulkan or OpenGL, WebGL | Its own GPU renderer: native Metal on macOS, wgpu elsewhere | The platform's native views: AppKit, UIKit, Android views, Win32 and Direct2D, GTK 4, HTML |
| In the browser | The renderer on WebGPU, the view as DOM elements, or a DOM page with a GPU-drawn island | WebGL | WebGPU or WebGL 2 | A WebAssembly runtime over HTML and CSS |
| Writing UI | The `.vs` language, typed and compiled, AOT to Rust in release; or Rust builders | Splash, a dynamic script inside `script_mod!`, evaluated at run time | Rust builders; optional Luau scripts | Rust, or TSX on QuickJS |
| Updates | Compiled bindings on a retained tree: a change re-measures and repaints only what reads it | Imperative: a handler looks a widget up and sets it | The view function runs again and its result is diffed; live values skip the rebuild | Signals: a write re-runs the bindings that read it |
| Layout | Its own: rows, columns, flex, wrap, grid, stack, absolute | Its own single-pass flow: right, down, overlay; fill and fit sizes | Taffy: flexbox, grid, block | Taffy |
| Text | Its own runtime: rustybuzz shaping, BiDi, ICU line breaking, glyph atlas | rustybuzz shaping, glyphs drawn from their curves on the GPU | parley, swash, ICU4X | The platform's: CoreText, DirectWrite, Pango, StaticLayout |
| Accessibility | Every platform's API and the web's DOM; roles and labels checked by the compiler | Its own tree, bridged to macOS, iOS, Windows, Linux, Android and the web | AccessKit; a DOM mirror on the web | The native views' own |
| IME | Every platform | macOS, Windows, Wayland, iOS, Android | Through winit | Native |
| Hot reload | `.vs` edits compiled and checked on your machine, then applied in place, state kept; an edit that fails never reaches the app | Splash edits re-applied in place; Rust edits hot-patched through a JIT | Rust hot-patching | TSX hot updates; a Rust change restarts the app |
| Custom shaders | Written in `.vs`, compiled at build time to MSL, HLSL, SPIR-V or WGSL | Written in Splash, compiled to Metal, HLSL, GLSL, SPIR-V or WGSL | WGSL effect fills; a raw wgpu hook | One WGSL fragment function |
| 3D and games | An official game runtime: deterministic fixed-tick systems, 3D scenes, physics, audio, networking, replays | A 3D renderer with PBR, glTF and Gaussian splats; Box3D and Rapier physics | — (a raw wgpu hook) | — (app-written wgpu views) |
| Widgets | About 50 standard ones; charts, a code editor, maps, PDF and a web view as extensions | A large set: dock, data grid, charts, markdown, PDF, maps, video, a web view | About 40 in rune-kit, plus markdown, diff and Mermaid | An unstyled base set, plus editors, a data table and a terminal |
| Testing | A headless backend: input tapes, layout and semantics dumps, image goldens | Playwright-style locators over a remote socket | A headless runtime with snapshots and scripts | Headless traces |
| Tooling | One `viso` CLI: new, check, fmt, run, test, inspect, profile, package, export; JSON output; a language server | `cargo makepad`: build and run per platform | `rune new`, `dev`, `check`, `doctor` | `nsh` init, run, build, package, publish, sign |
| Packaging | `.app`, `.dmg`, `.msix`, `.zip`, `.tar.gz`, `.ipa`, `.apk`, `.aab`, web | iOS and tvOS, Android APK, wasm, macOS bundles | A macOS `.app` script | Per platform, through `nsh package` |
| License | MIT or Apache-2.0 | MIT | MIT | Apache-2.0 |

Each has something the others do not. Makepad ships the most widgets and apps, in-house AI model inference and live AI editing of a running app. Rune's text and layout sit on widely used crates (parley, Taffy) and it publishes very low frame costs for ordinary UI. NSH uses the platform's own controls, so its apps look and behave exactly like native ones, and it can load signed TSX modules at run time. Viso's edge is the combination: a typed, compiled UI language with transactional hot reload, the same app on every target including the browser and embedded boards, and games in the same language.
