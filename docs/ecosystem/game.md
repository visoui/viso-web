# Game

Viso games are written in the same `.vs` language as apps. Game logic runs in deterministic `system`s on a fixed tick, and the HUD and menus are ordinary components. The runtime behind them lives in `extras/game`, split into crates so a game links only what it plays with. This page covers each crate and how they fit together. For writing the game itself, see the [Game guide](/guide/game) and the [2D tutorial](/tutorials/game-2d).

## The crates

| Crate | Path | What it gives you |
|---|---|---|
| `viso-game` | `extras/game/sim` | The headless runtime: the `viso::game` libraries, the fixed-step scheduler, the world, the built-in `arcade` physics, input tapes, snapshots, rollback netcode and the kit. It links no window, platform or GPU |
| `viso-game-view` | `extras/game/view` | The runtime on screen: the session a view starts, the `GameViewport` widget, the world drawn as a 3D scene, audio on the app's output device, and the headless sheet tests read |
| `viso-game-rigid` | `extras/game/rigid` | Rigid-body physics on Box3D: `rigid` for 3D, `planar` for 2D |
| `viso-game-multibody` | `extras/game/multibody` | Articulated bodies (arms, legs, machines) as trees of joints, stepped beside the rigid bodies |
| `viso-game-race` | `extras/game/race` | A race kit: gates in order, laps and standings |
| `viso-game-weather` | `extras/game/weather` | A weather kit: rain, snow, fog and wind easing to targets or drawn from a seed |
| `viso-game-brains` | `extras/game/brains` | A brains kit: characters that roam, chase, strike, flee or go home, choosing each tick |
| `viso-game-vehicles` | `extras/game/vehicles` | A vehicles kit: roads of waypoints and cars that drive them on autopilot |
| `viso-game-server` | `extras/game/server` | UDP transports, a dedicated server and the `viso-game-relay` relay |

```text
          your .vs game  (systems, components, InputMap)
                 │
       ┌─────────┴──────────┐
 viso-game-view          viso-game-server       on screen  /  over the network
       │                    │
       └───────► viso-game ◄┘                    headless runtime, `arcade` physics
                   ▲    ▲
  viso-game-rigid · viso-game-multibody                         physics plugins
            viso-game-race · weather · brains · vehicles        kit plugins
```

Plugins plug into `viso-game` through one contract. A physics engine replaces the step between `PrePhysics` and `PostPhysics`. A kit adds world resources and native libraries. Each one saves its state with the world every tick, so rollback and replay keep working.

## Start a game

```bash
viso new my_game --template game
```

The template depends on `viso-game-view` and sets the tick rate:

::: code-group

```toml [Cargo.toml]
[dependencies]
viso = { version = "0.1.0", default-features = false }
viso-game-view = { version = "0.1.0" }
```

```toml [Viso.toml]
[package]
name = "my_game"

[simulation]
tick_rate = 60
```

:::

There's no registration code. A view whose module declares systems starts a game session where it mounts, and `GameViewport` draws its world:

```vs
export component Moonmint {
    view {
        Stack {
            width: fill
            height: fill
            GameViewport { width: fill; height: fill }
            Text("{game.score()}") { font_size: 28sp }
        }
    }
}
```

`viso-game-view` has a default `editor` feature that writes drags you finish in a development session back into the scene's source. A shipping build can drop it with `default-features = false`.

## Physics

| Engine | Comes from | For |
|---|---|---|
| `arcade` | built in | Axis-aligned boxes, characters, triggers. Needs no setup, and is deterministic across platforms |
| `rigid` | `viso-game-rigid` | 3D rigid bodies: boxes, balls, capsules, convex hulls, meshes, height fields and distance fields made from a model (`Shape::field(..)`), joints (hinge, ball, distance, weld, slider, wheel, motor), continuous collision, ray and shape casts, a kinematic character controller, raycast vehicles, ragdolls and voxel terrain colliders |
| `planar` | `viso-game-rigid` | The same server held to the `x`–`y` plane, turning about `z`, for side-on 2D games. One-way platforms included |

Depend on the engine's crate, name the engine in `Viso.toml` and install its plugin at startup:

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

Use `RigidPhysics` for 3D. The engine is part of the build hash, so a replay or a network peer always steps with the same engine. If a build names an engine nobody installed, it won't start (`E9116`). Your `.vs` code is the same for every engine: bodies come from `Bundle::rigid(..)`, `Bundle::character(..)` and friends, and `frame.physics` walks, jumps and pushes them.

## The kit

`viso::game::kit` ships with `viso-game`, so every game has it. Calls that change the world are simulation actions. Particles, sounds and camera shake are presentation commands that never feed back into the simulation.

| Type | |
|---|---|
| `CameraRig` | `third_person`, `follow`, `top_down`, `fixed`, with `.ortho(..)` for 2D, and distance, height, pitch, yaw, FOV and lag |
| `Terrain` | Seeded terrain (`flat`, `hills`) with `height_at` and `smooth_at` |
| `Sprite` | Sprite sheets, frames, animation, layers, tint and flip |
| `Model`, `Prefab` | Assets and ready-made entities |
| `AnimGraph` | Clips, blends (1D and 2D), layers and events |
| `Particle` | Bursts and emitters |
| `Sfx`, `Wave` | Synthesized and sampled sound. Sound assets can be WAV, Ogg (Vorbis or Opus), MP3 or FLAC |
| `Atmosphere`, `Precipitation` | Fog, sky and what falls around the camera |
| `Sequence` | Cutscenes: camera shots and cuts, fades, letterbox bars, captions, sounds and shakes on their own clock, played with `kit.sequence(..)` |
| `Wheels` | A car's axles, suspension, grip, engine and steering, for `kit.vehicle(id, wheels)` |
| `CarveOp`, `VoxelOp`, `VoxelShape` | Mesh booleans (`kit.carve`) and editable voxel terrain (`kit.voxels`, `kit.voxel`) |

`frame.kit` also has behaviors (`wander`, `chase`, `patrol`, `go_to`, `drive`, `look_at`), lights, labels and bars over entities, sound placed in the world with occlusion and reverb, music, rumble, and debug lines and boxes that are stripped from release builds.

The stage's look is presentation too: scenery (`water`, `grass`, `mist`, `sky`), finishes and effects on entities, ropes, jelly and cloth, a picture grade (`look("film")`, `grade`, `white_balance`, `vignette`, `film_grain`, `focus`, `motion_blur`, `outlines`) and a color table from a `.cube` file (`kit.lut(asset("looks/dusk.cube"), 0.8)`). `kit.quality(..)` picks how finely costly effects draw: `auto`, `low`, `medium`, `high`, `ultra`, or `adaptive`, which steers by the GPU's frame time. [examples/game3d](https://github.com/visoui/viso/tree/main/examples/game3d) uses most of them.

`GameViewport` can run the picture through your own [shader](/guide/shaders): `light_pass` before the bloom, `display_pass` as it's shown. The shader reads the frame as `texture picture`:

```vs
GameViewport {
    width: fill
    height: fill
    display_pass: Shockwave { strength: game.shock(), ring: game.shock_ring() }
}
```

## Race and weather kits

These are rule sets, not engine features. A game with different rules writes its own. Everything they track lives in the world, so it saves every tick, rolls back and replays.

```vs [src/derby.vs]
import viso::game::{Startup, GameStart, FixedUpdate, FixedFrame, Bundle, EntityId}
import viso::game::race::{track, join, standings}
import viso::math::Vec3F32

export system Derby implements Startup + FixedUpdate {
    state cars: List<EntityId> = []
    state leader: List<EntityId> = []

    action startup(cx: GameStart) {
        let size = Vec3F32::new(0.8f32, 1.8f32, 0.8f32)
        cars = [cx.spawn(Bundle::character(size).at(Vec3F32::new(0.0f32, 0.9f32, 0.0f32)))]
        // Gates through these points, 6 m wide, 2 laps; the first is start and finish.
        track(cx.world, [
            Vec3F32::new(0.0f32, 0.9f32, 0.0f32),
            Vec3F32::new(20.0f32, 0.9f32, 0.0f32),
            Vec3F32::new(20.0f32, 0.9f32, 20.0f32),
        ], 6.0f32, 2)
        join(cx.world, cars[0])
    }

    action fixed_update(frame: FixedFrame) {
        leader = standings(frame.world)
    }
}
```

```vs [src/sky.vs]
import viso::game::{Startup, GameStart, FixedUpdate, FixedFrame}
import viso::game::weather::{set_weather, rain}

export system Sky implements Startup + FixedUpdate {
    state wet = 0.0f32

    action startup(cx: GameStart) {
        // Rain 0.8, snow 0, fog 0.5, reached over 2 seconds.
        set_weather(cx.world, 0.8f32, 0.0f32, 0.5f32, 2.0f32)
    }

    action fixed_update(frame: FixedFrame) {
        wet = rain(frame.world)
    }
}
```

`cycle(cx.world, seed, seconds)` draws new weather from a seed every so often instead, and `set_wind`/`wind` steer the wind. `place`, `lap` and `finished` read one racer's progress.

The race kit counts a gate only when it's the next one, so cutting the course gains nothing. The weather kit writes the stage's generic air inputs each frame: thicker fog, a greyer sky, rain or snow around the camera, and the wind that blows it.

The brains, vehicles and multibody crates follow the same pattern, each with its own `.vs` library:

| Library | Calls |
|---|---|
| `viso::game::brains` | `think(world, id, foes, sight, speed)`, `temper`, `health`, `reach`, `mind`, `after` |
| `viso::game::vehicles` | `road(world, points, looped)`, `autopilot(world, car, road, speed)`, `release`, `arrived`, `leg` |
| `viso::game::multibody` | `articulate`, `attach`, `limits`, `drive`, `target`, `torque`, `joint_position`, `joint_velocity` |

::: warning Wiring
Today a Rust host adds these kits itself: it compiles the game against `viso_game::natives_with(..)` of the kit (`&Race`, `&WeatherKit`, `&Brains`, `&Vehicles`, `&MultibodyPhysics`) and installs the plugin, as the crates' tests do. The schema that `viso-game-view` gives `viso check` and the language server doesn't include their libraries yet.
:::

## Multiplayer

`viso-game` builds sessions that make and take packets without caring how they travel: rollback peers (`RollbackSession`), or an authoritative server (`ServerSession`) with clients (`ClientSession`). `viso-game-server` carries those packets over UDP, fragmented to one datagram each, and tolerates the loss and reordering the sessions already expect.

```rust
use std::time::Duration;
use viso_game::{ClientConfig, ClientSession, ServerConfig, ServerSession};
use viso_game_server::{GameClient, GameServer};

// The server: the game built headless, served at its tick rate.
let session = ServerSession::new(server_game, ServerConfig::new(2))?;
let mut server = GameServer::bind("0.0.0.0:27910", session)?;
server.serve(|_| false)?;

// A client: join, then run its session on the seat it was given.
let mut link = GameClient::join("example.com:27910", game.build(), game.content(), Duration::from_secs(5))?;
let mut client = ClientSession::new(game, ClientConfig::new(link.players(), link.seat()))?;
loop {
    client.advance(1);
    link.send(&client)?;
    link.receive(&mut client)?;
}
```

On the server, `replicate` and `replicate_field` choose which clients receive a component, or one field of it (`Replicate::All`, `Within(metres)`, `Never`), and `set_interest` with `Interest::around(at, radius).with_rate(metres, every)` sends far regions one state in `every`, so a crowd costs less bandwidth.

Clients join with their build and content hashes, and the server turns away a client running a different build. `Relay` and `RelayLink` connect peers that can't reach each other, and `viso-game-relay [address]` runs a relay on port 27900 by default. `cargo run --example dedicated -- game.vs [players] [address]` in `extras/game/server` compiles a `.vs` game headless and serves it.

## Headless and tests

`viso-game` runs without a window, so tools and tests can play a game tick by tick. Input tapes replay a run bit for bit, snapshots restore it mid-game, and scenario tests drive it from the CLI. See [Testing](/guide/testing) and the [Game guide](/guide/game).

Every call the game libraries offer is listed in the [Game API](/reference/game). The guides on [worlds](/guide/game-world), [characters](/guide/game-characters), [3D effects](/guide/game-3d) and [audio](/guide/game-audio) show them in use.

Sources: [extras/game](https://github.com/visoui/viso/tree/main/extras/game), [examples/game2d](https://github.com/visoui/viso/tree/main/examples/game2d), [examples/game3d](https://github.com/visoui/viso/tree/main/examples/game3d), [examples/vale](https://github.com/visoui/viso/tree/main/examples/vale).
