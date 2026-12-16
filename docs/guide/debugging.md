# Debugging

Viso lets you look inside a running app from the terminal: its node tree and where each node is declared, why a node was repainted, what the last frame drew, and how long each phase of a frame took. This page covers `viso inspect`, `viso profile`, `viso dump`, `viso preview` and the game commands.

All of them work against the `viso run` session on your machine, or against a **headless run** they start themselves — no session needed. With `--json`, each prints machine-readable events, which is how the [editor extensions](/guide/editor-setup) build their Inspector and Profile views.

## `viso inspect`

With `viso run` running, open another terminal:

```bash
viso inspect                  # attach and follow what happens in the first window
viso inspect tree             # every node, window by window, with its box and source
viso inspect query '#save'    # the nodes a selector selects
viso inspect node '#save'     # everything the app holds for them
viso inspect frame            # what the last frame drew: counters, batches, caches
viso inspect state            # each state's value, and what reads it
viso inspect events           # input, focus changes, nodes marked dirty and why
viso inspect lint             # controls with no name, cut-off text, low contrast, overlaps
viso inspect drive 'click "Save"'   # play scenario steps against the running app
```

### The tree

```bash
viso inspect tree
```

prints every node, indented by depth, one per line — its type, name and styles, the `.vs` line that declares it, its box and its accessibility role and label:

```text
Button#save.Primary  src/home.vs:16:13  [24, 180 120×40]  button "Save"
```

### Selectors

Selectors look like CSS:

| Selector | Selects |
|---|---|
| `Button`, `Card` | nodes of a widget type, or the root of one of your components |
| `#save` | the node declared `node save: …` |
| `.Primary` | nodes a style applies to |
| `[role=check_box]`, `[checked]` | nodes by attribute: `role`, `label`, `hint`, `value`, `checked`, `selected`, `expanded`, `focused`, `focusable`, `shown`, `kind` |
| `Toolbar Button` | a descendant |
| `Toolbar > Button` | a direct child |
| `A, B` | either |

```bash
viso inspect query 'Toolbar > Button'
viso inspect query '[role=check_box][checked]'
viso inspect node 12:1          # a node by its ID, index:generation
```

The same selectors work in [UI scenarios](/guide/testing#finding-nodes).

### Why did this repaint?

```bash
viso inspect node '#count'
```

shows everything the app holds for a node: its resolved layout, style and content; its box in window and local coordinates; the chain of scrolled or translated ancestors; its current dirty classes; its interaction states (hovered, pressed, focused…); the route an event takes to it; the **states it is bound to**, with their current values and where they are declared; and the paint primitives it produced and the draw batches they landed in.

To watch it happen:

```bash
viso inspect events
```

```text
#12    f3     input  pointer_down (60, 20) → Button#tap 6:0
#14    f4     dirty  Text#count 5:0  measure, layout, paint, semantics  ← state taps = 2  src/app.vs:2:5
#15    f4     focus  none → TextInput#name 9:0
```

Each line is an input event and the nodes it reached, a focus move, or a node marked dirty — with the classes it invalidated and the cause: a state write, a computed value, an animation, a finished task, a reload, an asset, a window change. `--seconds <S>` stops after that long.

`viso run --inspect` prints the same stream inside the `viso run` terminal.

### What did the frame draw?

```bash
viso inspect frame
```

reports a window's last frame: counters (nodes, primitives, draw calls, batches, instances, upload bytes, culled primitives), every draw batch in submission order, the damage region it redrew, and the GPU resources and caches it holds — pipelines, glyph atlases, shaped runs, decoded and resident assets. `--window <N>` picks another window.

### What does a state hold?

```bash
viso inspect state
viso inspect state items --json
```

lists a window's states, view by view, then the cells the app's Rust code allocated, each named by the line that allocates it:

```text
window 0: 2 states
src/app.vs
  taps: I64 = 2  src/app.vs:2:5
      read by 5:0 (measure, layout, paint, semantics)
rust
  src/main.rs:20 = true
      read by 1 effect
```

A value is written as source would write it: a text's text, a list's items, a record's fields in declaration order, the first 32 of each. Under each state comes what reads it: the nodes a change to it marks, with the classes it invalidates, and how many computeds, effects and structure hooks (control flow, a router view) read it. A name selects the states of that name. `--window <N>` picks another window. A headless run lists its views' states only.

### What would trip a user up?

```bash
viso inspect lint
viso inspect lint --rule low-contrast --target headless --scenario login
```

looks over every window for four kinds of problem:

| Rule | Finds |
|---|---|
| `unnamed-interactive` | a node that takes focus or acts, with no label of its own or text inside it |
| `truncated-text` | text its box cuts off, or that drops lines or ends in an ellipsis |
| `low-contrast` | text below 4.5:1 contrast over the backgrounds under it (3:1 from 24 px), as WCAG asks |
| `overlap` | two controls in one layer whose visible boxes cross |

Each finding names the node and its source. `--rule` picks rules (repeat it for several). Findings exit `1`, so the command works as a CI check against a headless run.

### Drive the running app

`viso inspect drive` plays [scenario steps](/guide/testing#steps) against the first window of the running app, each once the app settles, and reports each:

```bash
viso inspect drive 'click button "Sign in"' 'wait for "Welcome"'
viso inspect drive 'clock pause' 'click "Menu"' 'clock advance 120' 'expect "Settings"'
viso inspect drive --file tests/ui/login.tape --json
```

```text
ok    click button "Sign in"
ok    wait for "Welcome"
```

The first failed step ends the run and exits `1`; a clock held with `clock pause` is let go when the steps end. It is handy for getting the app into a state by hand — or letting an agent do it — before you `inspect` it. `drive` needs a `viso run` session.

### Without a session

Every `inspect` command but `drive` runs headless with `--target headless`, optionally after a UI scenario plays:

```bash
viso inspect tree --target headless
viso inspect query 'Text' --target headless --scenario clicks
viso inspect events --target headless --scenario login
```

To attach to a session on a simulator or emulator, pass `--target ios` or `--target android` (and `--device` when several run). `viso inspect --run` starts `viso run` for you and attaches once the app connects; `--attach <id>` picks a session by the ID `viso run` reports.

## `viso profile`

```bash
viso profile                              # five seconds of the running app's frames
viso profile --frames 600                 # exactly 600 frames
viso profile ios --device iphone --seconds 10
viso profile headless --scenario scroll   # a headless run playing a scenario
viso profile --chrome trace.json          # also a Chrome trace, for Perfetto
viso profile --drive resize --frames 120  # the cost of resizing, frame by frame
```

For each frame it records the time of every phase — `input`, `flush`, `text`, `layout`, `style`, `paint`, `semantics`, `upload`, `submit` — the GPU time, and what the frame did: nodes, dirty nodes, measured and laid-out nodes, primitives, draw calls, batches, pipeline switches, uploads, shaped runs, glyph rasters, damage. The summary gives p50, p95 and the maximum of each. For a game, it also samples every fixed tick, phase by phase and system by system.

The full trace is written under `target/viso/traces/` (or `--output <path>`); `--chrome <path>` also writes Chrome trace-event JSON for Perfetto or `chrome://tracing`.

`--drive` puts the window through a change every frame while sampling, so you measure exactly that: `resize`, `rescale` (a DPI change) or `recreate` (the surface lost and made again).

### Counting allocations

To count heap allocations per frame, install the counting allocator in your app:

```rust [src/main.rs]
#[global_allocator]
static ALLOCATOR: viso::alloc::Counting = viso::alloc::Counting::system();
```

### Frame time on screen

```bash
viso run --profile-frame
```

draws the frame and GPU time (p50/p95 over the last second) in each window's corner, and prints a line a second in the terminal.

::: warning Measure release builds
A dev build is not optimized, and a simulator or emulator does not time like a device. For numbers you will compare, profile a headless run or a release build. GPU time is currently reported by the Metal backend and by headless runs; elsewhere it is listed as unavailable.
:::

## `viso dump`

The compiler's intermediate forms — for understanding what a view becomes, or reporting a compiler bug:

```bash
viso dump ui-ir src/app.vs           # the view a file mounts, node by node
viso dump reactive-ir Counter        # what each state of Counter invalidates
viso dump behavior-ir --symbol App.increment src/app.vs
viso dump module-graph               # every module and its imports
viso dump hir src/app.vs --out hir.txt
```

| Kind | Shows |
|---|---|
| `ast` | the syntax tree |
| `hir` | the typed HIR: members with their types, effects and reads |
| `ui-ir` | the retained-tree template of each view |
| `reactive-ir` | the binding edges and what each reactive source invalidates |
| `behavior-ir` | the code handlers and computed values compile to |
| `shader-ir` | the checked shader programs |
| `system-ir` | game systems in scheduler order, their hooks and states |
| `module-graph` | the modules, their files, imports and declarations |

`reactive-ir` is the quickest way to answer "what will this state change touch?".

## `viso preview`

Shows a single `.vs` file's component alone, headless, under a minimal set of capabilities — useful for generated code:

```bash
viso preview gen/card.vs
viso preview gen/card.vs Card --grant clipboard.write
```

The view gets only `ui.basic`, `gpu.draw.sandboxed` and `asset.read.package`, plus each `--grant`. A call to anything else is reported (`E6103`) and rolled back while the view keeps running. The result is a PNG and a tree under `target/viso/preview/`.

## Games

For projects with [game systems](/guide/game), talk to the game `viso run` is playing:

```bash
viso game peek movement Player.score               # read any state of a system
viso game record movement --output runs/jump.tape  # restart the World, record 10 s of play
viso game record movement --output runs/long.tape --seconds 30
viso game replay movement --seconds 3              # rerun the last 3 s on the code running now
```

`movement` names the game by its `.vs` file. `replay` is the tool for logic edits: change a system, save, and replay the last few seconds of play on the new code. A recorded tape replays with `viso test game --tape runs/jump.tape`.

## See what the CLI runs

```bash
viso build -v
```

`--verbose` prints the resolved configuration, every external program `viso` runs with its arguments, and how long each stage took. Secrets are shown as `<hidden>`.

## Next

- [Editor setup](/guide/editor-setup): the Inspector, Events and Profile views in VSCode.
- [`viso inspect` and `viso profile` options](/reference/cli#viso-inspect)
