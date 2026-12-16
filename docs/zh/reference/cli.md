# CLI 参考

`viso` 的每个命令、参数和选项，附示例。想要循序渐进的介绍，请从[第一个应用](/zh/guide/first-app)开始；在终端里，`viso --help` 和 `viso <command> --help` 显示同样的信息。

## 总览 {#overview}

```text
PROJECT                 new, doctor, config, upgrade
MOBILE DEV ENVIRONMENT  android, ios
DEVELOP                 run, build, serve
LANGUAGE                fmt, check, schema, explain, dump, lsp
TEST / DEBUG            test, snapshot, preview, inspect, profile, game
DELIVERY                package, updater, export
MAINTENANCE             update, clean, completion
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

```text
$ viso doctor
Viso Doctor

[ok] Rust toolchain: rustc 1.100.0 (aarch64-apple-darwin)
[ok] Cargo: cargo 1.100.0 (3acc79c0c 2026-11-05)
[ok] rustup: rustup 1.29.3 (edbc831ce 2026-11-02)
[ok] Viso project: `my_app` at /Users/me/my_app
[ok] Viso framework: viso 0.2.0, as this CLI
[ok] Host compiler and linker: Apple clang version 21.0.0 (clang-2100.4.1.1)
[ok] Host GPU backend: Metal on Apple M4 (metal4)
[ok] WebAssembly target: `wasm32-unknown-unknown` installed
[ok] wasm-bindgen: wasm-bindgen 0.2.130, under the Viso home
[ok] wasm-opt: wasm-opt version 133
[ok] Build output: writable: /Users/me/my_app/target, ~/.viso
[ok] Git: git version 2.54.0 (Apple Git-157)
[warn] Language server: ~/.cargo/bin/viso-lsp is viso-lsp 0.0.0, this CLI is 0.2.0: an editor would check `.vs` by another compiler than `viso check`
[ok] Android SDK: SDK at ~/.viso/android/sdk, installed by `viso android use`
[ok] iOS Simulator runtime: iOS 27.0 (24A434), the newest; `viso ios use` chooses another

Suggested actions:
  cargo install viso-lsp --version 0.2.0
```

每行的状态是 `ok`、`warn`、`missing` 或 `error`，并说明该怎么办；*Suggested actions* 列出能修好其余问题的命令。`viso doctor` 从不安装 SDK，`--fix` 只会补上缺失的 Rust target。Viso 自己安装的东西放在：

```text
~/.viso/android/sdk/          the Android SDK `viso android use` installs
~/.viso/android/, ~/.viso/ios/  emulator and simulator profiles, your default profile
~/.viso/tools/                tools a build installs for you, such as wasm-bindgen
<project>/.viso/local.toml    this project's default simulator or emulator, on this machine
```

设置 `VISO_HOME` 可以把 `~/.viso` 换到别处。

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

每个 key 独立解析，取第一个设置了它的层：命令行 flag、`VISO_*` 环境变量（`VISO_PROFILE`、`VISO_OPT_LEVEL`、`VISO_SOURCE_MAPS`、`VISO_STRIP`、`VISO_SYMBOLS`）、`Viso.toml` 的 `[profile.<name>]`、`Viso.toml` 的其余部分、Viso 的默认值。见 [Viso.toml 参考](/zh/reference/viso-toml)。

## viso upgrade

把项目的框架 crate 升到这个 CLI 的版本。

```text
viso upgrade [--dry-run]
```

```bash
viso upgrade --dry-run   # 只显示会写入的版本
viso upgrade
```

```text
Cargo.toml: viso "0.1.0" → "0.2.0"
upgraded to viso 0.2.0, Cargo.lock updated
```

workspace 里各 `Cargo.toml` 按版本给出的 `viso` 和 `viso-*` 依赖——`[dependencies]`、`[dev-dependencies]`、`[build-dependencies]`、`[target.*]` 和 `[workspace.dependencies]`，改过名的也算——都改成 CLI 的版本，保留 `=`、`^`、`~` 和周围的格式，然后用 `cargo update --workspace` 更新 `Cargo.lock`。

- path、Git、`workspace = true` 依赖和版本范围保持不动。
- registry 上没有该版本的 crate 保留原样并列出；如果这个 crate 是 `viso` 本身，以 `RELEASE_UNPUBLISHED` 失败。
- 项目已经比 CLI 新时以 `UPGRADE_AHEAD` 失败：先运行 [`viso update`](#viso-update)。
- Cargo 解析不了新版本时，所有 manifest 恢复原样，以 `UPGRADE_LOCK` 失败。

## viso android

管理 Android SDK 以及 `viso run android` 所用的模拟器 profile。见[移动端](/zh/guide/mobile#android)。

### viso android list

```text
viso android list [--json] [--offline]
```

列出能安装的 Android 版本。它联网读取 Android 官方仓库的清单（[读哪个仓库](#android-repository)），列出从 26（app 支持的最低 level）往上、有 SDK platform 且有本机架构 Google APIs 系统镜像的每个稳定 API level。每个 level 显示本机装了多少、还要下载多少，以及哪个是默认值。Viso 测试过的 level 标 `tested`。

```text
$ viso android list
API    ANDROID  STATUS      DOWNLOAD   SYSTEM IMAGE                  EOL         NOTES
37.2   17       partial     2.26 GiB   google_apis_ps16k/arm64-v8a   -
37.1   17       partial     2.02 GiB   google_apis_ps16k/arm64-v8a   -
37.0   17       partial     2.02 GiB   google_apis/arm64-v8a         -
36.1   16       partial     1.86 GiB   google_apis/arm64-v8a         -
36     16       installed   -          google_apis/arm64-v8a         -           default, tested
35     15       partial     1.72 GiB   google_apis/arm64-v8a         -           tested
34     14       partial     1.56 GiB   google_apis/arm64-v8a         -           tested
33     13       partial     1.70 GiB   google_apis/arm64-v8a         2026-03-02
32     12.1     partial     1.52 GiB   google_apis/arm64-v8a         2025-03-03
…
26     8.0      partial     760 MiB    google_apis/arm64-v8a         2021-01-01

from the Android repository (dl.google.com), read now; `tested` levels are the sets Viso is tested with
SDK /Users/me/.viso/android/sdk (installed by `viso android use`)
```

| 列 | 含义 |
|---|---|
| `API` | 仓库里的 API level 名（`36`、`36.1`、`37.0`），也就是 `viso android use` 和 `viso android emulator create --api` 的参数 |
| `ANDROID` | 对应的 Android 版本，来自 [endoflife.date](https://endoflife.date/android)；读不到时显示 `-` |
| `STATUS` | `installed`：这个 level 的组件都已在 Viso 的 SDK 里。`partial`：只装了一部分，通常是各 level 共用的组件（platform-tools、build-tools、NDK、模拟器），它自己的 platform 和系统镜像还没装。`available`：一样都还没装 |
| `DOWNLOAD` | `viso android use <API>` 还要下载多少；不用下载时显示 `-` |
| `SYSTEM IMAGE` | 这个 level 安装的模拟器镜像：Google APIs 镜像，架构跟本机一致（x86-64 机器上是 `x86_64`，Apple 芯片等 ARM64 机器上是 `arm64-v8a`）。没有普通 Google APIs 镜像的 level 用它的 16 KB 页大小版本 `google_apis_ps16k` |
| `EOL` | 这个版本停止安全更新的日期；还在更新时显示 `-` |
| `NOTES` | `default`：最近一次 `viso android use` 选中的 level，新建模拟器 profile 不传 `--api` 时用它。`tested`：Viso 测试过的组件集之一，目前是 36、35、34 |

预览版（`CANARY`、beta）和 SDK 扩展 platform（`36-ext19`）不列出。没标 `tested` 的 level 照样能装能跑，它的每个压缩包都会按仓库公布的大小和 SHA-1 校验。

最后几行是构建和模拟器使用的 SDK，以及它是从哪里找到的。

#### 读哪个仓库 {#android-repository}

Viso 从两处之一读取 Android 仓库，两处的文件逐字节相同：

| 仓库 | 根地址 |
|---|---|
| Google | `https://dl.google.com/android/repository/` |
| 腾讯云镜像 | `https://mirrors.cloud.tencent.com/AndroidSDK/` |

读之前，Viso 先向 [ipinfo.io](https://ipinfo.io/json) 查询本机所在国家：在中国大陆（`CN`）就先试腾讯云镜像，其他地方先试 Google；先试的那个连不上，就换另一个。这个顺序适用于清单（`repository2-4.xml` 和 `sys-img/google_apis/sys-img2-4.xml`）、`viso android use` 下载的每个压缩包，以及它展示的许可文本。不管从哪个仓库下载，每个压缩包都按清单里的大小和 SHA-1 校验。列表底部会写明是哪个仓库返回的结果，`--json` 里的 `catalog.repository` 也会给出。

想跳过 ipinfo.io 查询、自己指定先用哪个仓库，就把 `VISO_ANDROID_MIRROR` 设为 `google` 或 `tencent`。在代理后面时设置 `HTTPS_PROXY`：Viso 用 `curl` 下载，会走这个代理。

**离线和缓存。** 每次读到的列表连同来源仓库都保存在 `~/.viso/android/catalog/`。加 `--offline`，或者两个仓库都连不上时（会有 warning 提示），就用这份副本，底部会注明是多久前读的。还没有副本时只列 tested level。

`--json` 给出每个 level 的 `api`（字符串）、`android`、`eol`、`tested`、`status`、`system_image`、`default`、`download_bytes` 和 `components`；每个组件带 SDK 路径、revision、是否已装和下载大小。payload 里另有 `catalog`，说明列表的来源（`source` 为 `fetched`、`cached` 或 `tested`，`age_s`，以及返回结果的仓库根地址 `repository`）；还有 `images`，即在用 SDK 里实际装了的系统镜像：

```bash
# 各 level 及其状态
viso android list --json | jq -c 'select(.type=="result") | .payload.apis[] | {api, android, status, tested, default}'
# 安装 API 37.0 还要下载多少 GB
viso android list --json | jq 'select(.type=="result") | .payload.apis[] | select(.api=="37.0") | .download_bytes / 1e9'
```

```text
{"api":"37.2","android":"17","status":"partial","tested":false,"default":false}
{"api":"37.1","android":"17","status":"partial","tested":false,"default":false}
{"api":"37.0","android":"17","status":"partial","tested":false,"default":false}
{"api":"36.1","android":"16","status":"partial","tested":false,"default":false}
{"api":"36","android":"16","status":"installed","tested":true,"default":true}
…
2.171380069
```

#### 在用的是另一个 SDK 时 {#android-list-other-sdk}

`ANDROID_HOME` 或 `ANDROID_SDK_ROOT` 指向某个 SDK（比如 Android Studio 的）时，构建和模拟器都用那个 SDK，`STATUS` 列描述的却仍是 Viso 自己的 SDK。这时列表还会列出那个 SDK 里装了的系统镜像，也就是在那里 `viso android emulator create --api` 能用的 level：

```text
SDK /Users/me/Library/Android/sdk (from `ANDROID_HOME`)
API     SYSTEM IMAGE
37.0    google_apis_playstore_ps16k/arm64-v8a

note: the levels above are those `viso android use` installs into /Users/me/.viso/android/sdk; builds and new emulator profiles use the SDK above (unset `ANDROID_HOME` to use Viso's)
```

那个 SDK 里的系统镜像要用 Android Studio 的 SDK Manager 或 `sdkmanager` 安装，`viso android use` 不负责。装好的任何镜像都可以用来建 profile：`viso android emulator create pixel37 --api 37` 会选中 `37.0`，因为整数 level 能匹配它的小版本。想换回 Viso 的 SDK，就取消这两个变量（`unset ANDROID_HOME ANDROID_SDK_ROOT`），或者只在单条命令里去掉它们：`env -u ANDROID_HOME -u ANDROID_SDK_ROOT viso run android`。

已有的每个 profile 跑的是哪个 level，看 [`viso android emulator list`](#viso-android-emulator) 的 `SYSTEM` 列。

### viso android use

```text
viso android use <API> [--accept-licenses]
```

安装 `viso android list` 列出的任一 level，并设为默认。level 按列表里的写法给（`36`、`36.1`、`37.2`）；整数指它的 `.0` 版本，所以 `37` 就是 `37.0`。`--accept-licenses` 不经询问直接接受 SDK 许可。加 `--offline` 时只切换到已安装的 level。列表里没有的 level 会被拒绝，报 `ANDROID_API_UNSUPPORTED`，错误信息里列出能装的 level。

```bash
viso android use 36                      # 测试过的 level
viso android use 37 --accept-licenses    # API 37.0，Android 17
viso android use 36 --offline            # 无需下载时才切换
```

它会下载 platform、适合本机架构的 Google APIs 系统镜像，以及 platform-tools、build-tools、NDK 和模拟器。第一次有好几 GB，之后再装别的 level 只需下载它自己的 platform 和镜像。每个压缩包都会校验，再解压到 `~/.viso/android/sdk/`。tested level 用 Viso 固定的组件版本；其他 level 用仓库列出的最新稳定版本，缓存的列表超过一天会重新读取。如果系统镜像要求的模拟器比共用的那个新，会一并装上仓库的稳定版模拟器。Viso 没测试过的 level 照样安装，只是会附一条提示。

```text
$ viso android use 37 --accept-licenses
[viso] installing API 37.0 (Android 17): 2.02 GiB to download
…
installed API 37.0 (Android 17): platforms;android-37.0, system-images;android-37.0;google_apis;arm64-v8a; it is the default now
note: Viso is not tested with this level; the levels it is tested with are marked `tested` in `viso android list`
```

`ANDROID_HOME` 或 `ANDROID_SDK_ROOT` 指向某个 SDK 时，Viso 会改用它；取消这个变量才会用 Viso 自己的。

### viso android rm

```text
viso android rm <API> [--force]
```

卸载一个 level：从 Viso 的 SDK（`~/.viso/android/sdk/`）里删除它的 SDK platform 和系统镜像。level 按 [`viso android list`](#viso-android-list) 里的写法给，`37` 就是 `37.0`。各 level 共用的组件（platform-tools、build-tools、NDK、模拟器）会保留，所以其他 level 照常可用。这个命令不需要联网。

```text
$ viso android rm 37
error[ANDROID_API_IN_USE]: emulator profile pixel37 runs API 37.0
 = note: pass `--force` to remove it anyway; those profiles will not start
 = help: run `viso android emulator rm pixel37`

$ viso android emulator rm pixel37
$ viso android rm 37
removed API 37.0: platforms;android-37.0, system-images;android-37.0;google_apis;arm64-v8a (2.02 GiB freed)
the default is API 36 now
```

- **有 profile 在用它。** 默认不删，因为系统镜像没了，虚拟设备就启动不了。先删掉这些 profile，或者加 `--force` 强制删除。强制删除后 profile 仍然保留，等 `viso android use` 重新装上这个 level 后就能再启动。
- **它是默认 level。** 删除后，剩下已安装的最新 level 成为默认值。一个都不剩时就没有默认值，直到下一次 `viso android use`。
- **它没装。** 报错 `ANDROID_API_NOT_INSTALLED`。这个命令只动 Viso 自己的 SDK，不会碰 `ANDROID_HOME` 或 `ANDROID_SDK_ROOT` 指向的 SDK；那些要用 Android Studio 的 SDK Manager 删。

`--json` 给出 `api`、`removed`（删掉的包路径）、`freed_bytes`、新的 `default`，以及在用它的 `profiles`。

想把 Viso 的整个 Android SDK 连同共用组件一起删掉：先用 `viso android emulator rm` 删掉模拟器 profile，再删目录 `rm -rf ~/.viso/android/sdk`。之后 `viso android use` 会重新装好。

### viso android doctor

```text
viso android doctor [--fix]
```

检查 SDK 及其组件、模拟器、硬件加速、JDK、Rust target 和 profile。

```text
$ viso android doctor
[ok] Android SDK: SDK at ~/.viso/android/sdk, installed by `viso android use`
[ok] Viso Android component set: API 36 (Android 16), every component installed
[ok] Android emulator and adb: emulator and adb installed
[ok] Emulator hardware acceleration: Hypervisor.Framework OS X Version 27.2
[ok] Java compiler: javac 25.0.5.1
[ok] Rust Android target: `aarch64-linux-android` installed
[ok] Android emulator profiles: 1: pixel
```

构建 Android 外壳需要 JDK 17 或更新版本（`javac`）。`--fix` 会补上缺失的 Rust target。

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

#### 把 APK 装到模拟器或手机上 {#install-an-apk}

模拟器上：启动它的 profile，安装 `viso build android` 或 [`viso package android`](#package-android) 写出的 APK：

```text
$ viso android emulator start pixel
[viso] android pixel: booting
[viso] android pixel: ready
$ viso android adb --device pixel install -r dist/android/my_app-1.0.0.apk
Performing Streamed Install
Success
```

应用会出现在启动器里；`viso android adb --device pixel uninstall com.example.myapp` 可以删掉它。

手机上：

1. 打开*设置 → 关于手机*，连续点七次*版本号*，解锁*开发者选项*。
2. 在*开发者选项*里打开 *USB 调试*。
3. 用 USB 连上电脑，同意*允许 USB 调试吗？*的提示。
4. 安装：

   ```bash
   viso android adb devices
   viso android adb install -r dist/android/my_app-1.0.0.apk
   ```

连着多台设备时，带上 `adb devices` 列出的序列号：`viso android adb -- -s <serial> install -r …`。看设备日志：模拟器用 `viso android adb --device pixel logcat`，手机用 `viso android adb -- -s <serial> logcat`；`logcat -d` 打印完即退出。

::: warning 尚未验证
在实体手机上安装尚未验证；`viso run android` 只面向模拟器。
:::

### viso android emulator

| 子命令 | 作用 |
|---|---|
| `list` | 列出 profile 及其是否已启动 |
| `create <ID> [--preset phone\|tablet] [--api <LEVEL>]` | 创建 profile 及其虚拟设备；省略 `--api` 时用默认 API level |
| `start <ID> [--no-window]` | 启动 profile 的设备 |
| `stop <ID>` | 关闭它 |
| `rm <ID>` | 删除 profile 及其虚拟设备 |

profile ID 由小写字母、数字和 `-` 组成。

```bash
viso android emulator create tab --preset tablet --api 35
viso android emulator start pixel --no-window
```

```text
$ viso android emulator list
NAME            PROFILE   STATUS      SYSTEM
pixel           phone     stopped     36
```

`viso run android` 之前不必先启动 profile：它会启动要运行的那个。

## viso ios

管理 iOS Simulator runtime 以及 `viso run ios` 所用的 profile。仅限 macOS。见[移动端](/zh/guide/mobile#ios)。

### viso ios list

已安装和可安装的 Simulator runtime，以及默认值。

```text
$ viso ios list
RUNTIME       STATUS       DEFAULT
iOS 27.2      available
iOS 27.0      installed    *
iOS 26.3.1    installed
iOS 18.6      installed
```

`available` 是 Xcode 可以安装的运行时；`DEFAULT` 是新建模拟器 profile 使用的那个。

### viso ios use

```text
viso ios use <RUNTIME> [--download]
```

把某个 runtime（`26.3`、`27`、`iOS 27.0`）设为默认。未安装时，`--download` 让 Xcode 先下载它。
运行时只由 Xcode 下载（`xcodebuild -downloadPlatform iOS`），而且只在加了 `--download` 或你在终端里同意时才下载；Xcode 本身从不被改动。

```bash
viso ios use 26.3
viso ios use 27.2 --download
```

### viso ios rm

```text
viso ios rm <RUNTIME> [--force]
```

卸载一个 runtime：用 `simctl runtime delete` 删除它的磁盘镜像，删除前会先关掉在它上面启动着的模拟器。runtime 按 [`viso ios list`](#viso-ios-list) 里的写法给，`26` 指已安装的最新 26.x。标为 `unusable` 的 runtime 也一样能删。这个命令不需要联网。

```text
$ viso ios rm 18.6
error[IOS_RUNTIME_IN_USE]: simulator profile iphone18 runs iOS 18.6
 = note: pass `--force` to remove it anyway; those profiles will not boot
 = help: run `viso ios simulator rm iphone18`

$ viso ios simulator rm iphone18
$ viso ios rm 18.6
removed iOS 18.6 (22G86): 8.23 GiB freed
```

- **有 profile 在用它。** 默认不删，因为 runtime 没了，模拟器就启动不了。先删掉这些 profile，或者加 `--force` 强制删除。强制删除后 profile 仍然保留，等 `viso ios use <version> --download` 重新装上后就能再启动。
- **它是默认 runtime。** 删除后，剩下可用的最新 runtime 成为默认值。一个都不剩时就没有默认值，直到下一次 `viso ios use`。
- **它没装。** 报错 `IOS_RUNTIME_NOT_INSTALLED`。
- **它是 Xcode 自带的。** 打包在 Xcode 里的 runtime 没有可删的磁盘镜像，报错 `IOS_RUNTIME_BUNDLED`；它只会随那个 Xcode 一起删掉。

`--json` 给出 `version`、`build`、`identifier`、`image`（磁盘镜像的 UUID）、`freed_bytes`、新的 `default`，以及在用它的 `profiles`。

### viso ios doctor

```text
viso ios doctor [--fix]
```

检查 Xcode、它的许可、Simulator runtime、磁盘空间、Rust target 和 profile。

```text
$ viso ios doctor
[ok] Xcode: Xcode 27.2 at /Applications/Xcode.app/Contents/Developer
[ok] Xcode license: accepted
[ok] iOS Simulator runtime: iOS 27.0 (24A434), the newest; `viso ios use` chooses another
[ok] Space for a Simulator runtime: 224 GiB free
[ok] Rust iOS Simulator target: `aarch64-apple-ios-sim` installed
[ok] iOS Simulator profiles: 1: iphone
```

许可未接受时，运行 `sudo xcodebuild -license accept`。

### viso ios simulator

| 子命令 | 作用 |
|---|---|
| `list` | 列出 profile 及其是否已启动 |
| `create <ID> [--preset phone\|tablet]` | 创建 profile 及其模拟器 |
| `start <ID>` | 启动它 |
| `stop <ID>` | 关闭它 |
| `rm <ID>` | 删除 profile 及其模拟器 |

```text
$ viso ios simulator create iphone
$ viso ios simulator list
NAME            PROFILE   STATUS      SYSTEM
iphone          phone     stopped     com.apple.CoreSimulator.SimRuntime.iOS-27-0
```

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
| `--open-url <URL>` | 应用启动后打开一个链接，就像系统转交链接那样：已声明 scheme 的 URL，或者在 `ios`/`android` 上已声明 host 的 `https` 链接；本机通过启动参数，模拟器用 `simctl openurl`，Android 模拟器用 `VIEW` intent |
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

### session 会打印什么 {#run-output}

应用起来后，`viso run` 会报告连接，然后每保存一次改动输出一行；被拒绝的改动会打印诊断，应用继续运行最后一个编译通过的版本：

```text
$ viso run
[viso] dev runtime connected at r1 (desktop)
✓ src/app.vs patch r1 -> r2   16 ms   1 node measure-dirty, 1 node layout-dirty, 1 node paint-dirty, 2 nodes semantics-dirty
error[E3101]: `Column` has no property `gapp`
  --> src/app.vs:12:13
   |
12 |             gapp: 48dp
   |             ^^^^
   = note: did you mean `gap`?
   = help: replace with `gap`

✗ src/app.vs candidate       kept r2   E3101,E3711
```

在模拟器上，会先启动 profile，再把应用装上去并启动：

```text
$ viso run ios --device iphone
[viso] ios iphone: booting
[viso] ios iphone: ready
[viso] ios iphone: launched
[viso] dev runtime connected at r1 (ios-simulator)
```

不带 `--device` 时，profile 依次取自 `.viso/local.toml`、你的默认、唯一的那个；有多个且没有默认时，终端里会询问，不在终端里则以 `DEVICE_AMBIGUOUS` 或 `DEVICE_MISSING` 失败。见[移动端](/zh/guide/mobile#run-on-a-profile)。带 Web target 时，它像 [`viso serve`](#viso-serve) 一样提供页面，并打开浏览器。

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

```text
$ viso build
Built host (dev) in 3.3 s
  binary     dist/macos/my_app         24.4 MiB
  manifest   dist/macos/artifact.json  342 B
$ viso build android
Built android (dev) in 92.2 s
  apk        dist/android/my_app.apk     40.2 MiB
  manifest   dist/android/artifact.json  355 B
$ viso build ios
Built ios (dev) in 65.8 s
  app-bundle dist/ios/my_app.app/    24.5 MiB
  manifest   dist/ios/artifact.json  350 B
$ viso build web-gpu
Built web-gpu (dev) in 89.2 s
  html       dist/web/index.html                       448 B
  js         dist/web/my_app.5be320ea74e0eb4a.js       88.4 KiB
  wasm       dist/web/my_app_bg.81f60ad4b674b98b.wasm  281 MiB
  manifest   dist/web/artifact.json                    637 B
```

`dev` 构建保留调试信息——所以那个 Web 模块才这么大。要发布的东西请用 `--profile shipping` 构建（或用 [`viso package`](#viso-package)）。

## viso serve

为浏览器构建 dev artifact 并提供服务、hot reload——但不自己打开浏览器 session。

```text
viso serve [TARGET]... [--host <IP>] [--port <N>] [--open] [--lan] [--no-hot-reload]
viso serve <TARGET> --profile release|shipping [--host <IP>] [--port <N>] [--open] [--lan]
```

| 参数 / 选项 | 含义 |
|---|---|
| `[TARGET]...` | `web-gpu`、`web-dom`、`web-hybrid`，各一次，有多个时各在自己的路径下；不写时用 `[web] default_target` |
| `--host <IP>` | 监听地址；非 loopback 地址需要 `--lan`，`0.0.0.0` 配合它监听所有接口 |
| `--port <N>` | 严格使用该端口；不写时用 `[web.serve] port` 或其后第一个空闲端口（默认 `8000`） |
| `--open` | 在系统浏览器里打开页面 |
| `--lan` | 同时向网络提供服务，使用本机的私有地址 |
| `--no-hot-reload` | 保持 session，但不应用任何编辑 |
| `--profile release\|shipping` | 把该 profile 构建一次并[预览它的 bundle](#preview-a-build)，不开 dev session |

```bash
viso serve web-gpu
viso serve web-gpu --port 9000 --open
viso serve web-gpu --lan
viso serve web-gpu web-dom       # /web-gpu/ and /web-dom/ on one port
viso serve web-gpu --profile shipping
```

见 [Web](/zh/guide/web#viso-serve)。

### 打开页面 {#open-the-page}

第一次构建要把框架编译成 WebAssembly，需要一两分钟。之后它打印要打开的地址，并持续提供服务、hot reload，直到 Ctrl-C：

```text
$ viso serve web-gpu
[viso] serving at http://127.0.0.1:8000/
```

`viso run web-gpu` 是同样的 session 再加一个浏览器（`--browser chrome|safari|firefox|none`）。Web 构建需要 `wasm32-unknown-unknown` target（`viso doctor web-gpu --fix` 会装上），第一次构建时会把 `Cargo.lock` 锁定的 `wasm-bindgen` 装到 `~/.viso/tools/` 下，除非 `PATH` 上的正是这个版本。

| Target | 浏览器 |
|---|---|
| `web-gpu` | secure context 下的 WebGPU——`http://127.0.0.1` 和 `localhost` 算，纯 HTTP 的局域网地址不算。没有 WebGPU 时，页面用 CPU 光栅器画进 2D canvas，像素相同 |
| `web-dom` | 任何现代浏览器 |
| `web-hybrid` | 任何现代浏览器；岛需要 WebGPU |

已在 Chromium 上验证；Safari 和 Firefox 尚未验证。打开的页面里，`.vs` 改动会原地 patch `web-gpu` 页面并保留状态，`web-dom` 页面则会重写并刷新；Rust 改动会重新构建并刷新。页面的 console 输出会显示在终端里。

### 在手机上打开 {#serve-on-a-phone}

```text
$ viso serve web-dom --lan
[viso] serving at http://127.0.0.1:8000/ and http://192.168.1.20:8000/
```

在同一网络的设备上打开第二个地址；hot reload 同样会推过去。`--host <IP> --lan` 选择网卡（`0.0.0.0` 表示全部）。

::: warning 注意：`--lan` 会暴露 dev session
运行期间，网络上的任何人都能加载页面并操作这个 session。手机浏览器只在 secure context 下提供 WebGPU，而局域网地址不是，所以 `web-gpu` 页面在那里会退回 CPU 光栅器；`web-dom` 页面不受影响。
:::

### 预览 release 或 shipping 构建 {#preview-a-build}

```text
$ viso serve web-gpu --profile shipping
[viso] the page downloads 841 KiB at startup, 1.14 MiB more as the app needs it (6.42 MiB uncompressed)
[viso] serving at http://127.0.0.1:8000/
```

带 `--profile release` 或 `--profile shipping` 时，`viso serve` 把该 profile 构建一次，然后像静态托管那样提供 `dist/web/` 里的 bundle：按浏览器接受的编码返回 `.br` 或 `.gz` 副本，为多线程 bundle 提供跨源隔离，并带上 dev server 的安全头。大小那一行按每个文件最小的副本计；"more as the app needs it" 是拆分构建里懒加载的模块，没有拆分时不显示。这里没有 dev session：没有热重载、不会重连，改了代码要重新运行。预览只接受一个 target；多个 target 或 `--no-hot-reload` 会报 `CLI_USAGE`。`--open`、`--port`、`--lan` 和 `[web.serve]` 与 dev session 一样生效。见[各 profile 如何构建 Web](/zh/guide/web#how-each-profile-builds-for-the-web)。

## viso fmt

用唯一的规范格式排版 `.vs` 源码。

```text
viso fmt [PATH]... [--check] [--simplify]
```

| 参数 / 选项 | 含义 |
|---|---|
| `[PATH]...` | 要格式化的文件和目录；不写时为项目的 `src/`、`tests/` 和 `Viso.toml` |
| `--check` | 不写入；有未格式化的文件时以 `1` 退出并列出它们 |
| `--simplify` | 先把每个值改成短写法（`Align::center` 写作 `center`），只保留文件仍能编译的改写 |

```bash
viso fmt
viso fmt src/app.vs
viso fmt --check
viso fmt --simplify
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
viso inspect state  [<NAME>] [--window <N>] [APP OPTIONS]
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
| `state [<NAME>]` | 窗口的 state，先逐个 View 列出，再列 Rust cell：每个值按源码写法显示，以及它变化时标记的节点和读取它的 computed、effect、hook |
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
viso inspect state items --json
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

打包需要在 `[package]` 里写 `version`，macOS、iOS 和 Android 还需要 `bundle_id`；图标可选，但没有会警告：

```toml [Viso.toml]
[package]
name = "my_app"
language = "1.0"
display_name = "My App"
bundle_id = "com.example.myapp"
version = "1.0.0"
build = 1                        # CFBundleVersion / versionCode: raise it for every store upload

[package.icons]
source = "assets/icon.png"       # a square PNG of at least 1024 px
```

`--dry-run` 会在漫长的构建之前把这一切（包括签名）都校验一遍：

```text
$ viso package --dry-run
warning[PACKAGE_UNSIGNED]: the app is signed ad hoc: it runs on the Mac that built it, and Gatekeeper refuses it elsewhere
 = note: sign it with a Developer ID Application identity: name it in `[package.macos] identity`, or add its certificate to the keychain

Package macos (shipping)
  id           com.example.myapp
  name         My App
  version      1.0.0 (1)
  signing      signed ad hoc
  steps        1. compile
               2. bundle My App.app
               3. sign it ad hoc
               4. make the disk image my_app-1.0.0-aarch64.dmg
  output       dist/macos/My App.app
               dist/macos/my_app-1.0.0-aarch64.dmg
```

每个桌面系统只打包自己的应用：macOS 的在 Mac 上，Windows 的在 Windows 上，Linux 的在 Linux 上。所有配置项见 [`[package]`](/zh/reference/viso-toml#package)；权限和链接见[打包](/zh/guide/packaging#describe-the-app)。

### macOS {#package-macos}

```text
$ viso package
Packaged macos (shipping) in 103.4 s, signed ad hoc
  app-bundle dist/macos/My App.app/               6.98 MiB
  dmg        dist/macos/my_app-1.0.0-aarch64.dmg  3.57 MiB
  manifest   dist/macos/artifact.json             527 B
```

ad hoc 签名只能在打包的那台 Mac 上运行。要在 App Store 之外分发：

1. 把一张 **Developer ID Application** 证书放进钥匙串（Xcode → Settings → Accounts，或 Apple 开发者网站）；`security find-identity -v -p codesigning` 能列出它。
2. 一次性保存公证凭据：`xcrun notarytool store-credentials example-notary --apple-id you@example.com --team-id ABCDE12345`。
3. 写上这两项，再用 `--signing required` 打包：

   ```toml [Viso.toml]
   [package.macos]
   identity = "Developer ID Application: Example (ABCDE12345)"
   notary_profile = "example-notary"
   ```

应用会带着 hardened runtime 和时间戳签名、完成公证，并把票据 staple 到应用和磁盘映像上。在 CI 中，公证也可以用 App Store Connect API key，从 `VISO_NOTARY_KEY`、`VISO_NOTARY_KEY_ID` 和 `VISO_NOTARY_ISSUER` 读取。没有身份时，`--signing required` 在构建前就停下：

```text
error[PACKAGE_SIGNING]: no Developer ID Application identity to sign the app with
```

::: warning 尚未验证
用真实 Developer ID 签名和公证尚未用真实凭据验证。
:::

### Windows 与 Linux {#package-windows-linux}

在 Windows 上，`viso package` 写出 `dist\windows\my_app-1.0.0-x86_64.zip`，有图标时还有一个 `.msix`；用 `[package.windows]` 的 `identity`、`timestamp_url` 和 `publisher`（证书的精确 subject）签名。未签名的 MSIX 可以在开发机上用 `Add-AppxPackage -AllowUnsigned .\my_app-1.0.0-x86_64.msix` 安装。

在 Linux 上，它写出 `dist/linux/my_app-1.0.0-<arch>.tar.gz`：可执行文件、一个 `.desktop` 启动项和一个 512 px 图标。启动项按名字运行应用（`Exec=my_app`）：把可执行文件放到 `PATH` 上，再把启动项复制到 `~/.local/share/applications/`，就能加进桌面菜单。

::: warning 尚未验证
Windows 和 Linux 安装包已实现并通过编译检查，但没有按这些步骤实际运行过；Windows 上的 `signtool` 签名尚未验证。
:::

### Android {#package-android}

```text
$ viso package android
warning[PACKAGE_UNSIGNED]: the package is signed with the debug keystore: a store refuses it
 = note: name the release keystore in `[package.android] keystore` and `key_alias`
Packaged android (shipping) in 91.9 s, signed with the debug keystore
  apk        dist/android/my_app-1.0.0.apk  7.72 MiB
  aab        dist/android/my_app-1.0.0.aab  7.71 MiB
  manifest   dist/android/artifact.json     528 B
```

`.apk` 可以直接安装（[装到模拟器或手机上](#install-an-apk)）；`.aab` 是 Google Play 收的格式。除非 `[package.android] abis` 列了更多，否则只带 `arm64-v8a`。发布前先一次性创建上传用的 keystore 并写进配置——密码只从环境变量读取：

```bash
keytool -genkeypair -v -keystore signing/release.jks -alias upload \
  -keyalg RSA -keysize 4096 -validity 10000
```

```toml [Viso.toml]
[package.android]
keystore = "signing/release.jks"
key_alias = "upload"
```

```bash
export VISO_ANDROID_KEYSTORE_PASSWORD=…     # and VISO_ANDROID_KEY_PASSWORD when the key's differs
viso package android --signing required
```

在 Google Play Console 里上传 `.aab`；Play 应用签名会重新签名，你的 keystore 仍是上传密钥。每次上传都要调大 `build`。

::: warning 尚未验证
上传到 Google Play 尚未验证。
:::

### iOS {#package-ios}

`.ipa` 运行在真机上，而真机只装签过名的。你需要 Apple 开发者账号、钥匙串里的 *Apple Distribution*（或 *Apple Development*）证书，以及对应 bundle ID 的 provisioning profile——已登记设备用 *Ad Hoc*，TestFlight 和 App Store 用 *App Store*：

```toml [Viso.toml]
[package.ios]
team_id = "ABCDE12345"
provisioning_profile = "signing/my_app.mobileprovision"
# identity = "Apple Distribution: Example (ABCDE12345)"   # found in the keychain when omitted
```

缺了它们时，`--signing auto` 会写出未签名的 `.ipa` 并警告；`--signing required` 会停下并以 `6` 退出：

```text
$ viso package ios
warning[PACKAGE_UNSIGNED]: the `.ipa` is not signed: no device installs it until it is
 = note: name the provisioning profile in `[package.ios] provisioning_profile`
 = note: add an Apple Distribution certificate to the keychain, or name an identity in `[package.ios] identity`
Packaged ios (shipping) in 120.1 s, unsigned
  ipa        dist/ios/my_app-1.0.0.ipa  3.44 MiB
  manifest   dist/ios/artifact.json     377 B
```

它为 `aarch64-apple-ios` 构建（`rustup target add aarch64-apple-ios`）。CLI 做到 `.ipa` 为止：签好名的 `.ipa` 可以在 Xcode 的 *Devices and Simulators* 窗口或用 Apple Configurator 装到自己的设备上；要上 TestFlight，用 Apple 的 Transporter 应用上传，每次都调大 `build`。

::: warning 尚未验证
`.ipa` 还没有用真实凭据签名、装到设备上或上传到 TestFlight 验证过。
:::

### Web {#package-web}

```text
$ viso package web-gpu
Packaged web-gpu (shipping) in 118.1 s, unsigned
  site       dist/web/site/                     11.9 MiB
  archive    dist/web/my_app-1.0.0-web-gpu.zip  7.87 MiB
  manifest   dist/web/artifact.json             520 B
```

```text
dist/web/site/
├── index.html                          (+ .br, .gz)
├── my_app.516b025752942401.js          (+ .br, .gz)  the glue
├── my_app_bg.5ac07681bf7c0b32.wasm     (+ .br, .gz)  what startup needs: 3.1 MB, 0.95 MB as Brotli
├── my_app_lazy.13b4614ec30ca5bb.wasm   (+ .br, .gz)  everything else, loaded lazily
└── snippets/
```

`site/` 是普通的静态文件，可以放到任何静态托管上——Web 服务器、CDN 后面的对象存储、GitHub Pages、Netlify、Cloudflare Pages。以 `application/wasm` 提供 `.wasm`；`index.html`（以及 `sw.js`）每次重新验证，带哈希的文件永久缓存；对接受压缩的浏览器发送 `.br` / `.gz` 副本；使用 HTTPS——除了 `localhost`，`web-gpu` 在任何地方都需要它才能用 WebGPU。本地试一下：

```bash
cd dist/web/site && python3 -m http.server 8080    # serves .wasm as application/wasm
```

shipping 构建需要 `wasm-opt`（Binaryen）。profile 设置见 [Web](/zh/guide/web#build-a-site)。

## viso updater

生成桌面应用更新所用的签名密钥，以及应用检查的更新源。见[桌面应用的更新](/zh/guide/packaging#updates-for-desktop-apps)。

```text
viso updater keygen
viso updater feed <ENTRY>... [--notes <TEXT>] [--base-url <URL>] [--out <FILE>]
```

`keygen` 不需要项目。它打印新密钥的公钥（写进 `[package.update] public_key`）和 secret（放进 `VISO_UPDATE_SIGNING_KEY`）。加 `--json` 时输出一条 `result`：`{"public_key","secret"}`。

`feed` 把各平台 `viso package` 写出的 `update.json` 合并为一个更新源，默认写到 `./update.json`。

| 选项 | 含义 |
|---|---|
| `<ENTRY>...` | 同一版本各平台安装包旁的 `update.json` |
| `--notes <TEXT>` | 应用随更新显示的更新说明 |
| `--base-url <URL>` | 安装包所在的地址，加在每个文件名前；默认每个包都和更新源放在一起 |
| `--out <FILE>` | 要写的文件，整体替换 |

所有条目必须是同一版本，且都能用项目的 `public_key` 验证通过，否则以 `PACKAGE_UPDATE_FEED` 失败（exit 6）。加 `--json` 时结果为 `{"path","version","targets"}`。

```bash
viso updater keygen
viso updater feed dist/*/update.json --notes "Faster sync"
```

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

```text
$ viso export html
Exported html in 3 files
  export-dir dist-html/  160 KiB
$ viso export solid
Exported solid in 11 files
  export-dir web-solid/  169 KiB
  next: cd web-solid && npm install && npm run dev
```

`dist-html/` 里是 `index.html`、`styles.css` 和 `app.js`；`web-solid/` 是一个 Vite 项目，其中的 SolidJS 组件就是这个 view。

见[导出](/zh/guide/export)。

## viso update

把这个 `viso` 以及旁边的 `viso-lsp` 更新到最新发布版。

```text
viso update [--check]
```

```bash
viso update --check   # 只看有没有新版本
viso update
```

版本从 Cargo 读的 sparse index 获取：Cargo 配置里替换 crates.io 的镜像（`[source.crates-io] replace-with`），否则是 crates.io 的。`VISO_REGISTRY_INDEX` 可以指定另一个——`https://` 的 index 根，或按同样布局的目录。

Cargo 从 registry 安装的 `viso` 用 `cargo install viso-cli --version =<最新版> --locked` 重装，从 registry 安装的 `viso-lsp` 跟着装同一版本。从 checkout 或 Git 安装的不会被替换：以 `UPDATE_SOURCE` 失败并给出该运行的 `cargo install`。最新版需要比本机更新的 Rust 时，`viso update` 安装本机 Rust 能编译的最新版并以 `UPDATE_RUST` 警告。Windows 上先把运行中的 `viso.exe` 改名为 `viso.old.exe`，之后的运行会删掉它。

每两小时，在终端里运行的命令会在后台查一次新版本（从不等待网络），有新版本时提示一次：

```text
[viso] viso 0.3.0 is out, this is 0.2.0: run `viso update`
```

`--json`、`--quiet`、`--offline`、CI（设置了 `CI`）和 `VISO_NO_UPDATE_CHECK=1` 下不检查也不提示。结果保存在 `~/.viso/update-check.json`。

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
