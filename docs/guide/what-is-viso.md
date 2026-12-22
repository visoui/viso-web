# What is Viso?

Viso is a Rust-native, GPU-first framework for building apps that run on the desktop, on phones, in the browser and on embedded boards — from one codebase. This page explains what that means, who Viso is for, and what writing a Viso app feels like.

## In one paragraph

You describe your UI declaratively in the **Viso language** (`.vs` files, or small inline `ui!` / `component!` blocks in Rust), and write the rest of your app in ordinary Rust. During development, `viso run` keeps your app running and **hot reloads** every `.vs` edit in place, keeping its state. For release, the same sources are compiled ahead of time into plain Rust: no interpreter, no source parsing at startup, no dev hooks left behind. Underneath, a retained UI tree, precise invalidation and a batching GPU renderer keep frames cheap.

## A taste of Viso

This is the app `viso new` creates — a view in `.vs` and three lines of Rust to mount it:

::: code-group

```vs [src/app.vs]
import viso::i18n::tr

export component App {
    state clicks = 0

    view {
        Column {
            width: fill
            height: fill
            align: center
            justify: center
            gap: 20dp
            background: theme.colors.background
            Text(tr("app.clicks", count: clicks)) {
                font_size: 28sp
                color: theme.colors.foreground
            }
            Button(tr("app.click")) {
                styles: [Primary]
                on click { clicks += 1 }
            }
        }
    }
}

// The main action: filled with the theme's primary color.
style Primary for Button {
    background: theme.colors.primary
    color: theme.colors.on_primary
    corner_radius: 10dp
    padding: { start: 20dp, end: 20dp, top: 10dp, bottom: 10dp }
    font_weight: semibold

    when hover {
        background: theme.colors.primary_hover
    }
    when pressed {
        background: theme.colors.primary_hover
    }
}
```

```rust [src/app.rs]
use viso::prelude::*;

pub struct App;

impl Application for App {
    fn new(cx: &mut AppCx) -> Self {
        cx.use_packaged_fonts(viso::packaged_fonts!());
        App
    }

    fn build(&mut self, cx: &mut BuildCx<'_>) {
        viso::view!("app.vs")(cx);
    }
}
```

```rust [src/main.rs]
mod app;

use app::App;

fn main() {
    viso::run::<App>();
}
```

:::

`state clicks = 0` is reactive: when the button's handler changes it, only the text bound to it is re-measured and repainted. There is no `redraw()` to call and no tree to diff.

## Three ways to write a view

The Viso language has three entry points. They are not three languages — all three go through the same compiler, the same type checking and the same runtime.

::: code-group

```rust [view! — a .vs file]
// The page lives in src/home.vs and hot reloads on its own.
fn build(&mut self, cx: &mut BuildCx<'_>) {
    viso::view!("home.vs")(cx);
}
```

```rust [ui! — an inline fragment]
// A small, stateless piece of UI right in Rust.
fn build(&mut self, cx: &mut BuildCx<'_>) {
    ui! { Column { Text("Hello") } }(cx);
}
```

```rust [component! — an inline component]
// A complete component with its own state, next to the Rust that uses it.
viso::component! {
    Tally {
        state count = 0
        view {
            Column {
                padding: 16dp
                gap: 8dp
                Text("{count} so far")
                Button("Count") {
                    on click { count += 1 }
                }
            }
        }
    }
}
```

:::

Use `.vs` files for pages, themes and anything large — they get the fastest edit loop. Use `ui!` for small fragments, tests and examples, and `component!` for tiny components that sit close to Rust code. See [Components](/guide/components) and [Rust integration](/guide/rust-integration).

## The ideas behind it

**Declarative outside, retained inside.** You write what the UI is; Viso builds a retained tree once and updates exactly the nodes your state touches. A changed color repaints; a changed text re-measures; a scroll only moves a transform. Nothing rebuilds the whole tree for a local change.

**Typed by default.** Properties, events and state are typed and checked before anything runs. `viso check` catches a misspelled property, a missing translation or an inaccessible button in milliseconds, with a stable diagnostic code and a suggested fix.

**Dynamic in development, AOT in release.** A dev build carries a small dev runtime that accepts typed patches from `viso run`. A release build carries none of it: views and their behavior compile to Rust, and the hot reload machinery is not merely turned off but absent.

**GPU-first.** Every target draws through a backend chosen for it at build time — Metal on Apple platforms, Direct3D 12 on Windows, Vulkan on Linux and Android, WebGPU in the browser — with automatic batching you never have to think about.

**One tool.** The `viso` command creates, checks, formats, runs, tests, inspects, profiles, packages and exports your app on every target. It also speaks JSON, so CI jobs, editors and AI agents can drive it without parsing English.

## Where it runs

| Target | How you run it |
|---|---|
| macOS, Windows, Linux | `viso run` |
| iOS (Simulator) | `viso run ios` |
| Android (Emulator) | `viso run android` |
| Browser, Viso renderer on WebGPU | `viso run web-gpu` |
| Browser, DOM output | `viso run web-dom` |
| Browser, DOM with GPU islands | `viso run web-hybrid` |
| Embedded Linux boards | `viso run <board>` |

Details per platform are in [Platform support](/reference/platform-support).

## Who it is for

- **Rust developers** who want a native, fast UI without leaving Rust or bridging to another language runtime.
- **App teams** shipping the same product to desktop, mobile and web, who want one codebase, one test suite and one packaging story.
- **Tool and game builders** who need custom GPU drawing, shaders and a deterministic fixed-tick game loop next to ordinary UI — see [Games](/guide/game).
- **Embedded developers** building panels and kiosks, where binary size, memory budgets and a software-raster fallback matter.

## How it compares

If you have used a declarative UI toolkit before, much will feel familiar: components, state, computed values, a layout of rows, columns and stacks. What is different is mostly underneath:

- The view is **compiled**, not interpreted at run time. The compiler knows which state each property depends on, so updates are targeted without a virtual DOM or runtime dependency tracking.
- **Hot reload is transactional.** An edit is compiled and validated on your machine before it reaches the app; one that does not compile never does, and the app keeps running its last good version.
- **Pure Rust is first-class.** You can build UI entirely from Rust builders, use the Viso language for everything, or mix the two.
- **Accessibility and localization are part of the type system**, not an afterthought: roles, labels and translated text are checked like any other property.

For measurements, a feature table and the ecosystem around Makepad, Rune, NSH and GPUI, see [Comparison](/guide/comparison).

## Next steps

- [Install the CLI](/guide/installation)
- [Create your first app](/guide/first-app)
- [Learn how hot reload works](/guide/hot-reload)
