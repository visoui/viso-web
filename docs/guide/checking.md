# Checking and formatting

Viso checks your sources before anything runs. This page covers `viso check`, which finds problems without building; `viso fmt`, which lays `.vs` files out the one canonical way; `viso explain`, which tells you what a diagnostic means; and `viso schema`, which shows what a widget accepts.

## `viso check`

```bash
viso check
```

```text
checked `my_app`: 1 file, no problems
```

`viso check` parses and type-checks every `.vs` file, resolves names and imports, validates properties, events and native calls against their schemas, checks the reactive graph, shaders, message catalogs and asset references, lowers each view the way the build will, and validates `Viso.toml` — all without running Cargo. It is fast enough to run on every save.

A problem is printed at its line, with what was expected and, usually, the fix:

```text
error[C0006]: `package.version` is required to package
 = note: add `version = "1.0.0"` under `[package]`
```

### Check as you work

```bash
viso check --watch
```

checks again after every change until you press Ctrl-C. Your editor gets the same diagnostics as you type through the [language server](/guide/editor-setup).

### Check for a target

```bash
viso check ios
viso check web-dom
```

With a target, `viso check` resolves the configuration as that target's build would, and checks your sources against what its devices have: touch on iOS, Android and the web; keyboard, mouse and gamepad on the desktop. Without one, it checks for this machine plus the mobile targets `Viso.toml` configures.

`viso check web-dom` and `viso check web-hybrid` also lower the page, and report anything a DOM page cannot express — a GPU-only node, say — with the alternative to use.

### Check the Rust code too

```bash
viso check --cargo
```

Rust is not checked by default, to keep `check` fast. `--cargo` runs `cargo check` with the target's Rust target, features and profile, and reports its errors as diagnostics with their spans.

### Strict accessibility and localization

Accessibility and localization findings are warnings by default. Make them errors when you are ready:

```bash
viso check --a11y strict    # missing labels and roles are errors
viso check --i18n strict    # text shown without `tr`, and literal text, are errors
```

The templates pass both, so a new project can turn them on from day one. See [Accessibility](/guide/accessibility) and [Localization](/guide/i18n).

::: tip In CI
```bash
viso fmt --check
viso check --a11y strict --i18n strict --json
```
`--json` turns the output into one JSON event per line; the exit code is `0` with no errors and `1` with any.
:::

## `viso fmt`

```bash
viso fmt                  # the .vs files of src/ and tests/, and Viso.toml
viso fmt src/app.vs       # one file, or a directory
viso fmt --check          # write nothing; fail when a file is not formatted
viso fmt --simplify       # write each value short first
```

There is one canonical layout and no options to argue about. Only files whose text changes are written. A file that does not parse is reported and left as it is.

`--check` exits `1` and names each file that would change, with the first line that differs — use it in CI. In `Viso.toml` only spacing is normalized; keys, values, order and comments stay as you wrote them.

`--simplify` first rewrites each value of your package's files the short way: `center` for `Align::center`, `{ width: 1dp }` for `Border { width: 1dp }`, `top(16dp)` for `CornerRadius::top(16dp)`, `640dp` for `Option::Some(640dp)` where a value is promoted. The compiler checks every rewrite: one that would add an error, or keep the view from mounting, is left as you wrote it. In your editor, the language server offers each of these rewrites as a code action.

The language server formats with the same layout, so format-on-save in your editor and `viso fmt` always agree.

## `viso explain`

Every diagnostic has a stable code. `viso explain` says why it is raised and how to fix it:

```bash
viso explain C0006
```

```text
C0006 required configuration key is missing
config

A key the configuration needs is absent: `[package] name` everywhere, and the keys
a packaging step needs when it runs.

Fix:
  Add the key to `Viso.toml`.

Suggested actions:
  viso config validate
```

```bash
viso explain E3101            # a compiler code
viso explain ENV_LOCK_HELD    # a CLI code
viso explain --list           # every code with its title
```

| Family | Raised by |
|---|---|
| `E####` | the compiler: syntax, names, types, effects, capabilities, shaders, hot reload |
| `C####` | `Viso.toml` and the `VISO_*` environment |
| `CLI_*`, `ENV_*`, `BUILD_*`, `RUN_*`, `TEST_*`, `DEVICE_*`, `PACKAGE_*`, `EXPORT_*`, … | the CLI itself |

The full list is in the [Diagnostics reference](/reference/diagnostics).

## `viso schema`

The typed interface of anything you can use in a view — a widget, your own component, a native function or a type:

```bash
viso schema Button                 # a widget's properties and events
viso schema Button.text            # one member
viso schema viso::widgets::Button  # by full path
viso schema text::upper            # a native function
viso schema --search text          # every symbol and member whose path contains `text`
viso schema --list widgets         # widgets, components, natives or types
```

Your own components appear too, with the file and line that declare them. With `--json`, the answer is a single `result` event — handy for tools and AI agents that write `.vs` code.

## Next

- [Testing](/guide/testing)
- [Debugging](/guide/debugging), including `viso dump`
- [Every `viso check` option](/reference/cli#viso-check)
