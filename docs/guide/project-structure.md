# Project structure

A Viso project is a Cargo package with a `Viso.toml` beside its `Cargo.toml`. This page lists every file and directory a project can have, what each is for, which ones belong in version control, and what each `viso new` template starts you with.

## At a glance

```text
my_app/
├── Viso.toml            the project: name, language version, packaging, targets
├── Cargo.toml           the Rust package; depends on `viso`
├── Cargo.lock
├── src/                 Rust and .vs sources
│   ├── main.rs
│   ├── app.rs
│   └── app.vs
├── i18n/                message catalogs, one per locale
│   └── en.toml
├── assets/              fonts, images, SVGs, models — everything the app loads
│   └── fonts/
├── tests/
│   ├── ui/              UI scenarios (*.tape)
│   ├── game/            game tapes (*.tape)
│   └── snapshots/       snapshot goldens (*.png + *.json)
├── dist/                what `viso build` and `viso package` write
├── target/              Cargo's output, and Viso's under target/viso/
└── .viso/local.toml     this machine's default simulator/emulator (not committed)
```

## Finding the project

`Viso.toml` marks the project root. Every command searches upward from the current directory for it, so you can run `viso` anywhere inside the project. To point at a project elsewhere, pass `--project` — before or after the command:

```bash
viso --project ~/src/my_app check
viso check --project ~/src/my_app
```

## `Viso.toml`

The project's description. Only `[package] name` is required; everything else has a default. A new project's is short:

```toml [Viso.toml]
[package]
name = "my_app"
language = "1.0"

[i18n]
source = "en"
```

As the project grows it gains a version, a bundle id and an icon for [packaging](/guide/packaging), capabilities such as `storage.persist`, web and profile settings, and more. Every key is in the [Viso.toml reference](/reference/viso-toml); `viso config show` lists each one with its value and where it came from.

## `Cargo.toml`

An ordinary Cargo manifest. The generated one looks like this:

```toml [Cargo.toml]
[package]
name = "my_app"
version = "0.1.0"
edition = "2024"

[features]
default = ["viso/desktop", "viso/native-vulkan", "viso/rasterizer", "viso/complex-line-break"]

[dependencies]
viso = { version = "0.1.0", default-features = false }

# Dependencies build optimized in debug too: decoding, text shaping and the
# CPU raster run at speed, while the app's own code keeps full debug info.
[profile.dev.package."*"]
opt-level = 2
```

The app depends on `viso` at the CLI's version — with `--framework`, on the checkout's path instead — with `default-features = false` and turns the features back on itself. That lets `viso build` cut a build down for an embedded board — turning off the desktop window systems, say — without you editing `Cargo.toml`.

| Feature | What it adds |
|---|---|
| `viso/desktop` | Wayland, X11, the desktop portal and AT-SPI on Linux and the BSDs; no effect elsewhere |
| `viso/native-vulkan` | Vulkan as the GPU backend on Linux and Android |
| `viso/rasterizer` | the glyph rasterizer that draws text at any size |
| `viso/complex-line-break` | line breaking for Thai, Lao, Khmer and Myanmar |

::: info Features you do not set
`viso run` and `viso build` add the features a build needs themselves — the dev runtime and hot reload for a dev build, `headless` for tests, `web-dom` or `web-hybrid` for those web targets. You never list them in `Cargo.toml`.
:::

## `src/`

Rust and `.vs` sources side by side. `view!("app.vs")` resolves its path relative to the Rust file that calls it. A `.vs` file's module path comes from the package name and its path under `src/`, so files never declare it.

Start small and split as you grow. A feature can be one directory:

```text
src/
├── main.rs
├── app.rs
├── app.vs
└── features/
    └── home/
        ├── mod.rs
        └── view.vs
```

There is no required layout — no mandatory `state/`, `models/` or `utils/` folders.

## `i18n/`

One TOML catalog per locale, named by its BCP 47 tag: `en.toml`, `fr.toml`, `zh-Hans.toml`. The source locale (`[i18n] source`, `en` by default) declares every message; the others translate them. `viso check` compiles the catalogs and checks every `tr(…)` call against them. See [Localization](/guide/i18n).

## `assets/`

Everything the app loads: fonts under `assets/fonts/`, images, SVGs, models. A view refers to an asset by its path under `assets/`; the build embeds what is used, and a release build converts images to the texture format its target samples. While `viso run` runs, an edited asset reloads in place. See [Assets](/guide/assets).

::: tip Fonts make text identical everywhere
New projects start with an empty `assets/fonts/`, so text draws in the platform's fonts. Put the faces your app uses there and text renders with them on every platform and in headless tests — so snapshots match on every machine.
:::

## `tests/`

| Directory | What it holds | Run with |
|---|---|---|
| `tests/ui/` | UI scenarios, one `*.tape` each | `viso test ui` |
| `tests/game/` | game input tapes with expectations | `viso test game` |
| `tests/snapshots/` | snapshot goldens: `<name>.<target>.png` and `.json` | `viso snapshot compare` |
| `tests/*.rs` | ordinary Rust integration tests | `viso test unit` |

Keep `tests/snapshots/` in version control. See [Testing](/guide/testing).

## `dist/`

What you build. `viso build` and `viso package` write one directory per thing you can ship, each with an `artifact.json` manifest:

```text
dist/
├── macos/ | windows/ | linux/   this machine
├── headless/
├── ios/
├── android/
├── web/
└── <board>/                     a device target from Viso.toml
```

`dist/` is yours: `viso clean` never touches it. The generated `.gitignore` ignores it.

## `target/`

Cargo's build output, and Viso's own under `target/viso/`: builds, caches, dev session state, profiler traces, test runs and locks. All of it can be rebuilt; `viso clean` removes `target/viso/`. `--target-dir <path>` moves `target/` elsewhere.

## Per-machine state

Some state belongs to your machine, not the project:

```text
~/.viso/              SDKs Viso installed, simulator and emulator profiles, your defaults
.viso/local.toml      this project's default simulator or emulator on this machine
```

Keep `.viso/` out of version control. `VISO_HOME` moves `~/.viso`.

## Templates

`viso new --template <name>` picks what a project starts as. Each one passes `viso check` and `viso test` as created, and takes every piece of text from its catalog, so it is clean even under `viso check --a11y strict --i18n strict`.

| Template | What you get | Next steps it suggests |
|---|---|---|
| `app` (default) | A cross-platform app: `app.vs` with one state and a button, a UI scenario | `viso run`, `viso test` |
| `game` | A fixed-tick game system with a `@probe` state, its HUD, a game tape and a UI scenario; depends on the game runtime | `viso run`, `viso test game` |
| `web` | The `app` template with `[web] default_target = "web-dom"` | `viso serve`, `viso test` |
| `library` | Components for other apps to mount: `src/lib.rs` and `src/counter.vs`, no binary, no UI tests | `viso check`, `viso test` |
| `workspace` | An app at the root of a Cargo workspace, over a domain crate in `crates/core` whose native library its task-list view imports; a UI scenario and the crate's unit tests. See [Growing into several crates](#workspace) | `viso run`, `viso test`, `cargo test --workspace` |

::: code-group

```vs [game: src/app.vs]
import viso::game::{FixedFrame, FixedUpdate}
import viso::input::InputAction
import viso::i18n::tr

export system Player implements FixedUpdate {
    @probe state jumps = 0

    action fixed_update(frame: FixedFrame) {
        if frame.input.pressed(InputAction::jump) {
            jumps += 1
        }
    }
}

export component App {
    view {
        Text(tr("app.hint")) { width: 320dp; height: 40dp }
    }
}
```

```rust [library: src/lib.rs]
//! Viso components for other apps to mount.

use viso::prelude::*;

/// Mounts the counter: a count and the button that raises it.
pub fn counter(cx: &mut BuildCx<'_>) {
    viso::view!("counter.vs")(cx);
}
```

:::

The `game` template also adds `[simulation] tick_rate = 60` to `Viso.toml`; see [Games](/guide/game).

### `viso new` options

| Option | Meaning |
|---|---|
| `--template <NAME>` | `app`, `game`, `web`, `library` or `workspace`; `app` by default |
| `--name <NAME>` | the package name; the directory's name otherwise |
| `--edition <YEAR>` | the Rust edition, `2021` or `2024` (default `2024`) |
| `--no-git` | do not run `git init` |
| `--force-empty-dir` | create the project in a directory that already has files; none is replaced, and a file the project would write is an error |
| `--framework <PATH>` | depend on a Viso checkout (or its `crates/viso`) instead of the published crate |

```bash
viso new my_game --template game
viso new my_tool --framework ../viso    # against a Viso checkout
viso new widgets --template library --no-git
viso new . --template app        # in the current directory, named after it
```

A name must be a valid Cargo package name: ASCII letters, digits, `-` and `_`, starting with a letter or `_`, at most 64 characters, and not a Rust keyword. When the directory's name is not one, `viso new` suggests a `--name`.

## Growing into several crates {#workspace}

When an app's logic outgrows `src/`, keep the app as the root package and move the rest into crates beside it. `viso new my_app --template workspace` starts that way:

```text
my_app/
├── Cargo.toml           the app's package, and the workspace: members = ["crates/*"]
├── Viso.toml
├── src/
│   ├── main.rs
│   ├── app.rs
│   └── app.vs           a task list: import tasks::{clean_title}
├── i18n/en.toml
├── tests/ui/tasks.tape
└── crates/
    └── core/            my_app-core: the app's domain in plain Rust
        ├── Cargo.toml   with [package.metadata.viso.natives]
        ├── natives.json
        └── src/
            ├── lib.rs   NATIVES: the `tasks` native library
            └── tasks.rs clean_title and its unit tests
```

The root `Cargo.toml` is both the app and the workspace, and declares `viso` once for every crate:

```toml [Cargo.toml]
[dependencies]
viso = { workspace = true }
my_app-core = { path = "crates/core" }

[workspace]
members = ["crates/*"]

[workspace.dependencies]
viso = { version = "0.1.0", default-features = false }
```

`crates/core` is a native package: its rules are ordinary Rust that `cargo test --workspace` tests, and a `NATIVES` library hands them to the views, so `app.vs` calls `clean_title(draft)` like any function. Under `viso run`, `.vs` edits hot reload as usual, and editing Rust in `crates/` rebuilds and [warm restarts](/guide/hot-reload#rust-changes-warm-restart) the app with its state kept.

To add a crate:

1. `cargo new --lib crates/<name>`; with `viso = { workspace = true }` if it uses Viso.
2. Depend on it from the root package: `<name> = { path = "crates/<name>" }`.
3. If views should call it, give it a native library and a `[package.metadata.viso.natives]` table — see [Native libraries](/guide/rust-integration#native-libraries).

::: warning What crates share with views
A `.vs` file cannot import components from another crate's `.vs` files. Other crates reach the views as native packages — Rust functions, records and Rust widgets listed under `[package.metadata.viso.natives]` — or as Rust functions that mount a view, as the `library` template's `counter(cx)` does.
:::
