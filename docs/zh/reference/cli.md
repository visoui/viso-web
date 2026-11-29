# CLI 参考

`viso` 的每个命令、参数和选项，附示例。想要循序渐进的介绍，请从[第一个应用](/zh/guide/first-app)开始；在终端里，`viso --help` 和 `viso <command> --help` 显示同样的信息。

## 总览 {#overview}

```text
PROJECT                 new, doctor, config
MOBILE DEV ENVIRONMENT  android, ios
DEVELOP                 run, build, serve
LANGUAGE                fmt, check, schema, explain, dump, lsp
TEST / DEBUG            test, snapshot, preview, inspect, profile, game
DELIVERY                package, export
MAINTENANCE             clean, completion
```

### Target {#targets}

**target** 是应用运行的地方。本机是默认值，没有名字：`viso run` 就在本机运行。其他 target 都有名字——对 `run`、`build`、`serve`、`package`、`check`、`doctor` 和 `profile`，作为第一个参数给出；对 `test`、`snapshot` 和 `inspect`，用 `--target` 给出。

| Target | 在哪里 |
|---|---|
| *（不写）* | 本机：macOS、Windows 或 Linux |
| `ios` | iOS Simulator |
| `android` | Android Emulator |
| `web-gpu` | 浏览器，Viso 渲染器跑在 WebGPU 上 |
| `web-dom` | 浏览器，DOM 输出 |
| `web-hybrid` | 浏览器，DOM 加 WebGPU 岛 |
| `headless` | 没有窗口也没有设备，用于测试和工具 |
| `<name>` | `Viso.toml` 里以 `[target.<name>]` 声明的 device target（仅 `run`、`build`、`check`） |

平台名不是 target：`viso run macos` 是用法错误。

### Profile {#profiles}

**profile** 决定怎么构建：`dev`、`release` 或 `shipping`，用 `--profile` 选择。`viso build` 默认 `dev`，`viso package` 默认 `shipping`，`viso run` 永远构建 `dev`。见[打包](/zh/guide/packaging#profiles)。

## 全局选项 {#global-options}

每个命令在适用时都接受这些选项，放在命令名前后都可以：

| 选项 | 含义 |
|---|---|
| `--project <PATH>` | 使用 `PATH` 处的项目（目录或其 `Viso.toml`），而不是向上查找到的那个 |
| `--json` | 向 stdout 输出 JSON 事件，每行一个，代替文本 |
| `-q`、`--quiet` | 只打印错误、请求的路径和总结 |
| `-v`、`--verbose` | 额外打印解析后的配置、运行的工具和各阶段耗时 |
| `--color <WHEN>` | `auto`（终端且未设 `NO_COLOR`）、`always` 或 `never` |
| `--offline` | 不使用网络：Cargo 和下载只用磁盘上已有的东西 |
| `--locked` | 要求 `Cargo.lock` 是最新的 |
| `--jobs <N>` | 同时最多运行 `N` 个任务 |
| `--profile <NAME>` | `dev`、`release` 或 `shipping` |
| `--target-dir <PATH>` | 把构建输出放在 `PATH` 下，而不是 `target/` |
| `-h`、`--help` | 显示帮助 |
| `-V`、`--version` | 显示版本 |

`--quiet` 和 `--verbose` 互斥。`viso --project apps/notes check` 和 `viso check --project apps/notes` 完全等价。

## viso new

从模板创建项目。

```text
viso new <PATH> [--template <NAME>] [--name <NAME>] [--edition <YEAR>]
                [--no-git] [--force-empty-dir] [--framework <PATH>]
```

| 参数 / 选项 | 含义 |
|---|---|
| `<PATH>` | 要创建的目录，连同父目录一起；`.` 表示当前目录 |
| `--template <NAME>` | `app`（默认）、`game`、`web`、`library` 或 `workspace`（位于 Cargo workspace 根部的应用，`crates/` 下带一个领域 crate） |
| `--name <NAME>` | package 名；默认取目录名 |
| `--edition <YEAR>` | Rust edition：`2021` 或 `2024`（默认） |
| `--no-git` | 不把目录初始化成 Git 仓库 |
| `--force-empty-dir` | 在已有文件的目录里创建；不替换任何文件，项目要写的文件已存在时报错 |
| `--framework <PATH>` | 依赖 `PATH` 处的框架（checkout 或其 `crates/viso`），而不是 crates.io 上与 CLI 同版本的 `viso` |

```bash
viso new my_app
viso new my_app --framework ../viso
viso new . --template game
viso new widgets --template library --no-git
viso new my_app --template workspace
```

模板内置在 CLI 里，不需要网络。见[项目结构](/zh/guide/project-structure#templates)。

## viso doctor

检查这台机器是否具备开发 Viso 应用的条件：工具链、项目、某个 target 的 SDK。

```text
viso doctor [TARGET] [--fix]
```

| 参数 / 选项 | 含义 |
|---|---|
| `[TARGET]` | `headless`、`ios`、`android`、`web-gpu`、`web-dom` 或 `web-hybrid`；不写时检查本机工具，并对每个 target 简要说明 |
| `--fix` | 做检查所指出的本地、可逆的修复——用 `rustup` 添加 Rust target——每项运行前都会先说明 |

```bash
viso doctor
viso doctor web-gpu
viso doctor android --fix
```

任何检查为 `missing` 或 `error` 时退出码为 `3`；只有警告时为 `0`。

## viso config

显示每个配置值来自哪里，或校验配置。`viso config` 只读——要改值请编辑 `Viso.toml`。

| 子命令 | 作用 |
|---|---|
| `viso config show` | 每个 key、它的值以及来自哪一层 |
| `viso config get <KEY>` | 某个 key，按 `config show` 的写法：`package.name`、`profile.release.opt_level` |
| `viso config path` | 正在使用的 `Viso.toml` 的路径 |
| `viso config validate` | 检查 `Viso.toml` 和 `VISO_*` 环境变量，报告所有问题 |

```bash
viso config show --profile shipping
viso config get opt_level --profile release
viso config validate --json
```

```text
profile                           dev          default
opt_level                         0            default
source_maps                       true         default
package.name                      my_app       Viso.toml:2:8
package.version                   (unset)      default
```

每个 key 独立解析，取第一个设置了它的层：命令行 flag、`VISO_*` 环境变量（`VISO_PROFILE`、`VISO_OPT_LEVEL`、`VISO_SOURCE_MAPS`、`VISO_STRIP`）、`Viso.toml` 的 `[profile.<name>]`、`Viso.toml` 的其余部分、Viso 的默认值。见 [Viso.toml 参考](/zh/reference/viso-toml)。

## viso android

管理 Android SDK 以及 `viso run android` 所用的模拟器 profile。见[移动端](/zh/guide/mobile#android)。

### viso android list

支持的 API level、每个会安装什么，以及哪个是默认值。

### viso android use

```text
viso android use <API> [--accept-licenses]
```

安装某个 API level 测试过的组件集并设为默认。`--accept-licenses` 不经询问直接接受 SDK 许可；加 `--offline` 时只切换到已安装的 level。

```bash
viso android use 36
viso android use 35 --accept-licenses
```

### viso android doctor

```text
viso android doctor [--fix]
```

检查 SDK 及其组件、模拟器、硬件加速、JDK、Rust target 和 profile。

### viso android adb

```text
viso android adb [--device <ID>] [ARGS]...
```

运行 SDK 自带的 `adb`，对准某个 profile 正在运行的模拟器。`--` 之后的内容原样交给 `adb`。

```bash
viso android adb devices
viso android adb --device pixel logcat
viso android adb -- shell settings list global
```

### viso android emulator

| 子命令 | 作用 |
|---|---|
| `list` | 列出 profile 及其是否已启动 |
| `create <ID> [--preset phone\|tablet] [--api <LEVEL>]` | 创建 profile 及其虚拟设备；省略 `--api` 时用默认 API level |
| `start <ID> [--no-window]` | 启动 profile 的设备 |
| `stop <ID>` | 关闭它 |
| `delete <ID>` | 删除 profile 及其虚拟设备 |

profile ID 由小写字母、数字和 `-` 组成。

```bash
viso android emulator create tab --preset tablet --api 35
viso android emulator start pixel --no-window
```

## viso ios

管理 iOS Simulator runtime 以及 `viso run ios` 所用的 profile。仅限 macOS。见[移动端](/zh/guide/mobile#ios)。

### viso ios list

已安装和可安装的 Simulator runtime，以及默认值。

### viso ios use

```text
viso ios use <RUNTIME> [--download]
```

把某个 runtime（`26.3`、`27`、`iOS 27.0`）设为默认。未安装时，`--download` 让 Xcode 先下载它。

### viso ios doctor

```text
viso ios doctor [--fix]
```

检查 Xcode、它的许可、Simulator runtime、磁盘空间、Rust target 和 profile。

### viso ios simulator

| 子命令 | 作用 |
|---|---|
| `list` | 列出 profile 及其是否已启动 |
| `create <ID> [--preset phone\|tablet]` | 创建 profile 及其模拟器 |
| `start <ID>` | 启动它 |
| `stop <ID>` | 关闭它 |
| `delete <ID>` | 删除 profile 及其模拟器 |

## viso run

构建 dev artifact 并运行，保存的每次编辑都 hot reload，直到 Ctrl-C。

```text
viso run [TARGET]... [OPTIONS] [-- APP_ARGS...]
```

| 参数 / 选项 | 含义 |
|---|---|
| `[TARGET]...` | 在哪里运行：不写时为本机；`ios`、`android`、`web-gpu`、`web-dom`、`web-hybrid` 或 device target。多个 target 在同一个 session 里并排运行，每次编辑只为它们编译一次 |
| `--desktop` | 除了指定的 target，也在本机运行；本机应用是 session 的第一个 |
| `--device <ID>` | 模拟器 profile（`ios`、`android`） |
| `--browser <NAME>` | `chrome`、`safari`、`firefox`，或 `none` 只提供服务（`web-*`） |
| `--open` | 在浏览器里打开页面（`web-*`），`--json` 下同样打开 |
| `--no-hot-reload` | 保持 session，编译并报告每次编辑，但什么都不发给应用 |
| `--keep-state` | session 停止时保存应用状态，在下一次 `--keep-state` session 里恢复；`@sensitive` state 和 secure 输入框不保存 |
| `--inspect` | 像 `viso inspect` 一样跟踪第一个窗口的输入、焦点和失效 |
| `--profile-frame` | 在每个窗口上显示帧时间，并报告每一帧 |
| `--env <KEY=VALUE>` | 应用启动时带上的变量；可重复。用 `viso::platform::launch_var` 读取 |
| `--cwd <PATH>` | 应用的工作目录（仅本机）；默认为项目根目录 |
| `--emulate` | 在本机 Mac 的窗口里运行 `embedded-cpu` device target |
| `-- APP_ARGS...` | 传给应用的参数（桌面和 iOS） |

```bash
viso run
viso run ios --device iphone
viso run android --env VISO_GPU=gles
viso run web-gpu --browser none
viso run web-gpu --desktop
viso run --keep-state -- --open demo.vs
```

`viso run` 没有 `--release`：hot reload 只存在于 dev 构建。名字像 secret（`TOKEN`、`SECRET`、`PASSWORD`、`KEY`……）的 `--env` 值永远不会被打印。每个项目同时只能有一个 `viso run`；第二个会以 `ENV_LOCK_HELD` 失败。

第一次 Ctrl-C 停止进行中的构建并请应用退出；第二次立即结束。模拟器保持启动状态。见 [Hot reload](/zh/guide/hot-reload)。

## viso build

为某个 target 构建应用并写入 `dist/`，不运行。

```text
viso build [TARGET] [--release] [--profile <NAME>]
```

| 参数 / 选项 | 含义 |
|---|---|
| `[TARGET]` | 不写时为本机；`headless`、`ios`、`android`、`web-gpu`、`web-dom`、`web-hybrid` 或 device target |
| `--release` | release profile；等同于 `--profile release` |

```bash
viso build
viso build web-gpu --profile shipping
viso build ios --release --json
viso build panel              # a device target from Viso.toml
```

| Target | 输出 |
|---|---|
| 本机 | `dist/macos/`、`dist/windows/` 或 `dist/linux/`：可执行文件 |
| `headless` | `dist/headless/`：可执行文件 |
| `ios` | `dist/ios/`：Simulator 用的 `.app` |
| `android` | `dist/android/`：模拟器用的 APK |
| `web-*` | `dist/web/`：静态站点 |
| device target | `dist/<name>/`：可执行文件 |

每个目录都有一份 `artifact.json`。见[打包](/zh/guide/packaging#viso-build)。

## viso serve

为浏览器构建 dev artifact 并提供服务、hot reload——但不自己打开浏览器 session。

```text
viso serve [TARGET]... [--host <IP>] [--port <N>] [--open] [--lan] [--no-hot-reload]
```

| 参数 / 选项 | 含义 |
|---|---|
| `[TARGET]...` | `web-gpu`、`web-dom`、`web-hybrid`，各一次，有多个时各在自己的路径下；不写时用 `[web] default_target` |
| `--host <IP>` | 监听地址；非 loopback 地址需要 `--lan`，`0.0.0.0` 配合它监听所有接口 |
| `--port <N>` | 严格使用该端口；不写时用 `[web.serve] port` 或其后第一个空闲端口（默认 `8000`） |
| `--open` | 在系统浏览器里打开页面 |
| `--lan` | 同时向网络提供服务，使用本机的私有地址 |
| `--no-hot-reload` | 保持 session，但不应用任何编辑 |

```bash
viso serve web-gpu
viso serve web-gpu --port 9000 --open
viso serve web-gpu --lan
viso serve web-gpu web-dom       # /web-gpu/ and /web-dom/ on one port
```

见 [Web](/zh/guide/web#viso-serve)。

## viso fmt

用唯一的规范格式排版 `.vs` 源码。

```text
viso fmt [PATH]... [--check]
```

| 参数 / 选项 | 含义 |
|---|---|
| `[PATH]...` | 要格式化的文件和目录；不写时为项目的 `src/`、`tests/` 和 `Viso.toml` |
| `--check` | 不写入；有未格式化的文件时以 `1` 退出并列出它们 |

```bash
viso fmt
viso fmt src/app.vs
viso fmt --check
```

## viso check

不构建，检查项目的 `.vs` 源码和 `Viso.toml`。

```text
viso check [TARGET] [--watch] [--cargo] [--a11y <LEVEL>] [--i18n <LEVEL>]
```

| 参数 / 选项 | 含义 |
|---|---|
| `[TARGET]` | 按某个 target 的配置和输入设备检查；device target 按名字。不写时：本机以及 `Viso.toml` 配置了的移动端 target |
| `--watch` | 每次改动后重新检查，直到 Ctrl-C |
| `--cargo` | 同时用 `cargo check` 检查 Rust 代码 |
| `--a11y <LEVEL>` | `warn`（默认）或 `strict`：把无障碍问题当作错误 |
| `--i18n <LEVEL>` | `warn`（默认）或 `strict`：把本地化问题（包括字面文字）当作错误 |

```bash
viso check
viso check ios --cargo
viso check --watch --json
viso check --a11y strict --i18n strict
```

见[检查](/zh/guide/checking)。

## viso schema

显示 widget、组件、native 库、函数或类型的类型化 schema。

```text
viso schema <SYMBOL> | --search <TERM> | --list <GROUP>
```

| 参数 / 选项 | 含义 |
|---|---|
| `<SYMBOL>` | 完整路径或 `::` 后缀，可带 `.member`：`Button`、`viso::widgets::Button`、`Button.text`、`text::upper` |
| `--search <TERM>` | 路径中包含 `TERM`（忽略大小写）的所有符号和成员 |
| `--list <GROUP>` | `widgets`、`components`（项目自己的）、`natives` 或 `types` |

```bash
viso schema Button
viso schema --search text
viso schema --list components
```

## viso explain

解释某个诊断码：为什么出现、怎么修。

```text
viso explain <CODE> | --list
```

```bash
viso explain E3101
viso explain C0006
viso explain ENV_LOCK_HELD
viso explain --list
```

见[诊断参考](/zh/reference/diagnostics)。

## viso dump

打印项目在编译器中的某种中间形式。

```text
viso dump <KIND> [INPUT] [--symbol <PATH>] [--out <FILE>]
```

| 参数 / 选项 | 含义 |
|---|---|
| `<KIND>` | `ast`、`hir`、`ui-ir`、`reactive-ir`、`behavior-ir`、`shader-ir`、`system-ir` 或 `module-graph` |
| `[INPUT]` | 一个 `.vs` 文件，或按路径或 `::` 后缀指定的声明（`Counter`）；不写时为所有文件 |
| `--symbol <PATH>` | 把某个文件的输出收窄到一个声明，可带 `.member` |
| `--out <FILE>` | 写入 `FILE` 而不是打印 |

```bash
viso dump ui-ir src/app.vs
viso dump reactive-ir Counter
viso dump behavior-ir --symbol App.increment src/app.vs
```

见[调试](/zh/guide/debugging#viso-dump)。

## viso lsp

为编辑器启动 `.vs` 语言服务器，通过 stdio 说 LSP。

```text
viso lsp --stdio
```

它运行在 `viso` 旁边或 `PATH` 上找到的 `viso-lsp`。不接受 `--json`。见[编辑器配置](/zh/guide/editor-setup)。

## viso test

运行项目的测试。

```text
viso test [DOMAIN] [SCENARIO] [OPTIONS]
```

| 参数 / 选项 | 含义 |
|---|---|
| `[DOMAIN]` | `unit`、`ui`、`game` 或 `all`；不写时为所有测试域 |
| `[SCENARIO]` | `ui` 或 `game` 的某个 scenario：`tests/<domain>/<SCENARIO>.tape` |
| `--filter <PATTERN>` | 只跑名字包含 `PATTERN` 的用例 |
| `--exact` | `--filter` 要求名字完全相等 |
| `--fail-fast` | 遇到第一个失败用例就停止 |
| `--nocapture` | 显示每个用例的输出 |
| `--update-snapshots` | 把 UI scenario 中缺失或变化的 golden 重写，而不是失败 |
| `--target <TARGET>` | UI scenario 在哪里跑：`headless`（默认）、`ios`、`android`、`web-gpu` |
| `--device <ID>` | 模拟器 profile（`--target ios`、`android`） |
| `--frames <N>` | game：要运行的 fixed tick 数 |
| `--seed <SEED>` | game：随机种子，覆盖 tape 里的 |
| `--tape <PATH>` | game：回放这条输入 tape，代替 scenario 自带的 |
| `--sheet <PATH>` | game：额外把每次运行画成一张帧拼图 PNG |

```bash
viso test
viso test ui clicks
viso test ui --target ios --device iphone
viso test game jump --frames 600 --seed 1234
viso test ui --update-snapshots
```

::: warning 规划中
`web` 测试域，以及 `--target web-dom` 或 `web-hybrid` 上的 UI scenario，目前还不可用。
:::

见[测试](/zh/guide/testing)。

## viso snapshot

拍摄 UI scenario 中的快照，并与 `tests/snapshots/` 里的 golden 比较。

| 子命令 | 作用 |
|---|---|
| `viso snapshot capture [NAME] [--output <DIR>]` | 渲染并把每张快照写成 golden |
| `viso snapshot compare [NAME]` | 把每张快照与 golden 比较；不一致的写到 `target/viso/snapshots/` |
| `viso snapshot update [NAME] [--filter <PATTERN>]` | 只重写缺失或不再一致的 golden |

`NAME` 是一个 scenario（`tests/ui/<NAME>.tape`），或一个单独显示、input 取默认值的组件（`Name`、`module::Name`）；不写时为所有 scenario 和组件 golden。目前只有 `--target headless`。

```bash
viso snapshot capture
viso snapshot capture ui::Card
viso snapshot compare
viso snapshot update --filter settings
```

## viso preview

在沙盒化的 headless 运行中，单独显示某个生成的 `.vs` 文件的组件。

```text
viso preview <FILE> [COMPONENT] [--grant <CAPABILITY>]... [--output <DIR>]
```

| 参数 / 选项 | 含义 |
|---|---|
| `<FILE>` | `.vs` 文件，与项目的 package 一起编译 |
| `[COMPONENT]` | 要显示的组件；不写时为该文件导出的组件 |
| `--grant <CAPABILITY>` | 在 `ui.basic`、`gpu.draw.sandboxed` 和 `asset.read.package` 之外额外授予的 capability；可重复 |
| `--output <DIR>` | 把快照写到 `DIR`，而不是 `target/viso/preview/` |

```bash
viso preview gen/card.vs
viso preview gen/card.vs Card --grant clipboard.write
```

授权范围之外的调用会被报告为 `E6103` 并回滚；view 继续运行。

## viso inspect

查看运行中的应用：它的节点及其源码、它为节点持有的一切、它画了什么。

```text
viso inspect [--target <TARGET>] [--device <ID>] [--attach <SESSION>] [--run]
viso inspect tree   [APP OPTIONS]
viso inspect query  <SELECTOR> [APP OPTIONS]
viso inspect node   <SELECTOR | INDEX:GENERATION> [APP OPTIONS]
viso inspect frame  [--window <N>] [APP OPTIONS]
viso inspect events [--window <N>] [--seconds <S>] [APP OPTIONS]
viso inspect lint   [--rule <RULE>]... [APP OPTIONS]
viso inspect drive  <STEP>... | --file <PATH>  [--target <TARGET>] [--device <ID>]
```

不带子命令时，它附加到一个 session，跟踪第一个窗口的事件直到 Ctrl-C。

| 子命令 | 显示 |
|---|---|
| `tree` | 逐个窗口的所有节点，及其盒子、语义和声明它的源码 |
| `query <SELECTOR>` | 选择器选中的节点 |
| `node <SELECTOR>` | 解析后的布局、样式和内容，transform 链，dirty class，交互状态，事件路由，绑定的 state，绘制 primitive |
| `frame` | 窗口的上一帧：计数、draw batch、damage、GPU 资源和缓存 |
| `events` | 每个输入事件及其经过的节点、焦点移动、每个被标记为 dirty 的节点及原因 |
| `lint` | 用户可能卡住的地方：没有名称的控件（`unnamed-interactive`）、被截断的文字（`truncated-text`）、对比度不足的文字（`low-contrast`，低于 WCAG 的 4.5:1，24 px 起为 3:1）、互相重叠的控件（`overlap`）；`--rule` 选择规则，有结果时退出码为 `1` |
| `drive <STEP>...` | 把 scenario 步骤（或用 `--file` 指定的 `.tape`）播放到 session 的第一个窗口，每步等应用安定后执行；第一个失败的步骤以 `1` 退出。只支持 session target，不支持 `headless` |

| 选项 | 含义 |
|---|---|
| `--target <TARGET>` | `headless`（为此次 inspect 构建的 headless 运行），或 `ios`、`android`、`web-gpu`、`web-dom`、`web-hybrid` 的 session；不写时为本机的 session |
| `--device <ID>` | session 的模拟器 profile |
| `--scenario <NAME>` | headless 运行先播放的 UI scenario（`--target headless`） |
| `--window <N>` | 窗口在树中的序号（默认 `0`） |
| `--seconds <S>` | 跟踪事件的时长；不写时直到中断 |
| `--attach <SESSION>` | 按 `viso run` 报告的 ID（或其前几个字符）选择 session |
| `--run` | 先启动 `viso run`，在应用连上后附加 |

选择器：类型（`Button`、某个组件）、`#name`、`.Style`、`[attribute]` 或 `[attribute=value]`，用空格（后代）或 `>`（子节点）连接；多个用 `,` 分隔。

```bash
viso inspect
viso inspect --run --target ios
viso inspect query '[role=check_box][checked]' --json
viso inspect node '#save'
viso inspect tree --target headless --scenario login
viso inspect events --seconds 10 --json
viso inspect lint --rule low-contrast --target headless --scenario login
viso inspect drive 'click button "Sign in"' 'wait for "Welcome"'
viso inspect drive --file tests/ui/login.tape --json
```

查询没有匹配不算错误。见[调试](/zh/guide/debugging#viso-inspect)。

## viso profile

采样运行中应用绘制的帧：各阶段的耗时，以及它们统计到的工作量。

```text
viso profile [TARGET] [OPTIONS]
```

| 参数 / 选项 | 含义 |
|---|---|
| `[TARGET]` | `headless`（headless 运行），或 `ios`、`android`、`web-*` 的 session；不写时为本机的 session |
| `--device <ID>` | session 的模拟器 profile |
| `--frames <N>` | 采样 `N` 帧（1–100000） |
| `--seconds <S>` | 采样 `S` 秒；两者都不给时为 5 秒，都给时先到者为准 |
| `--output <PATH>` | trace 写到哪里；不写时在 `target/viso/traces/` 下 |
| `--chrome <PATH>` | 额外写一份 Chrome trace-event JSON，供 Perfetto 或 `chrome://tracing` 打开 |
| `--scenario <NAME>` | headless 运行在采样期间播放的 UI scenario |
| `--drive <CHANGE>` | 采样期间每帧对启动窗口做 `resize`、`rescale` 或 `recreate`（不适用于 `headless`） |

```bash
viso profile --frames 600
viso profile ios --device iphone --seconds 10 --chrome trace.json
viso profile headless --scenario scroll --json
viso profile --drive resize --frames 120
```

见[调试](/zh/guide/debugging#viso-profile)。

## viso game

与 `viso run` 正在运行的游戏交互，或准备 package 的游戏数据。`<GAME>` 按 `.vs` 文件指定游戏：从项目根目录起的路径（可带可不带 `.vs`），或文件名的 stem。

| 子命令 | 作用 |
|---|---|
| `viso game peek <GAME> <SYSTEM.STATE>` | 以 JSON 打印运行中游戏的某个 state |
| `viso game record <GAME> --output <PATH> [--seconds <S> \| --ticks <N>]` | 重启 World，把接下来的一段游戏过程录成输入 tape（默认 10 秒） |
| `viso game replay <GAME> [--seconds <S>]` | 在当前运行的代码上重放最近几秒的游戏过程 |
| `viso game bake [--out <DIR>]` | 把每个 `Scene` 常量烘焙成 `target/viso/levels/`（或 `DIR`）下的关卡 |
| `viso game fetch [PACK]... [--force]` | 把 `[packs.<name>]` 指定的资源包取到 `assets/packs/`，逐个校验 `sha256` |

```bash
viso game peek movement Player.score
viso game record movement --output runs/jump.tape --seconds 30
viso game replay movement --seconds 3
viso game fetch
```

见[游戏](/zh/guide/game)。

## viso package

按平台的发布方式构建应用，并签名。

```text
viso package [TARGET] [--signing <POLICY>] [--dry-run] [--profile <NAME>]
```

| 参数 / 选项 | 含义 |
|---|---|
| `[TARGET]` | 不写时为本机；`ios`、`android`、`web-gpu`、`web-dom` 或 `web-hybrid` |
| `--signing <POLICY>` | `auto`（默认）：用配置的或找到的身份，否则按平台允许的程度签并警告；`required`：只接受真实身份；`off` |
| `--dry-run` | 打印元数据、签名、步骤和文件，不构建任何东西 |
| `--profile <NAME>` | `shipping`（默认）或 `release`；`dev` 是错误 |

```bash
viso package
viso package android --signing required
viso package ios --dry-run
```

见[打包](/zh/guide/packaging#viso-package)。

## viso export

从应用的 view 生成由 Web 项目拥有的源码。

```text
viso export html  [COMPONENT] [--out <DIR>] [--static] [--force]
viso export solid [COMPONENT] [--out <DIR>] [--force]
```

| 参数 / 选项 | 含义 |
|---|---|
| `[COMPONENT]` | `Name` 或 `module::Name`；不写时为 `src/app.vs` 导出的组件 |
| `--out <DIR>` | 写入的目录；默认 `export.<kind>.out_dir`，再其次 `dist-html` / `web-solid` |
| `--static` | （`html`）不写 JavaScript；需要它的 view 报错 |
| `--force` | 即使目录里有不是导出写的、或之后被改过的文件，也照样替换 |

```bash
viso export html
viso export html ui::Card --static --out card
viso export solid --force
```

见[导出](/zh/guide/export)。

## viso clean

删除 `target/viso/`：构建、缓存、dev 状态、trace 和锁。从不碰 `dist/` 或 `~/.viso/`。

```bash
viso clean
viso clean --target-dir /tmp/out
```

另一个 `viso` 持有那里的锁时，以 `ENV_LOCK_HELD` 拒绝执行。

## viso completion

输出在 shell 里补全 `viso` 命令的脚本。

```text
viso completion <SHELL>
```

`SHELL` 为 `bash`、`zsh`、`fish` 或 `powershell`。

```bash
viso completion zsh > ~/.zfunc/_viso
source <(viso completion bash)
viso completion fish | source
```

## viso studio

没有 `viso studio`。查看运行中应用的图形界面——inspector、事件流和 profiler——都在[编辑器扩展](/zh/guide/editor-setup)里，它们底层运行的是 `viso inspect` 和 `viso profile`。

## JSON 输出 {#json-output}

`--json` 把每个命令（`lsp` 和 `completion` 除外）切换成事件流：stdout 上每行一个 JSON 对象，边执行边输出，最后一个是 `summary`。

```json
{"schema":"viso.cli.event","schema_version":1,"seq":0,"type":"summary","timestamp_ms":1792223904138,"session_id":"1328a-18df42252ba20f78","command":"check","payload":{"status":"success","exit_code":0,"elapsed_ms":8,"warning_count":0,"error_count":0,"artifact_count":0,"package":"my_app","file_count":1}}
```

| 事件 `type` | 内容 |
|---|---|
| `progress` | 阶段、消息、当前进度、总数 |
| `diagnostic` | 严重程度、代码、消息、位置、相关 span、note、修复 |
| `artifact` | 种类、路径、target、profile、build id、大小、哈希 |
| `device` | 模拟器的状态：booting、ready、installing、launched、stopped |
| `test` | 名字、测试域、状态（`pass`、`fail`、`skip`）、耗时 |
| `trace` | 一个游戏 tick 的 probe 值 |
| `profile` | 帧指标：p50、p95、max |
| `inspect` | 被查看应用中的一个事件：input、focus、dirty |
| `server` | url、host、port、lan |
| `dev` | dev session 中一次编辑的结果：`applied`、`rejected`、`held`、`warm_restarted` |
| `doctor_check` | 名字、状态（`ok`、`warn`、`missing`、`error`）、建议 |
| `result` | 查询类命令的答案：config、schema、explain、dump、`--dry-run` |
| `log` | 应用、设备或工具的输出 |
| `summary` | 状态、退出码、耗时、计数 |

在 `--json` 下，应用和工具的输出以 `log` 事件到达，stdout 永远不会混杂。`summary.payload.exit_code` 始终等于进程的退出码。同一个 `schema_version` 内，事件只会增加可选字段、新类型和新取值；不认识的忽略即可。

## 退出码 {#exit-codes}

| 代码 | 含义 |
|---|---|
| `0` | 成功 |
| `1` | 源码、配置或测试失败：诊断、未满足的期望、快照不一致 |
| `2` | 命令行有误：未知命令或 flag、flag 冲突、参数错误 |
| `3` | 环境缺东西：SDK、工具、target、设备；或者锁被占用 |
| `4` | 构建失败：Rust 编译、链接或 shader 错误 |
| `5` | 运行失败：应用崩溃、设备无法连接、测试 runner 崩溃 |
| `6` | 打包、签名或导出失败 |
| `7` | 内部协议或工具故障 |
| `130` | 被中断（Ctrl-C、SIGINT、SIGTERM） |

每个 CLI 诊断码都对应一个退出码：`CLI_*` 为 2，`ENV_*` 为 3，`BUILD_*` 为 4，`RUN_*` 为 5，`TEST_*` 为 1，`PACKAGE_*` 和 `EXPORT_*` 为 6，`INTERNAL_*` 为 7。

## 在脚本和 CI 里 {#in-scripts-and-ci}

- **非终端环境不提问。** 会提问的命令——选哪个模拟器、是否接受许可——只有在 stdin、stdout、stderr 都是终端且没有设置 `CI` 时才会问。否则立即失败，并给出一条点名能回答该问题的 flag 的诊断。
- **取消是干净的。** 第一次 Ctrl-C 或 SIGTERM 会停止新工作、结束 `viso` 启动的工具，并让进行中的步骤完成或回滚；命令以 `130` 退出。第二次 Ctrl-C 立即结束。
- **锁。** 两个 `viso` 进程永远不会同时写同一个东西。一次构建会等待同一 target 的另一次构建；同一项目里的第二个 `viso run` 会以 `ENV_LOCK_HELD` 失败。90 秒没有刷新的锁会被接管。
- **Secret**——比如 Android keystore 的密码——来自环境变量，永远不会被打印，即使加了 `--verbose`。

```bash
set -e
viso doctor --json
viso fmt --check
viso check --a11y strict --json
viso test --json
viso build --profile release
viso package --signing required
```
