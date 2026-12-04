# 做一个 2D 游戏

本教程用 `.vs` 做一个小小的横版平台游戏 *Star Hop*。Pip 在月光下的一处洼地里奔跑、跳跃，收集浮在平台上方的薄荷糖，和 45 秒的倒计时赛跑。一路上你会用 tilemap 和精灵图集画出关卡，用键盘或手柄控制角色，响应碰撞，用普通组件搭出 HUD，在设备上保存最高分，最后用录制的输入测试整个游戏。

![Pip 在月光洼地的平台之间跃起，两侧是树篱，薄荷糖浮在平台上方，顶部是分数、时间和最高分](/tutorials/game-2d/hero.webp)

::: info 准备
需要 Viso CLI（见[开始之前](/zh/tutorials/#开始之前)）。大约 45 分钟。先做过 [待办事项教程](/zh/tutorials/todo) 会更轻松，但不是必须的。
:::

完成后的游戏在框架仓库的 [`examples/star-hop`](https://github.com/visoui/viso/tree/main/examples/star-hop) 里，其中 `steps/` 目录保存了下面每一步结束时的完整文件。

## 2D 游戏的结构

一个游戏由两部分组成，并排写在 `.vs` 里：

- **system** 是游戏本身。它以固定的 tick 运行，每秒 60 次，输入是该 tick 的输入和一个带种子的随机源，所以相同的输入总能重放出相同的过程。它持有游戏状态，并修改 **world**：实体、它们的物理体和外观。
- **组件**是画面。`GameViewport` 绘制 world，叠在上面的一切（分数、时间到时的卡片）都是普通 UI，通过 system 的 `@query` 函数以 `game.<query>()` 的形式读取游戏。

system 通过它 `implements` 的 trait 声明要运行哪些钩子：`Startup` 在第一个 tick 之前运行一次，`FixedUpdate` 每个 tick 运行，`CollisionListener` 在两个物理体开始接触时运行。

2D 游戏就是从正面平视的 3D 世界。世界以米为单位，y 轴朝上；一台沿 −z 方向平视、使用正交镜头的相机看到的是 x–y 平面，每个物理体画成一个 **精灵（sprite）**，也就是精灵图集里的一格，立在物理体所在的位置。关卡是一张 **tilemap**：若干行文本，每个字符是一块图块，它既画出图块，也生成 Pip 能站在上面的碰撞盒。

## 0. 创建项目

用游戏模板创建项目：

```bash
viso new star_hop --template game
cd star_hop
```

（加上 `--framework path/to/viso`，项目就会基于框架的本地检出构建，而不是已发布的 crate。）

模板是一个还没有画面的游戏：一个统计跳跃次数的 `Player` system、一条提示，以及它们各自的测试。它的 `Cargo.toml` 依赖 `viso-game-view`（游戏运行时和 `GameViewport` 组件），`Viso.toml` 设定了 tick 频率。这些都会被替换，所以先删掉模板的测试：

```bash
rm tests/game/jump.tape tests/ui/hint.tape
```

再把 `i18n/en.toml` 里的 `[app]` 表删掉，让文件留空：它唯一的一条消息是那条提示的，第 3 步会加上 HUD 的消息。

美术素材只有一张精灵图集。把它下载到项目里：

```bash
mkdir -p assets/sprites
curl -L -o assets/sprites/moonmint.png https://viso.im/tutorials/game-2d/moonmint.png
```

它是一张 128×64 的图，由 16 像素的格子组成，横 8 格、竖 4 格，从左上角开始编号。第一行是 Pip（站立、两帧奔跑、跃起），然后是一颗薄荷糖；第三行是图块：草地、泥土、平台的左段、中段和右段、树篱、树篱顶部和一簇草。

最后，在 `src/app.rs` 里给窗口起个标题、定个尺寸：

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

## 1. 画出洼地

关卡是一个 `Scene`：列出要放进 world 的东西的一个值，构建一次然后生成。`.tiles(sheet, corner, size, rows, solid, one_way)` 铺出一张 tilemap。每行的每个字符是图集里的一格：`0`–`9` 是第 0 到 9 格，`a`–`z` 是第 10 到 35 格，`A`–`Z` 是第 36 到 61 格，`.` 表示没有图块。这张图集的图块在第 16 到 23 格，也就是 `g` 到 `n`。图块边长 1 米（`size`），地图左上角在 `(-16, 15)`，所以第 16 行的草地上沿正好在 y = 0。

最后两个参数指定哪些图块会挡住物理体。**实心**图块（`ghlm`：草地、泥土和树篱）从各个方向都挡住；**单向**图块（`ijk`：平台）只挡住从上方落下来的东西，所以 Pip 能从下面跳穿平台，再站在上面。tilemap 会自己生成碰撞盒，一行里每段连续的这类图块一个，不需要再放别的东西。

`startup` 生成场景，然后生成 Pip：`hero` 预制体提供一个 0.8 米宽、1.8 米高的角色物理体；`.sprite(...)` 把它画成图集的第 0 格，2 米见方，`Model::hidden` 关掉预制体的 3D 模型。Pip 的物理体中心在 0.9 米高处，所以 Pip 一开始就站在草地上。最后是相机：固定不动，沿 −z 看向洼地中央，正交投影（`.ortho(17.0)` 从下到上显示 17 米，宽度随窗口比例而定），`.flat()` 不做 3D 光照、背景透明，透出后面深色的 `Stack`。

替换 `src/app.vs`：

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

运行：

```bash
viso run
```

![洼地：底部是草地，两侧各有一道树篱，四块平台在中间层层升高，Pip 站在草地上](/tutorials/game-2d/hollow.webp)

::: tip 让它一直开着
`viso run` 会热重载你保存的每个 `.vs` 文件，游戏的 system 也不例外。修改某个 action 会在你玩的过程中生效，world 和状态都保留；修改 `startup` 会重建 world。整个教程期间让它一直开着。
:::

## 2. 奔跑和跳跃

加上 `FixedUpdate`。每个 tick，`fixed_update` 读取该 tick 冻结下来的输入。游戏没有自己的输入映射时，使用默认映射：**A** 和 **D**（还有 W、S 和左摇杆）推动 `move_axes`，**空格**（或手柄下方的按钮）是 `InputAction::jump`。`walk` 设定 Pip 这个 tick 的水平速度，`jump` 给一个向上的速度；只有 `on_floor` 表明 Pip 站在某个东西上时，system 才会起跳。

`spawn` 返回 Pip 的 `EntityId`，system 把它存在一个 state 里。精灵随之变化：`sprite_frame` 从图集里选一格（站立、每 8 个 tick 切换的两帧奔跑，或跃起），Pip 朝左时把它镜像翻转。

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

`jumps` 标记了 `@probe`：测试可以读取它，第 6 步就会用到。

::: details 完整文件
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

保存后，运行中的游戏会用上新代码。跑一跑、跳一跳，沿着平台往上爬：每块平台都能从下面跳穿，落在上面。

## 3. 薄荷糖、碰撞和 HUD

现在给 Pip 找点事做。system 每 90 个 tick 在某块平台上方放一颗浮着的薄荷糖，同时最多三颗。`ledges()` 列出它们可以出现的位置，`drop_mint` 用 `w.random_range` 选一块平台，再用 `w.random()` 在平台上选一个位置：这是 world 的带种子随机源，所以相同的输入总能完全重放。

薄荷糖是一个 **sensor**：不阻挡任何东西、不会下落、只报告谁碰到了它的物理体。标签用来区分实体：`@derive(GameTag) enum Tag` 声明游戏自己的标签，Pip 和每颗薄荷糖都用 `.tag(...)` 打上一个。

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

两个物理体开始接触时，`collision` 会运行（system 现在实现了 `CollisionListener`）。`event.other_of(id)` 给出 Pip 碰到的那个物理体；如果是薄荷糖，它就消失，Pip 得分。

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

HUD 是普通 UI。`@query fn score()` 把一个值交给视图，视图以 `game.score()` 读取它，分数一变，标签就跟着更新。标签文字通过 `tr` 来自消息目录，所以把 HUD 的消息写进 `i18n/en.toml`：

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

::: details 完整文件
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

薄荷糖出现在平台上方，Pip 每碰到一颗，分数就加一次。

![三颗薄荷糖浮在平台和地面上方，Pip 站在草地上，左上角是分数](/tutorials/game-2d/mints.webp)

## 4. 一局游戏和最高分

现在让它成为一个游戏：一局 45 秒，时间到时弹出卡片，按空格再来一局。`Phase` 枚举表示一局是否在进行。进行中时，`fixed_update` 控制 Pip、放出薄荷糖、倒数计时；结束后，它等待一次跳跃来开始下一局。`rest` 让这次跳跃先等四分之三秒，这样倒计时结束时还在狂按空格的玩家能先看到卡片。

```vs
            Phase::over => {
                rest -= 1
                if rest <= 0 && frame.input.pressed(InputAction::jump) {
                    restart(frame)
                }
            }
```

`restart` 清掉薄荷糖，把分数和倒计时复位，并用 `frame.physics.teleport` 把 Pip 送回起点：它移动一个物理体，而不让它穿过中间的东西。

`@persist("hop.best")` 把最高分保存在设备上，下次运行依然在，和应用里的 state 用法一样。这需要 `storage.persist` 能力，所以在 `Viso.toml` 里加上：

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

视图也随之扩展。一个小组件 `Counter` 画出 HUD 里每个带标签的数字，于是 HUD 只有三行；`game.over()` 表明一局结束时显示卡片。加上它们的消息：

```toml [i18n/en.toml]
[hud]
score = "Score"
time = "Time"
best = "Best"

[over]
title = "Time's up!"
again = "Press Space to play again"
```

::: details 完整文件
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

![洼地中央的卡片：Time's up!、分数和 Press Space to play again；HUD 显示时间为 0 和最高分](/tutorials/game-2d/over.webp)

## 5. 自己的操作和手感

游戏已经能玩了，现在让它更好玩。

**自己的操作。** 默认映射不认识方向键，也不认识手柄的十字键。游戏可以用 `@derive(InputAction)` 枚举声明自己的动作，再在一个导出的 `InputMap` 常量里绑定它们，之后游戏就读这张映射表而不是默认的：这里空格、W 和上方向键跳跃，A 和 D（以及十字键）是 `Left` 和 `Right`，方向键和左摇杆推动 `move_axes`。用 `input.pressed(Act::Jump)` 和 `input.held(Act::Left)` 读取它们。

输入映射用 `viso::input::Key` 称呼按键，而视图用 UI 自己的 `Key` 称呼窗口的按键，下面的暂停快捷键就用到它。把输入的 `Key` 换个名字导入，`Key as GameKey`，两者就能在同一个文件里共存。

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

**宽容的跳跃。** 玩家刚跑出平台边缘才按跳，本意就是要跳。`air` 记录 Pip 离开落脚处后过了多少个 tick，在 `COYOTE` 个 tick 之内起跳都算数；起跳时把 `air` 设到超出这个范围，所以空中依然不能二段跳。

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

**声音和粒子。** kit 的效果不需要任何文件：`sound` 播放合成音效（`Sfx::jump`、`Sfx::coin`、`Sfx::win` 等），`burst` 抛出粒子：跳跃时 Pip 脚下扬起尘土，薄荷糖出现处闪一下火花，被吃掉时撒一把彩纸。这些都是 tick 发出的命令，所以重放时画面和声音完全相同。

**暂停。** 在视图里，**P** 键上的一个 `KeyShortcut` 用 `game.pause()` 和 `game.resume()` 暂停、继续游戏，`game.is_paused()` 期间显示一个标签。P 不是游戏的按键，所以它会传到窗口的快捷键；游戏映射表里绑定的按键则先交给游戏。加上这个标签的消息：

```toml [i18n/en.toml]
[pause]
title = "Paused"
```

完成的游戏：

::: details 完整文件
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

## 6. 测试

一个以固定 tick、由录制输入驱动的游戏，可以像函数一样测试。`tests/game/` 下的 **游戏 tape** 按 tick 列出输入，并在某个 tick 运行之后检查 `@probe` 状态。

tape 的每一行是 `<tick>: <输入>` 或 `<tick>: expect <System.state> == <值>`，前面用 `seed` 给出 world 的随机种子。tick 从 0 开始数。`tap Jump` 在这个 tick 里按下并松开一个动作，`press` 和 `release` 分别按住和松开，区间会施加一个变化然后撤销：`30..130: axis move = (1, 0)` 从第 30 个 tick 起把摇杆推到最右，到第 130 个 tick 松开。expect 用 `==` 与写成 JSON 的值比较：数字、`true`，或者写成字符串的枚举成员。

空格能从地面起跳，也只能从地面起跳：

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

种子 1 的第一颗薄荷糖浮在右边那块平台上方，向右跑再起跳就能吃到：

```text [tests/game/catch.tape]
# The first mint floats over the right-hand ledge: run right, jump onto
# the ledge, and catch it for 10 points.
seed 1
30..130: axis move = (1, 0)
50: tap Jump
130: expect Hop.points == 10
```

一局的 2700 个 tick 是第 0 到 2699 个，所以倒计时在第 2699 个 tick 之后结束；太早按空格没有反应，稍后再按就开始满时长的新一局：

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

运行它们：

```bash
viso test game
```

```text
test game catch ... ok (131 frames, seed 1, snapshot c18323069566ce3e)
test game clock ... ok (2761 frames, seed 1, snapshot 7fe871287b75cdba)
test game jump ... ok (152 frames, seed 1, snapshot b88cd37d3bda37cc)
test result: ok. 3 passed; 0 failed; 0 skipped
```

几秒钟就跑完，不需要窗口。snapshot 哈希是结束时整个 world 的状态：同一个构建、同一个 tape，在任何机器上都得到相同的哈希；对游戏的改动只要移动了任何东西，哈希就会变。

`--sheet` 把一次运行画成一张帧序列图，用来看 tape 实际做了什么：

```bash
viso test game catch --sheet catch.png
```

![catch tape 的十二帧：Pip 向右跑，跃上右边的平台，吃掉那里的薄荷糖](/tutorials/game-2d/sheet.webp)

画面也可以测试。`tests/ui/` 下的 **UI tape** 像玩家一样通过平台输入驱动应用，并检查无障碍树里显示的内容：这里检查 HUD，以及 P 能暂停并继续游戏。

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

UI tape 的每一步都会等应用稳定下来，而运行中的游戏永远不会稳定：它每一帧都在绘制。所以这个 tape 每步只等 4 帧，并在一块小画布上绘制，因为它读的是标签而不是像素。单独运行 `viso test` 会跑所有种类的测试。

你也可以从运行中的游戏录制 tape。在 `viso run` 开着的时候，在另一个终端运行 `viso game record app --output tests/game/mine.tape --seconds 20`：它会重启 world，并录下你接下来 20 秒的操作。给 tape 加上 `expect` 行，它就成了一个测试。读取运行中游戏的状态见[调试](/zh/guide/debugging#games)。

## 用到了什么

| 用到的 | 用途 |
|---|---|
| `Scene::new().tiles(...)` | 用若干行文本铺 tilemap；实心和单向图块自己生成碰撞盒 |
| `Sprite::sheet`、`.frame`、`.size`、`.layer` | 精灵图集和其中的格子 |
| `Bundle::prefab(Prefab::hero)`、`.sprite`、`.model(Model::hidden)` | 画成精灵的角色物理体 |
| `CameraRig::fixed(...).ortho(...).flat()` | 平视、侧面的相机 |
| `walk`、`jump`、`on_floor`、`teleport` | 移动角色 |
| `kit.sprite_frame` | 精灵动画 |
| `Bundle::sensor`、`@derive(GameTag)`、`CollisionListener` | 拾取物，以及谁碰到了它们 |
| `random_range`、`random` | world 的带种子随机源 |
| `@probe`、`@query`、`@persist` | 测试读取、视图读取、设备保存的状态 |
| `@derive(InputAction)`、`InputMap` | 游戏自己的操作 |
| `kit.sound`、`kit.burst` | 合成音效和粒子 |
| `game.pause()`、`game.resume()`、`game.is_paused()` | 在视图里暂停 |
| 游戏 tape、UI tape、`--sheet` | 测试游戏和它的画面 |

## 接下来

- **敌人。** 用 `Bundle::prefab(Prefab::monster)` 生成敌人，或用 `Bundle::character(...)` 从零构建，再用 `walk` 控制它们，或者交给 kit 的 `chase`、`patrol`、`wander` 和 `go_to`。
- **真正的 2D 物理。** 想要会翻滚的箱子、会摆动的绳子并且都限制在平面内，就加上 `viso-game-rigid` crate，在 `App::new` 里用 `viso_game_view::install_plugin(|| Box::new(viso_game_rigid::PlanarPhysics))` 安装它，并在 `[simulation]` 下设置 `physics = "planar"`。
- **灯光。** `kit.ambient(...)` 让平视场景变暗，挂在实体上的 `kit.light(...)` 或某一点的 `kit.light_at(...)` 再把它照亮：提着灯笼穿过黑暗的洼地。
- **音乐和震屏。** `kit.music(asset("music/theme.ogg"))` 在游戏下面播放 `assets/` 里的一段音乐，`kit.shake(...)` 在重重落地时晃动相机。
- **手机和 Web。** `viso run ios` 和 `viso run android` 在模拟器或真机上运行游戏，`viso serve` 在浏览器里运行。见 [iOS 与 Android](/zh/guide/mobile) 和 [Web](/zh/guide/web)。
- **发布。** `viso package` 按各平台的发布形式打包游戏。见[构建与打包](/zh/guide/packaging)。
- **3D。** [3D 游戏教程](/zh/tutorials/game-3d)在一座小岛上做一个第三人称游戏：地形、水面和天空、跟随相机、会投下阴影的灯光，以及刚体。

*Moonmint* 是本教程的大哥：同一张图集，加上黑暗中的灯笼、会变酸的薄荷糖、Grumble 和鬼火、连击和标题卡片。

<VisoDemo id="game2d" />

调度器、确定性、联机和热重载见[游戏](/zh/guide/game)，kit 的完整接口见[游戏引擎](/zh/ecosystem/game)。
