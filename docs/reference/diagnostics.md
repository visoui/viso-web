# Diagnostics

Every problem Viso reports — in a `.vs` source, in `Viso.toml`, or in the tools around them — comes with a stable code. This page shows how to read a diagnostic, how to get the full explanation of any code with `viso explain`, and lists every code with a one-line meaning.

## Anatomy of a diagnostic

Here is a misspelled state name, as `viso check` prints it:

```text
error[E2001]: no value named `clciks` is in scope
 --> src/app.vs:8:28
  |
8 |                 on click { clciks += 1 }
  |                            ^^^^^^
2 |     state clicks = 0
  |           ------ `clicks` is declared here
  = note: did you mean `clicks`?
  = help: replace with `clicks`

checked `my_app`: 1 file, 1 error
```

| Part | What it tells you |
|---|---|
| `error[E2001]` | The severity and the stable code. Codes never change meaning. |
| `: no value named …` | The message, with the offending name folded in. |
| `--> src/app.vs:8:28` | The file, line and column of the primary span. |
| `^^^^^^` | The primary span: exactly what is wrong. |
| `------ label` | A related span, such as an earlier declaration or a cycle member. A related span in another file follows a `::: path:line:column` line. |
| `= note:` | Guidance beyond the one-line message. |
| `= help:` | A suggested fix. An error that carries no fix gets `` = help: run `viso explain <code>` ``. |
| `checked …` | The summary line: files checked, errors and warnings. |

Configuration problems look the same, pointing into `Viso.toml`:

```text
error[C0004]: unknown key `package.verison`
 --> Viso.toml:4:1
  |
4 | verison = "1.0.0"
  | ^^^^^^^
  = note: did you mean `version`?
```

Problems that have no source location, such as a missing SDK or a bad command line, print only the header, notes and the next command to run:

```text
error[DEVICE_AMBIGUOUS]: several android emulator profiles and no default
 = note: profiles: pixel, tablet
 = note: set a default with `[android] device = "pixel"` in `.viso/local.toml`
 = help: run `viso run android --device pixel`
```

### Fixes

A `help:` line is a fix. A fix either carries source edits or names a command to run. Edits are marked with how safe they are to apply unattended:

| Applicability | Meaning |
|---|---|
| `machine-applicable` | Certainly what was meant; tools may apply it without asking. |
| `maybe-incorrect` | A plausible guess, such as a nearest-name suggestion; a human should confirm it. |

In your editor, the language server offers each fix as a code action. See [Checking your code](/guide/checking).

## Severity

| Severity | Effect |
|---|---|
| `error` | The build cannot proceed. `viso check` exits `1`. |
| `warning` | Reported, but does not fail the command or change its exit code. |
| `note` | Informational, for example which reload tier a game edit takes. |

Each compiler code has a default severity, shown in the tables below. Accessibility and localization findings are warnings by default; make them errors with:

```bash
viso check --a11y strict   # E3704 and E3708 become errors
viso check --i18n strict   # E3705 becomes an error, and literal text is reported too
```

## Where diagnostics come from

| Source | When |
|---|---|
| `viso check` | Parses, type-checks and lowers every `.vs` file and validates `Viso.toml`, without building. |
| `viso check --cargo` | Also runs `cargo check` and reports its errors, with their Rust codes (`E0308`, …). |
| `viso build`, `viso run` | The same checks before every build. |
| The dev session | A rejected hot-reload edit keeps the last good revision and prints the codes it was rejected with. |
| The running app | Codes whose stage is `runtime` (budgets, arithmetic faults, capability denials) are raised while the app runs. |
| The language server | The same diagnostics as `viso check`, as you type. |

```bash
viso check                 # the project's .vs sources and Viso.toml
viso check ios             # as built for iOS
viso check --watch         # again after every save
```

During `viso run`, a rejected edit prints one line and the app keeps running the last good revision:

```text
✗ src/app.vs candidate       kept r41   E2001
```

All commands are covered in the [CLI reference](/reference/cli).

## `viso explain`

`viso explain` prints why a code is raised, an example that raises it, and how to fix it. It needs no project and accepts any code: compiler, configuration or CLI. Case does not matter.

```bash
viso explain E3101
viso explain C0006
viso explain ENV_LOCK_HELD
viso explain --list        # every code with its title
```

```text
E3101 Unknown Property
error, compiler, view

A node binds a property that its type's schema does not declare. Widgets expose a fixed schema, user components expose their `input`s, parent-provided properties such as `grid.row` come from the parent container; any other name is rejected. The usual cause is a misspelling, and the diagnostic suggests the nearest known name. In a `style`, a property that is not styleable is reported the same way.

Example:
    component A {
        view {
            Text("a") { opacty: 0.5 }
        }
    }

Fix:
  Use a property the schema declares (often the suggested spelling); query the schema to see every property of the type.

    Text("a") { opacity: 0.5 }

Suggested actions:
  viso schema <Component>
  viso schema <Component> --json
```

The second line lists the default severity (compiler codes only), who raises the code (`compiler`, `config` or `cli`) and the compiler stage. A reserved code says `reserved: specified, not raised yet`.

An unknown code fails with `EXPLAIN_UNKNOWN` and suggests the nearest codes. A Rust compiler code such as `E0308` is recognized as one, and you are pointed at `rustc --explain E0308`.

## JSON output

With `--json`, every command writes JSON Lines to stdout. Each diagnostic is one `diagnostic` event, the same shape for compiler, configuration and CLI codes. The payload of the `E3101` from a misspelled `width`, formatted:

```text
{
  "schema_version": "1.0",
  "severity": "error",
  "code": "E3101",
  "message": "`Column` has no property `widht`",
  "primary": {
    "file": "src/app.vs", "byte_start": 85, "byte_end": 90,
    "line": 6, "column_utf16": 13, "end_line": 6, "end_column_utf16": 18
  },
  "related": [],
  "expected": [],
  "actual": null,
  "notes": ["did you mean `width`?"],
  "fixes": [{
    "title": "replace with `width`",
    "applicability": "maybe-incorrect",
    "edits": [{ "file": "src/app.vs", "byte_start": 85, "byte_end": 90, "replacement": "width" }]
  }]
}
```

`viso explain <code> --json` answers with a `result` event whose payload holds `code`, `producer`, `severity`, `stage`, `title`, `explanation`, `example`, `example_kind` (`source` or `text`), `fix`, `fixed` and `suggested_commands`, plus `reserved: true` for reserved codes. The last event of every run is a `summary` with the exit code.

## Code families

| Family | Raised by | Covers |
|---|---|---|
| `E1xxx` | Compiler | Language version, identifiers, literals and tokens, keywords, syntax |
| `E2xxx` | Compiler | Names, types, traits and generics, patterns, closures, effects, capabilities, keys |
| `E3xxx` | Compiler | Views: properties, events, slots, `for` keys, styles, accessibility, localization, assets |
| `E4xxx` | Compiler | Tasks and `await`, effects and reactive cycles, resources, `start` |
| `E5xxx` | Compiler | Hot reload and stable identity |
| `E6xxx` | Compiler | Native declarations and capabilities |
| `E7xxx` | Runtime | Execution and memory budgets, arithmetic and index faults |
| `E8xxx` | Compiler | Shaders |
| `E9xxx` | Compiler | Games: systems, the simulation, persistence, input, audio |
| `C0xxx` | Configuration | `Viso.toml`, profiles, `VISO_*` variables, targets, workspaces |
| `CLI_*`, `ENV_*`, … | CLI | The tools themselves: environment, build, packaging, devices, tests |

Within a compiler family, the second digit narrows the topic: `E31xx` are property bindings, `E32xx` events, `E35xx` slots, and so on. Codes in the `E0xxx` range are Rust's, not Viso's.

## Compiler codes

Reserved codes are specified but not raised yet.

### E1 — Lexing and syntax

| Code | Severity | Stage | Meaning |
|---|---|---|---|
| E1001 | error | manifest | The `language` version in `Viso.toml` is not the one this compiler implements. |
| E1101 | error | resolve | Two declarations differ only in Unicode normalization. |
| E1102 | warning | lex | An identifier mixes scripts that look alike, such as a Cyrillic `а` in a Latin word. |
| E1201 | error | lex | A string, raw string or character literal is never closed. |
| E1202 | error | lex | A `/*` comment reaches the end of the file. |
| E1203 | error | lex | A numeric literal is malformed. |
| E1204 | error | lex | A number has a suffix that is not a known unit or numeric type. |
| E1205 | error | lex | A string or character contains an undefined or malformed escape. |
| E1206 | error | lex | A `_` digit separator is not between two digits. |
| E1207 | error | lex | A color literal is not `#` and 3, 4, 6 or 8 hex digits. |
| E1208 | error | lex | A character literal does not hold exactly one character. |
| E1209 | error | lex | The source contains a character that cannot appear in Viso text. |
| E1210 | error | lex | A raw string uses more than 255 `#` delimiters. |
| E1301 | error | parse | A strict keyword such as `fn` or `type` is used as a name. |
| E1401 | error | parse | An opening `(`, `[` or `{` is never closed. |
| E1402 | error | parse | A closing `)`, `]` or `}` has nothing to match. |
| E1403 | error | parse | Tokens that cannot begin a declaration, member or statement here. |
| E1404 | error | parse | A required token is missing, such as `=`, `:` or a `;` between items on one line. |
| E1405 | error | parse | An expression is expected here. |
| E1406 | error | parse | Nesting is deeper than 256 levels. |
| E1407 | error | parse | A file has more than 2^20 significant tokens. |

### E2 — Names, types and effects

| Code | Severity | Stage | Meaning |
|---|---|---|---|
| E2001 | error | resolve | A name refers to nothing in scope. |
| E2002 | error | resolve | A name refers to more than one declaration. |
| E2003 | error | resolve | Values depend on each other in an initialization cycle. |
| E2004 | error | parse | Generic arguments in an expression need a turbofish (`::<T>`) or a `const` marker. |
| E2005 | error | resolve | A mountable source declares no component. |
| E2006 | error | resolve | A source declares several components and does not say which one is mounted. |
| E2101 | error | resolve | There is no `Float` type; use `F32` or `F64`. |
| E2102 | error | type | A numeric conversion that is not lossless widening must be explicit. |
| E2103 | error | type | An expression's type does not match what its position expects. |
| E2104 | error | type | A `state` initializer reads a state declared after it, a `computed` or a `resource`, directly or through a `fn`. |
| E2105 | error | type | Computed values depend on each other in a cycle, or a computed on itself, directly or through the `fn`s they call. |
| E2106 | error | type | A `MixedLength` such as `100% - 8dp` cannot become a concrete unit before layout. |
| E2107 | error | type | An operation on lengths has no meaning before layout. |
| E2108 | error | type | A string hole shows a value whose type has no `Display`. |
| E2109 | error | type | A length is divided by a constant zero. |
| E2110 | error | type | The assignment target is not a `state`, `let mut`, `mut` parameter or a path into one. |
| E2111 | error | type | `env`, `theme` or `tr` is read outside the scope that provides it. |
| E2112 | error | type | A compile-time native or tick-duration argument is rejected. |
| E2113 | error | type | Nested `Option` (reserved: retired, `Option<Option<T>>` is an ordinary type). |
| E2201 | error | type | A generic argument does not satisfy its trait bound, or an `impl` does not match its trait. |
| E2202 | error | type | Two impls of a trait can apply to the same type. |
| E2203 | error | type | Generic instantiation exceeds its depth, count or size limit. |
| E2301 | error | type | A `match` does not cover every value. |
| E2302 | warning | type | A match arm can never run because earlier arms cover it. |
| E2303 | error | type | A `let`, `for` or closure parameter pattern can fail to match. |
| E2401 | error | type | A closure's parameter types cannot be inferred. |
| E2501 | error | effect | A call is not allowed in this kind of body. |
| E2502 | error | effect | A view or computed value has a side effect. |
| E2601 | error | effect | A call needs a capability its caller does not have. |
| E2701 | error | type | A resource or view `for` key's type cannot be a `StableKey`. |
| E2702 | error | runtime | Two rows of a keyed `for` have the same key (reserved). |
| E2801 | error | parse | A record expression in an `if`/`while`/`for`/`match` head needs parentheses. |
| E2802 | error | parse | A non-associative operator is chained, as in `a < b < c`. |
| E2803 | error | type | `break`, `continue` or `return` is used where it is not allowed. |

### E3 — Views

| Code | Severity | Stage | Meaning |
|---|---|---|---|
| E3001 | error | view | `child` is a reserved word in a view. |
| E3002 | error | view | A view block that must produce one root produces zero or several (reserved). |
| E3003 | error | view | A node has bare children but its type has no default slot. |
| E3101 | error | view | A node binds a property its type does not declare. |
| E3102 | error | view | A property is bound more than once in one node or style. |
| E3103 | error | view | `bind` is used on a property that is not two-way. |
| E3104 | error | view | A percent length reaches a property that has no percent basis. |
| E3105 | warning | view | At run time, a percent length had no definite basis during layout. |
| E3106 | warning | view | At run time, a length resolved to infinity or NaN. |
| E3107 | error | view | The right side of `bind` is not a writable state lens. |
| E3108 | error | view | A grid's `areas` or a child's `grid.*` names no cells. |
| E3109 | error | view | A primary property is misplaced, duplicated or declared wrongly. |
| E3201 | error | view | An event handler uses the removed arrow syntax `on event => …`. |
| E3202 | error | view | A handler names an event the node does not have, or an `emit` does not match its event. |
| E3301 | error | view | A `preserve` name is not a static string unique in its component. |
| E3401 | error | view | A view `for` has no `key`. |
| E3402 | warning | view | Repeated content with per-item state has no stable key. |
| E3501 | error | view | A slot fill names a slot the component does not have. |
| E3502 | error | view | A slot is placed or filled more than once, or ambiguously. |
| E3701 | error | view | An `@bindable` input is paired wrongly with its event. |
| E3702 | error | view | A parent-provided property (`grid.*`, `stack.*`, `absolute.*`) is on a node whose parent does not provide it. |
| E3703 | error | view | A `transition` targets a property that cannot animate, or has the wrong type. |
| E3704 | warning | view | An interactive node has no role or accessible name. |
| E3705 | warning | view | Localizable text is built by concatenation or literal formatting. |
| E3706 | error | view | A `tr` key or argument does not match the message catalog, or the catalog has an error. |
| E3707 | error | view | A `VirtualList` item template is misused. |
| E3708 | warning | view | An interactive node cannot be operated from the keyboard. |
| E3709 | error | view | A property the runtime does not support yet has a non-default value (reserved). |
| E3710 | error | view | `@styleable` or `@selector` is misused. |
| E3711 | error | view | Part of the view cannot be lowered to something the runtime mounts. |
| E3712 | error | view | An `@migrate` function is declared wrongly. |
| E3713 | error | view | An `asset("…")` path is invalid, missing or not a supported file type. |
| E3714 | error | view | A `@shared` state is invalid: wrong place, no key, a key at two types, or a sharing component inside another's view. |

### E4 — Async, reactivity and resources

| Code | Severity | Stage | Meaning |
|---|---|---|---|
| E4101 | error | async | `await` is used outside a `task`. |
| E4102 | error | async | A task reads mutable state after it suspends. |
| E4201 | error | effect | An effect reads a value missing from its `when (…)` list. |
| E4202 | error | runtime | State updates keep scheduling each other within a frame. |
| E4203 | error | effect | An effect's `run` policy does not fit its dependencies. |
| E4204 | error | runtime | Layout and the adaptive environment never settle within a frame. |
| E4301 | error | resource | A `resource` is missing `load` or `key`, or has one twice. |
| E4302 | error | resource | A resource or task policy is invalid, repeated or conflicting. |
| E4401 | error | async | `start` or a resource `load` does not call a task. |
| E4501 | error | async | A started task has no owning component instance. |

### E5 — Hot reload and identity

| Code | Severity | Stage | Meaning |
|---|---|---|---|
| E5101 | warning | hot_reload | A reload reset a state because its value could not be carried into the new type. |
| E5102 | error | hot_reload | Two states of the new build claim one stable identity; the reload is rejected. |
| E5103 | note | hot_reload | The reload tier a game edit takes and the changes behind it. |
| E5104 | error | resolve | Two declarations in a module share one `@stable("id")`. |
| E5105 | error | resolve | `@sensitive` is not on a component `state`. |

### E6 — Natives and capabilities

| Code | Severity | Stage | Meaning |
|---|---|---|---|
| E6101 | error | native | A native declaration does not match the native schema. |
| E6102 | error | native | A native value is used against its ownership or thread domain. |
| E6103 | error | runtime | A native's capability was not granted. |
| E6104 | error | native | A native has no implementation on the target being built. |

### E7 — Runtime faults

| Code | Severity | Stage | Meaning |
|---|---|---|---|
| E7101 | error | runtime | A behavior call exceeded its instruction, call-depth or native-call budget. |
| E7102 | error | runtime | Behavior code exceeded its memory budget. |
| E7103 | error | runtime | Integer overflow, division by zero or an out-of-range shift. |
| E7104 | error | runtime | A list index is out of bounds. |
| E7105 | error | runtime | A function cannot run at all, such as a missing body, native or required input. |
| E7106 | error | runtime | A native function returned an error or panicked. |

### E8 — Shaders

| Code | Severity | Stage | Meaning |
|---|---|---|---|
| E8101 | error | shader | A shader uses a host-only type. |
| E8102 | error | shader | A shader uses `F64`; shaders compute in 32-bit types. |
| E8103 | error | shader | A shader loop has no static upper bound. |
| E8104 | error | shader | A uniform or instance member has no GPU buffer layout. |
| E8105 | error | shader | A construct outside the shader subset, such as a closure or recursion. |
| E8106 | error | shader | A render shader breaks a stage rule for its entries, builtins or varyings. |
| E8107 | error | shader | A brush shader used by a `ShaderView` or a node's `paint` breaks the brush profile. |

### E9 — Games and simulation

| Code | Severity | Stage | Meaning |
|---|---|---|---|
| E9101 | error | simulation | `@before`/`@after` orders systems in a cycle. |
| E9102 | error | runtime | A fixed tick exceeded its instruction or native-call budget. |
| E9103 | error | simulation | Simulation code reaches local or presentation state. |
| E9104 | error | simulation | Simulation code uses a non-deterministic source. |
| E9105 | error | simulation | A simulation state's type cannot be snapshotted. |
| E9106 | error | simulation | An `@persist` state is invalid: duplicate key, unpersistable type or wrong place. |
| E9107 | warning | simulation | An input action has no binding for a device the target has. |
| E9108 | error | simulation | An `AudioProcess` hook blocks or allocates on the realtime thread. |
| E9109 | error | simulation | A `system` declares UI members, calls `start` or calls `tr`. |
| E9110 | error | simulation | `@probe` is not on a system's simulation `state`. |
| E9111 | error | runtime | A persisted state failed to load, convert or store. |
| E9112 | error | simulation | An `@query` function is declared wrongly. |
| E9113 | error | runtime | A rollback session has a plugin or physics engine that cannot save every tick. |
| E9114 | error | runtime | A multiplayer session's build declares no `[simulation] net` model. |
| E9115 | error | simulation | `@every(n)` is misused. |
| E9116 | error | runtime | The physics engine named in `[simulation] physics` is not installed. |

## Configuration codes

Configuration codes come from reading `Viso.toml`, the `VISO_*` environment variables and the command's target. Their severity depends on where they are raised; most are errors. Check a manifest on its own with `viso config validate`, and see [`Viso.toml`](/reference/viso-toml) for every key.

| Code | Meaning |
|---|---|
| C0001 | No `Viso.toml` in this directory or any parent. |
| C0002 | `Viso.toml` exists but cannot be read. |
| C0003 | `Viso.toml` is not valid TOML. |
| C0004 | An unknown key, usually a misspelling; the nearest key is suggested. |
| C0005 | A value has the wrong TOML type. |
| C0006 | A required key is missing, such as `[package] name`, or a key packaging needs. |
| C0007 | A value is outside the accepted set or range. |
| C0008 | Hot reload cannot be enabled in a release or shipping profile. |
| C0009 | An unknown build profile. |
| C0010 | A `VISO_*` environment variable does not parse. |
| C0011 | The target is not available in this build or on this host. |
| C0012 | A workspace member has no `Viso.toml`. |
| C0013 | A linked package's platform fragment (`Info.plist`, `manifest.xml`, …) does not read. |
| C0014 | Two platform fragments declare one thing differently. |

## CLI codes

The CLI's own codes are named by what failed. Each maps to exactly one exit code.

| Exit | Meaning |
|---|---|
| `0` | Success. |
| `1` | Sources, configuration or tests failed: diagnostics, failed expectations, snapshot mismatches. |
| `2` | The command line was wrong. |
| `3` | The environment is missing something: an SDK, a tool, a device; or a lock is held. |
| `4` | The build failed. |
| `5` | Running failed: the app crashed, or a test runner crashed. |
| `6` | Packaging, signing or exporting failed. |
| `7` | An internal or protocol failure. |
| `130` | Interrupted. |

### Usage and internal

| Code | Exit | Meaning |
|---|---|---|
| CLI_USAGE | 2 | The command line did not parse, or asks for something the command does not do. |
| INTERNAL_PANIC | 7 | The CLI failed on its own; this is a bug in Viso. |

### Environment

| Code | Exit | Meaning |
|---|---|---|
| ENV_CURRENT_DIR | 3 | The current directory cannot be read. |
| ENV_STDOUT | 3 | Standard output cannot be written. |
| ENV_SOURCE_UNREADABLE | 3 | A source file the command needs cannot be read. |
| ENV_CARGO_MANIFEST | 3 | The project root has no `Cargo.toml`. |
| ENV_CARGO | 3 | Cargo cannot be run. |
| ENV_NO_EXECUTABLE | 3 | The build produced no executable, or more than one. |
| ENV_DEV_CHANNEL | 3 | The dev channel cannot be opened. |
| ENV_DEVICE | 3 | The simulator or emulator toolchain is missing or failed. |
| ENV_DEVICE_TARGET | 3 | The device target runs on its board, not on this machine. |
| ENV_DEPLOY | 3 | The board cannot be reached, or the app cannot be copied to it. |
| ENV_EMULATE | 3 | The device target's profile cannot be emulated on this machine. |
| ENV_NO_DEV_SESSION | 3 | No `viso run` session is running for the project, or it cannot be reached. |
| ENV_TAPE_WRITE | 3 | A recorded tape cannot be written. |
| ENV_TEST_INPUT | 3 | A test scenario or tape cannot be found or read. |
| ENV_SNAPSHOT_TARGET | 3 | Snapshots are not taken on that target here. |
| ENV_SNAPSHOT_WRITE | 3 | A golden snapshot, or a comparison result, cannot be written. |
| ENV_LSP | 3 | `viso-lsp` is not found or cannot be started. |
| ENV_DUMP_WRITE | 3 | The dump cannot be written to the `--out` file. |
| ENV_SOURCE_WRITE | 3 | A source file the command rewrites cannot be written. |
| ENV_LOCK_HELD | 3 | Another `viso` process holds a lock the command needs. |
| ENV_REMOVE | 3 | A file or directory cannot be removed. |
| ENV_BUILD_WRITE | 3 | The build's output cannot be written. |
| ENV_TOOL | 3 | A tool the build needs is not installed or cannot be run. |
| ENV_TEST_TARGET | 3 | The test domain does not run on that target here. |
| ENV_RUST_TOOLCHAIN | 3 | Rust is not installed, or is older than Viso needs. |
| ENV_RUST_TARGET | 3 | The Rust standard library for a needed target is not installed. |
| ENV_GPU | 3 | The host has no GPU backend Viso renders with. |
| ENV_ANDROID_SDK | 3 | No Android SDK with its NDK, build tools and a platform is found. |
| ENV_ANDROID_LIBRARY | 3 | An Android library a package declares cannot be resolved or fetched. |
| ENV_ANDROID_LICENSE | 3 | An Android component license is not accepted. |
| ENV_DOWNLOAD | 3 | A toolchain archive or asset pack cannot be downloaded. |
| ENV_DOWNLOAD_INTEGRITY | 3 | A downloaded archive is not the one pinned. |
| ENV_INSTALL | 3 | A verified archive cannot be unpacked into place. |
| ENV_OFFLINE | 3 | `--offline` was given and something needs downloading. |
| ENV_IOS_HOST | 3 | The iOS Simulator runs on macOS only. |
| ENV_XCODE | 3 | Xcode is not installed, or not the selected developer directory. |
| ENV_XCODE_LICENSE | 3 | The Xcode license is not accepted. |

### Build, package and export

| Code | Exit | Meaning |
|---|---|---|
| BUILD_FAILED | 4 | `cargo build` failed. |
| BUILD_WEB_NO_FONTS | 4 | A web build packages no font, so its text does not draw. |
| BUILD_PACKAGE | 4 | The built app cannot be packaged for its target. |
| PACKAGE_SIGNING | 6 | The package cannot be signed as `--signing` asks. |
| PACKAGE_UNSIGNED | 6 | The package is signed short of what its platform needs to install elsewhere. |
| PACKAGE_ARCHIVE | 6 | The package or its archive cannot be made. |
| PACKAGE_UPDATE_KEY | 6 | The update signing key is not the project's. |
| PACKAGE_UPDATE_UNSIGNED | 6 | The package carries no update entry: no update signing key is set. |
| PACKAGE_UPDATE_FEED | 6 | The update feed cannot be made from the entries given. |
| PACKAGE_SYMBOLS | 6 | The package keeps no debug symbols: no tool splits them off the program. |
| EXPORT_HTML_DYNAMIC_REQUIRED | 1 | `--static` was asked for, but the view changes while it runs. |
| EXPORT_HTML_GPU_ONLY_NODE | 1 | A node only the Viso renderer can draw has no HTML form. |
| EXPORT_SOLID_GPU_ONLY_NODE | 1 | A node only the Viso renderer can draw has no SolidJS form. |
| EXPORT_UNSUPPORTED | 1 | Part of the view has no form the exporter writes. |
| EXPORT_BUDGET | 1 | The exported view exceeds a limit of the export budget. |
| EXPORT_NO_VIEW | 1 | The project has no view to export. |
| EXPORT_CONFLICT | 6 | The export directory holds files the export did not write, or that were edited since. |
| EXPORT_WRITE | 6 | The export cannot be written. |

### Web targets

| Code | Exit | Meaning |
|---|---|---|
| WEB_GPU_ONLY_NODE | 1 | A node only the Viso renderer can draw is in a `web-dom` page. |
| WEB_DOM_UNSUPPORTED | 1 | Part of the view has no form in a `web-dom` page. |
| WEB_DOM_NO_VIEW | 1 | The project has no view for its `web-dom` page. |
| WEB_HYBRID_NO_ISLAND | 1 | A `web-hybrid` page's view has no `Island`. |

### Running and testing

| Code | Exit | Meaning |
|---|---|---|
| RUN_APP_FAILED | 5 | The app cannot be launched, crashed, or exited with a failure. |
| RUN_TEST_CRASHED | 5 | A test runner cannot start, crashed, or ended without its report. |
| RUN_SNAPSHOT_FAILED | 5 | A scenario's snapshot cannot be taken. |
| RUN_SHEET_FAILED | 5 | A game scenario's frame sheet cannot be drawn. |
| TEST_INPUT_INVALID | 1 | A test scenario or tape does not parse or does not fit the build. |
| TEST_SNAPSHOT_MISMATCH | 1 | A snapshot differs from its golden. |
| TEST_SNAPSHOT_MISSING | 1 | A snapshot has no golden, or a golden has no snapshot. |
| TEST_SNAPSHOT_INVALID | 1 | A golden snapshot or its sidecar does not read. |
| TEST_EXPECTATION | 1 | A test's expectation was not met. |
| EXPLAIN_UNKNOWN | 1 | No diagnostic code has that name. |

### Projects and devices

| Code | Exit | Meaning |
|---|---|---|
| NEW_NAME_INVALID | 2 | The package name is not one Cargo accepts. |
| NEW_PATH_TAKEN | 2 | The project directory is a file, or already holds files. |
| NEW_FRAMEWORK | 2 | The `--framework` path is not the `viso` crate or a checkout holding it. |
| NEW_GIT | 3 | Git cannot make the new project a repository. |
| NEW_WRITE | 7 | The project's files cannot be written; nothing was left behind. |
| DEVICE_MISSING | 3 | No simulator or emulator profile exists. |
| DEVICE_UNKNOWN | 2 | `--device` or the configured default names no profile. |
| DEVICE_AMBIGUOUS | 2 | Several profiles exist and none is the default. |
| DEVICE_ID_INVALID | 2 | The profile ID is not a valid ID. |
| DEVICE_EXISTS | 2 | A profile with that ID already exists. |
| DEVICE_SYSTEM | 3 | No installed system image or runtime fits the profile. |
| ANDROID_API_UNSUPPORTED | 2 | The Android API level is not one Viso can install. |
| ANDROID_API_NOT_INSTALLED | 2 | The Android API level is not installed in Viso's SDK. |
| ANDROID_API_IN_USE | 2 | An emulator profile runs the Android API level being removed. |
| ANDROID_ADB_FAILED | 3 | `adb` reported a failure. |
| IOS_RUNTIME_INVALID | 2 | The iOS runtime given is not a version. |
| IOS_RUNTIME_MISSING | 2 | The iOS runtime is not installed, and installing it was not asked for. |
| IOS_RUNTIME_NOT_INSTALLED | 2 | No installed iOS Simulator runtime has the version given. |
| IOS_RUNTIME_IN_USE | 2 | A simulator profile runs the iOS runtime being removed. |
| IOS_RUNTIME_BUNDLED | 2 | The iOS runtime is not a disk image `simctl` can delete. |

### Dev tools

| Code | Exit | Meaning |
|---|---|---|
| DUMP_INPUT | 2 | The file given to `viso dump` is not a `.vs` source of the project. |
| INSPECT_SELECTOR | 2 | The selector given to `viso inspect query` does not parse. |
| INSPECT_UNSUPPORTED | 3 | The app's inspector cannot tell what was asked. |
| INSPECT_LINT | 1 | `viso inspect lint` found something a user would stumble on: an unnamed control, cut-off text, low contrast or overlapping controls. |
| INSPECT_ANSWER_INVALID | 7 | The app's inspection did not arrive whole or did not decode. |
| PROFILE_APP_GONE | 5 | The app closed or crashed while it was profiled. |
| PROFILE_WRITE | 3 | The profile's trace cannot be written. |
| PROFILE_ANSWER_INVALID | 7 | The app's frames did not arrive whole or did not decode. |
| GAME_NOT_RUNNING | 3 | No mounted view of the named file runs a game. |
| GAME_AMBIGUOUS | 2 | The game's name matches more than one mounted view. |
| GAME_UNKNOWN_STATE | 1 | The game has no such system or state. |
| GAME_BUSY | 3 | The game is replaying a tape or is already being recorded. |
| GAME_NO_HISTORY | 3 | The game keeps no history to replay yet. |
| GAME_ENDED | 5 | The game ended before the recording did. |
| GAME_FAULT | 5 | The world did not restart for the recording. |
| GAME_BAKE | 1 | A scene did not bake into a level. |
| GAME_ANSWER_INVALID | 7 | The running session's answer did not decode or outgrew a dev frame. |
