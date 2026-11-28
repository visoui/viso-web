# Make a 2D game

In this tutorial you make *Star Hop*, a small side-on platformer in `.vs`: Pip runs and jumps around a moonlit hollow catching the mints that fall onto its ledges, racing a 45-second clock. You will draw a level from a tilemap and a sprite sheet, move a character from the keyboard or a gamepad, react to collisions, show a HUD made of ordinary components, and keep a best score on the device.

::: info What you need
The Viso CLI (see [Before you start](/tutorials/#before-you-start)). About 45 minutes. It helps to have done the [todo tutorial](/tutorials/todo) first, but it is not required.
:::

## How a Viso game is put together

A game has two halves that live side by side in `.vs`:

- A **system** is the game itself. It runs on a fixed tick, 60 times a second by default, from the input of that tick and a seeded random source, so the same input always replays the same run. It owns the game's state and changes the **world**: the entities, their bodies and what they look like.
- **Components** are the screen. `GameViewport` draws the world, and anything else (the score, a pause card) is ordinary UI that reads the game through the system's `@query` functions as `game.<query>()`.

A system says which hooks it runs by the traits it `implements`: `Startup` runs once before the first tick, `FixedUpdate` every tick, `CollisionListener` whenever two bodies begin to touch. See [Games](/guide/game) for the whole model.

## 0. Create the project

Create a project from the game template:

```bash
viso new star_hop --template game
cd star_hop
```

The template is a running game with no picture yet: a `Player` system that counts jumps, an `App` component with a hint, a game test (`tests/game/jump.tape`) and a UI test (`tests/ui/hint.tape`). Its `Cargo.toml` depends on `viso-game-view`, the game runtime and the `GameViewport` widget, and its `Viso.toml` sets the tick rate:

```toml [Viso.toml]
[package]
name = "star_hop"
language = "1.0"

[i18n]
source = "en"

[simulation]
tick_rate = 60
```

You will replace `src/app.vs` and write new tests, so remove the template's tests now:

```bash
rm tests/game/jump.tape tests/ui/hint.tape
```

The art comes from the *Moonmint* example in the framework repository: download [`examples/game2d/assets/sprites/moonmint.png`](https://github.com/visoui/viso/tree/main/examples/game2d/assets/sprites) into the project (or copy it from a checkout):

```bash
mkdir -p assets/sprites
curl -L -o assets/sprites/moonmint.png \
  https://raw.githubusercontent.com/visoui/viso/main/examples/game2d/assets/sprites/moonmint.png
```

It is a 128×64 sheet of 16-pixel cells, 8 across and 4 down. The first row is Pip (standing, two running frames, jumping) and a mint; the third row holds the tiles.

## 1. Draw the hollow

The level is a `Scene`: a value that lists what to put in the world. `.tiles(...)` lays out a tilemap from rows of text, one character a cell of the sheet (`0`–`9`, then `a`–`z` for cell 10 on, `.` for empty). Its last two arguments say which tiles are **solid** and which are **one-way**, stopping only what lands on them from above, so the floor and walls are solid and the ledges can be jumped through from below. The tiles make their own collision boxes; there is nothing else to place.

`startup` spawns the scene, then Pip: the `hero` prefab gives a character body 0.8 m wide and 1.8 m tall; `.sprite(...)` draws it as cell 0 of the sheet, and `Model::hidden` turns off the prefab's 3D model. Finally the camera: fixed, looking along −z at the middle of the hollow, orthographic (`.ortho(15.0)` shows 15 m from bottom to top) and `.flat()`, which draws without 3D lighting over a transparent background, the dark `Stack` behind it.

Replace `src/app.vs`:

```vs [src/app.vs]
// Star Hop, step 1: a hollow of tiles, and Pip standing in it.

import viso::game::{Startup, GameStart, Bundle}
import viso::game::kit::{CameraRig, Model, Prefab, Sprite}
import viso::game::scene::Scene
import viso::math::Vec3F32

// The sprite sheet: 8 cells across, 4 down. Cell 0 is Pip standing, 1 and
// 2 Pip running, 3 Pip jumping; the third row holds the tiles.
const SHEET: Sprite = Sprite::sheet(asset("sprites/moonmint.png"), 8, 4)

// Each character of a row is one cell of the sheet: `0`-`9`, then `a`-`z`
// for cell 10 on, `.` for none. `g` is grass, `h` earth, `i` `j` `k` a
// ledge, `l` a hedge and `m` its top. The last two arguments list the
// tiles that are solid and the ones that only stop what lands on them.
const HOLLOW: Scene = Scene::new()
    .tiles(SHEET.layer(-2), Vec3F32::new(-12.0f32, 0.0f32, 0.0f32), 1.0f32, [
        "gggggggggggggggggggggggg",
        "hhhhhhhhhhhhhhhhhhhhhhhh",
    ], "gh", "")
    .tiles(SHEET.layer(-2), Vec3F32::new(-8.0f32, 4.0f32, 0.0f32), 1.0f32, ["ijjjk"], "", "ijk")
    .tiles(SHEET.layer(-2), Vec3F32::new(3.0f32, 4.0f32, 0.0f32), 1.0f32, ["ijjjk"], "", "ijk")
    .tiles(SHEET.layer(-2), Vec3F32::new(-3.0f32, 8.0f32, 0.0f32), 1.0f32, ["ijjjjk"], "", "ijk")
    .tiles(SHEET.layer(-2), Vec3F32::new(-2.0f32, 11.5f32, 0.0f32), 1.0f32, ["ijjk"], "", "ijk")
    .tiles(SHEET.layer(-1), Vec3F32::new(-10.0f32, 15.0f32, 0.0f32), 1.0f32, [
        "m", "l", "l", "l", "l", "l", "l", "l", "l", "l", "l", "l", "l", "l", "l",
    ], "lm", "")
    .tiles(SHEET.layer(-1), Vec3F32::new(9.0f32, 15.0f32, 0.0f32), 1.0f32, [
        "m", "l", "l", "l", "l", "l", "l", "l", "l", "l", "l", "l", "l", "l", "l",
    ], "lm", "")

fn at(x: F64, y: F64) -> Vec3F32 {
    Vec3F32::new(x as F32, y as F32, 0.0f32)
}

export system Hop implements Startup {
    action startup(cx: GameStart) {
        cx.spawn_scene(HOLLOW)
        // Pip: the hero prefab's body, drawn as cell 0 of the sheet, 2 m
        // square, and no 3D model.
        cx.spawn(Bundle::prefab(Prefab::hero).at(at(-2.0, 0.9)).sprite(SHEET.frame(0).size(2.0, 2.0)).model(Model::hidden))
        // Side on and flat: the camera looks along -z at the middle of the
        // hollow and shows 15 m of it from bottom to top.
        cx.kit.camera(CameraRig::fixed(Vec3F32::new(0.0f32, 6.5f32, 40.0f32), at(0.0, 6.5)).ortho(15.0).flat())
    }
}

export component App {
    view {
        Stack {
            width: fill
            height: fill
            background: #141a3a
            GameViewport { width: fill; height: fill }
        }
    }
}
```

Run it with `viso run`. Pip drops onto the grass and stands there.

::: tip World units
The world is in metres, with y up. Each tile here is 1 m, Pip's sprite is 2 m square, and the floor's top edge is at y = 0.
:::

## 2. Run and jump

Add `FixedUpdate`. Each tick, `fixed_update` reads the frozen input of that tick: without an input map of your own, the default one moves with **A**/**D** (and the left stick) and jumps with **Space** (and the pad's bottom button). `walk` sets Pip's horizontal speed for the tick and `jump` adds an upward speed; the system only jumps while `on_floor` says Pip stands on something.

```vs [src/app.vs]
// Star Hop, step 2: Pip runs with A and D and jumps with Space.

import viso::game::{Startup, GameStart, FixedUpdate, FixedFrame, Bundle, EntityId}
import viso::game::kit::{CameraRig, Model, Prefab, Sprite}
import viso::game::scene::Scene
import viso::input::InputAction
import viso::math::{Vec3F32, abs, clamp}

const RUN: F64 = 7.5
const JUMP: F64 = 9.6

// The sprite sheet: 8 cells across, 4 down. Cell 0 is Pip standing, 1 and
// 2 Pip running, 3 Pip jumping; the third row holds the tiles.
const SHEET: Sprite = Sprite::sheet(asset("sprites/moonmint.png"), 8, 4)

// Each character of a row is one cell of the sheet: `0`-`9`, then `a`-`z`
// for cell 10 on, `.` for none. `g` is grass, `h` earth, `i` `j` `k` a
// ledge, `l` a hedge and `m` its top. The last two arguments list the
// tiles that are solid and the ones that only stop what lands on them.
const HOLLOW: Scene = Scene::new()
    .tiles(SHEET.layer(-2), Vec3F32::new(-12.0f32, 0.0f32, 0.0f32), 1.0f32, [
        "gggggggggggggggggggggggg",
        "hhhhhhhhhhhhhhhhhhhhhhhh",
    ], "gh", "")
    .tiles(SHEET.layer(-2), Vec3F32::new(-8.0f32, 4.0f32, 0.0f32), 1.0f32, ["ijjjk"], "", "ijk")
    .tiles(SHEET.layer(-2), Vec3F32::new(3.0f32, 4.0f32, 0.0f32), 1.0f32, ["ijjjk"], "", "ijk")
    .tiles(SHEET.layer(-2), Vec3F32::new(-3.0f32, 8.0f32, 0.0f32), 1.0f32, ["ijjjjk"], "", "ijk")
    .tiles(SHEET.layer(-2), Vec3F32::new(-2.0f32, 11.5f32, 0.0f32), 1.0f32, ["ijjk"], "", "ijk")
    .tiles(SHEET.layer(-1), Vec3F32::new(-10.0f32, 15.0f32, 0.0f32), 1.0f32, [
        "m", "l", "l", "l", "l", "l", "l", "l", "l", "l", "l", "l", "l", "l", "l",
    ], "lm", "")
    .tiles(SHEET.layer(-1), Vec3F32::new(9.0f32, 15.0f32, 0.0f32), 1.0f32, [
        "m", "l", "l", "l", "l", "l", "l", "l", "l", "l", "l", "l", "l", "l", "l",
    ], "lm", "")

fn at(x: F64, y: F64) -> Vec3F32 {
    Vec3F32::new(x as F32, y as F32, 0.0f32)
}

export system Hop implements Startup + FixedUpdate {
    state pip: Option<EntityId> = Option::None
    state face_left = false

    action startup(cx: GameStart) {
        cx.spawn_scene(HOLLOW)
        let id = cx.spawn(Bundle::prefab(Prefab::hero).at(at(-2.0, 0.9)).sprite(SHEET.frame(0).size(2.0, 2.0)).model(Model::hidden))
        pip = Option::Some(id)
        cx.kit.camera(CameraRig::fixed(Vec3F32::new(0.0f32, 6.5f32, 40.0f32), at(0.0, 6.5)).ortho(15.0).flat())
    }

    // Runs 60 times a second, on the frozen input of the tick.
    action fixed_update(frame: FixedFrame) {
        let id = match pip {
            Option::Some(id) => id
            Option::None => { return }
        }
        let input = frame.input
        let phys = frame.physics
        let run = clamp(input.move_axes().x as F64, -1.0, 1.0)
        phys.walk(id, (run * RUN) as F32, 0.0f32)

        let grounded = frame.world.on_floor(id)
        if grounded && input.pressed(InputAction::jump) {
            phys.jump(id, JUMP as F32)
        }

        // Face the way Pip runs; stand, step or leap on the sheet.
        if run < -0.1 { face_left = true }
        if run > 0.1 { face_left = false }
        let cell = if !grounded {
            3
        } else if abs(run) > 0.1 {
            1 + (frame.tick() / 8) % 2
        } else {
            0
        }
        frame.kit.sprite_frame(id, cell, face_left)
    }
}

export component App {
    view {
        Stack {
            width: fill
            height: fill
            background: #141a3a
            GameViewport { width: fill; height: fill }
        }
    }
}
```

`spawn` returns Pip's `EntityId`, which the system keeps in a state. The sprite follows along: `sprite_frame` picks a cell of the sheet (standing, one of two running frames every 8 ticks, or leaping) and mirrors it when Pip faces left.

Save, and the running game picks the new code up. Run, jump, and hop up the ledges.

## 3. Mints, collisions and a HUD

Now give Pip something to do. Every 90 ticks the system drops a mint over a ledge chosen with `w.random_range` and `w.random()`: the world's seeded random source, so a run replays exactly from the same input. A mint is a **sensor**: a body that stops nothing and only reports what touches it.

Tags tell entities apart. `@derive(GameTag) enum Tag` declares the game's own; Pip and each mint get one with `.tag(...)`. When two bodies begin to touch, `collision` runs; `event.other_of(id)` gives the body Pip touched, and if it is a mint, Pip eats it and scores.

The HUD is plain UI. `@query fn score()` exposes a value to the view, which reads it as `game.score()`, and the label updates whenever the score changes.

```vs [src/app.vs]
// Star Hop, step 3: mints fall onto the ledges; Pip catches them for
// points, and the HUD shows the score.

import viso::game::{Startup, GameStart, FixedUpdate, FixedFrame, CollisionListener, CollisionEvent}
import viso::game::{Bundle, EntityId}
import viso::game::kit::{CameraRig, Model, Prefab, Sprite}
import viso::game::scene::Scene
import viso::input::InputAction
import viso::math::{Vec3F32, abs, clamp}

const RUN: F64 = 7.5
const JUMP: F64 = 9.6
// Ticks between mints, and the most about at once.
const SPACING: I64 = 90
const MOST: I64 = 3

@derive(GameTag)
enum Tag {
    Pip
    Mint
}

// A ledge, or the floor: its centre, its top and half its width.
record Ledge {
    x: F64
    top: F64
    half: F64
}

fn ledges() -> List<Ledge> {
    [
        Ledge { x: 0.0, top: 0.0, half: 8.0 },
        Ledge { x: -5.5, top: 4.0, half: 2.5 },
        Ledge { x: 5.5, top: 4.0, half: 2.5 },
        Ledge { x: 0.0, top: 8.0, half: 3.0 },
        Ledge { x: 0.0, top: 11.5, half: 2.0 },
    ]
}

// The sprite sheet: 8 cells across, 4 down. Cell 0 is Pip standing, 1 and
// 2 Pip running, 3 Pip jumping; the third row holds the tiles.
const SHEET: Sprite = Sprite::sheet(asset("sprites/moonmint.png"), 8, 4)

// Each character of a row is one cell of the sheet: `0`-`9`, then `a`-`z`
// for cell 10 on, `.` for none. `g` is grass, `h` earth, `i` `j` `k` a
// ledge, `l` a hedge and `m` its top. The last two arguments list the
// tiles that are solid and the ones that only stop what lands on them.
const HOLLOW: Scene = Scene::new()
    .tiles(SHEET.layer(-2), Vec3F32::new(-12.0f32, 0.0f32, 0.0f32), 1.0f32, [
        "gggggggggggggggggggggggg",
        "hhhhhhhhhhhhhhhhhhhhhhhh",
    ], "gh", "")
    .tiles(SHEET.layer(-2), Vec3F32::new(-8.0f32, 4.0f32, 0.0f32), 1.0f32, ["ijjjk"], "", "ijk")
    .tiles(SHEET.layer(-2), Vec3F32::new(3.0f32, 4.0f32, 0.0f32), 1.0f32, ["ijjjk"], "", "ijk")
    .tiles(SHEET.layer(-2), Vec3F32::new(-3.0f32, 8.0f32, 0.0f32), 1.0f32, ["ijjjjk"], "", "ijk")
    .tiles(SHEET.layer(-2), Vec3F32::new(-2.0f32, 11.5f32, 0.0f32), 1.0f32, ["ijjk"], "", "ijk")
    .tiles(SHEET.layer(-1), Vec3F32::new(-10.0f32, 15.0f32, 0.0f32), 1.0f32, [
        "m", "l", "l", "l", "l", "l", "l", "l", "l", "l", "l", "l", "l", "l", "l",
    ], "lm", "")
    .tiles(SHEET.layer(-1), Vec3F32::new(9.0f32, 15.0f32, 0.0f32), 1.0f32, [
        "m", "l", "l", "l", "l", "l", "l", "l", "l", "l", "l", "l", "l", "l", "l",
    ], "lm", "")

fn at(x: F64, y: F64) -> Vec3F32 {
    Vec3F32::new(x as F32, y as F32, 0.0f32)
}

export system Hop implements Startup + FixedUpdate + CollisionListener {
    state pip: Option<EntityId> = Option::None
    state face_left = false
    state mints: List<EntityId> = []
    state next_mint = 30
    @probe state points = 0

    // What the view reads, as `game.score()`.
    @query fn score() -> I64 { points }

    action startup(cx: GameStart) {
        cx.spawn_scene(HOLLOW)
        let id = cx.spawn(Bundle::prefab(Prefab::hero).at(at(-2.0, 0.9)).sprite(SHEET.frame(0).size(2.0, 2.0)).model(Model::hidden).tag(Tag::Pip))
        pip = Option::Some(id)
        cx.kit.camera(CameraRig::fixed(Vec3F32::new(0.0f32, 6.5f32, 40.0f32), at(0.0, 6.5)).ortho(15.0).flat())
    }

    action fixed_update(frame: FixedFrame) {
        steer(frame)
        next_mint -= 1
        if next_mint <= 0 {
            next_mint = SPACING
            if mints.len() < MOST {
                drop_mint(frame)
            }
        }
    }

    action steer(frame: FixedFrame) {
        let id = match pip {
            Option::Some(id) => id
            Option::None => { return }
        }
        let input = frame.input
        let phys = frame.physics
        let run = clamp(input.move_axes().x as F64, -1.0, 1.0)
        phys.walk(id, (run * RUN) as F32, 0.0f32)

        let grounded = frame.world.on_floor(id)
        if grounded && input.pressed(InputAction::jump) {
            phys.jump(id, JUMP as F32)
        }

        if run < -0.1 { face_left = true }
        if run > 0.1 { face_left = false }
        let cell = if !grounded {
            3
        } else if abs(run) > 0.1 {
            1 + (frame.tick() / 8) % 2
        } else {
            0
        }
        frame.kit.sprite_frame(id, cell, face_left)
    }

    // A mint over a ledge picked by the world's seeded random source, so
    // a run replays the same from the same input.
    action drop_mint(frame: FixedFrame) {
        let w = frame.world
        let all = ledges()
        let l = all[w.random_range(0, all.len())]
        let x = l.x + (w.random() * 2.0 - 1.0) * (l.half - 0.5)
        let y = l.top + 1.0
        let mint = SHEET.frame(4).size(1.2, 1.2).layer(1)
        let id = w.spawn(Bundle::sensor(Vec3F32::new(0.9f32, 1.1f32, 0.6f32)).at(at(x, y)).sprite(mint).tag(Tag::Mint))
        mints.push(id)
    }

    // Two bodies began to touch. A sensor stops nothing; it only reports.
    action collision(event: CollisionEvent) {
        let id = match pip {
            Option::Some(id) => id
            Option::None => { return }
        }
        let other = match event.other_of(id) {
            Option::Some(other) => other
            Option::None => { return }
        }
        if event.world.has_tag(other, Tag::Mint) {
            event.world.despawn(other)
            mints.retain(|m| m != other)
            points += 10
        }
    }
}

export component App {
    view {
        Stack {
            width: fill
            height: fill
            background: #141a3a
            GameViewport { width: fill; height: fill }
            Row {
                stack.align: Alignment2D::top_start
                margin: 14dp
                padding: EdgeInsets { start: 12dp, end: 12dp, top: 6dp, bottom: 6dp }
                gap: 8dp
                align: Align::center
                corner_radius: 12dp
                background: #0b0f24
                Text("SCORE") { font_size: 12sp; font_weight: FontWeight::semibold; color: #8d93b8 }
                Text("{game.score()}") { font_size: 18sp; font_weight: FontWeight::bold; color: #ffffff }
            }
        }
    }
}
```

## 4. A round, a best score and some polish

Finally, make it a game: a 45-second round, a "time's up" card, and Space to play again. A `Phase` enum says whether a round is on, and the HUD and the card read it through more queries.

`@persist("best")` keeps the best score on the device, the same way it works for an app's state. It needs the `storage.persist` capability, so add it to `Viso.toml`:

```toml [Viso.toml]
[package]
name = "star_hop"
language = "1.0"
capabilities = ["storage.persist"]

[i18n]
source = "en"

[simulation]
tick_rate = 60
```

The kit adds the juice: `burst` throws particles, `sound` plays a built-in synthesized effect (`Sfx::coin`, `Sfx::jump`, …), all from the tick so a replay sounds the same. In the view, a `KeyShortcut` on **P** pauses and resumes the game with `game.pause()` and `game.resume()`; P is not one of the game's keys, so it reaches the window. The `jumps` probe is for the test in the next step.

The finished game:

```vs [src/app.vs]
// Star Hop: catch as many mints as you can in 45 seconds. A and D run,
// Space jumps, P pauses.

import viso::game::{Startup, GameStart, FixedUpdate, FixedFrame, CollisionListener, CollisionEvent}
import viso::game::{Bundle, EntityId}
import viso::game::kit::{CameraRig, Model, Particle, Prefab, Sfx, Sprite}
import viso::game::scene::Scene
import viso::input::InputAction
import viso::math::{Vec3F32, abs, clamp}

const RUN: F64 = 7.5
const JUMP: F64 = 9.6
const SPACING: I64 = 90
const MOST: I64 = 3
// A round: 45 seconds of 60 ticks.
const ROUND: I64 = 45 * 60

@derive(GameTag)
enum Tag {
    Pip
    Mint
}

enum Phase {
    Playing
    Over
}

record Ledge {
    x: F64
    top: F64
    half: F64
}

fn ledges() -> List<Ledge> {
    [
        Ledge { x: 0.0, top: 0.0, half: 8.0 },
        Ledge { x: -5.5, top: 4.0, half: 2.5 },
        Ledge { x: 5.5, top: 4.0, half: 2.5 },
        Ledge { x: 0.0, top: 8.0, half: 3.0 },
        Ledge { x: 0.0, top: 11.5, half: 2.0 },
    ]
}

// The sprite sheet: 8 cells across, 4 down. Cell 0 is Pip standing, 1 and
// 2 Pip running, 3 Pip jumping; the third row holds the tiles.
const SHEET: Sprite = Sprite::sheet(asset("sprites/moonmint.png"), 8, 4)

// Each character of a row is one cell of the sheet: `0`-`9`, then `a`-`z`
// for cell 10 on, `.` for none. `g` is grass, `h` earth, `i` `j` `k` a
// ledge, `l` a hedge and `m` its top. The last two arguments list the
// tiles that are solid and the ones that only stop what lands on them.
const HOLLOW: Scene = Scene::new()
    .tiles(SHEET.layer(-2), Vec3F32::new(-12.0f32, 0.0f32, 0.0f32), 1.0f32, [
        "gggggggggggggggggggggggg",
        "hhhhhhhhhhhhhhhhhhhhhhhh",
    ], "gh", "")
    .tiles(SHEET.layer(-2), Vec3F32::new(-8.0f32, 4.0f32, 0.0f32), 1.0f32, ["ijjjk"], "", "ijk")
    .tiles(SHEET.layer(-2), Vec3F32::new(3.0f32, 4.0f32, 0.0f32), 1.0f32, ["ijjjk"], "", "ijk")
    .tiles(SHEET.layer(-2), Vec3F32::new(-3.0f32, 8.0f32, 0.0f32), 1.0f32, ["ijjjjk"], "", "ijk")
    .tiles(SHEET.layer(-2), Vec3F32::new(-2.0f32, 11.5f32, 0.0f32), 1.0f32, ["ijjk"], "", "ijk")
    .tiles(SHEET.layer(-1), Vec3F32::new(-10.0f32, 15.0f32, 0.0f32), 1.0f32, [
        "m", "l", "l", "l", "l", "l", "l", "l", "l", "l", "l", "l", "l", "l", "l",
    ], "lm", "")
    .tiles(SHEET.layer(-1), Vec3F32::new(9.0f32, 15.0f32, 0.0f32), 1.0f32, [
        "m", "l", "l", "l", "l", "l", "l", "l", "l", "l", "l", "l", "l", "l", "l",
    ], "lm", "")

fn at(x: F64, y: F64) -> Vec3F32 {
    Vec3F32::new(x as F32, y as F32, 0.0f32)
}

export system Hop implements Startup + FixedUpdate + CollisionListener {
    state phase: Phase = Phase::Playing
    state pip: Option<EntityId> = Option::None
    state face_left = false
    state mints: List<EntityId> = []
    state next_mint = 30
    state left = ROUND
    // `@probe` states can be read by game tests and `viso game peek`.
    @probe state points = 0
    @probe state jumps = 0
    // The best score is stored on the device and survives restarts.
    @persist("best")
    state top = 0

    @query fn score() -> I64 { points }
    @query fn best() -> I64 { top }
    @query fn seconds() -> I64 { (left + 59) / 60 }
    @query fn is_over() -> Bool {
        match phase {
            Phase::Over => true
            _ => false
        }
    }

    action startup(cx: GameStart) {
        cx.spawn_scene(HOLLOW)
        let id = cx.spawn(Bundle::prefab(Prefab::hero).at(at(-2.0, 0.9)).sprite(SHEET.frame(0).size(2.0, 2.0)).model(Model::hidden).tag(Tag::Pip))
        pip = Option::Some(id)
        cx.kit.camera(CameraRig::fixed(Vec3F32::new(0.0f32, 6.5f32, 40.0f32), at(0.0, 6.5)).ortho(15.0).flat())
    }

    action fixed_update(frame: FixedFrame) {
        match phase {
            Phase::Playing => {
                steer(frame)
                next_mint -= 1
                if next_mint <= 0 {
                    next_mint = SPACING
                    if mints.len() < MOST {
                        drop_mint(frame)
                    }
                }
                left -= 1
                if left <= 0 {
                    finish(frame)
                }
            }
            Phase::Over => {
                if frame.input.pressed(InputAction::jump) {
                    restart(frame)
                }
            }
        }
    }

    action steer(frame: FixedFrame) {
        let id = match pip {
            Option::Some(id) => id
            Option::None => { return }
        }
        let input = frame.input
        let phys = frame.physics
        let run = clamp(input.move_axes().x as F64, -1.0, 1.0)
        phys.walk(id, (run * RUN) as F32, 0.0f32)

        let grounded = frame.world.on_floor(id)
        if grounded && input.pressed(InputAction::jump) {
            phys.jump(id, JUMP as F32)
            jumps += 1
            frame.kit.sound(Sfx::jump)
        }

        if run < -0.1 { face_left = true }
        if run > 0.1 { face_left = false }
        let cell = if !grounded {
            3
        } else if abs(run) > 0.1 {
            1 + (frame.tick() / 8) % 2
        } else {
            0
        }
        frame.kit.sprite_frame(id, cell, face_left)
    }

    action drop_mint(frame: FixedFrame) {
        let w = frame.world
        let all = ledges()
        let l = all[w.random_range(0, all.len())]
        let x = l.x + (w.random() * 2.0 - 1.0) * (l.half - 0.5)
        let y = l.top + 1.0
        let mint = SHEET.frame(4).size(1.2, 1.2).layer(1)
        let id = w.spawn(Bundle::sensor(Vec3F32::new(0.9f32, 1.1f32, 0.6f32)).at(at(x, y)).sprite(mint).tag(Tag::Mint))
        mints.push(id)
        frame.kit.burst(Particle::spark, at(x, y), 12)
    }

    action collision(event: CollisionEvent) {
        match phase {
            Phase::Playing => {}
            _ => { return }
        }
        let id = match pip {
            Option::Some(id) => id
            Option::None => { return }
        }
        let other = match event.other_of(id) {
            Option::Some(other) => other
            Option::None => { return }
        }
        let w = event.world
        if w.has_tag(other, Tag::Mint) {
            let p = w.position(other)
            w.despawn(other)
            mints.retain(|m| m != other)
            points += 10
            event.kit.burst(Particle::confetti, p, 22)
            event.kit.sound(Sfx::coin)
        }
    }

    // Time is up: keep the best score.
    action finish(frame: FixedFrame) {
        phase = Phase::Over
        if points > top {
            top = points
            frame.kit.sound(Sfx::win)
        } else {
            frame.kit.sound(Sfx::lose)
        }
    }

    // A new round: the mints cleared, Pip back at the start.
    action restart(frame: FixedFrame) {
        for m in mints {
            frame.world.despawn(m)
        }
        mints = []
        points = 0
        left = ROUND
        next_mint = 30
        phase = Phase::Playing
        match pip {
            Option::Some(id) => frame.physics.teleport(id, at(-2.0, 0.9))
            Option::None => {}
        }
        frame.kit.sound(Sfx::powerup)
    }
}

// A labelled number on a dark pill.
component Counter {
    input label: String
    input value: String

    view {
        Row {
            align: Align::center
            gap: 8dp
            padding: EdgeInsets { start: 12dp, end: 12dp, top: 6dp, bottom: 6dp }
            corner_radius: 12dp
            background: #0b0f24
            Text(label) { font_size: 12sp; font_weight: FontWeight::semibold; color: #8d93b8 }
            Text(value) { font_size: 18sp; font_weight: FontWeight::bold; color: #ffffff }
        }
    }
}

export component App {
    view {
        Stack {
            width: fill
            height: fill
            background: #141a3a
            GameViewport { width: fill; height: fill }

            // P pauses and resumes: P is no key of the game's, so it
            // reaches the window's shortcuts.
            KeyShortcut {
                chord: KeyChord { key: Key::char('p') }
                scope: ShortcutScope::window
                on triggered {
                    if game.is_paused() { game.resume() } else { game.pause() }
                }
            }

            Row {
                width: fill
                stack.align: Alignment2D::top
                padding: 14dp
                gap: 10dp
                Counter { label: "SCORE"; value: "{game.score()}" }
                Row { width: fill }
                Counter { label: "TIME"; value: "{game.seconds()}" }
                Counter { label: "BEST"; value: "{game.best()}" }
            }

            if game.is_over() {
                Column {
                    stack.align: Alignment2D::center
                    align: Align::center
                    gap: 12dp
                    padding: EdgeInsets { start: 40dp, end: 40dp, top: 28dp, bottom: 28dp }
                    corner_radius: 22dp
                    background: #0b0f24
                    Text("TIME'S UP") { font_size: 40sp; font_weight: FontWeight::heavy; color: #ffc861 }
                    Text("{game.score()}") { font_size: 56sp; font_weight: FontWeight::heavy; color: #ffffff }
                    Text("Press Space to play again") { font_size: 16sp; color: #d9def5 }
                }
            }

            if game.is_paused() {
                Text("PAUSED") {
                    stack.align: Alignment2D::center
                    font_size: 40sp
                    font_weight: FontWeight::heavy
                    color: #d9def5
                }
            }
        }
    }
}
```

## 5. Test it

Because a game runs on a fixed tick from recorded input, you can test it like a function. A game tape lists the input tick by tick and checks `@probe` states after a tick runs. Create `tests/game/jump.tape`:

```text [tests/game/jump.tape]
# Space jumps from the floor, and only from the floor.
seed 1
30: press jump
31: expect Hop.jumps == 1
32: release jump
# Still in the air: no second jump.
60: press jump
61: expect Hop.jumps == 1
62: release jump
# Back on the floor.
240: press jump
241: expect Hop.jumps == 2
```

Run it:

```bash
viso test game
```

Every run of the same build and tape gives the same snapshot hash, which the result reports. You can also record a tape from the running game with `viso game record` and add `expect` lines to it; see [Testing](/guide/testing).

## Where to go from here

- **Your own controls.** Declare an `@derive(InputAction)` enum and an `InputMap` to bind arrow keys, more pad buttons or touch buttons; the *Moonmint* example below does exactly that.
- **Enemies.** Spawn `Bundle::character(...)` foes and steer them with `walk`, or let the kit do it with `chase`, `patrol` or `wander`.
- **Real 2D physics.** For rigid bodies held to a plane, add the `viso-game-rigid` crate, install it in `App::new` with `viso_game_view::install_plugin(|| Box::new(viso_game_rigid::PlanarPhysics))`, and set `physics = "planar"` under `[simulation]`, as *Moonmint* does.
- **Lights.** `kit.ambient(...)` darkens a flat scene and `kit.light(...)` / `kit.light_at(...)` light it back up.

*Moonmint* is this tutorial's big sibling: the same sheet, lanterns, souring mints, Grumbles and wisps, combos and a title card.

<VisoDemo id="game2d" />

See [Games](/guide/game) for the scheduler, determinism, networking and hot reload, and the `examples/game2d` source for the rest.

