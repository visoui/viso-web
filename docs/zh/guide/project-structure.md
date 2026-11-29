# 项目结构

Viso 项目就是一个 `Cargo.toml` 旁边放着 `Viso.toml` 的 Cargo package。本页列出项目可能有的每个文件和目录、各自的用途、哪些该进版本控制，以及每个 `viso new` 模板给你准备了什么。

## 一览 {#at-a-glance}

```text
my_app/
├── Viso.toml            the project: name, language version, packaging, targets
├── Cargo.toml           the Rust package; depends on `viso`
├── Cargo.lock
├── src/                 Rust and .vs sources
│   ├── main.rs
│   ├── app.rs
│   └── app.vs
├── i18n/                message catalogs, one per locale
│   └── en.toml
├── assets/              fonts, images, SVGs, models — everything the app loads
│   └── fonts/
├── tests/
│   ├── ui/              UI scenarios (*.tape)
│   ├── game/            game tapes (*.tape)
│   └── snapshots/       snapshot goldens (*.png + *.json)
├── dist/                what `viso build` and `viso package` write
├── target/              Cargo's output, and Viso's under target/viso/
└── .viso/local.toml     this machine's default simulator/emulator (not committed)
```

## 找到项目 {#finding-the-project}

`Viso.toml` 标记项目根目录。每个命令都会从当前目录向上查找它，所以在项目里任何位置都能运行 `viso`。要指向别处的项目，用 `--project`，放在命令前后都行：

```bash
viso --project ~/src/my_app check
viso check --project ~/src/my_app
```

## `Viso.toml`

项目的描述。只有 `[package] name` 是必填的，其余都有默认值。新项目的 `Viso.toml` 很短：

```toml [Viso.toml]
[package]
name = "my_app"
language = "1.0"

[i18n]
source = "en"
```

随着项目成长，它会加上[打包](/zh/guide/packaging)用的版本号、bundle id 和图标，`storage.persist` 之类的 capability，Web 与 profile 设置等等。所有 key 都在 [Viso.toml 参考](/zh/reference/viso-toml)里；`viso config show` 会列出每个 key 的值和来源。

## `Cargo.toml`

普通的 Cargo manifest。生成的版本大致如下：

```toml [Cargo.toml]
[package]
name = "my_app"
version = "0.1.0"
edition = "2024"

[features]
default = ["viso/desktop", "viso/native-vulkan", "viso/rasterizer", "viso/complex-line-break"]

[dependencies]
viso = { version = "0.1.0", default-features = false }

# Dependencies build optimized in debug too: decoding, text shaping and the
# CPU raster run at speed, while the app's own code keeps full debug info.
[profile.dev.package."*"]
opt-level = 2
```

应用以 `default-features = false` 依赖与 CLI 同版本的 `viso`（用了 `--framework` 时则是 checkout 的路径），再由自己的默认 feature 把它们打开。这样 `viso build` 为嵌入式板卡构建时可以裁掉不需要的东西——比如桌面窗口系统——而你不用改 `Cargo.toml`。

| Feature | 作用 |
|---|---|
| `viso/desktop` | Linux 和 BSD 上的 Wayland、X11、desktop portal 和 AT-SPI；其他平台无影响 |
| `viso/native-vulkan` | Linux 和 Android 上以 Vulkan 为 GPU 后端 |
| `viso/rasterizer` | 以任意字号绘制文字的字形光栅器 |
| `viso/complex-line-break` | 泰文、老挝文、高棉文、缅甸文的断行 |

::: info 说明
构建需要的其他 feature 由 `viso run` 和 `viso build` 自己加上——dev 构建的 dev runtime 和 hot reload、测试用的 `headless`、对应 Web target 的 `web-dom` 或 `web-hybrid`。这些都不用写进 `Cargo.toml`。
:::

## `src/`

Rust 和 `.vs` 源码放在一起。`view!("app.vs")` 的路径相对调用它的 Rust 文件解析。`.vs` 文件的模块路径由 package 名和它在 `src/` 下的路径决定，文件里不用声明。

从小处开始，长大了再拆。一个功能可以就是一个目录：

```text
src/
├── main.rs
├── app.rs
├── app.vs
└── features/
    └── home/
        ├── mod.rs
        └── view.vs
```

没有强制的目录结构——不需要 `state/`、`models/`、`utils/` 这类文件夹。

## `i18n/`

每个 locale 一个 TOML 目录文件，以 BCP 47 标签命名：`en.toml`、`fr.toml`、`zh-Hans.toml`。源 locale（`[i18n] source`，默认 `en`）声明全部消息，其他 locale 负责翻译。`viso check` 会编译这些目录，并用它们检查每个 `tr(…)` 调用。见[本地化](/zh/guide/i18n)。

## `assets/`

应用加载的一切：`assets/fonts/` 下的字体、图片、SVG、模型。view 通过 `assets/` 下的路径引用资源；构建只嵌入用到的部分，release 构建还会把图片转换成 target 采样的纹理格式。`viso run` 运行期间，改动的资源会原地重新加载。见[资源](/zh/guide/assets)。

::: tip 提示
新项目的 `assets/fonts/` 是空的，所以文字用平台字体绘制。把应用用到的字体放进去，文字在所有平台和 headless 测试里都用它们渲染——快照因此在每台机器上都一致。
:::

## `tests/`

| 目录 | 内容 | 运行方式 |
|---|---|---|
| `tests/ui/` | UI scenario，每个一个 `*.tape` | `viso test ui` |
| `tests/game/` | 带期望的游戏输入 tape | `viso test game` |
| `tests/snapshots/` | 快照 golden：`<name>.<target>.png` 和 `.json` | `viso snapshot compare` |
| `tests/*.rs` | 普通的 Rust 集成测试 | `viso test unit` |

`tests/snapshots/` 要进版本控制。见[测试](/zh/guide/testing)。

## `dist/`

你构建出来的东西。`viso build` 和 `viso package` 为每种可交付物写一个目录，各带一份 `artifact.json`：

```text
dist/
├── macos/ | windows/ | linux/   this machine
├── headless/
├── ios/
├── android/
├── web/
└── <board>/                     a device target from Viso.toml
```

`dist/` 归你所有：`viso clean` 从不碰它。生成的 `.gitignore` 会忽略它。

## `target/`

Cargo 的构建输出，以及 Viso 自己放在 `target/viso/` 下的东西：构建、缓存、dev session 状态、profiler trace、测试运行和锁。这些都能重建；`viso clean` 删除 `target/viso/`。`--target-dir <path>` 可以把 `target/` 挪到别处。

## 本机状态 {#per-machine-state}

有些状态属于你的机器，而不是项目：

```text
~/.viso/              SDKs Viso installed, simulator and emulator profiles, your defaults
.viso/local.toml      this project's default simulator or emulator on this machine
```

`.viso/` 不要进版本控制。`VISO_HOME` 可以改变 `~/.viso` 的位置。

## 模板 {#templates}

`viso new --template <name>` 决定项目的起点。每个模板生成后都能通过 `viso check` 和 `viso test`，所有文字都取自消息目录，所以即使开着 `viso check --a11y strict --i18n strict` 也没有任何诊断。

| 模板 | 内容 | 建议的下一步 |
|---|---|---|
| `app`（默认） | 跨平台应用：带一个 state 和一个按钮的 `app.vs`，一个 UI scenario | `viso run`、`viso test` |
| `game` | 一个 fixed-tick 游戏 system，带 `@probe` state、它的 HUD、一条游戏 tape 和一个 UI scenario；依赖游戏运行时 | `viso run`、`viso test game` |
| `web` | `app` 模板加上 `[web] default_target = "web-dom"` | `viso serve`、`viso test` |
| `library` | 供其他应用挂载的组件：`src/lib.rs` 和 `src/counter.vs`，没有可执行文件，也没有 UI 测试 | `viso check`、`viso test` |
| `workspace` | 位于 Cargo workspace 根部的应用，下面是 `crates/core` 这个领域 crate，任务清单 view 会 import 它提供的 native library；带一个 UI scenario 和该 crate 的单元测试。见[拆成多个 crate](#workspace) | `viso run`、`viso test`、`cargo test --workspace` |

::: code-group

```vs [game: src/app.vs]
import viso::game::{FixedFrame, FixedUpdate}
import viso::input::InputAction
import viso::i18n::tr

export system Player implements FixedUpdate {
    @probe state jumps = 0

    action fixed_update(frame: FixedFrame) {
        if frame.input.pressed(InputAction::jump) {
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

```rust [library: src/lib.rs]
//! Viso components for other apps to mount.

use viso::prelude::*;

/// Mounts the counter: a count and the button that raises it.
pub fn counter(cx: &mut BuildCx<'_>) {
    viso::view!("counter.vs")(cx);
}
```

:::

`game` 模板还会在 `Viso.toml` 里加上 `[simulation] tick_rate = 60`；见[游戏](/zh/guide/game)。

### `viso new` 选项 {#viso-new-options}

| 选项 | 含义 |
|---|---|
| `--template <NAME>` | `app`、`game`、`web`、`library` 或 `workspace`；默认 `app` |
| `--name <NAME>` | package 名；默认取目录名 |
| `--edition <YEAR>` | Rust edition，`2021` 或 `2024`（默认 `2024`） |
| `--no-git` | 不运行 `git init` |
| `--force-empty-dir` | 在已有文件的目录里创建项目；不替换任何文件，项目要写的文件已存在时报错 |
| `--framework <PATH>` | 依赖某个 Viso checkout（或其 `crates/viso`），而不是已发布的 crate |

```bash
viso new my_game --template game
viso new my_tool --framework ../viso    # against a Viso checkout
viso new widgets --template library --no-git
viso new . --template app        # in the current directory, named after it
```

名字必须是合法的 Cargo package 名：ASCII 字母、数字、`-` 和 `_`，以字母或 `_` 开头，最多 64 个字符，且不是 Rust 关键字。目录名不合法时，`viso new` 会建议一个 `--name`。

## 拆成多个 crate {#workspace}

应用的逻辑在 `src/` 里放不下时，就让应用留在根 package，把其余部分挪到旁边的 crate 里。`viso new my_app --template workspace` 一开始就是这样：

```text
my_app/
├── Cargo.toml           the app's package, and the workspace: members = ["crates/*"]
├── Viso.toml
├── src/
│   ├── main.rs
│   ├── app.rs
│   └── app.vs           a task list: import tasks::{clean_title}
├── i18n/en.toml
├── tests/ui/tasks.tape
└── crates/
    └── core/            my_app-core: the app's domain in plain Rust
        ├── Cargo.toml   with [package.metadata.viso.natives]
        ├── natives.json
        └── src/
            ├── lib.rs   NATIVES: the `tasks` native library
            └── tasks.rs clean_title and its unit tests
```

根目录的 `Cargo.toml` 既是应用也是 workspace，并为所有 crate 统一声明一次 `viso`：

```toml [Cargo.toml]
[dependencies]
viso = { workspace = true }
my_app-core = { path = "crates/core" }

[workspace]
members = ["crates/*"]

[workspace.dependencies]
viso = { version = "0.1.0", default-features = false }
```

`crates/core` 是一个 native package：其中的规则是普通 Rust，用 `cargo test --workspace` 测试；`NATIVES` 这个 library 把它们交给 view，所以 `app.vs` 像调用普通函数一样调用 `clean_title(draft)`。在 `viso run` 下，`.vs` 的改动照常 hot reload；改 `crates/` 里的 Rust 会重新构建并 [warm restart](/zh/guide/hot-reload#rust-changes-warm-restart)，状态保留。

添加一个 crate：

1. `cargo new --lib crates/<name>`；要用 Viso 的话加上 `viso = { workspace = true }`。
2. 在根 package 里依赖它：`<name> = { path = "crates/<name>" }`。
3. 如果 view 要调用它，给它一个 native library 和 `[package.metadata.viso.natives]` 表——见 [Native library](/zh/guide/rust-integration#native-library)。

::: warning 注意：crate 能和 view 共享什么
`.vs` 文件不能 import 另一个 crate 里 `.vs` 文件的组件。其他 crate 只能以 native package 的形式接入 view——在 `[package.metadata.viso.natives]` 下列出的 Rust 函数、record 和 Rust widget——或者提供挂载 view 的 Rust 函数，就像 `library` 模板里的 `counter(cx)`。
:::
