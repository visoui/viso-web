# 安装

本页把 `viso` 命令行工具和 `.vs` 语言服务器装到你的机器上，并说明每个 target 还需要什么。装好之后就可以创建并运行第一个应用。

## 前置条件 {#prerequisites}

- **Rust** 1.98 或更新，用 [rustup](https://rustup.rs) 安装。
- 系统对应的 **C 链接器**：macOS 上是 Xcode Command Line Tools，Windows 上是 Visual Studio Build Tools，Linux 上是 `cc`。
- **GPU 驱动**：macOS 用 Metal，Windows 用 Direct3D 12，Linux 用 Vulkan。

桌面只需要这些。移动端和 Web 还要多一点——见[各 target 需要什么](#what-each-target-needs)。

## 安装 CLI {#install-the-cli}

从 crates.io 安装 CLI：

```bash
cargo install viso-cli
```

这会把 `viso` 装进 `~/.cargo/bin`。检查一下：

```bash
viso --version
viso doctor
```

`viso doctor` 会检查你的机器——Rust 工具链、链接器、GPU 后端、Web 工具、语言服务器——并列出缺什么、怎么补。

::: tip 基于源码 checkout 开发
想试用还没发布的改动，或者直接改 Viso 本身，就从 clone 下来的仓库安装 CLI，并用 `--framework` 让新项目指向它：

```bash
git clone https://github.com/visoui/viso viso
cargo install --path viso/tools/cli
viso new my_app --framework path/to/viso
```
:::

## 安装语言服务器 {#install-the-language-server}

编辑器里 `.vs` 文件的诊断、补全、hover、重命名和格式化都来自 `viso-lsp`。安装和 CLI 同一版本：

```bash
cargo install viso-lsp
```

基于 checkout 时改用 `cargo install --path viso/crates/lsp`。`viso lsp --stdio` 会在 `viso` 旁边或 `PATH` 上找到它；缺失或版本不一致时 `viso doctor` 会给出警告。VSCode 和 Zed 的配置见[编辑器配置](/zh/guide/editor-setup)。

## 更新 {#update}

把 CLI 和语言服务器更新到最新发布版，再在项目目录里把项目升到同一版本：

```bash
viso update            # 用 cargo install 安装最新的 viso 和 viso-lsp
viso upgrade           # 在项目里：把项目的 viso crate 升到 CLI 的版本
```

`viso update --check` 只看有没有新版本；在终端里运行的命令每两小时也会自己提示一次（`VISO_NO_UPDATE_CHECK=1` 关闭）。从 checkout 安装的 CLI 要从 checkout 更新。见 [`viso update`](/zh/reference/cli#viso-update) 和 [`viso upgrade`](/zh/reference/cli#viso-upgrade)。

## Shell 补全 {#shell-completion}

`viso completion` 为你的 shell 生成补全脚本，覆盖命令、选项、target、配置 key、模拟器 profile 和测试 scenario。

::: code-group

```bash [zsh]
viso completion zsh > ~/.zfunc/_viso    # ~/.zfunc 需要在 fpath 上
```

```bash [bash]
viso completion bash > ~/.local/share/bash-completion/completions/viso
```

```bash [fish]
viso completion fish > ~/.config/fish/completions/viso.fish
```

```powershell [PowerShell]
viso completion powershell >> $PROFILE
```

:::

升级 `viso` 之后重新生成一次。

## 各 target 需要什么 {#what-each-target-needs}

`viso doctor <target>` 会告诉你某个 target 还缺什么。加上 `--fix` 时，它只做小而可逆的修复——用 `rustup` 补上缺失的 Rust target——别的一概不碰：

```bash
viso doctor web-gpu --fix
viso doctor android
```

| Target | 需要什么 | 怎么获得 |
|---|---|---|
| 桌面 | Rust、链接器、GPU 驱动 | 见[前置条件](#prerequisites) |
| `headless` | 桌面之外什么都不需要 | — |
| `ios` | macOS、已接受许可的 Xcode、一个 iOS Simulator runtime | `viso ios use <runtime> --download` |
| `android` | Android SDK、NDK、模拟器和系统镜像，以及 JDK | `viso android use 36` 会下载一套测试过的组件 |
| `web-gpu`、`web-dom`、`web-hybrid` | Rust target `wasm32-unknown-unknown`，优化构建还需要 `wasm-opt`；`Cargo.lock` 锁定的 `wasm-bindgen` 由第一次 Web 构建自动安装 | `viso doctor web-gpu --fix`、Binaryen 的 `wasm-opt` |

::: info 说明
Viso 安装的 SDK 和工具（比如 Web 构建需要的 `wasm-bindgen`）以及你创建的模拟器 profile 都放在 `~/.viso/` 下，设置 `VISO_HOME` 可以换位置。那里的东西不属于任何项目，也不进版本控制。
:::

移动端环境详见[移动端](/zh/guide/mobile)，浏览器见 [Web](/zh/guide/web)。

## 下一步 {#next}

[创建第一个应用 →](/zh/guide/first-app)
