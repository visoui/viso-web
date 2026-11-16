---
title: "Hi, I'm VISO"
description: Introducing Viso — a Rust-native, GPU-first framework for building beautiful apps on every screen — and its first public preview.
date: 2026-11-16
author: The Viso Team
tag: Release
prev: false
next: false
---

# Hi, I'm VISO

<p style="color: var(--vp-c-text-3); margin-top: -8px">November 16, 2026 · The Viso Team</p>

Today we are opening up **Viso**: a Rust-native, GPU-first application framework for desktop,
mobile and the web. This is a preview — rough edges included — and we would love for you to
try it, break it and tell us what you think.

## Why another UI framework?

We wanted three things at once, without trading any of them away:

1. **Runtime performance that feels native** — a retained GPU renderer, flat data on the hot
   path, and updates that touch only what changed.
2. **Clear engineering boundaries** — a UI core that stays UI, with everything else in
   opt-in packages.
3. **A very small mental model** — one declarative language, one entry point, one CLI.

The whole public surface starts here:

```rust
use viso::prelude::*;

fn main() {
    viso::run::<App>();
}
```

## One small language

Views, state and styles are written in Viso's own declarative language, in `.vs` files:

```vs
export component Tally {
    @persist("tally.count")
    state count = 0
    state taps = 0

    view {
        Column {
            padding: 16dp
            gap: 8dp
            Text("{count} in all, {taps} this run")
            Button("Count") {
                min_width: 96dp; min_height: 32dp
                on click { count += 1; taps += 1 }
            }
        }
    }
}
```

The same language works inline in Rust through `ui!` and `component!`, and all three forms go
through the same type checking and the same compiler pipeline. In development, views are loaded
dynamically so that saving a file [hot-reloads](/guide/hot-reload) the running app with its state
intact; in release builds they are lowered to Rust ahead of time, so no interpreter ships with
your app.

## What's in the preview

- **The framework** — layout, text with real shaping for complex scripts and emoji, images,
  SVG, custom shaders, accessibility semantics, i18n with ICU plurals, persistence.
- **The `viso` CLI** — `new`, `run`, `check`, `fmt`, `test`, `snapshot`, `inspect`,
  `profile`, `build`, `package` and `export`, all with a JSON mode for tools.
- **Editor support** — a language server plus VSCode and Zed extensions.
- **Extras** — charts, a code editor, maps and a game engine with a 2D/3D game profile.
- **Platform plugins** — networking, camera, geolocation, BLE, push, secure storage, share,
  web views and more, each one Rust API over every platform.

On the web there are three targets: `web-gpu` runs the full renderer through WebAssembly and
WebGPU, `web-dom` lowers your views to real DOM elements for browser semantics, accessibility and
search engines, and `web-hybrid` mixes a DOM page with WebGPU islands.

macOS is the most complete platform today. The iOS Simulator, the Android emulator and the
browser run the demos, and Linux and Windows are catching up. See
[platform support](/reference/platform-support) for the honest details.

## Try it

The crates are not on crates.io yet, so for now you build the CLI from a checkout:

```bash
git clone https://github.com/visoui/viso
cargo install --path viso/tools/cli
viso new hello --framework viso
cd hello && viso run
```

Then open `src/app.vs`, change something, and save. 

Start with the [guide](/guide/what-is-viso), build the [todo app tutorial](/tutorials/todo), or
browse the [demos](/demos/).

## What's next

- Publishing the crates, so `viso new` works without a checkout.
- Hardening Linux and Windows to the level of macOS, and more devices.
- Lots of polish, driven by what you tell us.

Issues, ideas and pull requests are all welcome on
[GitHub](https://github.com/visoui/viso). Hi — nice to meet you.
