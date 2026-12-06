# 游戏音频与触感

Viso 游戏不放一个文件也能出声：kit 自带一套合成音效和一个音调发生器。你还可以加上自己的 WAV、Ogg、MP3 或 FLAC 文件做音效和音乐，把声音放进世界里，用总线混音，在音频线程上写自己的 DSP，再让玩家的手柄震起来。

## 音效

`Sfx` 是一套合成的短音效，不需要加载任何东西。每个 Hook 都能拿到 kit（`frame.kit`、`cx.kit`、`event.kit`），参数类型已知，直接写变体名即可：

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

| 调用 | 声音从哪里来 |
|---|---|
| `kit.sound(sfx)` | 不在世界中定位：直接送到扬声器 |
| `kit.sound_at(sfx, at)` | 世界中的一个点，开始时定位一次 |
| `kit.sound_on(id, sfx)` | 一个实体，跟着它移动 |

声音是 presentation 命令。Tick 里可以发出，但模拟中没有任何东西能"听到"它们，所以声音永远不会改变游戏的进程。

音效库共 23 个声音：

| 类别 | `Sfx` |
|---|---|
| 移动 | `jump`、`step`、`board`、`shove`、`whip` |
| 奖励 | `coin`、`grab`、`powerup`、`rescue`、`win`、`lose` |
| 战斗 | `shoot`、`zap`、`hurt`、`explode`、`clank` |
| 生物 | `angry`、`calm`、`roar`、`bark`、`moo`、`squeak` |
| 界面 | `click` |

::: tip 提示
动画状态可以用 `AnimGraph.event(at, sfx)` 在循环中的某个时刻触发声音，比如每次落脚时一声脚步（见[角色](/zh/guide/game-characters)）。过场动画用 `Sequence.sound(at, sfx)` 在自己的时钟上按时播放（见[世界](/zh/guide/game-world)）。
:::

## 音调

`kit.beep(wave, from_hz, to_hz, seconds)` 播放一个合成音符：音高从一个频率滑到另一个，并在时长内渐弱。提示音、铃声、连击时越来越高的音，各只要一行：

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

| `Wave` | 听感 |
|---|---|
| `sine` | 纯净、柔和 |
| `triangle` | 柔和，稍亮一些 |
| `square` | 空洞、复古 |
| `saw` | 嗡嗡的、明亮 |
| `noise` | 噪声，适合嘶嘶声、风声和水花：8000 Hz 时为白噪声，音高越低越暗 |

beep 不在世界中定位，播放在 `sfx` 总线上，响度与音效库里的声音相当。

`noise` 的音高决定它有多亮：在上限 8000 Hz 时是白噪声，低于它时高频逐渐衰减，所以 `kit.beep(noise, 900.0, 200.0, 0.35)` 会像浪花拍岸一样，从嘶嘶声落成低沉的轰鸣。

## 声音文件

把声音文件放在 `assets/` 下，用 `asset("…")` 引用。编译器会检查文件是否存在，并给它 `SoundAsset` 类型；可以放进 `let`、`const` 或 state：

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

| 调用 | 如何播放文件 |
|---|---|
| `kit.play(sound)` | 播放一次，不定位 |
| `kit.play_at(sound, at)` | 播放一次，从世界中的一个点发出 |
| `kit.play_on(id, sound)` | 播放一次，跟随实体直到结束 |
| `kit.loop_on(id, sound)` | 在实体上循环，淡入，直到 `kit.silence(id)` 或实体消失 |
| `kit.silence(id)` | 停掉跟随该实体的所有声音，短暂淡出 |

跟随实体的声音在发出那一帧的帧末、从实体绘制的位置开始，之后每帧跟着它移动。实体被销毁时，它的声音在 50 ms 内淡出。同时最多 64 个声音跟随实体，再多的不会播放。

支持这些格式：

| 格式 | 说明 |
|---|---|
| WAV | 8、16、24 或 32 位整数 PCM，32 或 64 位浮点，或 4 位 IMA ADPCM |
| Ogg Vorbis | |
| Ogg Opus | 解码为 48 kHz |
| MP3 | MPEG-1、2、2.5 Layer III，CBR 或 VBR；会裁掉编码器的延迟与补齐，循环播放没有空隙 |
| FLAC | 4 到 32 位 |

文件只播放前两个声道。短文件在游戏启动时整段解码进内存，最长十分钟。超过 20 秒的 MP3、Ogg、FLAC 文件以及所有 IMA ADPCM 的 WAV 保持压缩形态、边播边解码，最长一小时。流式播放的文件同时最多占两个 Voice，适合音乐和环境声。解码失败的文件会在游戏启动时报错。

## 音乐

`kit.music(sound)` 在 `music` 总线上循环播放一首曲子。换一首曲子时会用一秒交叉淡化，`kit.stop_music()` 则在一秒内把音乐淡出：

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

长曲目保持压缩、流式播放（见上文），所以 Ogg 或 MP3 配乐占用的内存很少。

## 世界中的声音

听者就是相机。用 `sound_at`、`sound_on`、`play_at`、`play_on` 或 `loop_on` 播放的声音，会从它所在的位置被听到：

- **距离**：8 m 以内满音量，之外按距离反比衰减；远处的声音会被空气吸走高频。
- **方向**：两只耳朵听到的时间略有先后，头部还会遮挡远侧的耳朵，所以左边的声音在左边响，身后的声音更闷。
- **多普勒**：跟随实体的声音靠近相机时音调升高，远离时降低。
- **遮挡**：相机和声源之间有东西挡着时，声音会变闷、变轻。
- **混响**：定位的声音会送进一个共享的房间，越远或越闷送得越多。

`kit.sound_occlusion(..)` 决定什么会挡住声音，`kit.reverb(wet, seconds)` 设置房间。下面的例子在 Pip 走到屋顶下时把房间变大：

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

| `sound_occlusion` | 什么会挡住声音 |
|---|---|
| `"solids"`（默认） | 静态几何体和刚体，但不包括角色：墙或箱子会挡，人群不会 |
| `"statics"` | 只有静态几何体，比如地形和场景中固定的方块 |
| `"all"` | 一切，包括角色 |
| `"off"` | 什么都不挡：所有声音都能穿透一切 |

发声的实体本身永远不会挡住自己的声音。`wet` 是房间的返回电平，从 0（没有房间，默认）到 1；`seconds` 是尾音衰减完所需的时间，限制在 0.1 到 10 之间。不定位的声音不会送进房间。

## 混音

每个声音都在一条总线上播放，电平是该总线音量乘以 `master` 音量。引擎命名了三条总线：`master`、`sfx`（没有路由到别处的都在这里）和 `music`。游戏把声音文件路由到某条总线，或设置它的音量，就命名了一条自己的总线：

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

| 调用 | 作用 |
|---|---|
| `kit.volume(bus, gain)` | 设置总线音量，0 到 1（超过的按 1 算），约 20 ms 内平滑过渡 |
| `kit.route(sound, bus)` | 从现在起该文件都在 `bus` 上播放 |
| `kit.voices(count)` | 同时发声的 Voice 数，1 到 256（默认 32） |

一个混音器最多 16 条总线，包括引擎的三条；命名第十七条会报错。所有 Voice 都在用时，新声音会顶替最安静的那个，被顶替的在 3 ms 内淡出；被顶替的循环声音在有空位时会从它本该播到的位置接着响。混音的最后是一个温和的压缩器和限幅器，一堆爆炸叠在一起也不会削波。

总线音量是玩家设置：应用持久化状态时（见[持久化](/zh/guide/persistence)），游戏设置的音量会在下次启动时恢复。

## 实时音频

如果要做合成器、滤波器或者 kit 没有的效果，system 可以直接运行在音频线程上。实现 `AudioProcess`，它的 `audio_process` Hook 会填满设备请求的每一个采样块：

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

`AudioBlock` 就是原地读写的这个块：

| 方法 | 返回 |
|---|---|
| `block.channels()` | 声道数，`I64` |
| `block.frames()` | 本块的帧数，`I64` |
| `block.sample_rate()` | 每秒帧数，`F64` |
| `block.input(channel, frame)` | 输入采样，`F32`：麦克风听到的声音，app 接入之前为静音（[见下文](#microphone)） |
| `block.write(channel, frame, sample)` | 写入输出采样，`F32`，通常在 -1 到 1 之间 |
| `block.send(event)` | 把事件发回游戏，`Bool`（见下文） |

块的输出一开始是静音，kit 的声音和音乐会叠加在各 system 写入的内容之上。声道或帧超出块的范围会报错。

音频线程不能等待，所以编译器对音频 Hook 以及它调用的一切都有严格的规则（`E9108`）：

- 不做任何分配：不构造 List、Record、Tuple、字符串或 Closure；
- 不 `start` Task、不 `emit`、不递归，只调用标记为实时安全的 Native；
- 循环只能是 `for` 遍历一个 Range，其边界只由字面量、`const` 和 `AudioBlock` 的方法构成，比如 `0..block.frames()`；不能用 `while` 或 `loop`；
- 实现 `AudioProcess` 的 system 除了 `AudioCommands` 不能再实现别的 Trait。

一个 Hook 每个采样大约可以调用 16 次 Native。出错的 Hook 会被静音，错误会报告给应用。

### 与音频线程通信

音频 system 与游戏的其余部分不共享状态，而是通过两条无锁队列交换带类型的消息：包里唯一的 `@derive(AudioCommand)` Enum 是发往音频线程的消息，唯一的 `@derive(AudioEvent)` Enum 是发回来的消息。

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

| 组成 | 运行在 | 作用 |
|---|---|---|
| `send_audio(command)` | presentation Hook | 把命令放进队列；队列满或没有音频线程时返回 `false` |
| `AudioCommands.audio_command(command)` | 音频线程 | 在下一个块之前按顺序收到每条命令 |
| `block.send(event)` | 音频线程 | 把事件放进队列；队列满时返回 `false` |
| `AudioListener.audio_event(event)` | presentation | 在下一帧、`FrameUpdate` 之前收到每个事件 |

命令的 Payload 会按值复制到另一个线程，所以只能包含数值、`Bool`、`Char`、无 Payload 的 Enum，以及由它们组成的 Record 或 Tuple，展平后最多 16 个值。事件在音频线程上构造，因此不能带任何 Payload。每条队列容纳 256 条消息，发往满队列的消息会被丢弃。

`send_audio` 是 presentation action，所以 `fixed_update` 这样的模拟 Hook 不能调用它。像上面那样，把游戏的决定记在 Tick 的 state 里，再在 `frame_update` 中发送，返回 `false` 时下一帧重试。

### 听麦克风 {#microphone}

`block.input` 是 app 的麦克风听到的声音。采集由 [`viso-audio`](/zh/ecosystem/extensions) 插件负责：app 启动时打开一个采集流，把它采到的每一块写进游戏的音频输入。包里要写明录音的用途，系统向玩家请求权限时会显示它：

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

之后音频 hook 读输入就和读其他采样一样。下面的 `Ear` 每遇到一块响声就发一个事件，`Meter` 数这些事件：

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

输入带麦克风的前两个声道（单声道麦克风两个声道都填上），采样率是输出设备的，与麦克风采集用的采样率无关。输入里最多积压两块外加一次采集的量，所以只比人声晚几毫秒。来的数据不够时，以及没有人写入时，读到的是静音。同一时间只有一个写端、一个游戏持有输入：另一个写端还在时，`audio_input()` 返回 `None`。玩家拒绝麦克风权限时，输入保持静音。

## 触感

### 震动与触感

`kit.rumble(strong, weak, seconds)` 驱动手柄的两个马达：低频的强马达和高频的弱马达，各从 0 到 1。`kit.haptic(spot, intensity, sharpness, seconds)` 在手柄的某个位置播放有形状的振动，从闷闷的震动（sharpness 为 0）到清脆的一下（1）：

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

| `HapticSpot` | 位置 |
|---|---|
| `handles` | 整个手柄 |
| `left_handle`、`right_handle` | 一侧握把 |
| `left_trigger`、`right_trigger` | 一个扳机 |

两者都作用于本地玩家的手柄。新的震动会替换正在播放的，两个马达都为 0 或时长为 0 的震动会停止它。时长为 0 的 haptic 是单独的一下，同一位置上新的 haptic 会替换旧的。在不支持精细触感的手柄上，握把位置的 haptic 会按最接近的震动播放，扳机位置的则不播放。超过 1 的电平按 1 算，时长最多一分钟。

### 力反馈

方向盘或带力反馈的摇杆可以反推。同一时间只有一个力，每次调用都会替换上一个：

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

| 调用 | 力 |
|---|---|
| `kit.force_spring(centre, stiffness)` | 朝 `centre`（行程的 -1 到 1）回正的弹簧，`stiffness` 为 0 到 1 |
| `kit.force_damper(strength)` | 阻碍转动的速度，`strength` 为 0 到 1 |
| `kit.force_push(level, seconds)` | 持续的推力，-1 为向左推满，1 为向右推满 |
| `kit.force_stop()` | 停止所有力 |

力反馈在 Windows 和 Linux 上作用于方向盘；其他平台上这些调用不起作用。

## 下一步

- [游戏](/zh/guide/game)：system、固定 Tick 与输入。
- [游戏 API 参考](/zh/reference/game)：每个 kit 调用及其参数。
- [3D 游戏教程](/zh/tutorials/game-3d)：在一个完整的游戏里加脚步声、拾取音效和震动。
