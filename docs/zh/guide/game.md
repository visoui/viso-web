# 游戏

Viso 游戏和应用用同一种 `.vs` 语言编写。游戏逻辑放在按固定 tick 确定性运行的 `system` 中：同样的构建加同样的输入总是得到同样的结果，因此游戏可以回放、可以用 tape 测试，也能在游玩中途热重载。HUD 与菜单就是普通组件。游戏运行时是 `viso-game-view` 扩展，不是游戏的应用不携带任何游戏代码。

## 创建游戏项目

```bash
viso new my_game --template game
cd my_game
viso run
```

这个模板就是一个应用再加三样东西：作为依赖的游戏运行时、`[simulation]` 配置段和一个游戏测试。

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

`tick_rate` 是固定步长，单位为每秒 tick 数：1 到 1000，缺省 60。Rust 一侧与普通应用一样是 `main.rs` 和 `app.rs`：声明了 system 的 view 会在其根节点上运行游戏。

## System

`system` 持有游戏的长期状态，并以 action 的形式实现调度器的 hook：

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

system 拥有 component 的那些成员（`input`、`state`、`computed`、`fn`、`action`），但从不挂载：它没有 `view`、`event`、`effect` 或 `resource`，也不 `start` task。调度器调用它的 hook：

| Trait | Hook | 运行时机 |
|---|---|---|
| `Startup` | `action startup(cx: GameStart)` | 第一个 tick 之前一次，以及重建世界时 |
| `FixedUpdate` | `action fixed_update(frame: FixedFrame)` | 每个 tick |
| `PrePhysics` | `action pre_physics(frame: FixedFrame)` | 每个 tick，物理之前 |
| `CollisionListener` | `action collision(event: CollisionEvent)` | 本 tick 新开始的每个接触 |
| `PostPhysics` | `action post_physics(frame: FixedFrame)` | 每个 tick，物理之后 |
| `FrameUpdate` | `action frame_update(frame: RenderFrame)` | 每个渲染帧 |

一个 system 可以实现多个：`export system Night implements Startup + FixedUpdate + CollisionListener`。system 之间的顺序用 `@after(A)` 与 `@before(B)` 声明，否则按声明顺序运行。

::: tip 快速游戏
小游戏可以用 `viso::game::quick` 提供的 `QuickGame` trait，它只有 `start(cx: QuickStart)` 与 `fixed(frame: QuickFrame)` 两个 hook。它运行在同一个调度器上，之后可以拆成完整的 system 而行为不变。
:::

## 固定 tick

每一帧先运行时钟欠下的全部 tick（有追赶上限），再运行 `FrameUpdate` hook。在 tick 内：

- `frame.input` 是冻结的快照：每次按下，`pressed(action)` 与 `released(action)` 恰好在一个 tick 中为真；按住期间 `held(action)` 为真；`move_axes()` 给出移动摇杆。tick 之间的按键既不会丢失也不会重复。
- `frame.time()` 是 `tick × fixed_dt`，不是墙上时钟。
- 随机数来自世界的种子化随机源 `world.random()` 与 `world.random_range(lo, hi)`，所以运行可以精确回放。

确定性由编译器检查。模拟代码不能读取墙上时钟、启动 task、读取 UI state 或 `@local` state，也不能调用可复现性不够的 native（`E9104`）。只影响表现的状态标为 `@local`，在 `FrameUpdate` 中写入。`[simulation] determinism` 取 `same_binary`（缺省）或 `cross_platform`。

## 输入

没有声明映射时，游戏使用默认动作 `InputAction::jump`、`fire`、`interact` 与 `pause`（Space、J、E、Escape 以及对应的手柄按键），移动轴为 WASD 加左摇杆。游戏也可以用 enum 声明自己的动作，并在一个 `InputMap` 常量中绑定：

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

之后写 `frame.input.pressed(Act::Jump)`。映射在编译期求值；目标平台有手柄或触屏而某个动作缺少对应绑定时会得到警告（`E9107`）。快照与 tape 记录的是动作而不是按键，所以改键不会破坏回放。

模拟量输入通过 `frame.input.axis(InputAxis::..)` 读取：移动向量（`move_x`、`move_z`）、右摇杆（`look_x`、`look_y`）、扳机、方向盘的 `steering`、`gas`、`brake`、`clutch`，以及飞行摇杆的 `roll`、`pitch`、`yaw`、`throttle`。轴和动作一样会记入 tape，并随回滚与服务器数据包传输。

## 世界

`Startup` 通过 `cx.world` 生成世界中的实体，`cx.kit` 设置相机、灯光以及其他表现：

```vs
// 摘自 examples/game2d：`at`、`behind`、`SHEET`、`HOLLOW` 与 `Tag` 都是游戏自己定义的。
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

kit（`viso::game::kit`）提供 prefab、模型、精灵与瓦片地图、相机 rig（`third_person`、`follow`、`top_down`、`fixed`，2D 用 `.ortho(..)`）、行为（`wander`、`chase`、`patrol`）、粒子、灯光、音效与音乐，还有过场动画（`Sequence`）、载具、布娃娃、网格雕刻、体素地形、水面草地天空等景物，以及画面调色（包括 `.cube` 颜色查找表）。改变世界的调用是模拟 action；粒子、声音与相机抖动是表现命令，永远不会反过来影响模拟。完整的 kit 见 [游戏生态](/zh/ecosystem/game)。

## 物理

内建的 `arcade` 物理什么都不用配。`viso-game-rigid` 扩展提供刚体：3D 的 `rigid` 与 2D 的 `planar`。添加依赖，在 `Viso.toml` 中指定引擎，并在启动时安装：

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

## HUD 与画面

画面是一个组件。`GameViewport` 绘制世界，其余都是叠在上面的 UI。view 只通过 **query** 读取游戏：system 中标了 `@query`、无参数、返回值的函数。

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

`game` 指该 view 运行的游戏。除了你的 query，它还有 `game.is_paused()` 与 `game.tick()`，以及 action `game.pause()` 和 `game.resume()`。query 只在它读取的内容变化时求值，也只有读取它的 binding 会更新。没有 UI 控件持有键盘焦点，或焦点在 `GameViewport` 上时，按键交给游戏。

## 保存进度

system 的 state 与组件一样可以跨启动持久化：

```vs
@persist("best")
state top = 0
```

包需要 `capabilities = ["storage.persist"]`。参见 [持久化](/zh/guide/persistence)。

## Probe 与游戏测试

`@probe` 标记测试要观察的模拟 state。`tests/game/` 下的场景是一盘带期望的输入 tape，期望在它所写的 tick 之后检查：

```text [tests/game/jump.tape]
# Space jumps once per press.
seed 1
1: press jump
2: expect Player.jumps == 1
3: release jump
4: press jump
5: expect Player.jumps == 2
```

tape 的行有 `N: press Action`、`N: release Action`、`N: tap Action`、`N: hold Action` 与 `N: unhold Action`（不产生按下边沿），以及区间形式如 `31..90: axis move = (1, 0)`。头部行设置 `seed` 与 `tick_rate`；`#` 开始注释。

```bash
viso test game                          # 全部 tape
viso test game jump --frames 600        # 其中一个，跑 600 个固定 tick
viso test game jump --seed 1234         # 覆盖 tape 的随机种子
viso test game --tape runs/jump.tape    # 回放录制的 tape
```

每一帧运行一个 tick，所以运行是确定的：同样的构建与 tape 得到同样的快照哈希，结果中会报告它。`--json` 会为每个 tick 增加一条 `trace` 事件，带上所有 `@probe` 的值。参见 [测试](/zh/guide/testing)。

## 检查运行中的游戏

`viso run` 运行期间，`viso game` 可以与游戏交互。游戏以其 `.vs` 文件（路径或文件名）指定：

```bash
viso game peek app Player.jumps                     # 以 JSON 读取任意 state
viso game record app --output runs/jump.tape        # 重启世界，录制 10 秒游玩
viso game record app --output runs/long.tape --seconds 30
viso game replay app --seconds 5                    # 用当前代码重跑最近 5 秒
```

录制的 tape 用 `viso test game --tape` 回放；加上 `expect` 行，它就成了一个测试。

## 边玩边热重载

修改会在不重启游戏的情况下生效，并选择能覆盖这次改动的最轻层级：

| 你改了 | 结果 |
|---|---|
| 模拟 action 或 `fn` 的函数体 | 逻辑重载：世界与 state 保留，tick 继续 |
| `@local` state、`FrameUpdate`、HUD | 表现重载，不碰模拟 |
| state 的类型或初始化器 | 逻辑重载，并迁移 state |
| `Startup` hook | 重建世界 |
| `InputMap` | 逻辑重载；已录制的 tape 照样能播放 |
| shader | shader 重载 |

候选版本先在副本上试跑一个 tick；出现故障时，运行中的游戏保持上一个正确的构建。`viso game replay` 用新代码重跑最近几秒的游玩，你可以直接看到修复对刚才那一段的影响。参见 [热重载](/zh/guide/hot-reload)。

::: info 说明
游戏可在桌面、移动与 web 构建中运行。HTML 导出不导出游戏 system，请使用 web 构建。参见 [Web](/zh/guide/web)。
:::

源码：[examples/game2d](https://github.com/visoui/viso/tree/main/examples/game2d)（一个 2D 平台跳跃游戏）、[examples/game3d](https://github.com/visoui/viso/tree/main/examples/game3d)、[extras/game](https://github.com/visoui/viso/tree/main/extras/game)。想跟着做一遍，请看 [2D 游戏教程](/zh/tutorials/game-2d)。

## 下一步

- [搭建世界](/zh/guide/game-world)：场景、地形、瓦片地图、预制体、载具与过场
- [角色与动画](/zh/guide/game-characters)：角色控制、动画图、精灵与布娃娃
- [3D 特效](/zh/guide/game-3d)：天空、光照、水面、粒子与调色
- [音频与触感](/zh/guide/game-audio)：音效、音乐、混音器与震动
- [游戏 API](/zh/reference/game)：每个 hook、类型与 kit 调用
