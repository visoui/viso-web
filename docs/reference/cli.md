# CLI reference

Every `viso` command, its arguments and options, with examples. For a guided introduction, start with [Your first app](/guide/first-app); `viso --help` and `viso <command> --help` show the same information in your terminal.

## Overview

```text
PROJECT                 new, doctor, config
MOBILE DEV ENVIRONMENT  android, ios
DEVELOP                 run, build, serve
LANGUAGE                fmt, check, schema, explain, dump, lsp
TEST / DEBUG            test, snapshot, preview, inspect, profile, game
DELIVERY                package, export
MAINTENANCE             clean, completion
```

### Targets

A **target** is where the app runs. This machine is the default and has no name: `viso run` runs here. Every other target is named — as the first argument for `run`, `build`, `serve`, `package`, `check`, `doctor` and `profile`, and with `--target` for `test`, `snapshot` and `inspect`.

| Target | Where |
|---|---|
| *(none)* | this machine: macOS, Windows or Linux |
| `ios` | the iOS Simulator |
| `android` | the Android Emulator |
| `web-gpu` | a browser, the Viso renderer on WebGPU |
| `web-dom` | a browser, DOM output |
| `web-hybrid` | a browser, DOM with WebGPU islands |
| `headless` | no window and no device, for tests and tooling |
| `<name>` | a device target `Viso.toml` declares as `[target.<name>]` (`run`, `build` and `check` only) |

Platform names are not targets: `viso run macos` is a usage error.

### Profiles

A **profile** is how it is built: `dev`, `release` or `shipping`, chosen with `--profile`. `viso build` defaults to `dev`, `viso package` to `shipping`, and `viso run` always builds `dev`. See [Packaging](/guide/packaging#profiles).

## Global options

Every command takes these where they apply, before or after the command name:

| Option | Meaning |
|---|---|
| `--project <PATH>` | use the project at `PATH` (a directory or its `Viso.toml`) instead of the one found upward |
| `--json` | write JSON events to stdout, one per line, instead of text |
| `-q`, `--quiet` | print only errors, requested paths and the summary |
| `-v`, `--verbose` | also print the resolved configuration, the tools run and stage times |
| `--color <WHEN>` | `auto` (a terminal without `NO_COLOR`), `always` or `never` |
| `--offline` | use no network: Cargo and downloads work from what is on disk |
| `--locked` | require `Cargo.lock` to be up to date |
| `--jobs <N>` | run at most `N` jobs at once |
| `--profile <NAME>` | `dev`, `release` or `shipping` |
| `--target-dir <PATH>` | put build output under `PATH` instead of `target/` |
| `-h`, `--help` | show help |
| `-V`, `--version` | show the version |

`--quiet` and `--verbose` conflict. `viso --project apps/notes check` and `viso check --project apps/notes` are the same.

## viso new

Create a project from a template.

```text
viso new <PATH> [--template <NAME>] [--name <NAME>] [--edition <YEAR>]
                [--no-git] [--force-empty-dir] [--framework <PATH>]
```

| Argument / option | Meaning |
|---|---|
| `<PATH>` | the directory to create, with its parents; `.` for the current one |
| `--template <NAME>` | `app` (default), `game`, `web`, `library` or `workspace` (an app at the root of a Cargo workspace, with a domain crate under `crates/`) |
| `--name <NAME>` | the package name; the directory's name otherwise |
| `--edition <YEAR>` | the Rust edition: `2021` or `2024` (default) |
| `--no-git` | do not make the directory a Git repository |
| `--force-empty-dir` | create it in a directory that already has files; none is replaced, and a file the project would write is an error |
| `--framework <PATH>` | depend on the framework at `PATH` (a checkout, or its `crates/viso`) instead of `viso` from crates.io at the CLI's version |

```bash
viso new my_app
viso new my_app --framework ../viso
viso new . --template game
viso new widgets --template library --no-git
viso new my_app --template workspace
```

Templates are built into the CLI and need no network. See [Project structure](/guide/project-structure#templates).

## viso doctor

Examine this machine for developing Viso apps: toolchains, the project, a target's SDK.

```text
viso doctor [TARGET] [--fix]
```

| Argument / option | Meaning |
|---|---|
| `[TARGET]` | `headless`, `ios`, `android`, `web-gpu`, `web-dom` or `web-hybrid`; without one, the host's tools and a word on each target |
| `--fix` | make the local, reversible fixes the checks name — adding a Rust target with `rustup` — each announced before it runs |

```bash
viso doctor
viso doctor web-gpu
viso doctor android --fix
```

Exits `3` when any check is `missing` or `error`; `0` with only warnings.

## viso config

Show where each configuration value comes from, or validate the configuration. `viso config` only reads — edit `Viso.toml` to change a value.

| Subcommand | Does |
|---|---|
| `viso config show` | every key, its value and the layer it came from |
| `viso config get <KEY>` | one key, as `config show` names it: `package.name`, `profile.release.opt_level` |
| `viso config path` | the path of the `Viso.toml` in use |
| `viso config validate` | check `Viso.toml` and the `VISO_*` environment, reporting every problem |

```bash
viso config show --profile shipping
viso config get opt_level --profile release
viso config validate --json
```

```text
profile                           dev          default
opt_level                         0            default
source_maps                       true         default
package.name                      my_app       Viso.toml:2:8
package.version                   (unset)      default
```

Each key is resolved on its own, from the first layer that sets it: command-line flag, `VISO_*` environment variable (`VISO_PROFILE`, `VISO_OPT_LEVEL`, `VISO_SOURCE_MAPS`, `VISO_STRIP`), `[profile.<name>]` in `Viso.toml`, the rest of `Viso.toml`, Viso's default. See the [Viso.toml reference](/reference/viso-toml).

## viso android

Manage the Android SDK and the emulator profiles `viso run android` runs on. See [Mobile](/guide/mobile#android).

### viso android list

The supported API levels, what each installs, and which is the default.

### viso android use

```text
viso android use <API> [--accept-licenses]
```

Install an API level's tested component set and make it the default. `--accept-licenses` accepts the SDK licenses without asking; with `--offline` it only switches to an installed level.

```bash
viso android use 36
viso android use 35 --accept-licenses
```

### viso android doctor

```text
viso android doctor [--fix]
```

Check the SDK, its components, the emulator, hardware acceleration, the JDK, the Rust targets and the profiles.

### viso android adb

```text
viso android adb [--device <ID>] [ARGS]...
```

Run the SDK's own `adb`, aimed at a profile's running emulator. Everything after `--` goes to `adb` as is.

```bash
viso android adb devices
viso android adb --device pixel logcat
viso android adb -- shell settings list global
```

### viso android emulator

| Subcommand | Does |
|---|---|
| `list` | list the profiles and whether each is booted |
| `create <ID> [--preset phone\|tablet] [--api <LEVEL>]` | create a profile and its virtual device; the default API level when `--api` is omitted |
| `start <ID> [--no-window]` | boot a profile's device |
| `stop <ID>` | shut it down |
| `delete <ID>` | delete the profile and its virtual device |

Profile IDs are lowercase letters, digits and `-`.

```bash
viso android emulator create tab --preset tablet --api 35
viso android emulator start pixel --no-window
```

## viso ios

Manage the iOS Simulator runtimes and the profiles `viso run ios` runs on. macOS only. See [Mobile](/guide/mobile#ios).

### viso ios list

The Simulator runtimes installed and available, and the default.

### viso ios use

```text
viso ios use <RUNTIME> [--download]
```

Make a runtime (`26.3`, `27`, `iOS 27.0`) the default. `--download` has Xcode download it first when it is not installed.

### viso ios doctor

```text
viso ios doctor [--fix]
```

Check Xcode, its license, the Simulator runtime, disk space, the Rust targets and the profiles.

### viso ios simulator

| Subcommand | Does |
|---|---|
| `list` | list the profiles and whether each is booted |
| `create <ID> [--preset phone\|tablet]` | create a profile and its simulator |
| `start <ID>` | boot it |
| `stop <ID>` | shut it down |
| `delete <ID>` | delete the profile and its simulator |

## viso run

Build a dev artifact, run it, and hot reload every edit you save until Ctrl-C.

```text
viso run [TARGET]... [OPTIONS] [-- APP_ARGS...]
```

| Argument / option | Meaning |
|---|---|
| `[TARGET]...` | where to run: this machine when omitted; `ios`, `android`, `web-gpu`, `web-dom`, `web-hybrid`, or a device target. Several run side by side in one session, each edit compiled once for all of them |
| `--desktop` | run on this machine too, beside the targets named; its app is the session's first |
| `--device <ID>` | the simulator or emulator profile (`ios`, `android`) |
| `--browser <NAME>` | `chrome`, `safari`, `firefox`, or `none` to only serve (`web-*`) |
| `--open` | open the page in a browser (`web-*`), under `--json` too |
| `--no-hot-reload` | keep the session up, compile and report every edit, send nothing to the app |
| `--keep-state` | save the app's state when the session stops and restore it in the next `--keep-state` session; `@sensitive` state and secure fields are left out |
| `--inspect` | follow input, focus and invalidation in the first window, as `viso inspect` does |
| `--profile-frame` | draw frame times over each window and report every frame |
| `--env <KEY=VALUE>` | a variable the app is launched with; repeatable. Read it with `viso::platform::launch_var` |
| `--cwd <PATH>` | the app's working directory (this machine only); the project root by default |
| `--emulate` | run an `embedded-cpu` device target in a window on this Mac |
| `-- APP_ARGS...` | arguments passed to the app (desktop and iOS) |

```bash
viso run
viso run ios --device iphone
viso run android --env VISO_GPU=gles
viso run web-gpu --browser none
viso run web-gpu --desktop
viso run --keep-state -- --open demo.vs
```

`viso run` has no `--release`: hot reload exists only in dev builds. A value of `--env` whose name looks secret (`TOKEN`, `SECRET`, `PASSWORD`, `KEY`, …) is never printed. Only one `viso run` runs per project at a time; a second fails with `ENV_LOCK_HELD`.

The first Ctrl-C stops a build in progress and asks the app to quit; a second ends it at once. Simulators and emulators stay booted. See [Hot reload](/guide/hot-reload).

## viso build

Build the app for a target and write it to `dist/`, without running it.

```text
viso build [TARGET] [--release] [--profile <NAME>]
```

| Argument / option | Meaning |
|---|---|
| `[TARGET]` | this machine when omitted; `headless`, `ios`, `android`, `web-gpu`, `web-dom`, `web-hybrid`, or a device target |
| `--release` | the release profile; the same as `--profile release` |

```bash
viso build
viso build web-gpu --profile shipping
viso build ios --release --json
viso build panel              # a device target from Viso.toml
```

| Target | Output |
|---|---|
| this machine | `dist/macos/`, `dist/windows/` or `dist/linux/`: the executable |
| `headless` | `dist/headless/`: the executable |
| `ios` | `dist/ios/`: a Simulator `.app` |
| `android` | `dist/android/`: an APK for the emulator |
| `web-*` | `dist/web/`: a static site |
| device target | `dist/<name>/`: the executable |

Each directory gets an `artifact.json`. See [Packaging](/guide/packaging#viso-build).

## viso serve

Build a dev artifact for a browser and serve it, hot reloading it — without opening a browser session of its own.

```text
viso serve [TARGET]... [--host <IP>] [--port <N>] [--open] [--lan] [--no-hot-reload]
```

| Argument / option | Meaning |
|---|---|
| `[TARGET]...` | `web-gpu`, `web-dom`, `web-hybrid`, each once, each under its own path when there are several; `[web] default_target` when omitted |
| `--host <IP>` | the address to listen at; one off the loopback interface needs `--lan`, and `0.0.0.0` with it listens on every interface |
| `--port <N>` | the port, strictly; `[web.serve] port` or the next free one after it when omitted (default `8000`) |
| `--open` | open the page in the system's browser |
| `--lan` | serve the network too, at this machine's private address |
| `--no-hot-reload` | keep the session up but apply no edit |

```bash
viso serve web-gpu
viso serve web-gpu --port 9000 --open
viso serve web-gpu --lan
viso serve web-gpu web-dom       # /web-gpu/ and /web-dom/ on one port
```

See [Web](/guide/web#viso-serve).

## viso fmt

Lay `.vs` sources out in the one canonical format.

```text
viso fmt [PATH]... [--check]
```

| Argument / option | Meaning |
|---|---|
| `[PATH]...` | files and directories to format; the project's `src/` and `tests/`, and `Viso.toml`, when none is named |
| `--check` | write nothing; exit `1` naming each file that is not formatted |

```bash
viso fmt
viso fmt src/app.vs
viso fmt --check
```

## viso check

Check the project's `.vs` sources and `Viso.toml` without building.

```text
viso check [TARGET] [--watch] [--cargo] [--a11y <LEVEL>] [--i18n <LEVEL>]
```

| Argument / option | Meaning |
|---|---|
| `[TARGET]` | check for a target's configuration and input devices; a device target by name. Without one: this machine and the mobile targets `Viso.toml` configures |
| `--watch` | check again after every change, until Ctrl-C |
| `--cargo` | check the Rust code too, with `cargo check` |
| `--a11y <LEVEL>` | `warn` (default) or `strict`: accessibility findings as errors |
| `--i18n <LEVEL>` | `warn` (default) or `strict`: localization findings, literal text included, as errors |

```bash
viso check
viso check ios --cargo
viso check --watch --json
viso check --a11y strict --i18n strict
```

See [Checking](/guide/checking).

## viso schema

Show the typed schema of a widget, component, native library, function or type.

```text
viso schema <SYMBOL> | --search <TERM> | --list <GROUP>
```

| Argument / option | Meaning |
|---|---|
| `<SYMBOL>` | by full path or a `::`-suffix, optionally with `.member`: `Button`, `viso::widgets::Button`, `Button.text`, `text::upper` |
| `--search <TERM>` | every symbol and member whose path contains `TERM`, ignoring case |
| `--list <GROUP>` | `widgets`, `components` (the project's), `natives` or `types` |

```bash
viso schema Button
viso schema --search text
viso schema --list components
```

## viso explain

Explain a diagnostic code: why it is raised and how to fix it.

```text
viso explain <CODE> | --list
```

```bash
viso explain E3101
viso explain C0006
viso explain ENV_LOCK_HELD
viso explain --list
```

See the [Diagnostics reference](/reference/diagnostics).

## viso dump

Print one of the compiler's intermediate forms of the project.

```text
viso dump <KIND> [INPUT] [--symbol <PATH>] [--out <FILE>]
```

| Argument / option | Meaning |
|---|---|
| `<KIND>` | `ast`, `hir`, `ui-ir`, `reactive-ir`, `behavior-ir`, `shader-ir`, `system-ir` or `module-graph` |
| `[INPUT]` | a `.vs` file, or a declaration by path or `::`-suffix (`Counter`); every file when omitted |
| `--symbol <PATH>` | narrow a file's dump to one declaration, optionally with `.member` |
| `--out <FILE>` | write to `FILE` instead of printing |

```bash
viso dump ui-ir src/app.vs
viso dump reactive-ir Counter
viso dump behavior-ir --symbol App.increment src/app.vs
```

See [Debugging](/guide/debugging#viso-dump).

## viso lsp

Start the `.vs` language server for an editor, speaking LSP over stdio.

```text
viso lsp --stdio
```

It runs `viso-lsp`, found next to `viso` or on the `PATH`. Does not take `--json`. See [Editor setup](/guide/editor-setup).

## viso test

Run the project's tests.

```text
viso test [DOMAIN] [SCENARIO] [OPTIONS]
```

| Argument / option | Meaning |
|---|---|
| `[DOMAIN]` | `unit`, `ui`, `game` or `all`; every domain when omitted |
| `[SCENARIO]` | one scenario of `ui` or `game`: `tests/<domain>/<SCENARIO>.tape` |
| `--filter <PATTERN>` | only cases whose name contains `PATTERN` |
| `--exact` | `--filter` names a case exactly |
| `--fail-fast` | stop at the first failed case |
| `--nocapture` | show what every case writes |
| `--update-snapshots` | rewrite each missing or changed golden a UI scenario takes, instead of failing |
| `--target <TARGET>` | where UI scenarios run: `headless` (default), `ios`, `android`, `web-gpu` |
| `--device <ID>` | the simulator or emulator profile (`--target ios`, `android`) |
| `--frames <N>` | game: the fixed ticks to run |
| `--seed <SEED>` | game: the random seed, over the tape's |
| `--tape <PATH>` | game: replay this input tape instead of the scenario's |
| `--sheet <PATH>` | game: also draw each run as a PNG sheet of its frames |

```bash
viso test
viso test ui clicks
viso test ui --target ios --device iphone
viso test game jump --frames 600 --seed 1234
viso test ui --update-snapshots
```

::: warning Planned
The `web` domain, and UI scenarios on `--target web-dom` or `web-hybrid`, are not available yet.
:::

See [Testing](/guide/testing).

## viso snapshot

Take the snapshots UI scenarios take, and hold them to their goldens in `tests/snapshots/`.

| Subcommand | Does |
|---|---|
| `viso snapshot capture [NAME] [--output <DIR>]` | render and write each snapshot as its golden |
| `viso snapshot compare [NAME]` | compare each snapshot to its golden; departures go to `target/viso/snapshots/` |
| `viso snapshot update [NAME] [--filter <PATTERN>]` | rewrite only the goldens that are missing or no longer match |

`NAME` is a scenario (`tests/ui/<NAME>.tape`), or a component (`Name`, `module::Name`) shown alone with its inputs at their defaults; every scenario and component golden when omitted. `--target headless` is the only target.

```bash
viso snapshot capture
viso snapshot capture ui::Card
viso snapshot compare
viso snapshot update --filter settings
```

## viso preview

Show a generated `.vs` file's component alone, in a sandboxed headless run.

```text
viso preview <FILE> [COMPONENT] [--grant <CAPABILITY>]... [--output <DIR>]
```

| Argument / option | Meaning |
|---|---|
| `<FILE>` | the `.vs` file, compiled with the project's package |
| `[COMPONENT]` | the component to show; the one the file exports when omitted |
| `--grant <CAPABILITY>` | a capability granted beside `ui.basic`, `gpu.draw.sandboxed` and `asset.read.package`; repeatable |
| `--output <DIR>` | write the snapshot into `DIR` instead of `target/viso/preview/` |

```bash
viso preview gen/card.vs
viso preview gen/card.vs Card --grant clipboard.write
```

A call outside the grants is reported as `E6103` and rolled back; the view keeps running.

## viso inspect

Inspect the running app: its nodes and their source, what it holds for them, what it drew.

```text
viso inspect [--target <TARGET>] [--device <ID>] [--attach <SESSION>] [--run]
viso inspect tree   [APP OPTIONS]
viso inspect query  <SELECTOR> [APP OPTIONS]
viso inspect node   <SELECTOR | INDEX:GENERATION> [APP OPTIONS]
viso inspect frame  [--window <N>] [APP OPTIONS]
viso inspect events [--window <N>] [--seconds <S>] [APP OPTIONS]
viso inspect lint   [--rule <RULE>]... [APP OPTIONS]
viso inspect drive  <STEP>... | --file <PATH>  [--target <TARGET>] [--device <ID>]
```

Without a subcommand it attaches to a session and follows the first window's events until Ctrl-C.

| Subcommand | Shows |
|---|---|
| `tree` | every node, window by window, with its box, semantics and declaring source |
| `query <SELECTOR>` | the nodes a selector selects |
| `node <SELECTOR>` | resolved layout, style and content, transform chain, dirty classes, interaction states, event route, bound states, paint primitives |
| `frame` | a window's last frame: counters, draw batches, damage, GPU resources and caches |
| `events` | each input event and the nodes it reached, focus moves, each node marked dirty and why |
| `lint` | what a user would stumble on: `unnamed-interactive` controls, `truncated-text`, `low-contrast` text (below WCAG's 4.5:1, 3:1 from 24 px), controls that `overlap`; `--rule` picks rules, findings exit `1` |
| `drive <STEP>...` | play scenario steps (or `--file` a `.tape`) against the session's first window, each once the app settles; the first failed step exits `1`. Session targets only, not `headless` |

| Option | Meaning |
|---|---|
| `--target <TARGET>` | `headless` (a headless run built for the inspection), or the session of `ios`, `android`, `web-gpu`, `web-dom`, `web-hybrid`; this machine's session when omitted |
| `--device <ID>` | the session's simulator or emulator profile |
| `--scenario <NAME>` | the UI scenario a headless run plays first (`--target headless`) |
| `--window <N>` | the window, by its index in the tree (default `0`) |
| `--seconds <S>` | how long to follow events; until interrupted when omitted |
| `--attach <SESSION>` | a session by the ID `viso run` reports, or its first characters |
| `--run` | start `viso run` first and attach once its app connects |

Selectors: a type (`Button`, a component), `#name`, `.Style`, `[attribute]` or `[attribute=value]`, joined by a space (descendant) or `>` (child); several separated by `,`.

```bash
viso inspect
viso inspect --run --target ios
viso inspect query '[role=check_box][checked]' --json
viso inspect node '#save'
viso inspect tree --target headless --scenario login
viso inspect events --seconds 10 --json
viso inspect lint --rule low-contrast --target headless --scenario login
viso inspect drive 'click button "Sign in"' 'wait for "Welcome"'
viso inspect drive --file tests/ui/login.tape --json
```

A query with no matches is not an error. See [Debugging](/guide/debugging#viso-inspect).

## viso profile

Sample the frames the running app draws: their time, phase by phase, and the work they count.

```text
viso profile [TARGET] [OPTIONS]
```

| Argument / option | Meaning |
|---|---|
| `[TARGET]` | `headless` (a headless run), or the session of `ios`, `android`, `web-*`; this machine's session when omitted |
| `--device <ID>` | the session's simulator or emulator profile |
| `--frames <N>` | sample `N` frames (1–100000) |
| `--seconds <S>` | sample for `S` seconds; 5 when neither is given, whichever ends first when both are |
| `--output <PATH>` | where to write the trace; under `target/viso/traces/` when omitted |
| `--chrome <PATH>` | also write Chrome trace-event JSON, for Perfetto or `chrome://tracing` |
| `--scenario <NAME>` | the UI scenario a headless run plays while profiled |
| `--drive <CHANGE>` | `resize`, `rescale` or `recreate` the launch window every frame while sampling (not `headless`) |

```bash
viso profile --frames 600
viso profile ios --device iphone --seconds 10 --chrome trace.json
viso profile headless --scenario scroll --json
viso profile --drive resize --frames 120
```

See [Debugging](/guide/debugging#viso-profile).

## viso game

Talk to the game `viso run` is playing, or prepare the package's game data. `<GAME>` names the game by its `.vs` file: a path from the project root, with or without `.vs`, or the file's stem.

| Subcommand | Does |
|---|---|
| `viso game peek <GAME> <SYSTEM.STATE>` | print a state of the running game as JSON |
| `viso game record <GAME> --output <PATH> [--seconds <S> \| --ticks <N>]` | restart the World and record the next stretch of play as an input tape (10 seconds by default) |
| `viso game replay <GAME> [--seconds <S>]` | rerun the last seconds of play on the code running now |
| `viso game bake [--out <DIR>]` | bake each `Scene` constant into a level under `target/viso/levels/` (or `DIR`) |
| `viso game fetch [PACK]... [--force]` | fetch the asset packs `[packs.<name>]` names into `assets/packs/`, checking each `sha256` |

```bash
viso game peek movement Player.score
viso game record movement --output runs/jump.tape --seconds 30
viso game replay movement --seconds 3
viso game fetch
```

See [Games](/guide/game).

## viso package

Build the app as its platform ships it, signed.

```text
viso package [TARGET] [--signing <POLICY>] [--dry-run] [--profile <NAME>]
```

| Argument / option | Meaning |
|---|---|
| `[TARGET]` | this machine when omitted; `ios`, `android`, `web-gpu`, `web-dom` or `web-hybrid` |
| `--signing <POLICY>` | `auto` (default): the identity configured or found, else as far as the platform allows, with a warning; `required`: only with a real identity; `off` |
| `--dry-run` | print the metadata, signing, steps and files, and build nothing |
| `--profile <NAME>` | `shipping` (default) or `release`; `dev` is an error |

```bash
viso package
viso package android --signing required
viso package ios --dry-run
```

See [Packaging](/guide/packaging#viso-package).

## viso export

Generate source a web project owns from the app's view.

```text
viso export html  [COMPONENT] [--out <DIR>] [--static] [--force]
viso export solid [COMPONENT] [--out <DIR>] [--force]
```

| Argument / option | Meaning |
|---|---|
| `[COMPONENT]` | `Name` or `module::Name`; the one `src/app.vs` exports when omitted |
| `--out <DIR>` | the directory to write; `export.<kind>.out_dir`, else `dist-html` / `web-solid` |
| `--static` | (`html`) write no JavaScript; a view that needs it is an error |
| `--force` | replace the directory even where it holds files the export did not write or that were edited since |

```bash
viso export html
viso export html ui::Card --static --out card
viso export solid --force
```

See [Export](/guide/export).

## viso clean

Remove `target/viso/`: builds, caches, dev state, traces and locks. Never touches `dist/` or `~/.viso/`.

```bash
viso clean
viso clean --target-dir /tmp/out
```

Refuses with `ENV_LOCK_HELD` while another `viso` holds a lock there.

## viso completion

Write the script that completes `viso` commands in a shell.

```text
viso completion <SHELL>
```

`SHELL` is `bash`, `zsh`, `fish` or `powershell`.

```bash
viso completion zsh > ~/.zfunc/_viso
source <(viso completion bash)
viso completion fish | source
```

## viso studio

There is no `viso studio`. The graphical views over a running app — the inspector, the event stream and the profiler — live in the [editor extensions](/guide/editor-setup), which run `viso inspect` and `viso profile` underneath.

## JSON output

`--json` switches every command (except `lsp` and `completion`) to a stream of events: one JSON object per line on stdout, written as the command goes, ending with a `summary`.

```json
{"schema":"viso.cli.event","schema_version":1,"seq":0,"type":"summary","timestamp_ms":1792223904138,"session_id":"1328a-18df42252ba20f78","command":"check","payload":{"status":"success","exit_code":0,"elapsed_ms":8,"warning_count":0,"error_count":0,"artifact_count":0,"package":"my_app","file_count":1}}
```

| Event `type` | Carries |
|---|---|
| `progress` | phase, message, current, total |
| `diagnostic` | severity, code, message, location, related spans, notes, fixes |
| `artifact` | kind, path, target, profile, build id, size, hash |
| `device` | a simulator or emulator's state: booting, ready, installing, launched, stopped |
| `test` | name, domain, status (`pass`, `fail`, `skip`), duration |
| `trace` | a game tick's probe values |
| `profile` | frame metrics: p50, p95, max |
| `inspect` | an event in the inspected app: input, focus, dirty |
| `server` | url, host, port, lan |
| `dev` | one edit's outcome in a dev session: `applied`, `rejected`, `held`, `warm_restarted` |
| `doctor_check` | name, status (`ok`, `warn`, `missing`, `error`), suggestion |
| `result` | the answer of a query command: config, schema, explain, dump, `--dry-run` |
| `log` | output of the app, a device or a tool |
| `summary` | status, exit code, elapsed time, counts |

Under `--json`, the app's and tools' output arrive as `log` events, so stdout is never mixed. `summary.payload.exit_code` is always the process's exit code. Within a `schema_version`, events only gain optional fields, new types and new values; ignore what you do not know.

## Exit codes

| Code | Meaning |
|---|---|
| `0` | success |
| `1` | the sources, configuration or tests failed: diagnostics, failed expectations, snapshot mismatches |
| `2` | the command line was wrong: unknown command or flag, conflicting flags, a bad argument |
| `3` | the environment is missing something: an SDK, a tool, a target, a device; or a lock is held |
| `4` | the build failed: Rust compile, link or shader errors |
| `5` | running failed: the app crashed, a device could not be reached, a test runner crashed |
| `6` | packaging, signing or exporting failed |
| `7` | an internal protocol or tooling failure |
| `130` | interrupted (Ctrl-C, SIGINT, SIGTERM) |

Every CLI diagnostic code maps to one exit code: `CLI_*` 2, `ENV_*` 3, `BUILD_*` 4, `RUN_*` 5, `TEST_*` 1, `PACKAGE_*` and `EXPORT_*` 6, `INTERNAL_*` 7.

## In scripts and CI

- **No prompts off a terminal.** A command that would ask a question — which emulator, whether to accept licenses — asks only when stdin, stdout and stderr are all a terminal and `CI` is not set. Otherwise it fails at once with a diagnostic naming the flag that answers it.
- **Cancelling is clean.** The first Ctrl-C or SIGTERM stops new work, ends the tools `viso` started, and finishes or rolls back the step in progress; the command exits `130`. A second Ctrl-C ends it at once.
- **Locks.** Two `viso` processes never write the same thing at once. A build waits for another build of the same target; a second `viso run` in the same project fails with `ENV_LOCK_HELD`. A lock not refreshed for 90 seconds is taken over.
- **Secrets** — such as the Android keystore's passwords — come from the environment and are never printed, not even with `--verbose`.

```bash
set -e
viso doctor --json
viso fmt --check
viso check --a11y strict --json
viso test --json
viso build --profile release
viso package --signing required
```
