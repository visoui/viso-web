# Comparison

How Viso compares with three other Rust UI frameworks: [Makepad](https://github.com/makepad/makepad), [Rune](https://github.com/anomalyco/rune) and [Native Shell (NSH)](https://github.com/longbridge/nsh). The first half is measurements: the same scenes built in each framework and run on the same machine. The second half compares features.

Each framework was asked to do the same thing in the way its own users would write it, with the fastest public API it offers, not an API forced into a common style. All four are young and move fast, so treat these numbers as a snapshot of the versions listed below, not a final verdict.

## How it was measured

| | |
|---|---|
| Machine | Apple silicon Mac, macOS 27.2 |
| Display | 165 Hz, 2560x1600, 1× scale |
| Build | release: opt-level 3, thin LTO, one codegen unit, symbols stripped, the system allocator |
| Runs | 3 runs per framework and scene, interleaved; tables show the minimum and the median |
| Versions | Viso `aee9b41b` (UI) and `b95b1751` (rendering), Makepad `2b6b6b996`, Rune `f3713f11d`, NSH `9c7c67df3` |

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
| `rects` | 163.7 | 164.5 | 160.3 | 16.4 |
| `text` | 164.0 | 164.8 | 81.9 | 88.5 |
| `paths` | 163.4 | 164.5 | 158.2 | 164.5 |
| `cubes` | 163.7 | 164.0 | — | — |

### Process CPU per frame (ms, min / median) {#process-cpu-per-frame}

| Scene | Viso | Makepad | Rune | NSH |
|---|---:|---:|---:|---:|
| `rects` | **1.67 / 1.71** | 2.34 / 2.37 | 2.44 / 2.45 | 66.89 / 66.92 |
| `text` | **3.14 / 3.15** | 4.10 / 4.15 | 9.72 / 9.80 | 10.51 / 10.55 |
| `paths` | 2.77 / 2.78 | 3.11 / 3.15 | **2.56 / 2.65** | 2.81 / 3.22 |
| `cubes` | **1.34 / 1.37** | 1.97 / 1.97 | — | — |

### UI thread CPU per frame (ms, min / median) {#ui-thread-cpu-per-frame}

| Scene | Viso | Makepad | Rune | NSH |
|---|---:|---:|---:|---:|
| `rects` | 1.24 / 1.27 | 1.58 / 1.59 | 2.19 / 2.20 | 1.41 / 1.47 |
| `text` | 2.16 / 2.21 | 3.85 / 3.89 | 9.48 / 9.56 | 0.10 / 0.10 |
| `paths` | 2.35 / 2.36 | 2.28 / 2.31 | 2.10 / 2.17 | 0.13 / 0.14 |
| `cubes` | 0.86 / 0.87 | 0.97 / 0.97 | — | — |

### GPU time per frame (ms) {#gpu-time-per-frame}

Measured from a Metal System Trace.

| Scene | Viso | Makepad | Rune | NSH |
|---|---:|---:|---:|---:|
| `rects` | 0.97 | **0.96** | 2.52 | — |
| `text` | **0.33** | 1.00 | 1.53 | — |
| `paths` | **0.30** | 0.52 | 1.78 | — |
| `cubes` | **0.75** | 0.92 | — | — |

### Launch to first frame (ms, min / median) {#launch-to-first-frame}

From the process starting to its first frame being built.

| Scene | Viso | Makepad | Rune | NSH |
|---|---:|---:|---:|---:|
| `rects` | 129 / 129 | 653 / 655 | **108 / 115** | 296 / 302 |
| `text` | 129 / 136 | 655 / 661 | **112 / 113** | 208 / 214 |
| `paths` | 126 / 128 | 654 / 658 | **109 / 109** | 190 / 209 |
| `cubes` | **124 / 133** | 658 / 659 | — | — |

### Peak memory (MiB, median) {#peak-memory}

| Scene | Viso | Makepad | Rune | NSH |
|---|---:|---:|---:|---:|
| `rects` | **107** | 179 | 121 | 548 |
| `text` | 150 | 190 | 131 | **116** |
| `paths` | 113 | 179 | **105** | 127 |
| `cubes` | **107** | 180 | — | — |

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
- **Rendering CPU.** Viso costs the least process CPU in `rects`, `text` and `cubes`; Rune costs the least in `paths`. Rune's `text` updates 2,000 live labels and falls to about 80 fps.
- **GPU time.** Viso's GPU time is lowest in `text`, `paths` and `cubes`, and level with Makepad's in `rects`, where every rectangle moves and partial redraw cannot help. There the 20,000 small rectangles lie about three deep: Viso draws a run of large opaque quads as opaque cores under blended edges, so the GPU shades only the top core of a pixel, but quads this small have cores too small to pay for the extra pass, and it draws them in one.
- **NSH draws on the CPU.** Its canvas is recorded on the engine thread and replayed through CoreGraphics on other threads, so its UI-thread column is low but its process CPU is high: 20,000 rectangles run at 16.4 fps and take 548 MiB. It does no GPU work of its own to trace. Its `text` scene draws the labels on one canvas; 2,000 native text views ran at about 36 fps.
- **Not quite the same pictures.** Rune strokes paths with round joins (a capsule per segment); the others use miter joins. Rune and NSH have no 3D API, so they have no `cubes`.
- **Startup.** Rune shows its first frame in about 0.11 s, Viso in 0.13 s, NSH in 0.2–0.3 s and Makepad in about 0.66 s.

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
