# 游戏

Viso 游戏和应用用同一种 `.vs` 语言编写。游戏逻辑在按固定 tick 确定性运行的 `system` 中，HUD 与菜单就是普通组件。背后的运行时在 `extras/game` 里，拆成几个 crate，游戏用到什么才链接什么。本页介绍各个 crate 及其配合方式。游戏本身怎么写，见[游戏指南](/zh/guide/game)和 [2D 教程](/zh/tutorials/game-2d)。

## Crate 一览 {#the-crates}

| Crate | 路径 | 提供什么 |
|---|---|---|
| `viso-game` | `extras/game/sim` | Headless 运行时：`viso::game` 各库、固定步长调度器、World、内置 `arcade` 物理、输入 tape、快照、回滚联网与 kit。不链接窗口、平台或 GPU |
| `viso-game-view` | `extras/game/view` | 屏幕上的运行时：view 启动的 session、`GameViewport` widget、以 3D 场景绘制的 World、应用输出设备上的音频，以及测试读取的 headless sheet |
| `viso-game-rigid` | `extras/game/rigid` | 基于 Box3D 的刚体物理：3D 的 `rigid` 与 2D 的 `planar` |
| `viso-game-multibody` | `extras/game/multibody` | 关节链式的多体（机械臂、腿、机器），由关节组成的树，与刚体一起步进 |
| `viso-game-race` | `extras/game/race` | 竞速 kit：按顺序排列的关卡门、圈数与名次 |
| `viso-game-weather` | `extras/game/weather` | 天气 kit：雨、雪、雾、风，缓动到目标值或按种子随机变化 |
| `viso-game-brains` | `extras/game/brains` | AI kit：角色每个 tick 自行选择巡游、追击、攻击、逃跑或回家 |
| `viso-game-vehicles` | `extras/game/vehicles` | 载具 kit：由路点组成的道路，以及沿路自动驾驶的汽车 |
| `viso-game-server` | `extras/game/server` | UDP 传输、专用服务器，以及 `viso-game-relay` 中继 |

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

插件通过同一套契约接入 `viso-game`：物理引擎替换 `PrePhysics` 与 `PostPhysics` 之间的那一步，kit 添加 World 资源和 native library。每个插件都随 World 逐 tick 保存状态，所以回滚和回放照常可用。

## 创建游戏 {#start-a-game}

```bash
viso new my_game --template game
```

模板已经依赖 `viso-game-view`，并设置好 tick 频率：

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

不需要注册代码。模块里声明了 system 的 view 会在挂载处启动游戏 session，`GameViewport` 负责绘制它的 World：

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

`viso-game-view` 默认开启 `editor` feature：开发 session 中拖动完成后，会把结果写回场景源码。发布构建可以用 `default-features = false` 去掉它。

## 物理 {#physics}

| 引擎 | 来源 | 适用于 |
|---|---|---|
| `arcade` | 内置 | 轴对齐包围盒、角色、触发器。无需配置，跨平台确定 |
| `rigid` | `viso-game-rigid` | 3D 刚体：长方体、球、胶囊、凸包、网格、高度场，以及由模型生成的距离场（`Shape::field(..)`）；关节（铰链、球、距离、焊接、滑块、轮、马达）；连续碰撞；射线与形状投射；运动学角色控制器；射线悬挂载具、布娃娃与体素地形碰撞 |
| `planar` | `viso-game-rigid` | 同一个 server 约束在 `x`–`y` 平面内、绕 `z` 轴旋转，用于横版 2D 游戏，支持单向平台 |

添加引擎所在的 crate，在 `Viso.toml` 中指定引擎，并在启动时安装插件：

```toml [Cargo.toml]
[dependencies]
viso-game-rigid = { version = "…" }   # 写在 viso-game-view 旁边，写法相同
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

3D 用 `RigidPhysics`。引擎属于 build hash，回放和联网对端总是用同一个引擎步进。构建指定的引擎没有安装时，游戏不会启动（`E9116`）。无论哪个引擎，`.vs` 代码都不用改：body 来自 `Bundle::rigid(..)`、`Bundle::character(..)` 等，`frame.physics` 负责行走、跳跃和施力。

## Kit {#the-kit}

`viso::game::kit` 随 `viso-game` 一起提供，每个游戏都能用。改变 World 的调用是模拟 action；粒子、声音和相机抖动是表现命令，永远不会反过来影响模拟。

| 类型 | |
|---|---|
| `CameraRig` | `third_person`、`follow`、`top_down`、`fixed`，2D 用 `.ortho(..)`；可调距离、高度、俯仰、偏航、视场角与延迟 |
| `Terrain` | 按种子生成的地形（`flat`、`hills`），可查 `height_at`、`smooth_at` |
| `Sprite` | 精灵图集、帧、动画、图层、着色与翻转 |
| `Model`、`Prefab` | 资源与现成的实体 |
| `AnimGraph` | 动画片段、一维与二维混合、分层、事件 |
| `Particle` | 爆发与持续发射 |
| `Sfx`、`Wave` | 合成音与采样音。声音资源支持 WAV、Ogg（Vorbis 或 Opus）、MP3 和 FLAC |
| `Atmosphere`、`Precipitation` | 雾、天空，以及相机周围的降水 |
| `Sequence` | 过场动画：镜头与切镜、淡入淡出、宽银幕黑边、字幕、声音和震屏，在自己的时钟上运行，用 `kit.sequence(..)` 播放 |
| `Wheels` | 汽车的车轴、悬挂、抓地力、引擎与转向，交给 `kit.vehicle(id, wheels)` |
| `CarveOp`、`VoxelOp`、`VoxelShape` | 网格布尔运算（`kit.carve`）与可编辑的体素地形（`kit.voxels`、`kit.voxel`） |

`frame.kit` 上还有行为（`wander`、`chase`、`patrol`、`go_to`、`drive`、`look_at`）、灯光、实体上方的标签与血条、带遮挡与混响的空间音效、音乐、震动反馈，以及在 release 构建中会被移除的调试线框。

舞台的观感同样属于表现层：景物（`water`、`grass`、`mist`、`sky`）、实体上的材质效果与特效、绳索、果冻与布料，画面调色（`look("film")`、`grade`、`white_balance`、`vignette`、`film_grain`、`focus`、`motion_blur`、`outlines`），以及来自 `.cube` 文件的颜色查找表（`kit.lut(asset("looks/dusk.cube"), 0.8)`）。`kit.quality(..)` 决定高开销效果画得多精细：`auto`、`low`、`medium`、`high`、`ultra`，或按 GPU 帧耗时自动调节的 `adaptive`。[examples/game3d](https://github.com/visoui/viso/tree/main/examples/game3d) 用到了其中大部分。

`GameViewport` 可以让画面经过你自己的[着色器](/zh/guide/shaders)：`light_pass` 在 bloom 之前，`display_pass` 在最终显示时。着色器通过 `texture picture` 读取这一帧：

```vs
GameViewport {
    width: fill
    height: fill
    display_pass: Shockwave { strength: game.shock(), ring: game.shock_ring() }
}
```

## 竞速与天气 kit {#race-and-weather-kits}

它们是一套玩法规则，不是引擎能力；规则不同的游戏可以自己写。它们追踪的一切都存在 World 里，所以逐 tick 保存，可以回滚和回放。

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

`cycle(cx.world, seed, seconds)` 改为按种子每隔一段时间随机换一种天气，`set_wind`/`wind` 设置和读取风。`place`、`lap`、`finished` 读取单个赛车手的进度。

竞速 kit 只认下一道门，抄近路得不到任何好处。天气 kit 每帧写入舞台的通用大气输入：雾变浓、天色变灰、相机周围下雨或下雪，以及吹动它们的风。

AI、载具和多体三个 crate 用法相同，各有自己的 `.vs` 库：

| 库 | 调用 |
|---|---|
| `viso::game::brains` | `think(world, id, foes, sight, speed)`、`temper`、`health`、`reach`、`mind`、`after` |
| `viso::game::vehicles` | `road(world, points, looped)`、`autopilot(world, car, road, speed)`、`release`、`arrived`、`leg` |
| `viso::game::multibody` | `articulate`、`attach`、`limits`、`drive`、`target`、`torque`、`joint_position`、`joint_velocity` |

::: warning 接入方式
目前这些 kit 要由 Rust 宿主自己接入：用 `viso_game::natives_with(..)` 传入对应的 kit（`&Race`、`&WeatherKit`、`&Brains`、`&Vehicles`、`&MultibodyPhysics`）编译游戏，并安装插件，与各 crate 的测试做法相同。`viso-game-view` 提供给 `viso check` 和语言服务器的 schema 中还没有包含它们的库。
:::

## 多人游戏 {#multiplayer}

`viso-game` 构建的 session 只负责产生和接收数据包，不关心数据包怎么传输：可以是回滚对等（`RollbackSession`），也可以是权威服务器（`ServerSession`）加客户端（`ClientSession`）。`viso-game-server` 通过 UDP 传输这些数据包，每个分片一个 datagram，session 本来就能应对的丢包和乱序它都能承受。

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

服务器端可以用 `replicate` 和 `replicate_field` 决定哪些客户端收到某个组件或它的某个字段（`Replicate::All`、`Within(metres)`、`Never`）；`set_interest` 配合 `Interest::around(at, radius).with_rate(metres, every)`，让远处区域每 `every` 个状态才发送一次，人多时更省带宽。

客户端加入时带上 build hash 与内容 hash，构建不一致的客户端会被拒绝。`Relay` 与 `RelayLink` 为无法直连的对端转发数据，`viso-game-relay [address]` 启动一个中继，默认端口 27900。在 `extras/game/server` 下运行 `cargo run --example dedicated -- game.vs [players] [address]`，可以 headless 编译一个 `.vs` 游戏并对外提供服务。

## Headless 与测试 {#headless-and-tests}

`viso-game` 不需要窗口就能运行，工具和测试可以逐 tick 地玩游戏。输入 tape 能逐位重现一局，快照能在中途恢复，场景测试可以从 CLI 驱动。见[测试](/zh/guide/testing)与[游戏指南](/zh/guide/game)。

游戏库的每个调用都列在[游戏 API](/zh/reference/game) 中；[搭建世界](/zh/guide/game-world)、[角色与动画](/zh/guide/game-characters)、[3D 特效](/zh/guide/game-3d)和[音频与触感](/zh/guide/game-audio)几篇指南演示了它们的用法。

源码：[extras/game](https://github.com/visoui/viso/tree/main/extras/game)、[examples/game2d](https://github.com/visoui/viso/tree/main/examples/game2d)、[examples/game3d](https://github.com/visoui/viso/tree/main/examples/game3d)、[examples/vale](https://github.com/visoui/viso/tree/main/examples/vale)。
