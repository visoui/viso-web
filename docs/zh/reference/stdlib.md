# 标准库

每个 Viso 应用都能导入的库，以及每个函数的签名。它们随框架提供：`Cargo.toml` 里什么都不用加，导入时只写用到的名字。

```vs
import viso::math::{sqrt, clamp}
import viso::time
```

第一种写法导入名字；第二种导入整个库，名字写成 `time::sleep(..)`。Package 加进来的库（游戏的 `viso::game`、插件的库）导入方式相同，见[游戏](/zh/guide/game)和[游戏 API](/zh/reference/game)。

| 库 | 内容 |
| --- | --- |
| [`viso::text`](#viso-text) | 字符串的大小写、修剪、长度与查找 |
| [`viso::math`](#viso-math) | 数学函数、向量与四元数 |
| [`viso::color`](#viso-color) | 广色域、感知均匀和高亮度的颜色 |
| [`viso::time`](#viso-time) | 等待、时钟与秒表 |
| [`viso::url`](#viso-url) | URL 的各部分：scheme、host、路径、query |
| [`viso::clipboard`](#viso-clipboard) | 读写剪贴板文本 |
| [`viso::shell`](#viso-shell) | 窗口标题，应用图标上的角标与快捷方式 |
| [`viso::dialog`](#viso-dialog) | 一行代码弹出提醒框、确认框与操作表 |
| [`viso::appearance`](#viso-appearance) | 浅色与深色，以及窗口背后显示什么 |
| [`viso::i18n`](#viso-i18n) | 翻译后的消息 |
| [`viso::input`](#viso-input) | 游戏的按键、按钮与摇杆 |
| [`viso::event`](#viso-event) | 中止事件或它的默认行为 |
| [`viso::nav`](#viso-nav) | 导航栈 |

标为 **action** 的函数会改变应用之外的东西，或读取会变化的东西，所以只能在 action、handler 或 `effect` 中调用；在 `fn` 或 `computed` 中调用会报错（`E2501`、`E2502`）。**task** 在 task 中 `await`。其余函数都是纯函数，哪里都能调用。见[异步任务](/zh/guide/async)。

## viso::text {#viso-text}

| 函数 | 返回 |
| --- | --- |
| `upper(text: String) -> String` | `text` 转成大写 |
| `lower(text: String) -> String` | `text` 转成小写 |
| `trim(text: String) -> String` | 去掉 `text` 两端的空白 |
| `len(text: String) -> I64` | `text` 中 Unicode 标量值的个数 |
| `contains(text: String, part: String) -> Bool` | `text` 中是否出现 `part` |
| `parse_int(text: String) -> Option<I64>` | `text` 写的十进制整数，正负号可选；其他文本（包括带空格的）和超出 `I64` 的为 `None` |

字符串本身也有方法，如 `s.len()`、`s.is_empty()`，用 `+` 拼接，见[类型](/zh/reference/dsl/types)。

## viso::math {#viso-math}

每个函数都接受并返回 `F64`。角度以弧度计。

| 函数 | 返回 |
| --- | --- |
| `sqrt(x)`、`abs(x)`、`floor(x)`、`round(x)` | 平方根、绝对值、向下取整、四舍五入到整数 |
| `min(a, b)`、`max(a, b)` | 较小者、较大者 |
| `clamp(x, low, high)` | 把 `x` 限制在 `low` 与 `high` 之间 |
| `sin(x)`、`cos(x)`、`tan(x)` | 三角函数 |
| `atan(x)`、`atan2(y, x)` | 反正切；`atan2` 是点 (`x`, `y`) 的角度 |
| `exp(x)`、`log(x)`、`pow(x, y)` | e 的 `x` 次方、自然对数、`x` 的 `y` 次方 |
| `hypot(x, y)` | (`x`, `y`) 的长度：即 `sqrt(x * x + y * y)`，但不会溢出 |

### 向量与四元数

`Vec2F32`、`Vec3F32`、`Vec4F32` 分别存放两到四个 `F32`。游戏里的位置、方向和颜色都用它们表示，[shader](/zh/guide/shaders) 读取的也是它们。

| 方法 | 作用 |
| --- | --- |
| `VecNF32::new(x, y, ..)` | 由分量构造向量 |
| `.x()`、`.y()`、`.z()`、`.w()` | 取一个分量 |
| `.add(other)`、`.sub(other)` | 和、差 |
| `.scale(factor)` | 每个分量乘以 `factor` |
| `.length()` | 长度（`Vec2F32`、`Vec3F32`） |
| `.dot(other)` | 点积（`Vec4F32`） |

`QuatF32` 表示一个旋转：

| 方法 | 作用 |
| --- | --- |
| `QuatF32::identity()` | 不旋转 |
| `QuatF32::axis_angle(axis, radians)` | 绕 `axis` 转 `radians` |
| `.mul(other)` | 先做 `other` 的旋转，再做这个 |
| `.rotate(v)` | 把 `v` 按这个旋转转过去 |
| `.inverse()` | 抵消它的旋转 |
| `.x()`、`.y()`、`.z()`、`.w()` | 它的分量 |

```vs
import viso::math::{hypot, atan2, QuatF32, Vec3F32}

// How far the point (`x`, `y`) is from the origin, and at what angle.
fn polar(x: F64, y: F64) -> (F64, F64) {
    (hypot(x, y), atan2(y, x))
}

// `v` turned a quarter round the vertical.
fn quarter_turn(v: Vec3F32) -> Vec3F32 {
    let up = Vec3F32::new(0.0f32, 1.0f32, 0.0f32)
    QuatF32::axis_angle(up, 1.5708f32).rotate(v)
}
```

## viso::color {#viso-color}

`#3b6cf0` 这样的颜色字面量是 sRGB。下面的函数给出字面量写不出的颜色：

| 函数 | 返回 |
| --- | --- |
| `p3(r: F32, g: F32, b: F32) -> Color` | Display P3 颜色，每个通道 0 到 1：广色域屏幕上更深的红与绿 |
| `oklch(l: F32, c: F32, h: F32) -> Color` | 按亮度（0 到 1）、彩度和色相（度）给出的颜色。`l` 等距变化时看起来也等距，所以一组 `oklch` 色阶是均匀的 |
| `linear(r: F32, g: F32, b: F32) -> Color` | 线性光下的颜色，没有上限：1 是普通内容的白，超过 1 在 HDR 屏幕上更亮 |
| `alpha(color: Color, a: F32) -> Color` | 不透明度为 `a`（0 到 1）的 `color` |
| `brightness(color: Color) -> F32` | 最亮的通道相对普通内容白色的倍数：超过 1 即 HDR |

屏幕显示不了的颜色，按色相不变画成它能显示的最接近的颜色。

```vs
import viso::color::{p3, oklch, linear, alpha}

export component Swatches {
    view {
        Row {
            gap: 8dp
            Stack { width: 48dp; height: 48dp; background: p3(1.0, 0.2, 0.1) }
            Stack { width: 48dp; height: 48dp; background: oklch(0.7, 0.15, 250.0) }
            Stack { width: 48dp; height: 48dp; background: linear(2.0, 1.6, 0.8) }
            Stack { width: 48dp; height: 48dp; background: alpha(#3b6cf0, 0.5) }
        }
    }
}
```

## viso::time {#viso-time}

| 函数 | 种类 | 作用 |
| --- | --- | --- |
| `sleep(duration: Duration)` | task | 等待 `duration`（`100ms`、`3s`） |
| `now() -> F64` | action | 宿主时钟已运行的秒数 |
| `Stopwatch::start() -> Stopwatch` | action | 启动一个秒表 |
| `.elapsed_ms() -> F64` | action | 从启动至今的毫秒数 |

`sleep` 按帧时钟计时，所以 headless 测试运行它时不用真的等待。[异步任务](/zh/guide/async#定时器与时钟)用它做了一个重复定时器。

```vs
import viso::time::Stopwatch

export component Reaction {
    state watch: Option<Stopwatch> = None
    state took = 0.0

    view {
        Column {
            gap: 8dp
            Button("Start") { on click { watch = Some(Stopwatch::start()) } }
            Button("Stop") {
                on click {
                    match watch {
                        Some(w) => { took = w.elapsed_ms() }
                        None => {}
                    }
                }
            }
            Text("{took}")
        }
    }
}
```

## viso::url {#viso-url}

拆解 URL 的纯函数，用来处理打开应用的链接（见[导航](/zh/guide/navigation#deep-links)）。

| 函数 | 返回 |
| --- | --- |
| `scheme(url: String) -> String` | scheme，小写：`notes` |
| `host(url: String) -> String` | host，小写，不含用户名和端口：`item` |
| `path(url: String) -> List<String>` | 路径的各段，空段去掉：`["42"]` |
| `query(url: String, name: String) -> Option<String>` | query 里第一个 `name` 的值；没有时为 `None` |
| `fragment(url: String) -> String` | `#` 之后的部分 |

示例都针对 `notes://item/42?tab=info#top`。每个部分都做百分号解码，query 里的 `+` 是空格。没有 `//` 的 URL 没有 host：`notes:item/42` 的路径是 `["item", "42"]`。URL 缺少的部分为空。

```vs
import viso::text::parse_int
import viso::url::{host, path, query}

export component Opener {
    state shown = "nothing"
    view {
        Column {
            on open_url(e) {
                // notes://item/42?tab=info → "item 42, info"
                let id = parse_int(path(e.url).first() ?? "") ?? 0
                shown = "{host(e.url)} {id}, {query(e.url, "tab") ?? "main"}"
            }
            Text(shown)
        }
    }
}
```

## viso::clipboard {#viso-clipboard}

| 函数 | 种类 | 作用 | Capability |
| --- | --- | --- | --- |
| `read_text() -> Option<String>` | task | 剪贴板中的文本；没有文本时为 `None` | `clipboard.read` |
| `write_text(text: String)` | action | 把 `text` 放到剪贴板上 | `clipboard.write` |

Package 在 [Viso.toml](/zh/reference/viso-toml) 中授予 capability；调用了未授予 capability 的函数是编译错误：

```toml [Viso.toml]
[package]
name = "share"
capabilities = ["clipboard.read", "clipboard.write"]
```

```vs
import viso::clipboard::{read_text, write_text}

export component Share {
    state link = "https://viso.im"
    state pasted = ""

    task paste() -> Option<String> {
        await read_text()
    }

    action fetch() {
        start paste() as pasting {
            success (text) { pasted = text ?? "" }
        }
    }

    view {
        Column {
            gap: 8dp
            Row {
                gap: 8dp
                Button("Copy link") { on click { write_text(link) } }
                Button("Paste") { on click { fetch() } }
            }
            Text(pasted)
        }
    }
}
```

文本输入框自己就能复制、剪切和粘贴；这两个函数用于其他场合。

## viso::shell {#viso-shell}

视图画的内容之外的东西：视图所在窗口的标题、应用图标上的角标，以及图标旁的快捷方式。

| 函数 | 类别 | 作用 |
| --- | --- | --- |
| `set_window_title(title: String)` | action | 把视图所在窗口的标题设为 `title`；Web 上是页面标题 |
| `set_badge(count: I64)` | action | 在应用图标上显示 `count`；0 或负数清除角标 |
| `set_badge_label(label: String)` | action | 在应用图标上显示一个短标签；空字符串清除角标 |
| `clear_badge()` | action | 清除角标 |
| `badge_supported() -> Bool` | | 平台是否显示角标 |
| `set_app_shortcuts(shortcuts: List<AppShortcut>)` | action | 在应用图标旁提供 `shortcuts`，替换之前的 |
| `app_shortcuts_supported() -> Bool` | | 平台是否显示快捷方式 |

`AppShortcut` 写成 `AppShortcut::new(id, title)`，可以再接 `.subtitle(text)`。用户选中某项时，节点通过 `on app_shortcut(e)` 收到，`e.id` 是该快捷方式的 id。

```vs
import viso::shell::{AppShortcut, set_app_shortcuts, set_badge, set_window_title}

export component Mail {
    state unread = 0

    effect offer {
        set_app_shortcuts([
            AppShortcut::new("compose", "New message"),
            AppShortcut::new("inbox", "Inbox").subtitle("Unread first"),
        ])
    }

    view {
        Column {
            on app_shortcut(e) { set_window_title("Mail: {e.id}") }
            Button("Got mail") {
                on click {
                    unread = unread + 1
                    set_badge(unread)
                }
            }
        }
    }
}
```

快捷方式需要 facade 的 `app-shortcuts` feature；没开时 `app_shortcuts_supported()` 为 `false`，平台也收不到。从 `.vs` 设的快捷方式不带图标。各平台在哪里显示角标和快捷方式，见[菜单、托盘与图标](/zh/guide/desktop#a-badge-on-the-app-s-icon)。HTML 导出里，标题是 `document.title`，角标是已安装应用的图标角标，没有快捷方式。

## viso::dialog {#viso-dialog}

一行代码弹出提醒框、确认框或操作表，按平台的样式绘制：iOS 的提醒框，macOS 的卡片，Material 的对话框或底部面板。

| 函数 | 类别 | 作用 |
| --- | --- | --- |
| `alert(dialog: AlertDialog)` | task | 显示一条消息和一个按钮，按下后结束 |
| `confirm(dialog: ConfirmDialog) -> Bool` | task | 执行动作前先问；采取了动作时为 `true` |
| `action_sheet(sheet: ActionSheet) -> Option<I64>` | task | 列出几个选项；返回选中项的序号，取消时为 `None` |

每个函数接受一个记录，第一个字段之后都有默认值，只写不同的部分：

| 记录 | 字段 |
| --- | --- |
| `AlertDialog` | `title: String`、`message = ""`、`action = ""`（为空时用系统的“好”） |
| `ConfirmDialog` | `title: String`、`message = ""`、`action = ""`、`cancel = ""`、`destructive = false` |
| `ActionSheet` | `options: List<String>`、`title = ""`、`message = ""`、`destructive: Option<I64> = None`、`cancel = ""` |

```vs
import viso::dialog::{alert, confirm, action_sheet}

export component Album {
    state said = ""

    task remove() -> Bool {
        await confirm({ title: "删除这个相册？", action: "删除", destructive: true })
    }
    task photo() -> Option<I64> {
        await action_sheet({ options: ["拍照", "从相册选择", "移除照片"], destructive: Some(2) })
    }

    view {
        Column {
            gap: 8dp
            Button("删除") { on click { start remove() { success(yes) { said = if yes { "已删除" } else { "保留" } } } } }
            Button("照片") { on click { start photo() { success(i) { said = "选了 {i ?? -1}" } } } }
            Text(said)
        }
    }
}
```

同一时间只显示一个对话框，按提问的先后排队，盖在所有内容之上。焦点落在默认按钮上；动作是破坏性的，焦点落在“取消”上。Escape 和系统返回键都会取消。对话框显示时 task 停止了（`stop`，或它的所有者被移除），对话框也随之关闭。

`tr` 要读当前语言，所以不能在 task 里调用。要翻译文字，就在 handler 里建好记录，再传给 task：

```vs
task ask(asked: ConfirmDialog) -> Bool { await confirm(asked) }

Button(tr("settings.reset")) {
    on click {
        let asked = ConfirmDialog { title: tr("settings.reset_title"), action: tr("settings.reset"), destructive: true }
        start ask(asked) { success(yes) { if yes { emit reset_data() } } }
    }
}
```

Rust 里的 `viso::dialog` 也有这三个，写成构建器，见 [Rust 集成](/zh/guide/rust-integration#dialogs-in-a-line)。HTML 导出里，它们都是模态的 `<dialog>`。

## viso::appearance {#viso-appearance}

| 函数 | 作用 |
| --- | --- |
| `prefer_light()`、`prefer_dark()` | 无论系统配色如何，都用浅色或深色主题绘制应用 |
| `follow_system()` | 重新跟随系统配色（默认） |
| `set_window_material(material: WindowMaterial)` | 窗口背后显示什么：`none`、`mica`、`mica_alt`、`acrylic`、`vibrancy`、`blur` 或 `transparent` |
| `set_window_blur(radius: F32)` | `blur` 对桌面的模糊半径，以点计 |
| `system_window_blur()` | 恢复系统的模糊半径 |

它们都是 action。[样式](/zh/guide/styling#浅色与深色)演示了每一个，并说明哪些平台会绘制这些材质。

## viso::i18n {#viso-i18n}

`tr(key, ..)` 在应用的消息目录中查找消息，并按读者的语言格式化：`tr("app.clicks", count: clicks)`。key 和每个命名参数都在编译时对照目录检查。见[本地化](/zh/guide/i18n)。

## viso::input {#viso-input}

游戏的操作映射。一个 Package 至多声明一个 `InputMap` 常量，在编译时求值；[游戏](/zh/guide/game#输入)给出了完整的例子。

| 方法 | 绑定 |
| --- | --- |
| `InputMap::new()` | 还没有绑定 |
| `.key(key: Key, action)` | 一个按键到一个动作 |
| `.pad(button: PadButton, action)` | 一个手柄按钮到一个动作 |
| `.touch(button: TouchButton, action)` | 触屏上显示的屏幕按钮之一 |
| `.move_axes(keys: KeySet, stick: PadStick)` | 四个按键和一个摇杆到移动向量 |
| `.dead_zone(radius: F64)` | 摇杆移动多远才算数，从 0 到 1（不含 1）。默认 0.2；超过它之后，摇杆的行程映射到 0 到 1 |

`KeySet` 是 `KeySet::wasd()`、`KeySet::arrows()` 或 `KeySet::of(up, left, down, right)`。一个动作可以有多个绑定，任一绑定按住时动作就处于按住状态。

| 类型 | 取值 |
| --- | --- |
| `Key` | `A` 到 `Z`、`Digit0` 到 `Digit9`、`Space`、`Enter`、`Escape`、`Tab`、`Backspace`、`ArrowUp`、`ArrowDown`、`ArrowLeft`、`ArrowRight`、`ShiftLeft`、`ShiftRight`、`ControlLeft`、`ControlRight`、`AltLeft`、`AltRight` |
| `PadButton` | `South`、`East`、`West`、`North`、`LeftShoulder`、`RightShoulder`、`LeftTrigger`、`RightTrigger`、`Select`、`Start`、`Home`、`LeftThumb`、`RightThumb`、`DpadUp`、`DpadDown`、`DpadLeft`、`DpadRight` |
| `PadStick` | `Left`、`Right` |
| `TouchButton` | `Primary`、`Secondary`、`Tertiary`、`Quaternary` |
| `InputAction` | 不声明映射时使用的默认动作：`jump`、`fire`、`interact`、`pause` |
| `InputAxis` | `frame.input.axis(..)` 读取的模拟量：`move_x`、`move_z`、`look_x`、`look_y`、`left_trigger`、`right_trigger`、`steering`、`gas`、`brake`、`clutch`、`roll`、`pitch`、`yaw`、`throttle` |

```vs
import viso::input::{InputMap, Key, KeySet, PadButton, PadStick, TouchButton}

@derive(Eq, Hash, InputAction)
export enum Act {
    Jump
    Dash
}

export const CONTROLS: InputMap<Act> = InputMap::new()
    .key(Key::Space, Act::Jump)
    .pad(PadButton::South, Act::Jump)
    .touch(TouchButton::Primary, Act::Jump)
    .key(Key::ShiftLeft, Act::Dash)
    .pad(PadButton::East, Act::Dash)
    .touch(TouchButton::Secondary, Act::Dash)
    .move_axes(KeySet::wasd(), PadStick::Left)
    .dead_zone(0.15)
```

## viso::event {#viso-event}

| 函数 | 作用 |
| --- | --- |
| `stop_propagation()` | 本节点的 handler 运行完后，事件不再向上传递 |
| `stop_immediate_propagation()` | 同 `stop_propagation`，并且跳过本节点尚未运行的 handler |
| `prevent_default()` | 跳过事件在 handler 运行完后的默认行为：`back_requested` 不再弹出页面，链接不再在浏览器中打开 |

这三个都是 action，作用于正在处理的事件，与事件参数上的 `e.stop_propagation()`、`e.prevent_default()` 相同。见[视图](/zh/guide/views#事件-handler)。

## viso::nav {#viso-nav}

`Navigator<R>` 是一个路由栈，路由是你自己的类型 `R`；它在 Rust 中创建，作为 input 传给视图，无需导入。

| 方法 | 种类 | 作用 |
| --- | --- | --- |
| `current() -> R` | | 栈顶的路由 |
| `can_pop() -> Bool` | | 下面是否还有路由 |
| `depth() -> I64` | | 栈中的路由数 |
| `push(route: R)` | action | 前往 `route` |
| `replace(route: R)` | action | 用 `route` 替换栈顶 |
| `pop() -> Bool` | action | 返回一层；只剩最后一个路由时为 `false` |
| `reset(route: R)` | action | 栈中只留下 `route` |

[导航](/zh/guide/navigation)用它搭建了一个完整的应用。
