# Hot reload

`viso run` keeps your app running while you work: save a `.vs` file and the change appears in the running app, with its state intact. This page explains what reloads in place, what state survives, what needs a rebuild, and why none of it exists in a release build.

## How it works in one picture

```text
you save a file
      │
      ▼
viso run (on your machine)
      │  compile, type-check, validate
      ├── .vs view / behavior / shader ──▶ typed patch ──▶ applied at the next frame
      ├── message catalog              ──▶ typed patch ──▶ applied at the next frame
      ├── asset / font                 ──▶ resource patch, decoded off the UI thread
      └── Rust                         ──▶ rebuild in the background ──▶ warm restart
```

The compiler runs on your machine, not in the app. The app receives a small, already-checked patch and commits it atomically at a frame boundary. An edit that does not compile never reaches the app.

## What reloads in place

| You edit | What happens | State |
|---|---|---|
| a `.vs` file (layout, styles, text, handlers, computed values, structure) | patched in place | kept |
| a shader declared in a `.vs` file | compiled off the UI thread, swapped in at a frame boundary | kept |
| `i18n/*.toml` | patched in place | kept |
| an image, SVG or font under `assets/` | reloaded; only the nodes that show it repaint | kept |
| a game system in `.vs` | patched between two fixed ticks | World and compatible system state kept |
| Rust code, including `ui!` and `component!` bodies | rebuilt, then a [warm restart](#rust-changes-warm-restart) | carried over |

A `.vs` edit typically lands within a couple of milliseconds of being compiled. Structural edits — adding a node, wrapping a subtree in a `Column`, adding an `if` — are patches too, not restarts.

::: tip Put pages in `.vs` files
`.vs` files reload in place; inline `ui!` and `component!` blocks are Rust code and go through a Rust rebuild. Keep pages, themes and large components in `.vs` files for the fastest loop.
:::

## What state is kept

State is matched by the identity of its declaration — the component and the state's name — not by line number. Moving code around, adding siblings or reordering members keeps every value.

- **Same type**: the value is kept as is.
- **A safe conversion**: kept and converted — a wider integer (`I32` → `I64`), `F32` → `F64`, `T` → `Option<T>`, a record that gained a field with a default, an enum whose variants were reordered.
- **Incompatible**: that one state goes back to its initializer, the rest of the reload still applies, and you get a warning (`E5101`) naming the state.
- **Renamed or deleted**: a renamed state is a new state and starts from its initializer.
- **Added**: a new state starts from its initializer; the patch loses nothing, so it is a plain patch, not a scoped reset.

`viso run` names what each patch did to your state:

```text
✓ src/counter.vs patch r3 -> r4   2 ms   reset `label`, added `extra`, renamed `count` -> `taps` (from its initializer)   (scoped reset)
```

A rename is reported when a component loses its only state of a type and gains one of that type in the same edit. The JSON `dev` event carries the same names under `states` (`reset`, `added`, `dropped`, `renamed`); names only, never values.

Beyond your declared state, Viso carries what the user was in the middle of: which node has focus, scroll offsets, text being edited (including its selection and IME composition), the selected tab or navigation child, and running transitions.

### Migrating a state by hand

When a type change has no automatic conversion, write a migration function. It runs once, with the old value, when the reload commits:

```vs
@migrate(from: "I64")
fn positive(old: I64) -> Bool { old > 0 }
```

A `Bool` state that used to be an `I64` now starts as `old > 0` instead of resetting.

## When an edit is rejected

An edit that fails to parse, type-check or validate is rejected as a whole:

- the running app keeps its last good version, untouched;
- `viso run` prints the diagnostic, with its code and location;
- the app shows the error over its window until you fix or undo the edit.

Nothing is ever half applied: a patch that touches several files, or a view and a game, commits all of it or none of it.

## Rust changes: warm restart

Rust is compiled ahead of time, so Viso does not inject machine code into a running process. Instead:

1. `viso run` rebuilds in the background while the old app keeps running.
2. If the build fails, you see rustc's errors and the old app stays up.
3. If it succeeds, the old app hands over a snapshot of its state and exits; the new build starts and restores it before its first frame.

The snapshot carries the state of every view and game, the state cells your Rust `build` allocates (matched by where they are allocated), focus, scroll, text editing, and the window's size and position. On a quiet machine the app is unavailable for under 200 ms.

For state your app holds itself — a navigation stack in a Rust struct, say — register it with `AppCx::dev_state`:

```rust
impl Application for App {
    fn new(cx: &mut AppCx) -> Self {
        cx.dev_state(
            "history",
            || save_history(),            // old process: capture as bytes
            |bytes| load_history(bytes),  // new process: restore
        );
        App
    }
    // …
}
```

Outside `viso run` the closures are dropped and never called.

## Keeping state between sessions

By default a snapshot lives only in `viso run`'s memory. To pick up tomorrow where you left off today, pass `--keep-state`:

```bash
viso run --keep-state
```

When you stop the session, the app's state is written under `target/viso/dev/`, readable by you alone; the next `viso run --keep-state` restores it. Mark state that must never be written to disk with `@sensitive` — it is left out, as is the text of every secure field:

```vs
component Login {
    @sensitive state token = ""
    state user = ""
}
```

What you register with `AppCx::dev_state` is never written: it is handed over across warm restarts only, so it starts fresh in the next session. The same goes for the text of a `State<String>` your Rust allocates: Rust has no `@sensitive`, so its text crosses warm restarts but is not written to disk.

## Hot reload on every target

`viso run ios`, `viso run android` and `viso run web-gpu` run the same dev session as the desktop: `.vs` edits are patched in place and Rust edits warm restart, after the new build is packaged and installed.

On the DOM web targets the page is rebuilt instead: with `web-dom`, a `.vs` edit rewrites the page and reloads it without recompiling Rust; with `web-hybrid`, a `.vs` edit rebuilds the app and reloads the page. See [Web](/guide/web).

## Turning it off for a session

```bash
viso run --no-hot-reload
```

The session still watches and compiles every edit and reports its diagnostics, but sends nothing to the app. Use it to tell whether a problem comes from a reload or from your code.

## Release builds have none of this

Hot reload is a property of the **dev** build, not a runtime switch:

| | `dev` (what `viso run` builds) | `release`, `shipping` |
|---|---|---|
| Dev runtime and patch receiver | compiled in | absent |
| Network listener for patches | yes | absent |
| View behavior | bytecode, replaceable by patches | compiled to Rust |
| `.vs` parsing at startup | none | none |

There is no setting that turns hot reload back on in a release or shipping build — `Viso.toml` rejects one — and the release frame loop carries no per-frame check for it. `viso run` always builds `dev` and has no `--release`; to try a release build, use [`viso build --release`](/reference/cli#viso-build) or [`viso package`](/guide/packaging).

::: details How a dev session connects
`viso run` binds a loopback port and launches the app with its address and a random per-session token. The app connects, says which `.vs` files it mounted and which source it was built from, and from then on receives patches. Connections without the right token are dropped. On a simulator or emulator the same channel is forwarded; in the browser the page connects back to the dev server that served it.
:::

## Next

- [The `viso run` options](/reference/cli#viso-run)
- [Debugging the running app](/guide/debugging)
- [Troubleshooting edits that do not show up](/guide/troubleshooting#an-edit-does-not-show-up)
