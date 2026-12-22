# Viso 是什么？

Viso 是一个 Rust 原生、GPU 优先的应用框架：同一份代码，跑在桌面、手机、浏览器和嵌入式板卡上。本页介绍它是什么、适合谁，以及写一个 Viso 应用是什么感觉。

## 一段话说清楚 {#in-one-paragraph}

UI 用 **Viso 语言**声明式地描述（`.vs` 文件，或 Rust 里小段的 `ui!` / `component!`），其余部分照常写 Rust。开发时，`viso run` 让应用一直运行，每次保存 `.vs` 都原地 **hot reload**，状态保持不变。发布时，同一份源码被提前编译成普通 Rust：没有解释器，启动时不解析源码，也不留任何开发期的钩子。底层是 retained UI 树、精确失效和自动合批的 GPU 渲染器，让每一帧都很便宜。

## 先尝一口 {#a-taste-of-viso}

下面就是 `viso new` 生成的应用——一个 `.vs` view，加上挂载它的三行 Rust：

::: code-group

```vs [src/app.vs]
import viso::i18n::tr

export component App {
    state clicks = 0

    view {
        Column {
            width: fill
            height: fill
            align: center
            justify: center
            gap: 20dp
            background: theme.colors.background
            Text(tr("app.clicks", count: clicks)) {
                font_size: 28sp
                color: theme.colors.foreground
            }
            Button(tr("app.click")) {
                styles: [Primary]
                on click { clicks += 1 }
            }
        }
    }
}

// The main action: filled with the theme's primary color.
style Primary for Button {
    background: theme.colors.primary
    color: theme.colors.on_primary
    corner_radius: 10dp
    padding: { start: 20dp, end: 20dp, top: 10dp, bottom: 10dp }
    font_weight: semibold

    when hover {
        background: theme.colors.primary_hover
    }
    when pressed {
        background: theme.colors.primary_hover
    }
}
```

```rust [src/app.rs]
use viso::prelude::*;

pub struct App;

impl Application for App {
    fn new(cx: &mut AppCx) -> Self {
        cx.use_packaged_fonts(viso::packaged_fonts!());
        App
    }

    fn build(&mut self, cx: &mut BuildCx<'_>) {
        viso::view!("app.vs")(cx);
    }
}
```

```rust [src/main.rs]
mod app;

use app::App;

fn main() {
    viso::run::<App>();
}
```

:::

`state clicks = 0` 是响应式的：按钮的 handler 改了它，只有绑定它的那段文字会重新测量和重绘。不用调 `redraw()`，也没有整棵树要 diff。

## 写 view 的三种方式 {#three-ways-to-write-a-view}

Viso 语言有三个入口。它们不是三门语言——三者走同一个编译器、同一套类型检查、同一个运行时。

::: code-group

```rust [view! — 一个 .vs 文件]
// 页面放在 src/home.vs，可以单独 hot reload。
fn build(&mut self, cx: &mut BuildCx<'_>) {
    viso::view!("home.vs")(cx);
}
```

```rust [ui! — 内联片段]
// 直接写在 Rust 里的一小段无状态 UI。
fn build(&mut self, cx: &mut BuildCx<'_>) {
    ui! { Column { Text("Hello") } }(cx);
}
```

```rust [component! — 内联组件]
// 一个带自己状态的完整组件，紧挨着用它的 Rust 代码。
viso::component! {
    Tally {
        state count = 0
        view {
            Column {
                padding: 16dp
                gap: 8dp
                Text("{count} so far")
                Button("Count") {
                    on click { count += 1 }
                }
            }
        }
    }
}
```

:::

页面、主题和大块的东西放 `.vs` 文件——编辑循环最快。小片段、测试和示例用 `ui!`；贴着 Rust 代码的小组件用 `component!`。详见[组件](/zh/guide/components)和 [Rust 集成](/zh/guide/rust-integration)。

## 背后的理念 {#the-ideas-behind-it}

**外部声明式，内部 retained。** 你写 UI 是什么；Viso 只构建一次 retained 树，之后只更新状态真正触及的节点。改颜色只重绘，改文字才重新测量，滚动只移动 transform。局部变化绝不重建整棵树。

**默认强类型。** 属性、事件和状态都有类型，运行前就检查完。`viso check` 几毫秒内就能找出拼错的属性、缺失的翻译或无法访问的按钮，并给出稳定的诊断码和修复建议。

**开发时动态，发布时 AOT。** dev 构建带一个小小的 dev runtime，接收 `viso run` 发来的 typed patch。release 构建里完全没有它：view 和行为编译成 Rust，hot reload 机制不是被关掉，而是根本不存在。

**GPU 优先。** 每个 target 在构建时选定自己的后端——Apple 平台用 Metal，Windows 用 Direct3D 12，Linux 和 Android 用 Vulkan，浏览器用 WebGPU——合批全自动，你永远不用操心。

**一个工具。** `viso` 命令负责创建、检查、格式化、运行、测试、inspect、profile、打包和导出，覆盖所有 target。它还能输出 JSON，CI、编辑器和 AI agent 不用解析英文就能驱动它。

## 能跑在哪里 {#where-it-runs}

| Target | 怎么运行 |
|---|---|
| macOS、Windows、Linux | `viso run` |
| iOS（模拟器） | `viso run ios` |
| Android（模拟器） | `viso run android` |
| 浏览器，Viso 渲染器跑在 WebGPU 上 | `viso run web-gpu` |
| 浏览器，DOM 输出 | `viso run web-dom` |
| 浏览器，DOM 加 GPU 岛 | `viso run web-hybrid` |
| 嵌入式 Linux 板卡 | `viso run <board>` |

各平台细节见[平台支持](/zh/reference/platform-support)。

## 适合谁 {#who-it-is-for}

- **Rust 开发者**：想要原生、快速的 UI，又不想离开 Rust，或桥接到另一门语言的运行时。
- **应用团队**：同一个产品要上桌面、移动和 Web，希望一份代码、一套测试、一套打包流程。
- **工具和游戏开发者**：需要自定义 GPU 绘制、shader，以及和普通 UI 并存的确定性 fixed-tick 游戏循环——见[游戏](/zh/guide/game)。
- **嵌入式开发者**：做面板和信息亭，在意二进制体积、内存预算和软件光栅兜底。

## 和其他框架比 {#how-it-compares}

如果用过声明式 UI 工具包，很多东西会很眼熟：component、state、computed 值，用行、列、栈来布局。不同之处主要在底层：

- view 是**编译**出来的，不是运行时解释的。编译器知道每个属性依赖哪个 state，所以不需要虚拟 DOM 或运行时依赖追踪，就能精确更新。
- **Hot reload 是事务式的。** 编辑在你的机器上编译、校验通过后才发给应用；编译不过的编辑永远到不了应用，应用继续运行最后一个好的版本。
- **纯 Rust 是一等公民。** 可以完全用 Rust builder 写 UI，也可以全部用 Viso 语言，或者混着来。
- **无障碍和本地化是类型系统的一部分**，不是事后补丁：角色、标签和翻译文本像其他属性一样被检查。

和 Makepad、Rune、NSH、GPUI 的实测数据、功能和生态对比见[对比](/zh/guide/comparison)。

## 下一步 {#next-steps}

- [安装 CLI](/zh/guide/installation)
- [创建第一个应用](/zh/guide/first-app)
- [了解 hot reload 的原理](/zh/guide/hot-reload)
