# Games

Viso games are written in the same `.vs` language as apps. Game logic lives in `system`s that run on a fixed tick, deterministically: the same build and the same input always give the same result, which makes games replayable, testable from a tape and hot-reloadable mid-play. The HUD and menus are ordinary components. The game runtime is the `viso-game-view` extension, so apps that are not games carry none of it.

## Start a game project

```bash
viso new my_game --template game
cd my_game
viso run
```

The template is an app plus three things: the game runtime as a dependency, a `[simulation]` section, and a game test.

::: code-group

```toml [Viso.toml]
[package]
name = "my_game"
language = "1.0"

[i18n]
source = "en"

[simulation]
tick_rate = 60
```

```toml [Cargo.toml]
[features]
default = ["viso/desktop", "viso/native-vulkan", "viso/rasterizer", "viso/complex-line-break"]

[dependencies]
viso = { version = "0.1.0", default-features = false }
viso-game-view = { version = "0.1.0" }
```

:::

`tick_rate` is the fixed step, in ticks per second: 1 to 1000, 60 by default. Rust's side is the same `main.rs` and `app.rs` as any app: a view that declares a system runs the game on its root.

## Systems

A `system` holds the game's long-lived state and implements the scheduler's hooks as actions:

```vs [src/app.vs]
import viso::game::{FixedFrame, FixedUpdate}
import viso::input::InputAction
import viso::i18n::tr

export system Player implements FixedUpdate {
    @probe state jumps = 0

    action fixed_update(frame: FixedFrame) {
        if frame.input.pressed(jump) {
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

A system has the members a component has (`input`, `state`, `computed`, `fn`, `action`) but is never mounted: it has no `view`, `event`, `effect` or `resource`, and does not `start` tasks. The scheduler calls its hooks:

| Trait | Hook | Runs |
|---|---|---|
| `Startup` | `action startup(cx: GameStart)` | once, before the first tick, and on a world rebuild |
| `FixedUpdate` | `action fixed_update(frame: FixedFrame)` | every tick |
| `PrePhysics` | `action pre_physics(frame: FixedFrame)` | every tick, before physics |
| `CollisionListener` | `action collision(event: CollisionEvent)` | for each contact that began this tick |
| `PostPhysics` | `action post_physics(frame: FixedFrame)` | every tick, after physics |
| `FrameUpdate` | `action frame_update(frame: RenderFrame)` | every rendered frame |

A system can implement several: `export system Night implements Startup + FixedUpdate + CollisionListener`. Order between systems is declared with `@after(A)` and `@before(B)`; otherwise they run in declaration order.

::: tip Quick games
For a small game, `viso::game::quick` offers one trait, `QuickGame`, with a `start(cx: QuickStart)` and a `fixed(frame: QuickFrame)` hook. It runs on the same scheduler and splits into full systems without changing behavior.
:::

## The fixed tick

Every frame runs as many ticks as the clock owes (up to a catch-up limit), then the `FrameUpdate` hooks. Inside a tick:

- `frame.input` is a frozen snapshot: `pressed(action)` and `released(action)` are true for exactly one tick per press, `held(action)` while it is down, and `move_axes()` gives the movement stick. Presses between ticks are never lost or doubled.
- `frame.time()` is `tick × fixed_dt`, not the wall clock.
- Random numbers come from the world's seeded source, `world.random()` and `world.random_range(lo, hi)`, so runs replay exactly.

Determinism is checked by the compiler. Simulation code cannot read the wall clock, start tasks, read UI state or `@local` state, or call natives that are not reproducible enough (`E9104`). State that only affects presentation is marked `@local` and written in `FrameUpdate`. `[simulation] determinism` is `same_binary` (the default) or `cross_platform`.

## Input

Without a map, a game uses the default actions `InputAction::jump`, `fire`, `interact` and `pause` (Space, J, E, Escape and the matching gamepad buttons) and WASD plus the left stick for movement. A game declares its own actions as an enum and binds them in one `InputMap` constant:

```vs
import viso::input::{InputMap, Key, KeySet, PadButton, PadStick}

@derive(Eq, Hash, InputAction)
export enum Act {
    Jump
    Left
    Right
    Start
}

export const CONTROLS: InputMap<Act> = InputMap::new()
    .key(Key::Space, Act::Jump)
    .key(Key::W, Act::Jump)
    .key(Key::ArrowUp, Act::Jump)
    .pad(PadButton::South, Act::Jump)
    .key(Key::A, Act::Left)
    .pad(PadButton::DpadLeft, Act::Left)
    .key(Key::D, Act::Right)
    .pad(PadButton::DpadRight, Act::Right)
    .key(Key::Enter, Act::Start)
    .pad(PadButton::Start, Act::Start)
    .move_axes(KeySet::arrows(), PadStick::Left)
```

Then `frame.input.pressed(Act::Jump)`. The map is evaluated at compile time; an action with no gamepad or touch binding on a target that has one is a warning (`E9107`). Snapshots and tapes record actions, not keys, so rebinding never breaks a replay.

Analog input comes through `frame.input.axis(InputAxis::..)`: the move vector (`move_x`, `move_z`), the right stick (`look_x`, `look_y`), the triggers, a racing wheel's `steering`, `gas`, `brake` and `clutch`, and a flight stick's `roll`, `pitch`, `yaw` and `throttle`. Axes are recorded in tapes and carried by rollback and server packets like actions.

## The world

`Startup` spawns the world's entities through `cx.world`, and `cx.kit` sets up the camera, lights and the rest of the presentation:

```vs
// From examples/game2d: `at`, `behind`, `SHEET`, `HOLLOW` and `Tag` are the game's own.
action startup(cx: GameStart) {
    let w = cx.world
    cx.spawn_scene(HOLLOW)
    // The floor, as the tiles draw it.
    w.spawn(Bundle::block(Vec3F32::new(60.0f32, 2.0f32, 4.0f32)).at(at(0.0, -1.0)).model(Model::hidden).tag(Tag::Ground))

    let hero = Bundle::prefab(Prefab::hero).at(at(-2.0, 0.9)).tag(Tag::Pip)
    let id = w.spawn(hero.sprite(SHEET.frame(0).size(2.0, 2.0)).model(Model::hidden))
    pip = Some(id)
    cx.kit.camera(CameraRig::fixed(behind(0.0, 9.0, 40.0), at(0.0, 9.0)).ortho(20.0).flat())
    cx.kit.light(id, Vec3F32::new(1.0f32, 0.8f32, 0.45f32), 0.6, 6.0)
}
```

The kit (`viso::game::kit`) covers prefabs, models, sprites and tile maps, camera rigs (`third_person`, `follow`, `top_down`, `fixed`, with `.ortho(..)` for 2D), behaviors (`wander`, `chase`, `patrol`), particles, lights, sound effects and music, plus cutscenes (`Sequence`), vehicles, ragdolls, mesh carving, voxel terrain, scenery such as water, grass and sky, and a picture grade (including `.cube` color tables). Calls that change the world are simulation actions; particles, sounds and camera shake are presentation commands that never feed back into the simulation. See the [game ecosystem](/ecosystem/game) page for the full kit.

## Physics

The built-in `arcade` physics needs nothing. The `viso-game-rigid` extension adds rigid bodies: `rigid` in 3D and `planar` for 2D. Depend on it, name the engine in `Viso.toml` and install it at launch:

```toml [Cargo.toml]
[dependencies]
viso-game-rigid = { version = "…" }   # beside viso-game-view, written the same way
```

```toml [Viso.toml]
[simulation]
tick_rate = 60
physics = "planar"
```

```rust [src/app.rs]
impl Application for App {
    fn new(cx: &mut AppCx) -> Self {
        cx.use_packaged_fonts(viso::packaged_fonts!());
        viso_game_view::install_plugin(|| Box::new(viso_game_rigid::PlanarPhysics));
        App
    }
    // ...
}
```

## HUD and screens

The screen is a component. `GameViewport` draws the world; everything else is UI over it. The view reads the game only through **queries**: functions in a system marked `@query`, taking no arguments and returning a value.

```vs
export system Night implements Startup + FixedUpdate + CollisionListener {
    state points = 0
    state lanterns = 3

    @query fn score() -> I64 { points }
    @query fn lives() -> I64 { lanterns }

    // ...
}
```

```vs
export component Moonmint {
    view {
        Stack {
            width: fill
            height: fill
            GameViewport { width: fill; height: fill }

            Row {
                stack.align: top
                padding: 14dp
                gap: 10dp
                Text("SCORE") { font_size: 12sp; font_weight: semibold }
                Text("{game.score()}") { font_size: 18sp; font_weight: bold }
                Text("LIVES") { font_size: 12sp; font_weight: semibold }
                Text("{game.lives()}") { font_size: 18sp; font_weight: bold }
            }

            if game.is_paused() {
                Text("PAUSED") { stack.align: center; font_size: 40sp }
            }

            KeyShortcut {
                chord: { key: escape }
                scope: window
                on triggered {
                    if game.is_paused() { game.resume() } else { game.pause() }
                }
            }
        }
    }
}
```

`game` refers to the game the view runs. Besides your queries it has `game.is_paused()` and `game.tick()`, and the actions `game.pause()` and `game.resume()`. A query is evaluated only when what it reads changed, and only the bindings that read it update. While no UI control has keyboard focus, or `GameViewport` has it, key presses go to the game.

## Saving progress

A system's state can persist across launches, as on any component:

```vs
@persist("best")
state top = 0
```

The package needs `capabilities = ["storage.persist"]`. See [Persistence](/guide/persistence).

## Probes and game tests

`@probe` marks a simulation state the tests watch. A scenario under `tests/game/` is an input tape with expectations, checked after the tick they name:

```text [tests/game/jump.tape]
# Space jumps once per press.
seed 1
1: press jump
2: expect Player.jumps == 1
3: release jump
4: press jump
5: expect Player.jumps == 2
```

Tape lines are `N: press Action`, `N: release Action`, `N: tap Action`, `N: hold Action` and `N: unhold Action` (no press edge), and ranges such as `31..90: axis move = (1, 0)`. Headers set `seed` and `tick_rate`; `#` starts a comment.

```bash
viso test game                          # every tape
viso test game jump --frames 600        # one, for 600 fixed ticks
viso test game jump --seed 1234         # over the tape's random seed
viso test game --tape runs/jump.tape    # replay a recorded tape
```

Each frame runs one tick, so a run is deterministic: the same build and tape give the same snapshot hash, which the result reports. `--json` adds a `trace` event per tick with every `@probe` value. See [Testing](/guide/testing).

## Inspecting a running game

While `viso run` is running, `viso game` talks to the game. The game is named by its `.vs` file (path or stem):

```bash
viso game peek app Player.jumps                     # read any state, as JSON
viso game record app --output runs/jump.tape        # restart the world, record 10 s of play
viso game record app --output runs/long.tape --seconds 30
viso game replay app --seconds 5                    # rerun the last 5 s on the current code
```

A recorded tape replays with `viso test game --tape`; add `expect` lines and it becomes a test.

## Hot reload while playing

Edits apply without restarting the game, at the lightest level that covers the change:

| You changed | What happens |
|---|---|
| a simulation action or `fn` body | logic reload: the world and the state stay, the tick goes on |
| `@local` state, `FrameUpdate`, the HUD | presentation reload, the simulation untouched |
| a state's type or initializer | logic reload with state migration |
| the `Startup` hook | world rebuild |
| an `InputMap` | logic reload; recorded tapes still play |
| a shader | shader reload |

A candidate is tried on a copy for one tick first; if it faults, the running game keeps the last good build. `viso game replay` reruns the last seconds of play on the new code, so you see what a fix does to the moment you just played. See [Hot reload](/guide/hot-reload).

::: info Platforms
Games run in desktop, mobile and web builds. The HTML exporter does not export game systems; use a web build. See [Web](/guide/web).
:::

Sources: [examples/game2d](https://github.com/visoui/viso/tree/main/examples/game2d) (a 2D platformer), [examples/game3d](https://github.com/visoui/viso/tree/main/examples/game3d), [extras/game](https://github.com/visoui/viso/tree/main/extras/game). For a guided build, see the [2D game tutorial](/tutorials/game-2d).

## Next

- [Building Worlds](/guide/game-world): scenes, terrain, tilemaps, prefabs, vehicles and cutscenes
- [Characters & Animation](/guide/game-characters): controllers, animation graphs, sprites and ragdolls
- [3D Effects](/guide/game-3d): the sky, lights, water, particles and the grade
- [Audio & Haptics](/guide/game-audio): sounds, music, the mixer and rumble
- [Game API](/reference/game): every hook, type and kit call
