# Make a 2D game

In this tutorial you make *Star Hop*, a small side-on platformer in `.vs`. Pip runs and jumps about a moonlit hollow catching the mints that appear over its ledges, racing a 45-second clock. Along the way you will draw a level from a tilemap and a sprite sheet, move a character from the keyboard or a gamepad, react to collisions, show a HUD made of ordinary components, keep a best score on the device, and test the game from recorded input.

![Pip mid-leap between the ledges of a moonlit hollow walled by hedges, mints floating over the ledges, the score, time and best along the top](/tutorials/game-2d/hero.webp)

::: info What you need
The Viso CLI (see [Before you start](/tutorials/#before-you-start)). About 45 minutes. It helps to have done the [todo tutorial](/tutorials/todo) first, but it is not required.
:::

The finished game is in the framework repository as [`examples/star-hop`](https://github.com/visoui/viso/tree/main/examples/star-hop), and its `steps/` directory holds the file as each step below leaves it.

## How a 2D game is put together

A game has two halves, side by side in `.vs`:

- A **system** is the game. It runs on a fixed tick, 60 times a second, from the input of that tick and a seeded random source, so the same input always replays the same run. It owns the game's state and changes the **world**: the entities, their bodies and how they look.
- **Components** are the screen. `GameViewport` draws the world, and everything over it (the score, a card when time is up) is ordinary UI that reads the game through the system's `@query` functions, as `game.<query>()`.

A system says which hooks it runs by the traits it `implements`: `Startup` runs once before the first tick, `FixedUpdate` every tick, `CollisionListener` whenever two bodies begin to touch.

A 2D game is a 3D world seen flat. The world is in metres, with y up; a camera looking straight along −z with an orthographic lens shows the x–y plane, and each body is drawn as a **sprite**, a cell of a sprite sheet, standing where the body is. The level is a **tilemap**: rows of text, one character a tile, which draws the tiles and makes the boxes Pip stands on.

## 0. Create the project

Create a project from the game template:

```bash
viso new star_hop --template game
cd star_hop
```

(With `--framework path/to/viso` the project builds against a checkout of the framework instead of the published crates.)

The template is a game with no picture yet: a `Player` system that counts jumps, a hint, and a test of each. Its `Cargo.toml` depends on `viso-game-view`, the game runtime and the `GameViewport` widget, and its `Viso.toml` sets the tick rate. You will replace all of it, so remove the template's tests:

```bash
rm tests/game/jump.tape tests/ui/hint.tape
```

and delete the `[app]` table from `i18n/en.toml`, leaving the file empty: its one message is the hint's, and step 3 adds the HUD's.

The art is one sprite sheet. Download it into the project:

```bash
mkdir -p assets/sprites
curl -L -o assets/sprites/moonmint.png https://viso.im/tutorials/game-2d/moonmint.png
```

It is a 128×64 image of 16-pixel cells, 8 across and 4 down, numbered from the top left. The first row is Pip (standing, two running frames, leaping), then a mint; the third row holds the tiles: grass, earth, the left, middle and right of a ledge, a hedge, a hedge's top and a tuft of grass.

Last, give the window a title and a size, in `src/app.rs`:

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

    fn window_config(&self) -> WindowConfig {
        WindowConfig {
            title: "Star Hop".to_owned(),
            size: (1200.0, 720.0),
            ..WindowConfig::default()
        }
    }

    fn build(&mut self, cx: &mut BuildCx<'_>) {
        viso::view!("app.vs")(cx);
    }
}
```

## 1. Draw the hollow

The level is a `Scene`: a value that lists what to put in the world, built once and spawned. `.tiles(sheet, corner, size, rows, solid, one_way)` lays out a tilemap. Each character of a row is a cell of the sheet: `0`–`9` are cells 0 to 9, `a`–`z` cells 10 to 35 and `A`–`Z` cells 36 to 61, and `.` is no tile. This sheet's tiles are cells 16 to 23, so `g` to `n`. The tiles are 1 m (`size`), and the map's top left corner is at `(-16, 15)`, so the grass along row 16 has its top edge at y = 0.

The last two arguments say which tiles stop bodies. **Solid** tiles (`ghlm`: grass, earth and the hedges) stop them from every side. **One-way** tiles (`ijk`: the ledges) stop only what lands on them from above, so Pip can jump up through a ledge and stand on it. The tilemap makes its own collision boxes, one for each run of such tiles along a row; there is nothing else to place.

`startup` spawns the scene, then Pip: the `hero` prefab gives a character body 0.8 m wide and 1.8 m tall; `.sprite(...)` draws it as cell 0 of the sheet, 2 m square, and `Model::hidden` turns off the prefab's 3D model. Pip's body is centred 0.9 m up, so Pip starts standing on the grass. Last, the camera: fixed, looking along −z at the middle of the hollow, orthographic (`.ortho(17.0)` shows 17 m from bottom to top, as wide as the window's shape makes it) and `.flat()`, which draws without 3D lighting over a transparent background, the dark `Stack` behind it.

Replace `src/app.vs`:

```vs [src/app.vs]
// Star Hop, step 1: a hollow of tiles, and Pip standing in it.

import viso::game::{Startup, GameStart, Bundle}
import viso::game::kit::{CameraRig, Model, Prefab, Sprite}
import viso::game::scene::Scene
import viso::math::Vec3F32

// The sprite sheet: 8 cells across, 4 down. Cell 0 is Pip standing, 1 and
// 2 Pip running, 3 Pip jumping, 4 a mint; the third row holds the tiles.
const SHEET: Sprite = Sprite::sheet(asset("sprites/moonmint.png"), 8, 4)

// The hollow, one character a 1 m tile, its top left corner at (-16, 15):
// `g` grass, `h` earth, `i` `j` `k` a ledge, `l` a hedge and `m` its top,
// `n` a tuft, `.` nothing. Grass, earth and hedges are solid; a ledge stops
// only what lands on it from above.
const HOLLOW: Scene = Scene::new()
    .tiles(SHEET.layer(-1), Vec3F32::new(-16.0f32, 15.0f32, 0.0f32), 1.0f32, [
        ".....m....................m.....",
        ".....l....................l.....",
        ".....l....................l.....",
        ".....l........ijjk........l.....",
        ".....l....................l.....",
        ".....l....................l.....",
        ".....l....................l.....",
        ".....l.......ijjjjk.......l.....",
        ".....l....................l.....",
        ".....l....................l.....",
        ".....l....................l.....",
        ".....l..ijjjk......ijjjk..l.....",
        ".....l....................l.....",
        ".....l....................l.....",
        ".n.n.l..n..n........n..n..l.n.n.",
        "gggggggggggggggggggggggggggggggg",
        "hhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhh",
    ], "ghlm", "ijk")

fn at(x: F64, y: F64) -> Vec3F32 {
    Vec3F32::new(x as F32, y as F32, 0.0f32)
}

// Where Pip starts: standing on the grass, left of the middle.
fn start() -> Vec3F32 {
    at(-2.0, 0.9)
}

export system Hop implements Startup {
    action startup(cx: GameStart) {
        cx.spawn_scene(HOLLOW)
        // Pip: the hero prefab's body, drawn as cell 0 of the sheet, 2 m
        // square, and no 3D model.
        let hero = Bundle::prefab(Prefab::hero).at(start())
        cx.spawn(hero.sprite(SHEET.frame(0).size(2.0, 2.0)).model(Model::hidden))
        // Side on and flat: the camera looks along -z at the middle of the
        // hollow and shows 17 m of it from bottom to top.
        let eye = Vec3F32::new(0.0f32, 7.0f32, 40.0f32)
        cx.kit.camera(CameraRig::fixed(eye, at(0.0, 7.0)).ortho(17.0).flat())
    }
}

export component App {
    view {
        Stack {
            width: fill
            height: fill
            background: #141a3a
            GameViewport { width: fill; height: fill; semantics.label: "Star Hop" }
        }
    }
}
```

Run it:

```bash
viso run
```

![The hollow: grass along the bottom, a hedge up each side, four ledges stepping up the middle, and Pip standing on the grass](/tutorials/game-2d/hollow.webp)

::: tip Keep it running
`viso run` hot-reloads every `.vs` file you save, the game's systems included. A change to an action takes effect as you play, keeping the world and the state; a change to `startup` builds the world again. Keep it running through the tutorial.
:::

## 2. Run and jump

Add `FixedUpdate`. Each tick, `fixed_update` reads the frozen input of that tick. Without an input map of its own, a game gets the default one: **A** and **D** (with W and S, and the left stick) push `move_axes`, and **Space** (or the pad's bottom button) is `InputAction::jump`. `walk` sets Pip's horizontal speed for the tick and `jump` gives an upward speed; the system jumps only while `on_floor` says Pip stands on something.

`spawn` returns Pip's `EntityId`, which the system keeps in a state. The sprite follows along: `sprite_frame` picks a cell of the sheet, standing, one of two running frames every 8 ticks, or leaping, and mirrors it when Pip faces left.

```vs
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
            jumps += 1
        }
```

`jumps` is marked `@probe`, so a test can read it; step 6 does.

::: details The whole file
```vs [src/app.vs]
// Star Hop, step 2: Pip runs with A and D and jumps with Space.

import viso::game::{Startup, GameStart, FixedUpdate, FixedFrame, Bundle, EntityId}
import viso::game::kit::{CameraRig, Model, Prefab, Sprite}
import viso::game::scene::Scene
import viso::input::InputAction
import viso::math::{Vec3F32, abs, clamp}

// Pip's running speed and the jump's upward speed, in metres a second.
const RUN: F64 = 7.5
const JUMP: F64 = 9.6

// The sprite sheet: 8 cells across, 4 down. Cell 0 is Pip standing, 1 and
// 2 Pip running, 3 Pip jumping, 4 a mint; the third row holds the tiles.
const SHEET: Sprite = Sprite::sheet(asset("sprites/moonmint.png"), 8, 4)

// The hollow, one character a 1 m tile, its top left corner at (-16, 15):
// `g` grass, `h` earth, `i` `j` `k` a ledge, `l` a hedge and `m` its top,
// `n` a tuft, `.` nothing. Grass, earth and hedges are solid; a ledge stops
// only what lands on it from above.
const HOLLOW: Scene = Scene::new()
    .tiles(SHEET.layer(-1), Vec3F32::new(-16.0f32, 15.0f32, 0.0f32), 1.0f32, [
        ".....m....................m.....",
        ".....l....................l.....",
        ".....l....................l.....",
        ".....l........ijjk........l.....",
        ".....l....................l.....",
        ".....l....................l.....",
        ".....l....................l.....",
        ".....l.......ijjjjk.......l.....",
        ".....l....................l.....",
        ".....l....................l.....",
        ".....l....................l.....",
        ".....l..ijjjk......ijjjk..l.....",
        ".....l....................l.....",
        ".....l....................l.....",
        ".n.n.l..n..n........n..n..l.n.n.",
        "gggggggggggggggggggggggggggggggg",
        "hhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhh",
    ], "ghlm", "ijk")

fn at(x: F64, y: F64) -> Vec3F32 {
    Vec3F32::new(x as F32, y as F32, 0.0f32)
}

// Where Pip starts: standing on the grass, left of the middle.
fn start() -> Vec3F32 {
    at(-2.0, 0.9)
}

export system Hop implements Startup + FixedUpdate {
    state pip: Option<EntityId> = Option::None
    state face_left = false
    // `@probe` states can be read by game tests and `viso game peek`.
    @probe state jumps = 0

    action startup(cx: GameStart) {
        cx.spawn_scene(HOLLOW)
        let hero = Bundle::prefab(Prefab::hero).at(start())
        let id = cx.spawn(hero.sprite(SHEET.frame(0).size(2.0, 2.0)).model(Model::hidden))
        pip = Option::Some(id)
        let eye = Vec3F32::new(0.0f32, 7.0f32, 40.0f32)
        cx.kit.camera(CameraRig::fixed(eye, at(0.0, 7.0)).ortho(17.0).flat())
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
            jumps += 1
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
            GameViewport { width: fill; height: fill; semantics.label: "Star Hop" }
        }
    }
}
```
:::

Save, and the running game picks the new code up. Run, jump, and hop up the ledges: you jump up through each from below and land on top.

## 3. Mints, collisions and a HUD

Now give Pip something to do. Every 90 ticks the system sets a mint floating over a ledge, at most three at once. `ledges()` lists where they may go, and `drop_mint` picks one with `w.random_range` and a spot along it with `w.random()`: the world's seeded random source, so a run replays exactly from the same input.

A mint is a **sensor**: a body that stops nothing, falls nowhere and only reports what touches it. Tags tell entities apart: `@derive(GameTag) enum Tag` declares the game's own, and Pip and each mint get one with `.tag(...)`.

```vs
    action drop_mint(frame: FixedFrame) {
        let w = frame.world
        let all = ledges()
        let l = all[w.random_range(0, all.len())]
        let x = l.x + (w.random() * 2.0 - 1.0) * (l.half - 0.5)
        let y = l.top + 1.0
        let mint = SHEET.frame(4).size(1.2, 1.2).layer(1)
        let body = Bundle::sensor(Vec3F32::new(0.9f32, 1.1f32, 0.6f32)).at(at(x, y))
        mints.push(w.spawn(body.sprite(mint).tag(Tag::mint)))
    }
```

When two bodies begin to touch, `collision` runs (the system now implements `CollisionListener`). `event.other_of(id)` gives the body Pip touched; if it is a mint, it goes and Pip scores.

```vs
    action collision(event: CollisionEvent) {
        let id = match pip {
            Option::Some(id) => id
            Option::None => { return }
        }
        let other = match event.other_of(id) {
            Option::Some(other) => other
            Option::None => { return }
        }
        let w = event.world
        if w.has_tag(other, Tag::mint) {
            w.despawn(other)
            mints.retain(|m| m != other)
            points += 10
        }
    }
```

The HUD is plain UI. `@query fn score()` hands a value to the view, which reads it as `game.score()`, and the label updates whenever the score changes. Its caption comes from the message catalog through `tr`, so put the HUD's message in `i18n/en.toml`:

```toml [i18n/en.toml]
[hud]
score = "Score"
```

```vs
            // The score, on a dark pill in the top left corner.
            Row {
                stack.align: Alignment2D::top_start
                margin: 14dp
```

::: details The whole file
```vs [src/app.vs]
// Star Hop, step 3: mints float over the ledges; Pip catches them for
// points, and the HUD shows the score.

import viso::game::{Startup, GameStart, FixedUpdate, FixedFrame, CollisionListener, CollisionEvent}
import viso::game::{Bundle, EntityId}
import viso::game::kit::{CameraRig, Model, Prefab, Sprite}
import viso::game::scene::Scene
import viso::input::InputAction
import viso::math::{Vec3F32, abs, clamp}
import viso::i18n::tr

// Pip's running speed and the jump's upward speed, in metres a second.
const RUN: F64 = 7.5
const JUMP: F64 = 9.6
// Ticks between mints, and the most about at once.
const SPACING: I64 = 90
const MOST: I64 = 3

@derive(GameTag)
enum Tag {
    pip
    mint
}

// A ledge, or the floor: its centre, its top and half its width.
record Ledge {
    x: F64
    top: F64
    half: F64
}

fn ledges() -> List<Ledge> {
    [
        Ledge { x: 0.0, top: 0.0, half: 10.0 },
        Ledge { x: -5.5, top: 4.0, half: 2.5 },
        Ledge { x: 5.5, top: 4.0, half: 2.5 },
        Ledge { x: 0.0, top: 8.0, half: 3.0 },
        Ledge { x: 0.0, top: 12.0, half: 2.0 },
    ]
}

// The sprite sheet: 8 cells across, 4 down. Cell 0 is Pip standing, 1 and
// 2 Pip running, 3 Pip jumping, 4 a mint; the third row holds the tiles.
const SHEET: Sprite = Sprite::sheet(asset("sprites/moonmint.png"), 8, 4)

// The hollow, one character a 1 m tile, its top left corner at (-16, 15):
// `g` grass, `h` earth, `i` `j` `k` a ledge, `l` a hedge and `m` its top,
// `n` a tuft, `.` nothing. Grass, earth and hedges are solid; a ledge stops
// only what lands on it from above.
const HOLLOW: Scene = Scene::new()
    .tiles(SHEET.layer(-1), Vec3F32::new(-16.0f32, 15.0f32, 0.0f32), 1.0f32, [
        ".....m....................m.....",
        ".....l....................l.....",
        ".....l....................l.....",
        ".....l........ijjk........l.....",
        ".....l....................l.....",
        ".....l....................l.....",
        ".....l....................l.....",
        ".....l.......ijjjjk.......l.....",
        ".....l....................l.....",
        ".....l....................l.....",
        ".....l....................l.....",
        ".....l..ijjjk......ijjjk..l.....",
        ".....l....................l.....",
        ".....l....................l.....",
        ".n.n.l..n..n........n..n..l.n.n.",
        "gggggggggggggggggggggggggggggggg",
        "hhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhh",
    ], "ghlm", "ijk")

fn at(x: F64, y: F64) -> Vec3F32 {
    Vec3F32::new(x as F32, y as F32, 0.0f32)
}

// Where Pip starts: standing on the grass, left of the middle.
fn start() -> Vec3F32 {
    at(-2.0, 0.9)
}

export system Hop implements Startup + FixedUpdate + CollisionListener {
    state pip: Option<EntityId> = Option::None
    state face_left = false
    state mints: List<EntityId> = []
    state next_mint = 30
    @probe state points = 0
    @probe state jumps = 0

    // What the view reads, as `game.score()`.
    @query fn score() -> I64 { points }

    action startup(cx: GameStart) {
        cx.spawn_scene(HOLLOW)
        let hero = Bundle::prefab(Prefab::hero).at(start()).tag(Tag::pip)
        let id = cx.spawn(hero.sprite(SHEET.frame(0).size(2.0, 2.0)).model(Model::hidden))
        pip = Option::Some(id)
        let eye = Vec3F32::new(0.0f32, 7.0f32, 40.0f32)
        cx.kit.camera(CameraRig::fixed(eye, at(0.0, 7.0)).ortho(17.0).flat())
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

    // Runs 60 times a second, on the frozen input of the tick.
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

    // A mint over a ledge picked by the world's seeded random source, so
    // a run replays the same from the same input.
    action drop_mint(frame: FixedFrame) {
        let w = frame.world
        let all = ledges()
        let l = all[w.random_range(0, all.len())]
        let x = l.x + (w.random() * 2.0 - 1.0) * (l.half - 0.5)
        let y = l.top + 1.0
        let mint = SHEET.frame(4).size(1.2, 1.2).layer(1)
        let body = Bundle::sensor(Vec3F32::new(0.9f32, 1.1f32, 0.6f32)).at(at(x, y))
        mints.push(w.spawn(body.sprite(mint).tag(Tag::mint)))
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
        let w = event.world
        if w.has_tag(other, Tag::mint) {
            w.despawn(other)
            mints.retain(|m| m != other)
            points += 10
        }
    }
}

const INK: Color = #ffffff
const DIM: Color = #8d93b8
const PANEL: Color = #0b0f24

export component App {
    view {
        Stack {
            width: fill
            height: fill
            background: #141a3a
            GameViewport { width: fill; height: fill; semantics.label: "Star Hop" }

            // The score, on a dark pill in the top left corner.
            Row {
                stack.align: Alignment2D::top_start
                margin: 14dp
                align: Align::center
                gap: 8dp
                padding: EdgeInsets { start: 12dp, end: 12dp, top: 6dp, bottom: 6dp }
                corner_radius: 12dp
                background: PANEL
                Text(tr("hud.score")) {
                    font_size: 12sp
                    font_weight: FontWeight::semibold
                    color: DIM
                }
                Text("{game.score()}") {
                    font_size: 18sp
                    font_weight: FontWeight::bold
                    color: INK
                }
            }
        }
    }
}
```
:::

Mints appear over the ledges, and the score counts each one Pip reaches.

![Three mints floating over the ledges and the floor, Pip on the grass, and the score in the top left corner](/tutorials/game-2d/mints.webp)

## 4. A round and a best score

Now make it a game: a 45-second round, a card when time is up, and Space to play again. A `Phase` enum says whether a round is on. While it is, `fixed_update` steers Pip, sets out mints and counts the clock down; once it is over, it waits for a jump to start the next round. `rest` holds off that jump for three quarters of a second, so a player still hammering Space as the clock runs out sees the card first.

```vs
            Phase::over => {
                rest -= 1
                if rest <= 0 && frame.input.pressed(InputAction::jump) {
                    restart(frame)
                }
            }
```

`restart` clears the mints, puts the score and the clock back and moves Pip home with `frame.physics.teleport`, which moves a body without passing it through what lies between.

`@persist("hop.best")` keeps the best score on the device between runs, the same way it works for an app's state. It needs the `storage.persist` capability, so add it to `Viso.toml`:

```toml [Viso.toml]
[package]
name = "star_hop"
language = "1.0"
capabilities = ["storage.persist"]
```

```vs
    // The best score is stored on the device and survives restarts.
    @persist("hop.best")
    state top = 0
```

The view grows with it. A small `Counter` component draws each labelled number of the HUD, so the HUD is three lines; the card shows when `game.over()` says the round is over. Add their messages:

```toml [i18n/en.toml]
[hud]
score = "Score"
time = "Time"
best = "Best"

[over]
title = "Time's up!"
again = "Press Space to play again"
```

::: details The whole file
```vs [src/app.vs]
// Star Hop, step 4: a 45-second round, a card when time is up, Space to
// play again, and a best score kept on the device.

import viso::game::{Startup, GameStart, FixedUpdate, FixedFrame, CollisionListener, CollisionEvent}
import viso::game::{Bundle, EntityId}
import viso::game::kit::{CameraRig, Model, Prefab, Sprite}
import viso::game::scene::Scene
import viso::input::InputAction
import viso::math::{Vec3F32, abs, clamp}
import viso::i18n::tr

// Pip's running speed and the jump's upward speed, in metres a second.
const RUN: F64 = 7.5
const JUMP: F64 = 9.6
// Ticks between mints, and the most about at once.
const SPACING: I64 = 90
const MOST: I64 = 3
// A round: 45 seconds of 60 ticks.
const ROUND: I64 = 45 * 60

@derive(GameTag)
enum Tag {
    pip
    mint
}

@derive(Eq)
enum Phase {
    playing
    over
}

// A ledge, or the floor: its centre, its top and half its width.
record Ledge {
    x: F64
    top: F64
    half: F64
}

fn ledges() -> List<Ledge> {
    [
        Ledge { x: 0.0, top: 0.0, half: 10.0 },
        Ledge { x: -5.5, top: 4.0, half: 2.5 },
        Ledge { x: 5.5, top: 4.0, half: 2.5 },
        Ledge { x: 0.0, top: 8.0, half: 3.0 },
        Ledge { x: 0.0, top: 12.0, half: 2.0 },
    ]
}

// The sprite sheet: 8 cells across, 4 down. Cell 0 is Pip standing, 1 and
// 2 Pip running, 3 Pip jumping, 4 a mint; the third row holds the tiles.
const SHEET: Sprite = Sprite::sheet(asset("sprites/moonmint.png"), 8, 4)

// The hollow, one character a 1 m tile, its top left corner at (-16, 15):
// `g` grass, `h` earth, `i` `j` `k` a ledge, `l` a hedge and `m` its top,
// `n` a tuft, `.` nothing. Grass, earth and hedges are solid; a ledge stops
// only what lands on it from above.
const HOLLOW: Scene = Scene::new()
    .tiles(SHEET.layer(-1), Vec3F32::new(-16.0f32, 15.0f32, 0.0f32), 1.0f32, [
        ".....m....................m.....",
        ".....l....................l.....",
        ".....l....................l.....",
        ".....l........ijjk........l.....",
        ".....l....................l.....",
        ".....l....................l.....",
        ".....l....................l.....",
        ".....l.......ijjjjk.......l.....",
        ".....l....................l.....",
        ".....l....................l.....",
        ".....l....................l.....",
        ".....l..ijjjk......ijjjk..l.....",
        ".....l....................l.....",
        ".....l....................l.....",
        ".n.n.l..n..n........n..n..l.n.n.",
        "gggggggggggggggggggggggggggggggg",
        "hhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhh",
    ], "ghlm", "ijk")

fn at(x: F64, y: F64) -> Vec3F32 {
    Vec3F32::new(x as F32, y as F32, 0.0f32)
}

// Where Pip starts: standing on the grass, left of the middle.
fn start() -> Vec3F32 {
    at(-2.0, 0.9)
}

export system Hop implements Startup + FixedUpdate + CollisionListener {
    @probe state phase: Phase = Phase::playing
    state pip: Option<EntityId> = Option::None
    state face_left = false
    state mints: List<EntityId> = []
    state next_mint = 30
    @probe state left = ROUND
    // Ticks after a round ends before Space starts the next.
    state rest = 0
    @probe state points = 0
    @probe state jumps = 0
    // The best score is stored on the device and survives restarts.
    @persist("hop.best")
    state top = 0

    // What the view reads, as `game.score()` and the like.
    @query fn score() -> I64 { points }
    @query fn best() -> I64 { top }
    @query fn seconds() -> I64 { (left + 59) / 60 }
    @query fn over() -> Bool { phase == Phase::over }

    action startup(cx: GameStart) {
        cx.spawn_scene(HOLLOW)
        let hero = Bundle::prefab(Prefab::hero).at(start()).tag(Tag::pip)
        let id = cx.spawn(hero.sprite(SHEET.frame(0).size(2.0, 2.0)).model(Model::hidden))
        pip = Option::Some(id)
        let eye = Vec3F32::new(0.0f32, 7.0f32, 40.0f32)
        cx.kit.camera(CameraRig::fixed(eye, at(0.0, 7.0)).ortho(17.0).flat())
    }

    action fixed_update(frame: FixedFrame) {
        match phase {
            Phase::playing => {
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
            Phase::over => {
                rest -= 1
                if rest <= 0 && frame.input.pressed(InputAction::jump) {
                    restart(frame)
                }
            }
        }
    }

    // Runs 60 times a second, on the frozen input of the tick.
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

    // A mint over a ledge picked by the world's seeded random source, so
    // a run replays the same from the same input.
    action drop_mint(frame: FixedFrame) {
        let w = frame.world
        let all = ledges()
        let l = all[w.random_range(0, all.len())]
        let x = l.x + (w.random() * 2.0 - 1.0) * (l.half - 0.5)
        let y = l.top + 1.0
        let mint = SHEET.frame(4).size(1.2, 1.2).layer(1)
        let body = Bundle::sensor(Vec3F32::new(0.9f32, 1.1f32, 0.6f32)).at(at(x, y))
        mints.push(w.spawn(body.sprite(mint).tag(Tag::mint)))
    }

    // Two bodies began to touch. A sensor stops nothing; it only reports.
    action collision(event: CollisionEvent) {
        if phase != Phase::playing {
            return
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
        if w.has_tag(other, Tag::mint) {
            w.despawn(other)
            mints.retain(|m| m != other)
            points += 10
        }
    }

    // Time is up: keep the best score.
    action finish(frame: FixedFrame) {
        phase = Phase::over
        rest = 45
        if points > top {
            top = points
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
        phase = Phase::playing
        match pip {
            Option::Some(id) => frame.physics.teleport(id, start())
            Option::None => {}
        }
    }
}

const INK: Color = #ffffff
const DIM: Color = #8d93b8
const PANEL: Color = #0b0f24
const GOLD: Color = #ffc861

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
            background: PANEL
            Text(label) { font_size: 12sp; font_weight: FontWeight::semibold; color: DIM }
            Text(value) { font_size: 18sp; font_weight: FontWeight::bold; color: INK }
        }
    }
}

export component App {
    view {
        Stack {
            width: fill
            height: fill
            background: #141a3a
            GameViewport { width: fill; height: fill; semantics.label: "Star Hop" }

            Row {
                width: fill
                stack.align: Alignment2D::top
                padding: 14dp
                gap: 10dp
                Counter { label: tr("hud.score"); value: "{game.score()}" }
                Row { width: fill }
                Counter { label: tr("hud.time"); value: "{game.seconds()}" }
                Counter { label: tr("hud.best"); value: "{game.best()}" }
            }

            if game.over() {
                Column {
                    stack.align: Alignment2D::center
                    align: Align::center
                    gap: 12dp
                    padding: EdgeInsets { start: 40dp, end: 40dp, top: 28dp, bottom: 28dp }
                    corner_radius: 22dp
                    background: PANEL
                    Text(tr("over.title")) {
                        font_size: 40sp
                        font_weight: FontWeight::heavy
                        color: GOLD
                    }
                    Text("{game.score()}") {
                        font_size: 56sp
                        font_weight: FontWeight::heavy
                        color: INK
                    }
                    Text(tr("over.again")) { font_size: 16sp; color: #d9def5 }
                }
            }
        }
    }
}
```
:::

![The card in the middle of the hollow: Time's up!, the score and Press Space to play again; the HUD shows the time at 0 and the best score](/tutorials/game-2d/over.webp)

## 5. Your own controls, and some feel

The game plays; now make it play well.

**Your own controls.** The default map knows nothing of arrow keys or a gamepad's d-pad. A game declares its own actions with an `@derive(InputAction)` enum and binds them in an exported `InputMap` constant, which the game then reads instead of the default: here Space, W and Up jump, A and D (and the d-pad) are `Left` and `Right`, and the arrow keys and the left stick push `move_axes`. `input.pressed(Act::Jump)` and `input.held(Act::Left)` read them.

The input map names its keys with `viso::input::Key`, and the view names the window's keys with the UI's own `Key`, which the pause shortcut below uses. Importing the input's `Key` under another name, `Key as GameKey`, keeps both in one file.

```vs
import viso::input::{InputMap, Key as GameKey, KeySet, PadButton, PadStick}
// ...
@derive(Eq, Hash, InputAction)
export enum Act {
    Jump
    Left
    Right
}

export const CONTROLS: InputMap<Act> = InputMap::new()
    .key(GameKey::Space, Act::Jump)
    .key(GameKey::W, Act::Jump)
    .key(GameKey::ArrowUp, Act::Jump)
    .pad(PadButton::South, Act::Jump)
    .key(GameKey::A, Act::Left)
    .pad(PadButton::DpadLeft, Act::Left)
    .key(GameKey::D, Act::Right)
    .pad(PadButton::DpadRight, Act::Right)
    .move_axes(KeySet::arrows(), PadStick::Left)
```

**A forgiving jump.** A player who presses jump a moment after running off a ledge means to jump. `air` counts the ticks since Pip last stood on something, and a jump counts for `COYOTE` ticks after; jumping sets `air` past it, so there is still no second jump in the air.

```vs
        // A jump a moment after running off an edge still counts.
        let grounded = frame.world.on_floor(id)
        air = if grounded { 0 } else { air + 1 }
        if air < COYOTE && input.pressed(Act::Jump) {
            phys.jump(id, JUMP as F32)
            air = COYOTE
            jumps += 1
            frame.kit.sound(Sfx::jump)
            frame.kit.burst(Particle::dust, frame.world.position(id).sub(at(0.0, 0.9)), 8)
        }
```

**Sound and particles.** The kit's effects need no files: `sound` plays a synthesized effect (`Sfx::jump`, `Sfx::coin`, `Sfx::win`, …) and `burst` throws particles: dust at Pip's feet on a jump, a spark where a mint appears, confetti where one is caught. They are commands the tick issues, so a replay looks and sounds the same.

**Pause.** In the view, a `KeyShortcut` on **P** pauses and resumes the game with `game.pause()` and `game.resume()`, and a label shows while `game.is_paused()`. P is no key of the game's, so it reaches the window's shortcuts; a key the game's map binds goes to the game first. Add the label's message:

```toml [i18n/en.toml]
[pause]
title = "Paused"
```

The finished game:

::: details The whole file
```vs [src/app.vs]
// Star Hop: catch as many mints as you can in 45 seconds. The arrow keys,
// A and D or the left stick run; Space, W or Up jumps; P pauses.

import viso::game::{Startup, GameStart, FixedUpdate, FixedFrame, CollisionListener, CollisionEvent}
import viso::game::{Bundle, EntityId}
import viso::game::kit::{CameraRig, Model, Particle, Prefab, Sfx, Sprite}
import viso::game::scene::Scene
// The game's keys are named `GameKey` here: `Key` stays the window's, which
// the pause shortcut names.
import viso::input::{InputMap, Key as GameKey, KeySet, PadButton, PadStick}
import viso::math::{Vec3F32, abs, clamp}
import viso::i18n::tr

@derive(Eq, Hash, InputAction)
export enum Act {
    Jump
    Left
    Right
}

export const CONTROLS: InputMap<Act> = InputMap::new()
    .key(GameKey::Space, Act::Jump)
    .key(GameKey::W, Act::Jump)
    .key(GameKey::ArrowUp, Act::Jump)
    .pad(PadButton::South, Act::Jump)
    .key(GameKey::A, Act::Left)
    .pad(PadButton::DpadLeft, Act::Left)
    .key(GameKey::D, Act::Right)
    .pad(PadButton::DpadRight, Act::Right)
    .move_axes(KeySet::arrows(), PadStick::Left)

// Pip's running speed and the jump's upward speed, in metres a second.
const RUN: F64 = 7.5
const JUMP: F64 = 9.6
// Ticks Pip may still jump after running off an edge.
const COYOTE: I64 = 6
// Ticks between mints, and the most about at once.
const SPACING: I64 = 90
const MOST: I64 = 3
// A round: 45 seconds of 60 ticks.
const ROUND: I64 = 45 * 60

@derive(GameTag)
enum Tag {
    pip
    mint
}

@derive(Eq)
enum Phase {
    playing
    over
}

// A ledge, or the floor: its centre, its top and half its width.
record Ledge {
    x: F64
    top: F64
    half: F64
}

fn ledges() -> List<Ledge> {
    [
        Ledge { x: 0.0, top: 0.0, half: 10.0 },
        Ledge { x: -5.5, top: 4.0, half: 2.5 },
        Ledge { x: 5.5, top: 4.0, half: 2.5 },
        Ledge { x: 0.0, top: 8.0, half: 3.0 },
        Ledge { x: 0.0, top: 12.0, half: 2.0 },
    ]
}

// The sprite sheet: 8 cells across, 4 down. Cell 0 is Pip standing, 1 and
// 2 Pip running, 3 Pip jumping, 4 a mint; the third row holds the tiles.
const SHEET: Sprite = Sprite::sheet(asset("sprites/moonmint.png"), 8, 4)

// The hollow, one character a 1 m tile, its top left corner at (-16, 15):
// `g` grass, `h` earth, `i` `j` `k` a ledge, `l` a hedge and `m` its top,
// `n` a tuft, `.` nothing. Grass, earth and hedges are solid; a ledge stops
// only what lands on it from above.
const HOLLOW: Scene = Scene::new()
    .tiles(SHEET.layer(-1), Vec3F32::new(-16.0f32, 15.0f32, 0.0f32), 1.0f32, [
        ".....m....................m.....",
        ".....l....................l.....",
        ".....l....................l.....",
        ".....l........ijjk........l.....",
        ".....l....................l.....",
        ".....l....................l.....",
        ".....l....................l.....",
        ".....l.......ijjjjk.......l.....",
        ".....l....................l.....",
        ".....l....................l.....",
        ".....l....................l.....",
        ".....l..ijjjk......ijjjk..l.....",
        ".....l....................l.....",
        ".....l....................l.....",
        ".n.n.l..n..n........n..n..l.n.n.",
        "gggggggggggggggggggggggggggggggg",
        "hhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhh",
    ], "ghlm", "ijk")

fn at(x: F64, y: F64) -> Vec3F32 {
    Vec3F32::new(x as F32, y as F32, 0.0f32)
}

// Where Pip starts: standing on the grass, left of the middle.
fn start() -> Vec3F32 {
    at(-2.0, 0.9)
}

export system Hop implements Startup + FixedUpdate + CollisionListener {
    @probe state phase: Phase = Phase::playing
    state pip: Option<EntityId> = Option::None
    state face_left = false
    // Ticks since Pip last stood on something.
    state air = 0
    state mints: List<EntityId> = []
    state next_mint = 30
    @probe state left = ROUND
    // Ticks after a round ends before Space starts the next.
    state rest = 0
    // `@probe` states can be read by game tests and `viso game peek`.
    @probe state points = 0
    @probe state jumps = 0
    // The best score is stored on the device and survives restarts.
    @persist("hop.best")
    state top = 0

    // What the view reads, as `game.score()` and the like.
    @query fn score() -> I64 { points }
    @query fn best() -> I64 { top }
    @query fn seconds() -> I64 { (left + 59) / 60 }
    @query fn over() -> Bool { phase == Phase::over }

    action startup(cx: GameStart) {
        cx.spawn_scene(HOLLOW)
        // Pip: the hero prefab's body, drawn as cell 0 of the sheet, 2 m
        // square, and no 3D model.
        let hero = Bundle::prefab(Prefab::hero).at(start()).tag(Tag::pip)
        let id = cx.spawn(hero.sprite(SHEET.frame(0).size(2.0, 2.0)).model(Model::hidden))
        pip = Option::Some(id)
        // Side on and flat: the camera looks along -z at the middle of the
        // hollow and shows 17 m of it from bottom to top.
        let eye = Vec3F32::new(0.0f32, 7.0f32, 40.0f32)
        cx.kit.camera(CameraRig::fixed(eye, at(0.0, 7.0)).ortho(17.0).flat())
    }

    action fixed_update(frame: FixedFrame) {
        match phase {
            Phase::playing => {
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
            Phase::over => {
                rest -= 1
                if rest <= 0 && frame.input.pressed(Act::Jump) {
                    restart(frame)
                }
            }
        }
    }

    // Runs 60 times a second, on the frozen input of the tick.
    action steer(frame: FixedFrame) {
        let id = match pip {
            Option::Some(id) => id
            Option::None => { return }
        }
        let input = frame.input
        let phys = frame.physics
        let mut run = clamp(input.move_axes().x as F64, -1.0, 1.0)
        if input.held(Act::Left) { run = -1.0 }
        if input.held(Act::Right) { run = 1.0 }
        phys.walk(id, (run * RUN) as F32, 0.0f32)

        // A jump a moment after running off an edge still counts.
        let grounded = frame.world.on_floor(id)
        air = if grounded { 0 } else { air + 1 }
        if air < COYOTE && input.pressed(Act::Jump) {
            phys.jump(id, JUMP as F32)
            air = COYOTE
            jumps += 1
            frame.kit.sound(Sfx::jump)
            frame.kit.burst(Particle::dust, frame.world.position(id).sub(at(0.0, 0.9)), 8)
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

    // A mint over a ledge picked by the world's seeded random source, so
    // a run replays the same from the same input.
    action drop_mint(frame: FixedFrame) {
        let w = frame.world
        let all = ledges()
        let l = all[w.random_range(0, all.len())]
        let x = l.x + (w.random() * 2.0 - 1.0) * (l.half - 0.5)
        let y = l.top + 1.0
        let mint = SHEET.frame(4).size(1.2, 1.2).layer(1)
        let body = Bundle::sensor(Vec3F32::new(0.9f32, 1.1f32, 0.6f32)).at(at(x, y))
        mints.push(w.spawn(body.sprite(mint).tag(Tag::mint)))
        frame.kit.burst(Particle::spark, at(x, y), 12)
    }

    // Two bodies began to touch. A sensor stops nothing; it only reports.
    action collision(event: CollisionEvent) {
        if phase != Phase::playing {
            return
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
        if w.has_tag(other, Tag::mint) {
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
        phase = Phase::over
        rest = 45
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
        phase = Phase::playing
        match pip {
            Option::Some(id) => frame.physics.teleport(id, start())
            Option::None => {}
        }
        frame.kit.sound(Sfx::powerup)
    }
}

const INK: Color = #ffffff
const DIM: Color = #8d93b8
const PANEL: Color = #0b0f24
const GOLD: Color = #ffc861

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
            background: PANEL
            Text(label) { font_size: 12sp; font_weight: FontWeight::semibold; color: DIM }
            Text(value) { font_size: 18sp; font_weight: FontWeight::bold; color: INK }
        }
    }
}

export component App {
    view {
        Stack {
            width: fill
            height: fill
            background: #141a3a
            GameViewport { width: fill; height: fill; semantics.label: "Star Hop" }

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
                Counter { label: tr("hud.score"); value: "{game.score()}" }
                Row { width: fill }
                Counter { label: tr("hud.time"); value: "{game.seconds()}" }
                Counter { label: tr("hud.best"); value: "{game.best()}" }
            }

            if game.over() {
                Column {
                    stack.align: Alignment2D::center
                    align: Align::center
                    gap: 12dp
                    padding: EdgeInsets { start: 40dp, end: 40dp, top: 28dp, bottom: 28dp }
                    corner_radius: 22dp
                    background: PANEL
                    Text(tr("over.title")) {
                        font_size: 40sp
                        font_weight: FontWeight::heavy
                        color: GOLD
                    }
                    Text("{game.score()}") {
                        font_size: 56sp
                        font_weight: FontWeight::heavy
                        color: INK
                    }
                    Text(tr("over.again")) { font_size: 16sp; color: #d9def5 }
                }
            }

            if game.is_paused() {
                Text(tr("pause.title")) {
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
:::

## 6. Test it

Because a game runs on a fixed tick from recorded input, you can test it like a function. A **game tape** under `tests/game/` lists the input tick by tick and checks `@probe` states after a tick runs.

Each line of a tape is `<tick>: <input>` or `<tick>: expect <System.state> == <value>`, after a `seed` line that seeds the world's random source. Ticks count from 0. `tap Jump` presses an action and lets it go within the tick, `press` and `release` hold and let go, and a range applies a change and undoes it: `30..130: axis move = (1, 0)` pushes the stick fully right from tick 30 and lets it go at 130. An expectation compares with `==` against the value written as JSON: a number, `true`, or an enum's variant as a string.

Space jumps from the floor, and only from the floor:

```text [tests/game/jump.tape]
# Space jumps from the floor, and only from the floor.
seed 1
30: tap Jump
31: expect Hop.jumps == 1
# Still in the air: no second jump.
60: tap Jump
61: expect Hop.jumps == 1
# Back on the floor.
150: tap Jump
151: expect Hop.jumps == 2
```

The first mint of seed 1 floats over the right-hand ledge; running right and jumping catches it:

```text [tests/game/catch.tape]
# The first mint floats over the right-hand ledge: run right, jump onto
# the ledge, and catch it for 10 points.
seed 1
30..130: axis move = (1, 0)
50: tap Jump
130: expect Hop.points == 10
```

The round's 2700 ticks are ticks 0 to 2699, so the clock runs out after tick 2699; Space too soon does nothing, a moment later it starts a full round:

```text [tests/game/clock.tape]
# The round ends when the clock runs out; Space a moment later starts the
# next, with the clock full again.
seed 1
2698: expect Hop.phase == "playing"
2699: expect Hop.phase == "over"
# Too soon: the card is still being read.
2710: tap Jump
2711: expect Hop.phase == "over"
2760: tap Jump
2760: expect Hop.phase == "playing"
2760: expect Hop.left == 2700
```

Run them:

```bash
viso test game
```

```text
test game catch ... ok (131 frames, seed 1, snapshot c18323069566ce3e)
test game clock ... ok (2761 frames, seed 1, snapshot 7fe871287b75cdba)
test game jump ... ok (152 frames, seed 1, snapshot b88cd37d3bda37cc)
test result: ok. 3 passed; 0 failed; 0 skipped
```

They take a few seconds, with no window. The snapshot hash is the whole world's state at the end: the same build and tape give the same hash on every machine, and a change to the game that moves anything changes it.

`--sheet` draws a run as a sheet of frames, to see what a tape does:

```bash
viso test game catch --sheet catch.png
```

![Twelve frames of the catch tape: Pip runs right, leaps onto the right-hand ledge and catches the mint there](/tutorials/game-2d/sheet.webp)

The screen can be tested too. A **UI tape** under `tests/ui/` drives the app the way a player does, through the platform's input, and checks what the accessibility tree shows. This one checks the HUD and that P pauses and resumes the game:

```text [tests/ui/pause.tape]
# The HUD shows the round, and P pauses the game and resumes it. A game
# never settles, so each step waits only a few frames, on a small surface:
# the scenario reads labels, not pixels.
surface 480x270@1
settle 4
expect "Score"
expect "Time"
expect no "Paused"
key P
wait for "Paused"
key P
expect no "Paused"
```

```bash
viso test ui
```

Each step of a UI tape waits for the app to settle, and a running game never settles: it draws every frame. So this tape waits only 4 frames a step, on a small surface, since it reads labels, not pixels. `viso test` alone runs every kind of test.

You can also record a tape from the running game. While `viso run` is up, run `viso game record app --output tests/game/mine.tape --seconds 20` in another terminal: it restarts the world and records the next 20 seconds of your play. Add `expect` lines and it is a test. See [Debugging](/guide/debugging#games) for reading a running game's state.

## What you used

| You used | For |
|---|---|
| `Scene::new().tiles(...)` | a tilemap from rows of text; solid and one-way tiles make their own boxes |
| `Sprite::sheet`, `.frame`, `.size`, `.layer` | a sprite sheet and its cells |
| `Bundle::prefab(Prefab::hero)`, `.sprite`, `.model(Model::hidden)` | a character body drawn as a sprite |
| `CameraRig::fixed(...).ortho(...).flat()` | a flat, side-on camera |
| `walk`, `jump`, `on_floor`, `teleport` | moving a character |
| `kit.sprite_frame` | animating a sprite |
| `Bundle::sensor`, `@derive(GameTag)`, `CollisionListener` | pickups and what touches them |
| `random_range`, `random` | the world's seeded random source |
| `@probe`, `@query`, `@persist` | state a test reads, the view reads, the device keeps |
| `@derive(InputAction)`, `InputMap` | the game's own controls |
| `kit.sound`, `kit.burst` | synthesized sounds and particles |
| `game.pause()`, `game.resume()`, `game.is_paused()` | pausing from the view |
| game tapes, UI tapes, `--sheet` | testing the game and its screen |

## Where to go from here

- **Enemies.** Spawn foes with `Bundle::prefab(Prefab::monster)` or build one with `Bundle::character(...)`, and steer them with `walk`, or let the kit do it with `chase`, `patrol`, `wander` or `go_to`.
- **Real 2D physics.** For crates that tumble and rope that swings, held to the plane, add the `viso-game-rigid` crate, install it in `App::new` with `viso_game_view::install_plugin(|| Box::new(viso_game_rigid::PlanarPhysics))`, and set `physics = "planar"` under `[simulation]`.
- **Lights.** `kit.ambient(...)` darkens a flat scene, and `kit.light(...)` on an entity or `kit.light_at(...)` at a point lights it back up: a lantern carried through a dark hollow.
- **Music and screen shake.** `kit.music(asset("music/theme.ogg"))` plays a track from `assets/` under the game, and `kit.shake(...)` jolts the camera when something lands hard.
- **Phones and the web.** `viso run ios` and `viso run android` run the game on a simulator or a device, and `viso serve` in a browser. See [iOS and Android](/guide/mobile) and [Web](/guide/web).
- **Shipping it.** `viso package` builds the game in each platform's shipping form. See [Build and package](/guide/packaging).
- **3D.** The [3D tutorial](/tutorials/game-3d) builds a third-person game on an island: terrain, water and sky, a camera that follows, lights that cast shadows, and rigid bodies.

*Moonmint* is this tutorial's big sibling: the same sheet, with lanterns in the dark, mints that sour, Grumbles and wisps, combos and a title card.

<VisoDemo id="game2d" />

See [Games](/guide/game) for the scheduler, determinism, networking and hot reload, and [Game engine](/ecosystem/game) for the whole kit.
