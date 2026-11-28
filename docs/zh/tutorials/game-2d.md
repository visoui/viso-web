# 做一个 2D 游戏

本教程用 `.vs` 做一个小小的横版平台跳跃游戏 *Star Hop*：Pip 在月光下的山谷里奔跑跳跃，在 45 秒倒计时内接住落在平台上的薄荷糖。你会用瓦片地图和精灵图绘制关卡，用键盘或手柄控制角色，处理碰撞，用普通组件做 HUD，并把最高分保存在设备上。

::: info 准备
需要 Viso CLI（见[开始之前](/zh/tutorials/#开始之前)）。大约 45 分钟。先做过[待办清单教程](/zh/tutorials/todo)会更轻松，但不是必须的。
:::

## Viso 游戏的结构

一个游戏由两部分组成，它们并排写在 `.vs` 里：

- **system** 是游戏本身。它以固定的 tick 运行（默认每秒 60 次），输入是该 tick 的输入快照和一个带种子的随机源，所以相同的输入总能重放出完全相同的过程。它持有游戏状态，并修改 **world**：实体、它们的物理体以及外观。
- **组件**是画面。`GameViewport` 绘制 world，其他部分（分数、暂停卡片）都是普通 UI，通过 system 的 `@query` 函数以 `game.<query>()` 的形式读取游戏数据。

system 通过 `implements` 的 trait 声明自己运行哪些钩子：`Startup` 在第一个 tick 之前运行一次，`FixedUpdate` 每个 tick 运行，`CollisionListener` 在两个物理体开始接触时运行。完整模型见[游戏](/zh/guide/game)。

## 0. 创建项目

用游戏模板创建项目：

```bash
viso new star_hop --template game
cd star_hop
```

模板是一个已经在运行、但还没有画面的游戏：一个统计跳跃次数的 `Player` system、一个显示提示的 `App` 组件、一个游戏测试（`tests/game/jump.tape`）和一个 UI 测试（`tests/ui/hint.tape`）。它的 `Cargo.toml` 依赖 `viso-game-view`（游戏运行时和 `GameViewport` 组件），`Viso.toml` 设置了 tick 频率：

```toml [Viso.toml]
[package]
name = "star_hop"
language = "1.0"

[i18n]
source = "en"

[simulation]
tick_rate = 60
```

你会替换 `src/app.vs` 并编写新的测试，先删掉模板自带的测试：

```bash
rm tests/game/jump.tape tests/ui/hint.tape
```

美术素材来自框架仓库中的 *Moonmint* 示例：把 [`examples/game2d/assets/sprites/moonmint.png`](https://github.com/visoui/viso/tree/main/examples/game2d/assets/sprites) 下载到项目中（也可以从本地源码复制）：

```bash
mkdir -p assets/sprites
curl -L -o assets/sprites/moonmint.png \
  https://raw.githubusercontent.com/visoui/viso/main/examples/game2d/assets/sprites/moonmint.png
```

这是一张 128×64 的精灵图，由 16 像素的格子组成，横 8 格、竖 4 格。第一行是 Pip（站立、两帧奔跑、跳跃）和薄荷糖；第三行是瓦片。

## 1. 画出山谷

关卡是一个 `Scene`：一个列出要放进 world 的内容的值。`.tiles(...)` 用几行文本铺出瓦片地图，每个字符对应精灵图的一格（`0`–`9`，从第 10 格起用 `a`–`z`，`.` 表示空）。最后两个参数指定哪些瓦片是**实心**的、哪些是**单向**的（只挡住从上方落下的物体），所以地面和墙是实心的，而平台可以从下方跳穿。瓦片会自动生成碰撞盒，不需要再额外放置。

`startup` 先生成场景，再生成 Pip：`hero` prefab 提供一个宽 0.8 米、高 1.8 米的角色物理体；`.sprite(...)` 用精灵图的第 0 格绘制它，`Model::hidden` 关闭 prefab 的 3D 模型。最后是相机：固定机位，沿 −z 方向看向山谷中央，正交投影（`.ortho(15.0)` 自下而上显示 15 米），加上 `.flat()`，即不做 3D 光照、背景透明，露出后面深色的 `Stack`。

替换 `src/app.vs`：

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

用 `viso run` 运行。Pip 落在草地上站着。

::: tip 提示：世界单位
world 以米为单位，y 轴向上。这里每块瓦片 1 米，Pip 的精灵 2 米见方，地面顶边在 y = 0。
:::

## 2. 奔跑与跳跃

加上 `FixedUpdate`。每个 tick，`fixed_update` 读取该 tick 冻结的输入：在没有自定义输入映射时，默认映射用 **A**/**D**（以及左摇杆）移动、用**空格**（以及手柄下方的按钮）跳跃。`walk` 设置 Pip 这个 tick 的水平速度，`jump` 增加向上的速度；system 只在 `on_floor` 表明 Pip 站在东西上时才起跳。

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

`spawn` 返回 Pip 的 `EntityId`，system 把它存在 state 里。精灵也随之变化：`sprite_frame` 选择精灵图中的一格（站立、每 8 个 tick 切换一次的两帧奔跑、或跳跃），Pip 朝左时水平翻转。

保存后，运行中的游戏会加载新代码。跑一跑、跳一跳，跳上平台。

## 3. 薄荷糖、碰撞与 HUD

现在给 Pip 找点事做。system 每 90 个 tick 在一个平台上方掉落一颗薄荷糖，平台由 `w.random_range` 和 `w.random()` 选出：这是 world 带种子的随机源，所以相同输入下的一局可以完全重放。薄荷糖是一个 **sensor**：它不阻挡任何东西，只报告谁碰到了它。

用 tag 区分实体。`@derive(GameTag) enum Tag` 声明游戏自己的 tag；Pip 和每颗薄荷糖都通过 `.tag(...)` 打上 tag。两个物理体开始接触时会运行 `collision`；`event.other_of(id)` 给出 Pip 碰到的那个物理体，如果是薄荷糖，Pip 就吃掉它并得分。

HUD 就是普通 UI。`@query fn score()` 把一个值暴露给视图，视图以 `game.score()` 读取，分数一变标签就会更新。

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

## 4. 回合、最高分与打磨

最后，让它成为一个真正的游戏：45 秒一局，时间到时显示卡片，按空格再来一局。`Phase` 枚举表示回合是否在进行，HUD 和卡片通过更多 query 读取它。

`@persist("best")` 把最高分保存在设备上，用法和应用里的 state 一样。它需要 `storage.persist` capability，把它加到 `Viso.toml`：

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

kit 负责增添手感：`burst` 喷出粒子，`sound` 播放内置的合成音效（`Sfx::coin`、`Sfx::jump`……），它们都在 tick 中发出，所以重放时声音也完全一样。视图里的 `KeyShortcut` 让 **P** 键通过 `game.pause()` 和 `game.resume()` 暂停与继续游戏；P 不是游戏使用的按键，所以会传给窗口。`jumps` 这个 probe 是给下一步的测试用的。

完成后的游戏：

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

## 5. 测试

游戏以固定 tick 运行、输入可以记录，所以可以像测试函数一样测试它。游戏 tape 按 tick 列出输入，并在某个 tick 运行之后检查 `@probe` state。创建 `tests/game/jump.tape`：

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

运行：

```bash
viso test game
```

同一个构建加同一个 tape，每次运行都会得到相同的快照哈希，结果中会报告它。你也可以用 `viso game record` 从运行中的游戏录制 tape，再添加 `expect` 行。见[测试](/zh/guide/testing)。

## 接下来

- **自定义操作。** 声明一个 `@derive(InputAction)` 枚举和一个 `InputMap`，绑定方向键、更多手柄按键或触屏按钮；下面的 *Moonmint* 示例就是这么做的。
- **敌人。** 生成 `Bundle::character(...)` 敌人并用 `walk` 控制，或者交给 kit 的 `chase`、`patrol`、`wander`。
- **真正的 2D 物理。** 要获得限制在平面内的刚体物理，添加 `viso-game-rigid` crate，在 `App::new` 中用 `viso_game_view::install_plugin(|| Box::new(viso_game_rigid::PlanarPhysics))` 安装它，并在 `[simulation]` 中设置 `physics = "planar"`，*Moonmint* 就是这样做的。
- **灯光。** `kit.ambient(...)` 让平面场景变暗，`kit.light(...)` / `kit.light_at(...)` 再把它照亮。

*Moonmint* 是本教程的“大哥”：同一张精灵图，加上灯笼、会变质的薄荷糖、Grumble 和鬼火、连击以及标题卡片。

<VisoDemo id="game2d" />

调度器、确定性、联机与热重载见[游戏](/zh/guide/game)，其余内容可以直接读 `examples/game2d` 的源码。

