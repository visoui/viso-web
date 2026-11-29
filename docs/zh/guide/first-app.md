# 第一个应用

这篇指南带你创建一个 Viso 应用、运行它、逐个看懂它的每个文件，并在它运行时修改它。[装好 CLI](/zh/guide/installation) 之后大约五分钟。

## 创建项目 {#create-the-project}

```bash
viso new my_app
cd my_app
```

`viso new` 会写出一个开箱即可运行的小应用，把目录初始化成 Git 仓库，并提示下一步该运行什么。项目依赖 crates.io 上与 CLI 同版本的 `viso` crate。想改为基于 Viso checkout 开发，加上 `--framework path/to/viso` 即可。

::: tip 提示
`viso new` 默认用 `app` 模板，另外还有 `game`、`web`、`library` 和 `workspace`——见[项目结构](/zh/guide/project-structure#templates)。
:::

## 运行 {#run-it}

```bash
viso run
```

第一次运行要编译整个框架，会花点时间；之后都是增量编译。窗口打开后，主题背景上居中显示一个计数和一个按钮，点一下按钮，计数就加一。

`viso run` 会一直运行，直到你按 Ctrl-C。运行期间它监视整个项目，你保存的每次编辑都会生效——[下面](#edit-it-while-it-runs)细说。

## 里面有什么 {#what-is-in-it}

```text
my_app/
├── Cargo.toml
├── Viso.toml
├── src/
│   ├── main.rs
│   ├── app.rs
│   └── app.vs
├── i18n/
│   └── en.toml
├── assets/
│   └── fonts/        (空目录)
└── tests/
    └── ui/
        └── clicks.tape
```

### `src/main.rs`

```rust [src/main.rs]
mod app;

use app::App;

fn main() {
    viso::run::<App>();
}
```

这就是整个入口。`viso::run` 打开窗口、跑帧循环，并在每个平台上驱动你的 `Application`。

### `src/app.rs`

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

    fn build(&mut self, cx: &mut BuildCx<'_>) {
        viso::view!("app.vs")(cx);
    }
}
```

`Application::new` 在启动时运行一次，这里用它注册从 `assets/fonts/` 打包进来的字体。这个目录一开始是空的，所以在你放入字体之前，文本用平台自带的字体绘制——见[文本与字体](/zh/guide/text#fonts)。`build` 构建窗口的 UI——这里是挂载 `app.vs` 导出的组件。`view!` 在构建时编译 `.vs` 文件，所以写错了是编译错误，而不是运行时的意外。

### `src/app.vs`

```vs [src/app.vs]
import viso::i18n::tr

export component App {
    state clicks = 0

    view {
        Column {
            width: fill
            height: fill
            align: Align::center
            justify: Justify::center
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
    padding: EdgeInsets { start: 20dp, end: 20dp, top: 10dp, bottom: 10dp }
    font_weight: FontWeight::semibold

    when hover {
        background: theme.colors.primary_hover
    }
    when pressed {
        background: theme.colors.primary_hover
    }
}
```

这就是用 Viso 语言写的 view：

- `state clicks = 0` 声明一个响应式 state，类型 `I64` 由初始值推断。
- `Column { … }` 把子节点纵向排列。属性写成 `name: value`，每行一个。`width: fill` 和 `height: fill` 让它铺满窗口，`align` 和 `justify` 让子节点在横纵两个方向上居中。
- `theme.colors.background`、`foreground` 和 `primary` 取自当前主题，所以应用会跟随系统的浅色或深色模式。
- `Text(…)` 和 `Button(…)` 的主属性写在括号里。
- `on click { clicks += 1 }` 是事件 handler。写 `clicks` 会更新绑定它的文字——别的都不重建。
- `tr("app.clicks", count: clicks)` 查找一条本地化消息，并传入参数。
- `style Primary for Button` 是在文件里声明的样式，`styles: [Primary]` 把它用在按钮上。其中的 `when hover` 和 `when pressed` 会在指针悬停或按下时换背景色。

更多内容见[组件](/zh/guide/components)、[State](/zh/guide/state)、[布局](/zh/guide/layout)和[样式与主题](/zh/guide/styling)。

### `i18n/en.toml`

```toml [i18n/en.toml]
[app]
clicks = "{count, plural, one {# click} other {# clicks}}"
click = "Click me"
```

应用显示的每一段文字都来自消息目录，按 key 查找。`en` 是源 locale，在 `Viso.toml` 里设置；加一个 `i18n/fr.toml`，系统语言是法语时应用就说法语。复数、日期和数字都按各自 locale 的规则——见[本地化](/zh/guide/i18n)。

### `Viso.toml`

```toml [Viso.toml]
[package]
name = "my_app"
language = "1.0"

[i18n]
source = "en"
```

`Viso.toml` 标记项目根目录并描述整个项目。`language` 是你的 `.vs` 文件使用的 Viso 语言版本，所以文件本身不必再声明。其余都有默认值——见 [Viso.toml 参考](/zh/reference/viso-toml)。

### `Cargo.toml`

项目就是一个依赖 `viso` 的普通 Cargo package。它的默认 feature 打开桌面平台层和 GPU 后端；见[项目结构](/zh/guide/project-structure#cargo-toml)。

### `tests/ui/clicks.tape`

```text [tests/ui/clicks.tape]
# Each click is counted.
expect "0 clicks"
click button "Click me"
expect "1 click"
click "Click me"
expect "2 clicks"
```

这是一个 UI scenario：像用户一样驱动应用，并通过无障碍树检查应用显示了什么。运行它：

```bash
viso test
```

```text
test ui clicks ... ok
test result: ok. 1 passed; 0 failed; 0 skipped
```

Scenario 以 headless 方式、用软件渲染运行，不需要窗口或 GPU，在 CI 里表现完全一样。见[测试](/zh/guide/testing)。

## 边运行边修改 {#edit-it-while-it-runs}

保持 `viso run` 运行，打开 `src/app.vs`，把 `Column` 的间距调大，再把 `Primary` 样式里按钮的圆角调大：

```vs [src/app.vs]
            gap: 48dp
```

```vs [src/app.vs]
style Primary for Button {
    background: theme.colors.primary
    color: theme.colors.on_primary
    corner_radius: 20dp
```

保存。窗口原地更新——而且刚才点到的计数还在。`.vs` 文件在你的机器上编译，以 typed patch 的形式发给应用；应用从未重启。

现在故意写错——把属性拼成 `gapp: 48dp`——然后保存。运行 `viso run` 的终端会打印诊断，应用在窗口上方显示这个错误，同时继续运行最后一个编译通过的版本。改好再保存，错误提示就消失了。

改 `i18n/en.toml`，文字同样会即时变化。改 `src/app.rs` 里的 Rust 代码，`viso run` 会在后台重新构建，然后换上新构建并带上你的状态。[Hot reload](/zh/guide/hot-reload) 详细说明了什么会保留、什么时候保留。

## 最初的几个命令 {#the-first-commands}

```bash
viso check     # check the .vs sources and Viso.toml, without building
viso fmt       # format the .vs sources
viso test      # run every test: unit, UI, game
viso build     # build for this machine into dist/
```

每个命令都打印一行总结，成功时退出码为 `0`。给任意一个加上 `--json` 就能得到机器可读的事件。

## 下一步 {#next}

- [项目结构](/zh/guide/project-structure)：项目可能有的每个文件和目录。
- [Hot reload](/zh/guide/hot-reload)：哪些改动实时生效，哪些要重启。
- [移动端](/zh/guide/mobile)：在 iOS 模拟器或 Android 模拟器上运行同一个项目。
- [教程：待办应用](/zh/tutorials/todo)：做点真东西。
