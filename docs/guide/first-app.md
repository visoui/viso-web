# Your first app

In this guide you create a Viso app, run it, walk through every file it is made of, and change it while it runs. It takes about five minutes once the [CLI is installed](/guide/installation).

## Create the project

```bash
viso new my_app
cd my_app
```

`viso new` writes a small app that runs as it is, makes the directory a Git repository, and prints what to run next. The project depends on the published `viso` crate at the CLI's version. To work against a Viso checkout instead, add `--framework path/to/viso`.

::: tip Pick a template
`viso new` starts from the `app` template. There are also `game`, `web` and `library` — see [Project structure](/guide/project-structure#templates).
:::

## Run it

```bash
viso run
```

The first run compiles the framework, so it takes a while; later runs are incremental. A window opens with a line of text and a button. Click it and the count goes up.

`viso run` keeps going until you press Ctrl-C. While it runs, it watches the project and applies every edit you save — more on that [below](#edit-it-while-it-runs).

## What is in it

```text
my_app/
├── Cargo.toml
├── Viso.toml
├── src/
│   ├── main.rs
│   ├── app.rs
│   └── app.vs
├── i18n/
│   └── en.toml
├── assets/
│   └── fonts/        (empty)
└── tests/
    └── ui/
        └── clicks.tape
```

### `src/main.rs`

```rust [src/main.rs]
mod app;

use app::App;

fn main() {
    viso::run::<App>();
}
```

The whole entry point. `viso::run` opens the window, runs the frame loop and drives your `Application` on every platform.

### `src/app.rs`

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

`Application::new` runs once at startup; here it registers the fonts packaged from `assets/fonts/`. The folder starts empty, so text draws in the platform's own fonts until you add a face — see [Text & Fonts](/guide/text#fonts). `build` builds the window's UI — in this case by mounting the component that `app.vs` exports. `view!` compiles the `.vs` file at build time, so a mistake in it is a compile error, not a surprise at run time.

### `src/app.vs`

```vs [src/app.vs]
import viso::i18n::tr

export component App {
    state clicks = 0

    view {
        Column {
            width: 320dp
            height: 96dp
            gap: 16dp
            Text(tr("app.clicks", count: clicks)) { width: 320dp; height: 40dp }
            Button(tr("app.click")) {
                width: 320dp
                height: 40dp
                on click { clicks += 1 }
            }
        }
    }
}
```

The view, in the Viso language:

- `state clicks = 0` declares reactive state; its type, `I64`, is inferred from the initializer.
- `Column { … }` lays its children out vertically. Properties are written `name: value`, one per line, or separated by `;` on one line.
- `Text(…)` and `Button(…)` take their primary property in parentheses.
- `on click { clicks += 1 }` is an event handler. Writing to `clicks` updates the text bound to it — nothing else is rebuilt.
- `tr("app.clicks", count: clicks)` looks up a localized message and passes it an argument.

Learn more in [Components](/guide/components), [State](/guide/state) and [Layout](/guide/layout).

### `i18n/en.toml`

```toml [i18n/en.toml]
[app]
clicks = "{count, plural, one {# click} other {# clicks}}"
click = "Click me"
```

Every piece of text the app shows comes from a message catalog, keyed by name. `en` is the source locale, set in `Viso.toml`; add `i18n/fr.toml` and the app speaks French where the system does. Plurals, dates and numbers follow each locale's rules — see [Localization](/guide/i18n).

### `Viso.toml`

```toml [Viso.toml]
[package]
name = "my_app"
language = "1.0"

[i18n]
source = "en"
```

`Viso.toml` marks the project root and describes the project. `language` is the version of the Viso language your `.vs` files are written in, so the files themselves never restate it. Everything else has a default — see the [Viso.toml reference](/reference/viso-toml).

### `Cargo.toml`

The project is an ordinary Cargo package that depends on `viso`. Its default features turn on the desktop platform layers and the GPU backend; see [Project structure](/guide/project-structure#cargo-toml).

### `tests/ui/clicks.tape`

```text [tests/ui/clicks.tape]
# Each click is counted.
expect "0 clicks"
click button "Click me"
expect "1 click"
click "Click me"
expect "2 clicks"
```

A UI scenario: it drives the app the way a user does and checks what the app shows through its accessibility tree. Run it with:

```bash
viso test
```

```text
test ui clicks ... ok
test result: ok. 1 passed; 0 failed; 0 skipped
```

Scenarios run headless with software rendering, so they need no window or GPU and behave the same in CI. See [Testing](/guide/testing).

## Edit it while it runs

With `viso run` still running, open `src/app.vs` and change the gap and the button's height:

```vs [src/app.vs]
        Column {
            width: 320dp
            height: 120dp
            gap: 32dp
```

Save. The window updates in place — and the count you clicked up to is still there. The `.vs` file was compiled on your machine and sent to the app as a typed patch; the app never restarted.

Now introduce a mistake — misspell a property as `gapp: 32dp` — and save. The terminal running `viso run` prints the diagnostic, and the app shows the error over its window while it keeps running the last version that compiled. Fix it, save, and the overlay goes away.

Edit `i18n/en.toml` and the text changes the same way. Edit Rust code in `src/app.rs` and `viso run` rebuilds in the background, then swaps in the new build with your state carried over. [Hot reload](/guide/hot-reload) explains exactly what is kept and when.

## The first commands

```bash
viso check     # check the .vs sources and Viso.toml, without building
viso fmt       # format the .vs sources
viso test      # run every test: unit, UI, game
viso build     # build for this machine into dist/
```

Each prints a one-line summary and exits `0` on success. Add `--json` to any of them for machine-readable events.

## Next

- [Project structure](/guide/project-structure): every file and directory a project can have.
- [Hot reload](/guide/hot-reload): what changes live and what restarts.
- [Mobile](/guide/mobile): run the same project on an iOS simulator or Android emulator.
- [Tutorial: a todo app](/tutorials/todo): build something real.
