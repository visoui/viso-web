# 问题排查

出问题时，Viso 会给出一个稳定的代码，通常还附上修复它的命令。本页告诉你从哪里入手，解释最常见的问题，以及如何报告问题。

## 先跑 `viso doctor` {#start-with-viso-doctor}

```bash
viso doctor                # the host's tools, the project, and a word on each target
viso doctor android        # what an Android build needs
viso doctor web-gpu --fix  # and add the missing Rust target
```

```text
Viso Doctor

[ok] Rust toolchain: rustc 1.99.1 (aarch64-apple-darwin)
[ok] Cargo: cargo 1.99.1
[ok] Viso project: `my_app` at /Users/me/my_app
[ok] Host compiler and linker: Apple clang version 21.0.0
[ok] Host GPU backend: Metal on Apple M4 (metal4)
[ok] WebAssembly target: `wasm32-unknown-unknown` installed
[ok] wasm-bindgen: wasm-bindgen 0.2.128, under the Viso home
[warn] wasm-opt: `wasm-opt` is not installed (Binaryen): a release web bundle is left unoptimized, and a shipping one does not build
[ok] Language server: viso-lsp 0.1.0
[ok] Android SDK: SDK at ~/Library/Android/sdk, from `ANDROID_HOME`
[ok] iOS Simulator runtime: iOS 27.0 (24A434), the newest; `viso ios use` chooses another
```

每项检查的结果是 `ok`、`warn`、`missing` 或 `error`，并附上处理办法。除非传 `--fix`，`viso doctor` 不改动任何东西；即使传了，它也只用 `rustup` 补 Rust target——绝不背着你装 SDK。`viso android doctor` 和 `viso ios doctor` 会更深入地检查各自的环境。

## 看懂代码 {#read-the-code}

每个失败都有代码。`viso explain <CODE>` 说明它为什么发生、怎么修：

```bash
viso explain ENV_ANDROID_SDK
viso explain E3101
```

诊断里的 `help:` 行通常就是下一步要运行的命令。所有代码见[诊断参考](/zh/reference/diagnostics)。

## 常见问题 {#common-problems}

### `C0001` — 没有 `Viso.toml` {#c0001-no-viso-toml}

```text
error[C0001]: no `Viso.toml` in `/Users/me/Downloads` or any parent
 = note: run `viso new <name>` to create a project, or pass `--project <path>`
```

在项目里运行命令，或者用 `--project <path>` 指向一个项目。`viso new <name>` 可以创建一个。

### `C0004` — `Viso.toml` 里有未知的 key {#c0004-unknown-key-in-viso-toml}

`Viso.toml` 不认识这个 key。诊断会建议你可能想写的那个；也可以查 [Viso.toml 参考](/zh/reference/viso-toml)。比如游戏相关的设置在 `[simulation]` 下。

### `ENV_LOCK_HELD`

另一个 `viso` 正在使用这个命令需要的东西：同一项目里的 `viso run`，或同一 target 的构建。消息里会点名那个进程。停掉它，或者等一等。崩溃进程留下的锁会在 90 秒后被接管。

### `ENV_RUST_TARGET`

构建需要的 Rust target 没装。`viso doctor <target> --fix` 会装上。

### `ENV_ANDROID_SDK` / `ENV_ANDROID_LICENSE`

运行 `viso android use 36`，接受它显示的许可（在脚本里用 `--accept-licenses`）。

### `ENV_XCODE` / `ENV_XCODE_LICENSE`

安装 Xcode，用 `xcode-select` 选中它，再用 `sudo xcodebuild -license` 接受许可。

### `DEVICE_MISSING` / `DEVICE_AMBIGUOUS` / `DEVICE_UNKNOWN`

用 `viso android emulator create <id>` 或 `viso ios simulator create <id>` 创建 profile，或者用 `--device` 选一个。见[移动端](/zh/guide/mobile#run-on-a-profile)。

### shipping Web 构建报 `ENV_TOOL` {#env-tool-on-a-shipping-web-build}

安装 Binaryen 的 `wasm-opt`。

### `wasm-bindgen` 版本不匹配 {#wasm-bindgen-version-mismatch}

这会自动处理：`PATH` 上的 `wasm-bindgen` 不是 `Cargo.lock` 锁定的版本时，Web 构建会把那个版本装到 `~/.viso/tools/wasm-bindgen/` 下一次并使用它，`viso doctor` 也只把不匹配显示为警告。只有想让这个版本出现在 `PATH` 上，或者自动安装失败时（比如用了 `--offline`），才需要自己装：

```bash
cargo install wasm-bindgen-cli --version <version>
```

### `WEB_GPU_ONLY_NODE` / `WEB_DOM_UNSUPPORTED`

`web-dom` 页面无法表达你 view 里的某些东西——shader、3D 视口、Rust 构建的 widget。把它包进 `Island` 并构建 `web-hybrid`，或者改为构建 `web-gpu`，或者重写这个节点。见 [Web](/zh/guide/web#dom-pages)。

### `BUILD_WEB_NO_FONTS`——页面不显示文字 {#build-web-no-fonts-the-page-draws-without-text}

浏览器不给 `web-gpu` 页面（以及 `web-hybrid` 的岛）任何系统字体，所以文字只能用应用打包的字体来画。把字体放进 `assets/fonts/`——文本里有中日韩文字或 emoji 的话也要放对应字体——并在 `Application::new` 里调用 `cx.use_packaged_fonts(viso::packaged_fonts!())`。`web-dom` 页面用浏览器自己的字体画文字。见[文本](/zh/guide/text#the-web-has-no-system-fonts)。

### shipping Web 页面一片空白 {#a-shipping-web-page-stays-blank}

先看浏览器控制台。拆分后懒加载部分超过 8 MiB 的模块在 Chrome 里加载不了，所以现在的构建遇到这种情况会整体发布模块，并警告 `the module is not split`；用当前的 `viso` 重新构建即可。控制台里的其他错误会指明原因。

### 编辑不生效 {#an-edit-does-not-show-up}

看看运行 `viso run` 的终端：

- 编译不过的编辑会被拒绝，应用保持最后一个好的版本。诊断在终端里，也显示在应用窗口上方。
- 用了 `--no-hot-reload` 时，编辑会被编译和报告，但从不发送。
- `ui! { … }` 或 `component! { … }` 里的编辑是 Rust：要重新构建并 warm restart，不是即时 patch。
- 新加到 `assets/fonts/` 的字体文件要到下一次构建才生效；对已有字体的修改会原地重新加载。

见 [Hot reload](/zh/guide/hot-reload)。

### `PACKAGE_UNSIGNED`

包只按没有身份时平台允许的程度签了名——ad hoc、debug keystore，或者根本没签。配置一个身份（见[签名](/zh/guide/packaging#signing)），或者传 `--signing required` 把它变成错误。

### `PACKAGE_UPDATE_KEY`

`VISO_UPDATE_SIGNING_KEY` 不是 `[package.update] public_key` 对应的 secret。用那个公钥构建的应用会拒绝它签的包。请设成 `viso updater keygen` 当时和公钥一起打印的 secret。secret 丢了的话，生成新密钥，并在下次更新之前先发布一个带新公钥的版本。见[桌面应用的更新](/zh/guide/packaging#updates-for-desktop-apps)。

### `EXPORT_CONFLICT`

导出目录里有不是导出写的文件，或者之后被改过的文件。把你的修改挪到别处，或者传 `--force`。

### 快照测试在另一台机器上失败 {#a-snapshot-test-fails-on-another-machine}

快照由软件光栅器绘制，只要其中文字用的是打包字体，在哪里都一致。回退到系统字体的文字在每个平台上都不一样：把该字体放进 `assets/fonts/`。除此之外，先看 `target/viso/snapshots/` 里的 `.diff.png`。如果只是轻微差异，调大 `tests/snapshots/<name>.<target>.json` 里的 `tolerance`。

### 新构建第一次启动好像卡住了 {#the-first-launch-of-a-new-build-seems-stuck}

在 macOS 上，系统会在新链接的可执行文件第一次启动时检查它，这期间可能看不到任何 CPU 活动。等一等就好；`viso run` 在 warm restart 时已经会先把每个新构建预启动一次，来吸收这段时间。

## 看看它运行了什么 {#see-what-it-runs}

```bash
viso build -v
```

`--verbose` 打印解析后的配置、`viso` 运行的每个外部程序及其参数，以及每个阶段的耗时。secret 显示为 `<hidden>`。

## 从头再来 {#start-over}

```bash
viso clean
```

删除 `target/viso/`——构建、缓存、dev 状态、trace 和锁。它从不碰 `dist/` 或 `~/.viso/`，另一个 `viso` 持有那里的锁时会拒绝执行。Cargo 自己在 `target/` 下的构建输出不受影响；需要的话用 `cargo clean` 删除。

## 报告问题 {#report-a-problem}

请附上：

- `viso doctor --json` 的输出；
- 你运行的命令，加上 `--verbose`；
- 完整的诊断，包括代码。

提交到 [github.com/visoui/viso](https://github.com/visoui/viso/issues)。
