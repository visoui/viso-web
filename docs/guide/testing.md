# Testing

`viso test` runs every kind of test a Viso project has — Rust unit tests, UI scenarios, snapshot comparisons and deterministic game tapes — headless, in parallel, the same on every machine. This page shows how to write each kind and how to run them.

## `viso test`

```bash
viso test                  # every domain: unit, ui, game
viso test unit             # cargo test
viso test ui               # every scenario under tests/ui/
viso test ui clicks        # one scenario: tests/ui/clicks.tape
viso test game             # every tape under tests/game/
```

Each case prints one line, and the run ends with a count:

```text
test ui clicks ... ok
test result: ok. 1 passed; 0 failed; 0 skipped
```

When you run every domain, one with nothing to run here — no `tests/game/`, say — is reported as skipped. When you name a domain that has nothing to run, that is an error.

| Option | Meaning |
|---|---|
| `--filter <PATTERN>` | only the cases whose name contains `PATTERN` |
| `--exact` | `--filter` names a case exactly |
| `--fail-fast` | stop at the first failed case |
| `--nocapture` | show what every case writes, not only a failed one's |
| `--jobs <N>` | run at most `N` cases at once |

## Unit tests

`viso test unit` runs `cargo test` for the project's Rust code and reports each test the harness ran as a case. Write them as you would in any Rust crate.

## UI scenarios

A UI scenario is a text file under `tests/ui/`, one step per line, `#` for comments. It drives the app the way a user does — input goes through the platform, the same route a real click takes — and checks what the app shows through its **accessibility tree**:

```text [tests/ui/clicks.tape]
# The counter counts each click.
expect "0 clicks"
click button "Click me"
expect "1 click"
click "Click me"
expect "2 clicks"
```

Because scenarios read the accessibility tree, a scenario that passes also proves your controls have labels a screen reader can announce.

### Steps

```text
surface 390x844@3            header, optional: window size and scale
settle 30                    header, optional: frames to wait for the app to settle (default 120)
click <node>                 move the pointer to the node's center, press, release
hover <node>
type "hello"                 commit text to the focused node
key Primary+Shift+Z          Primary is Command on Apple platforms, Control elsewhere
scroll <node> 0 240          scroll over the node, in logical pixels
wait 30                      let 30 frames run
wait for "Saved"             let frames run until the node is shown (at most 600)
wait for button "Retry" 60   … or at most 60 frames
clock pause                  hold the clock: animations and timers stop
clock advance 250            move the clock on by 250 ms, held or not
clock resume                 let the clock go on
expect "Saved"               a node with this label is shown
expect no "Error"            no such node is shown
expect checkbox "Agree" checked
expect slider "Volume" value 0.5
expect snapshot "home"       take a snapshot and compare it to its golden
```

### Finding nodes

A node is found by:

- its accessible label: `"Save"`;
- its role and label: `button "Save"`, `checkbox "Agree"`, `text_field "Name"`;
- an [inspector selector](/guide/debugging#selectors) in parentheses: `(Toolbar > #save)`, `([role=check_box][checked])`.

The first matching node shown, in tree order, is used. States you can expect: `focused`, `checked`, `unchecked`, `selected`, `expanded`, `collapsed`, `value <number>`.

Keys are letters, digits, `F1`–`F12`, `Enter`, `Escape`, `Tab`, `Space`, `Backspace`, `Delete`, the arrow keys, `Home`, `End`, `PageUp` and `PageDown`, with the modifiers `Shift`, `Ctrl`, `Alt`, `Logo` and `Primary`.

### Waiting is automatic

Every step waits until the app has settled — no animation running, no text waiting to commit — or until the settle frames have passed. You never write sleeps.

A running game never settles: its viewport draws every frame, so each step would wait out the whole settle count. Give a scenario over a game a low `settle` and a small `surface`, since it reads labels, not pixels:

```text [tests/ui/pause.tape]
surface 480x270@1
settle 4
expect "Score"
key P
wait for "Paused"
```

When something appears later than the app settles — a reply from a task, a toast after a delay — `wait for <node>` lets frames run until it is shown, and fails if it never is. To test an animation part-way through, hold the clock with `clock pause` and step it with `clock advance <ms>`:

```text [tests/ui/menu.tape]
clock pause
click "Menu"
clock advance 120
expect snapshot "menu-opening"
clock resume
wait for "Settings"
```

### When a step fails

The first failed step ends the scenario and is reported at its line, with the labels the window was showing:

```text
error[TEST_EXPECTATION]: no "3 clicks" is shown; the window shows "1 click", "Click me"
 --> tests/ui/wrong.tape:3:1
  |
3 | expect "3 clicks"
  | ^^^^^^^^^^^^^^^^^

test ui wrong ... FAILED
test result: FAILED. 0 passed; 1 failed; 0 skipped
```

### Headless by default

Scenarios run headless: each in its own process and directory, in parallel, drawn by the software rasterizer at a fixed surface, on a fixed clock that advances 1/60 s per frame. Text draws in the project's packaged fonts first and falls back to the machine's. Everything else is the same on every machine and in CI, with no GPU or display; package every face your snapshots show and they match everywhere too.

Set the default surface for every scenario in `Viso.toml`:

```toml [Viso.toml]
[test.surface]
width = 390
height = 844
scale = 3
```

### On a simulator, emulator or browser

The same scenarios run on real targets:

```bash
viso test ui --target ios --device iphone
viso test ui --target android --device pixel
viso test ui --target web-gpu
```

Each case launches the app fresh through a `viso run` session and plays the scenario inside it. Snapshot steps are taken headless only and are skipped on devices. For `web-gpu`, the browser is headless Chrome, Chromium or Edge — set `VISO_CHROME` to choose one; without any, the cases are skipped rather than failed.

::: warning Planned
UI scenarios on `--target web-dom` and `web-hybrid`, and the `viso test web` domain, are not available yet.
:::

## Snapshots

A snapshot is the window's frame as a PNG, plus a text form of its node tree, layout, paint and batches. `expect snapshot "<name>"` in a scenario takes one; a scenario with no snapshot step but a golden of its own name takes one at its end.

Goldens live in `tests/snapshots/`:

```text
tests/snapshots/home.headless.png
tests/snapshots/home.headless.json    size, surface, tree hash, tolerance
```

```bash
viso snapshot capture              # write every snapshot as its golden
viso snapshot capture home         # only those tests/ui/home.tape takes
viso snapshot compare              # compare every snapshot to its golden
viso snapshot update               # rewrite only the goldens that are missing or changed
viso snapshot update --filter settings
viso test ui --update-snapshots    # run the tests, rewriting changed goldens
```

A golden never changes unless you ask. Comparison is perceptual: pixels are compared after compositing on white, and the golden's `tolerance` says how far a pixel may drift (`threshold`, default `0.05`) and how many may (`pixels`, default `0`).

When a snapshot departs, `target/viso/snapshots/` gets the new image, its tree, and a `.diff.png`: the golden in light gray, pixels over the threshold in red, smaller differences in yellow, and areas only one side has in magenta.

### Snapshot a component alone

Name a component instead of a scenario to snapshot it by itself, with its inputs at their defaults:

```bash
viso snapshot capture ui::Card
```

::: tip In CI
Keep `tests/snapshots/` in version control. When a snapshot departs on CI, publish `target/viso/snapshots/` as a build artifact to see the diff.
:::

## Game tapes

For [game systems](/guide/game), a scenario under `tests/game/` is an input tape plus expectations, each checked after its tick runs:

```text [tests/game/jump.tape]
# Space jumps once per press.
seed 1
1: press jump
2: expect Player.jumps == 1
3: release jump
4: press jump
5: expect Player.jumps == 2
```

Each line is a header (`seed`, `tick_rate`, `ticks`), `<tick>: <input>` or `<tick>: expect <System.state> == <value>`, and `#` starts a comment. Ticks count from 0, and a tick's input applies before it runs:

```text
30: press Jump               hold an action, with a press edge
40: release Jump             let it go
50: tap Jump                 press and release within the tick
60..120: axis move = (1, 0)  push the move vector from 60, back to (0, 0) at 120
60..=120: press Left         a range through 120: let go after it runs
```

Actions are named as the game's `InputAction` enum names them (`jump` for the default set, `Jump` for an `@derive(InputAction) enum Act { Jump }`). A tape holds actions and the move vector, never keys, so remapping the input leaves it valid.

Expectations read `@probe` states and compare with `==` against the value written as JSON: a number, `true` or `false`, a string, or an enum's variant as a string (`"over"`). Each frame runs one fixed tick, so a run is deterministic: the same build and tape give the same snapshot hash, which the result reports.

A tape steps on the physics engine the build names: the built-in `arcade`, or `rigid` or `planar` from the `viso-game-rigid` crate the app installs. A build naming an engine it did not install does not run (`E9116`).

```bash
viso test game                          # every tape
viso test game jump --frames 600        # one, for 600 fixed ticks
viso test game jump --seed 1234         # override the tape's random seed
viso test game --tape runs/jump.tape    # replay a recorded tape
viso test game jump --sheet jump.png    # also draw the run as a sheet of frames
```

Record a tape from the running game with `viso game record`; add expectation lines to it and it becomes a test. See [Debugging](/guide/debugging#games).

With `--json`, every tick adds a `trace` event with the values of the `@probe` states.

## In CI

```bash
set -e
viso fmt --check
viso check --a11y strict --json
viso test --json
```

UI tests need no GPU or display. Every outcome has a stable exit code — `0` passed, `1` a test or check failed, `3` something is missing from the environment, `4` the build failed, `5` a runner crashed — so a CI job never parses English.

## Next

- [Debugging](/guide/debugging): inspect the tree a scenario sees.
- [`viso test` and `viso snapshot` options](/reference/cli#viso-test)
