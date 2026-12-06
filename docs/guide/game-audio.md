# Game Audio & Haptics

A Viso game can make noise without a single file: the kit has a bank of synthesized effects and a tone generator. Add your own WAV, Ogg, MP3 or FLAC files for effects and music, place sounds in the world, mix them on buses, write your own DSP on the audio thread, and shake the player's gamepad.

## Sound effects

`Sfx` is a bank of short synthesized sounds, so there is nothing to load. Every hook hands you the kit (`frame.kit`, `cx.kit`, `event.kit`), and the type of the argument is known, so you write the bare name:

```vs
import viso::game::{FixedUpdate, FixedFrame, CollisionListener, CollisionEvent, EntityId}

export system Pip implements FixedUpdate + CollisionListener {
    state pip: Option<EntityId> = None

    action fixed_update(frame: FixedFrame) {
        let id = match pip {
            Some(id) => id
            None => { return }
        }
        if frame.input.pressed(jump) && frame.world.on_floor(id) {
            frame.physics.jump(id, 6.0f32)
            frame.kit.sound(jump)
        }
        let moving = frame.input.move_axes().length() > 0.1f32
        if moving && frame.world.on_floor(id) && frame.tick() % 20 == 0 {
            frame.kit.sound_on(id, step)
        }
    }

    action collision(event: CollisionEvent) {
        let me = match pip {
            Some(me) => me
            None => { return }
        }
        match event.other_of(me) {
            Some(other) => {
                let p = event.world.position(other)
                event.world.despawn(other)
                event.kit.sound_at(coin, p)
            }
            None => {}
        }
    }
}
```

| Call | Where the sound comes from |
|---|---|
| `kit.sound(sfx)` | not placed in the world: straight to the speakers |
| `kit.sound_at(sfx, at)` | a point in the world, placed once when it starts |
| `kit.sound_on(id, sfx)` | an entity, following it as it moves |

Sounds are presentation commands. A tick can issue them, but nothing in the simulation can hear them back, so they never change how a game plays out.

The bank holds 23 sounds:

| Kind | `Sfx` |
|---|---|
| Moving | `jump`, `step`, `board`, `shove`, `whip` |
| Rewards | `coin`, `grab`, `powerup`, `rescue`, `win`, `lose` |
| Fights | `shoot`, `zap`, `hurt`, `explode`, `clank` |
| Creatures | `angry`, `calm`, `roar`, `bark`, `moo`, `squeak` |
| Interface | `click` |

::: tip
An animation state can cue a sound at a point of its cycle with `AnimGraph.event(at, sfx)`, a footstep on each foot fall for example (see [characters](/guide/game-characters)). A cutscene plays one at a set time on its own clock with `Sequence.sound(at, sfx)` (see [the world](/guide/game-world)).
:::

## Tones

`kit.beep(wave, from_hz, to_hz, seconds)` plays one synthesized note that glides from one pitch to the other and fades out over its length. Blips, chimes and a rising pitch for a combo are one line each:

```vs
import viso::game::{FixedUpdate, FixedFrame}
import viso::game::kit::Wave

export system Blips implements FixedUpdate {
    state chain = 0

    action fixed_update(frame: FixedFrame) {
        let kit = frame.kit
        if frame.input.pressed(fire) {
            kit.beep(square, 880.0, 660.0, 0.08)
        }
        if frame.input.pressed(interact) {
            chain += 1
            let up = 70.0 * (chain as F64)
            kit.beep(triangle, 660.0 + up, 990.0 + up, 0.09)
        }
        if frame.input.pressed(jump) {
            kit.beep(noise, 900.0, 200.0, 0.35)
            kit.beep(sine, 240.0, 50.0, 0.45)
        }
    }
}
```

| `Wave` | Sound |
|---|---|
| `sine` | pure and soft |
| `triangle` | soft, a little brighter |
| `square` | hollow, retro |
| `saw` | buzzy, bright |
| `noise` | noise, for hiss, wind and splashes: white at 8000 Hz, darker the lower its pitch |

A beep is not placed in the world and plays on the `sfx` bus, as loud as the bank's sounds.

A `noise` beep's pitch is how bright it sounds: at 8000 Hz, the top, it is white noise, and below it its highs roll off, so `kit.beep(noise, 900.0, 200.0, 0.35)` falls from a hiss to a rumble like a wave breaking.

## Sound files

Put sound files under `assets/` and name them with `asset("…")`. The compiler checks that the file exists and gives it the type `SoundAsset`; you can keep one in a `let`, a `const` or a state:

```vs
import viso::game::{Startup, GameStart, FixedUpdate, FixedFrame, EntityId, Bundle}
import viso::math::Vec3F32

export system Garage implements Startup + FixedUpdate {
    state car: Option<EntityId> = None

    action startup(cx: GameStart) {
        let id = cx.world.spawn(Bundle::block(Vec3F32::new(2.0f32, 1.0f32, 4.0f32)).at(Vec3F32::new(0.0f32, 0.5f32, 0.0f32)))
        car = Some(id)
        cx.kit.loop_on(id, asset("sounds/engine.wav"))
    }

    action fixed_update(frame: FixedFrame) {
        let kit = frame.kit
        let door: SoundAsset = asset("sounds/door.wav")
        if frame.input.pressed(interact) {
            kit.play(door)
            kit.play_at(door, Vec3F32::new(4.0f32, 0.0f32, -2.0f32))
        }
        match car {
            Some(id) => {
                if frame.input.pressed(jump) {
                    kit.play_on(id, asset("sounds/hello.wav"))
                }
                if frame.input.pressed(fire) {
                    kit.silence(id)
                }
            }
            None => {}
        }
    }
}
```

| Call | Plays the file |
|---|---|
| `kit.play(sound)` | once, not placed |
| `kit.play_at(sound, at)` | once, from a point in the world |
| `kit.play_on(id, sound)` | once, following an entity to its end |
| `kit.loop_on(id, sound)` | looped on an entity, fading in, until `kit.silence(id)` or the entity goes |
| `kit.silence(id)` | stops every sound following the entity, with a short fade |

A sound following an entity starts where the entity is drawn at the end of that frame and moves with it every frame after. When the entity is despawned, its sounds fade out in 50 ms. Up to 64 sounds follow entities at once; one more is not played.

These formats play:

| Format | Notes |
|---|---|
| WAV | integer PCM of 8, 16, 24 or 32 bits, 32 or 64-bit float, or 4-bit IMA ADPCM |
| Ogg Vorbis | |
| Ogg Opus | decoded at 48 kHz |
| MP3 | MPEG-1, 2 and 2.5 Layer III, CBR or VBR; encoder delay and padding are trimmed, so a track loops without a gap |
| FLAC | 4 to 32 bits |

A file plays its first two channels. Short files are decoded into memory when the game starts, up to ten minutes. An MP3, Ogg or FLAC file longer than 20 seconds, and any IMA ADPCM WAV, stays compressed and is decoded as it plays, up to an hour. A streamed file plays on at most two voices at once, which suits music and ambience. A file that does not decode is reported as an error when the game starts.

## Music

`kit.music(sound)` loops a track on the `music` bus. Starting another track crossfades over a second, and `kit.stop_music()` fades the music out over a second:

```vs
import viso::game::{Startup, GameStart, FixedUpdate, FixedFrame}

const THEME: SoundAsset = asset("music/theme.ogg")

export system Soundtrack implements Startup + FixedUpdate {
    state boss = false

    action startup(cx: GameStart) {
        cx.kit.music(THEME)
    }

    action fixed_update(frame: FixedFrame) {
        if frame.input.pressed(fire) && !boss {
            boss = true
            frame.kit.music(asset("sounds/engine.wav"))
        }
        if frame.input.pressed(pause) {
            frame.kit.stop_music()
        }
    }
}
```

A long track stays compressed and streams (see above), so an Ogg or MP3 soundtrack costs little memory.

## Sound in the world

The listener is the camera. A sound played with `sound_at`, `sound_on`, `play_at`, `play_on` or `loop_on` is heard from where it is:

- **Distance:** full level within 8 m, then falling with inverse distance; the far ones lose their highs to the air.
- **Direction:** each ear hears it a little earlier or later, and the head shades the far ear, so a sound to the left is heard on the left, and one behind sounds darker.
- **Doppler:** a sound following an entity rises in pitch as it nears the camera and falls as it leaves.
- **Occlusion:** when something stands between the camera and the sound, it comes through muffled and quieter.
- **Reverb:** placed sounds send to a shared room, more the farther or more muffled they are.

`kit.sound_occlusion(..)` picks what muffles a sound, and `kit.reverb(wet, seconds)` sets the room. Here the room grows when Pip walks under a roof:

```vs
import viso::game::{Startup, GameStart, FixedUpdate, FixedFrame, EntityId}
import viso::math::Vec3F32

export system Rooms implements Startup + FixedUpdate {
    state pip: Option<EntityId> = None
    state indoors = false

    action startup(cx: GameStart) {
        cx.kit.sound_occlusion("statics")
        cx.kit.reverb(0.12, 0.7)
    }

    action fixed_update(frame: FixedFrame) {
        let id = match pip {
            Some(id) => id
            None => { return }
        }
        if frame.tick() % 15 != 0 {
            return
        }
        let head = frame.world.position(id).add(Vec3F32::new(0.0f32, 1.2f32, 0.0f32))
        let roofed = match frame.physics.raycast(head, head.add(Vec3F32::new(0.0f32, 14.0f32, 0.0f32))) {
            Some(_) => true
            None => false
        }
        if roofed != indoors {
            indoors = roofed
            if indoors {
                frame.kit.reverb(0.5, 1.8)
            } else {
                frame.kit.reverb(0.12, 0.7)
            }
        }
    }
}
```

| `sound_occlusion` | What muffles a sound |
|---|---|
| `"solids"` (default) | static geometry and bodies, but not characters: a wall or a crate muffles, a crowd does not |
| `"statics"` | static geometry alone, such as the terrain and the scene's fixed boxes |
| `"all"` | everything, characters too |
| `"off"` | nothing: every sound is heard through everything |

The entity a sound comes from never muffles its own sound. `wet` is the room's return level, from 0 (no room, the default) to 1; `seconds` is how long the tail takes to die away, held between 0.1 and 10. Sounds that are not placed never reach the room.

## Mixing

Every sound plays on a bus, at the bus's volume times the `master` volume. The engine names three buses: `master`, `sfx` (everything not routed elsewhere) and `music`. A game names its own by routing a sound file to one or setting its volume:

```vs
import viso::game::{Startup, GameStart}

export system Mixer implements Startup {
    action startup(cx: GameStart) {
        let kit = cx.kit
        kit.voices(48)
        kit.route(asset("sounds/hello.wav"), "voice")
        kit.volume("voice", 1.0)
        kit.volume("sfx", 0.9)
        kit.volume("music", 0.5)
    }
}
```

| Call | Does |
|---|---|
| `kit.volume(bus, gain)` | sets a bus's volume, from 0 to 1 (more is held at 1), smoothed over about 20 ms |
| `kit.route(sound, bus)` | plays that file on `bus` from now on |
| `kit.voices(count)` | how many voices sound at once, 1 to 256 (32 by default) |

A mixer holds 16 buses, the engine's three among them; naming a seventeenth is an error. When every voice is busy, a new sound takes the place of the quietest one, which fades out in 3 ms; a looped sound that gives way picks up where it would have been once a voice is free. The mix ends in a gentle compressor and limiter, so a pile of explosions does not clip.

Bus volumes are a player setting: when the app persists state (see [persistence](/guide/persistence)), the volumes a game sets are restored on the next launch.

## Real-time audio

For a synthesizer, a filter or anything else the kit does not do, a system can run on the audio thread itself. Implement `AudioProcess`, and its `audio_process` hook fills each block of samples the device asks for:

```vs
import viso::game::{AudioProcess, AudioBlock}
import viso::math::sin

const TAU: F64 = 6.283185307179586

export system Hum implements AudioProcess {
    @local state phase: F64 = 0.0

    action audio_process(block: AudioBlock) {
        let step = 220.0 / block.sample_rate()
        for f in 0..block.frames() {
            let s = (0.2 * sin(phase * TAU)) as F32
            phase += step
            if phase >= 1.0 {
                phase -= 1.0
            }
            for c in 0..block.channels() {
                block.write(c, f, s)
            }
        }
    }
}
```

`AudioBlock` is the block in place:

| Method | Gives |
|---|---|
| `block.channels()` | the channels, `I64` |
| `block.frames()` | the frames in this block, `I64` |
| `block.sample_rate()` | frames a second, `F64` |
| `block.input(channel, frame)` | the input sample, `F32`: what the microphone hears, silent until the app feeds it ([below](#microphone)) |
| `block.write(channel, frame, sample)` | sets the output sample, `F32`, nominally -1 to 1 |
| `block.send(event)` | sends an event back to the game, `Bool` (below) |

The block's output starts silent, and the kit's sounds and music are mixed over what the systems write. A channel or frame outside the block is an error.

The audio thread cannot wait, so the compiler holds an audio hook, and everything it calls, to strict rules (`E9108`):

- nothing that allocates: no lists, records, tuples, strings or closures are built;
- no tasks, no `emit`, no recursion, and only natives marked real-time safe;
- loops are `for` over a range whose bounds are literals, `const`s and `AudioBlock` methods, such as `0..block.frames()`; no `while` or `loop`;
- a system that implements `AudioProcess` implements no other trait but `AudioCommands`.

A hook may also make about 16 native calls a sample. A hook that faults is silenced, and the fault is reported to the app.

### Talking to the audio thread

The audio systems and the rest of the game share no state. They trade typed messages over two lock-free queues instead: a package's one `@derive(AudioCommand)` enum is what goes to the audio thread, and its one `@derive(AudioEvent)` enum is what comes back.

```vs
import viso::game::{AudioProcess, AudioCommands, AudioListener, AudioBlock}
import viso::game::{FixedUpdate, FixedFrame, FrameUpdate, RenderFrame, send_audio}
import viso::math::sin

const TAU: F64 = 6.283185307179586

@derive(AudioCommand)
enum Tone {
    play(F64, F32)
    stop
}

@derive(AudioEvent)
enum Heard {
    beat
}

export system Hum implements AudioProcess + AudioCommands {
    @local state hz: F64 = 220.0
    @local state level: F32 = 0.0f32
    @local state phase: F64 = 0.0
    @local state count = 0

    action audio_command(command: Tone) {
        match command {
            Tone::play(h, l) => {
                hz = h
                level = l
            }
            Tone::stop => {
                level = 0.0f32
            }
        }
    }

    action audio_process(block: AudioBlock) {
        let step = hz / block.sample_rate()
        let second = block.sample_rate() as I64
        for f in 0..block.frames() {
            let s = level * (sin(phase * TAU) as F32)
            phase += step
            if phase >= 1.0 {
                phase -= 1.0
            }
            for c in 0..block.channels() {
                block.write(c, f, s)
            }
            count += 1
            if count >= second {
                count = 0
                block.send(beat)
            }
        }
    }
}

export system Band implements FixedUpdate + FrameUpdate + AudioListener {
    state playing = false
    @local state told = false
    @local state beats = 0

    action fixed_update(frame: FixedFrame) {
        if frame.input.pressed(jump) {
            playing = !playing
        }
    }

    action frame_update(frame: RenderFrame) {
        if playing != told {
            let sent = if playing { send_audio(Tone::play(440.0, 0.2f32)) } else { send_audio(stop) }
            if sent {
                told = playing
            }
        }
    }

    action audio_event(event: Heard) {
        beats += 1
    }
}
```

| Piece | Runs | Does |
|---|---|---|
| `send_audio(command)` | presentation hooks | queues a command; `false` when the queue is full or no audio thread runs |
| `AudioCommands.audio_command(command)` | audio thread | receives each command, in order, before the next block |
| `block.send(event)` | audio thread | queues an event; `false` when the queue is full |
| `AudioListener.audio_event(event)` | presentation | receives each event in the next frame, before `FrameUpdate` |

A command's payload is copied across threads, so it holds numbers, `Bool`, `Char`, enums without payloads and records or tuples of those, at most 16 values flattened. An event is built on the audio thread and so has no payload at all. Each queue holds 256 messages; one sent to a full queue is dropped.

`send_audio` is a presentation action, so a simulation hook such as `fixed_update` cannot call it. As above, keep what the game decides in a tick state and send it from `frame_update`, retrying while it returns `false`.

### Hearing the microphone {#microphone}

`block.input` is what the app's microphone hears. Capturing belongs to the [`viso-audio`](/ecosystem/extensions) plugin: open a capture stream when the app starts, and write each block it captures into the game's audio input. The package names why it records, which the system shows when it asks the player:

```toml [Cargo.toml]
[dependencies]
viso = { version = "0.1.0" }
viso-game-view = { version = "0.1.0" }
viso-audio = { version = "0.1.0" }
```

```toml [Viso.toml]
[package]
name = "karaoke"

[package.permissions]
microphone = "Hears you sing along"
```

```rust [src/main.rs]
use viso::prelude::*;

struct Karaoke {
    // Captures while the app runs; `None` when no microphone opened.
    _mic: Option<viso_audio::Stream>,
}

impl Application for Karaoke {
    fn new(_cx: &mut AppCx) -> Self {
        let mut input = viso_game_view::audio_input().expect("the one writer");
        let mic = viso_audio::capture(&viso_audio::Config::default(), move |c| {
            input.write(c.samples, usize::from(c.channels), f64::from(c.sample_rate));
        });
        Karaoke { _mic: mic.ok() }
    }

    fn build(&mut self, cx: &mut BuildCx<'_>) {
        viso::view!("app.vs")(cx);
    }
}

fn main() {
    viso::run::<Karaoke>();
}
```

An audio hook then reads the input like any other sample. Here `Ear` sends an event for every loud block, and `Meter` counts them:

```vs [src/app.vs]
import viso::game::{AudioProcess, AudioBlock, AudioListener}

@derive(AudioEvent)
enum Heard {
    loud
}

// Sends `loud` for each block in which the microphone passes half its range.
export system Ear implements AudioProcess {
    action audio_process(block: AudioBlock) {
        let mut peak = 0.0f32
        for f in 0..block.frames() {
            let s = block.input(0, f)
            if s > peak {
                peak = s
            }
            if -s > peak {
                peak = -s
            }
        }
        if peak > 0.5f32 {
            block.send(loud)
        }
    }
}

export system Meter implements AudioListener {
    state loud_blocks = 0

    action audio_event(event: Heard) {
        loud_blocks += 1
    }
}

export component App {
    view {
        GameViewport { width: fill; height: fill }
    }
}
```

The input carries the microphone's first two channels (a mono microphone fills both) at the output device's rate, whatever rate the microphone captures at. At most two blocks and one capture block wait in it, so it lags only a few milliseconds behind the voice. Where too little has arrived, and while nothing writes, it reads silence. One writer and one game hold the input at a time: `audio_input()` returns `None` while another writer is alive. A player who refuses the microphone leaves it silent.

## Haptics

### Rumble and haptics

`kit.rumble(strong, weak, seconds)` runs a gamepad's two motors: the strong, low one and the weak, high one, each from 0 to 1. `kit.haptic(spot, intensity, sharpness, seconds)` plays a shaped vibration, from a dull rumble (sharpness 0) to a crisp tick (1), at one spot on the pad:

```vs
import viso::game::{FixedUpdate, FixedFrame}
import viso::game::kit::HapticSpot

export system Touch implements FixedUpdate {
    action fixed_update(frame: FixedFrame) {
        let kit = frame.kit
        if frame.input.pressed(jump) {
            kit.rumble(0.2, 0.6, 0.12)
        }
        if frame.input.pressed(fire) {
            kit.rumble(0.7, 0.9, 0.25)
            kit.haptic(handles, 0.9, 0.7, 0.18)
            kit.haptic(right_trigger, 0.6, 1.0, 0.0)
        }
        if frame.input.pressed(pause) {
            kit.rumble(0.0, 0.0, 0.0)
        }
    }
}
```

| `HapticSpot` | Where |
|---|---|
| `handles` | the whole pad |
| `left_handle`, `right_handle` | one grip |
| `left_trigger`, `right_trigger` | one trigger |

Both play on the local player's gamepads. A new rumble replaces the one playing, and a rumble with both motors at 0 or no time stops it. A haptic of 0 seconds is a single tick, and a new haptic replaces the one at its spot. On a pad without shaped haptics, a handle haptic plays as the nearest rumble and a trigger one plays nothing. Levels above 1 are held at 1, and lengths are capped at a minute.

### Force feedback

A racing wheel, or a stick with force feedback, can push back. One force plays at a time, and each call replaces the last:

```vs
import viso::game::{FixedUpdate, FixedFrame}

export system Wheel implements FixedUpdate {
    state driving = false
    state jolt = 0

    action fixed_update(frame: FixedFrame) {
        let kit = frame.kit
        if frame.input.pressed(interact) {
            driving = !driving
            if driving {
                kit.force_spring(0.0, 0.5)
            } else {
                kit.force_stop()
            }
        }
        if driving && frame.input.pressed(fire) {
            kit.force_push(-0.6, 0.15)
            jolt = 9
        }
        if jolt > 0 {
            jolt -= 1
            if jolt == 0 && driving {
                kit.force_spring(0.0, 0.5)
            }
        }
    }
}
```

| Call | Force |
|---|---|
| `kit.force_spring(centre, stiffness)` | a spring toward `centre` (-1 to 1 of the travel), `stiffness` 0 to 1 |
| `kit.force_damper(strength)` | resists how fast it turns, `strength` 0 to 1 |
| `kit.force_push(level, seconds)` | a steady push, -1 full left to 1 full right |
| `kit.force_stop()` | every force stops |

Force feedback reaches wheels on Windows and Linux; elsewhere these calls do nothing.

## Next steps

- [Games](/guide/game): systems, the fixed tick and input.
- [Game API reference](/reference/game): every kit call and its parameters.
- [3D game tutorial](/tutorials/game-3d): footsteps, pickups and rumble in a whole game.
