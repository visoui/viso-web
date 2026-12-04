# 移动端：iOS 与 Android

开发期间，移动应用跑在 Viso 替你管理的**模拟器**上——hot reload 和桌面完全一样。本页介绍如何配置 Android SDK 和 iOS Simulator、创建设备 profile，以及在上面运行应用。发布到真机和应用商店用的是 [`viso package`](/zh/guide/packaging)。

```bash
viso run ios
viso run android
```

开发循环里没有签名、没有 provisioning、也没有真机，你也永远不用自己去敲 `sdkmanager`、`avdmanager` 或 `simctl`。

## Android

### 配置 SDK {#set-up-the-sdk}

```bash
viso android list         # every API level you can install, read from the Android repository
viso android use 36       # install API 36's tested set and make it the default
viso android rm 35    # uninstall a level, keeping what the others share
viso android doctor       # check the SDK, emulator, acceleration and profiles
```

```text
API    ANDROID  STATUS      DOWNLOAD   SYSTEM IMAGE                  EOL         NOTES
37.2   17       available   3.62 GiB   google_apis_ps16k/arm64-v8a   -
37.1   17       available   3.38 GiB   google_apis_ps16k/arm64-v8a   -
37.0   17       available   3.39 GiB   google_apis/arm64-v8a         -
36.1   16       available   3.23 GiB   google_apis/arm64-v8a         -
36     16       available   3.17 GiB   google_apis/arm64-v8a         -           tested
…
```

`viso android list` 读取 Android 官方仓库，所以会从新到旧列出你能安装的每个稳定 level。在中国大陆会改读腾讯云的镜像，哪个能连上就用哪个（[读哪个仓库](/zh/reference/cli#android-repository)）。Viso 测试过的（36、35、34）标 `tested`，其他的照样能装能跑；各列含义和离线用法见 [`viso android list`](/zh/reference/cli#viso-android-list)。`viso android use` 会下载该 level 的组件——platform tools、build tools、NDK、模拟器、platform 以及适合你机器架构的系统镜像——每个都按公布的大小和哈希校验。它会先请你接受 Android SDK 许可；在脚本里传 `--accept-licenses`。加 `--offline` 时只会切换到已安装的 level。`viso android rm <API>` 可以再卸载某个 level，其他 level 共用的组件会保留。

构建 Android 外壳还需要 JDK（`javac`），`viso android doctor` 会检查它。

::: tip 提示
已经有 SDK 了？如果 `ANDROID_HOME` 或 `ANDROID_SDK_ROOT` 指向你已有的 SDK，Viso 会用它而不是自己的。`viso android doctor` 会告诉你找到的是哪一个、在哪里。
:::

### 模拟器 profile {#emulator-profiles}

profile 就是一个有名字的虚拟设备：

```bash
viso android emulator create pixel                       # a phone on the default API level
viso android emulator create tab --preset tablet --api 35
viso android emulator list
viso android emulator start pixel --no-window            # boot it without a window
viso android emulator stop pixel
viso android emulator rm tab
```

profile ID 由小写字母、数字和 `-` 组成。ABI 和系统镜像由你的机器和 API level 决定。

### `adb`

```bash
viso android adb devices
viso android adb --device pixel shell getprop
viso android adb --device pixel logcat
viso android adb -- shell settings list global   # everything after -- goes to adb as is
```

`viso android adb` 运行 SDK 自带的 `adb`，并对准某个 profile 正在运行的模拟器。

### GPU 后端 {#gpu-backend}

Android 构建默认同时带 Vulkan 和 OpenGL ES 3，设备能打开 Vulkan 时就用 Vulkan。开发时想强制用其中一个：

```bash
viso run android --env VISO_GPU=gles
```

要只编译其中一个，在 [`Viso.toml`](/zh/reference/viso-toml#target-android) 里设置 `[target.android] gpu = "vulkan"` 或 `"gles"`。

## iOS

`viso ios` 需要 macOS，并装好 Xcode、接受其许可。

```bash
viso ios list               # the Simulator runtimes, installed and available
viso ios use 26.3           # make an installed runtime the default
viso ios use 27 --download  # have Xcode download it first
viso ios rm 18.6            # uninstall a runtime, deleting its disk image
viso ios doctor             # check Xcode, its license, the runtime and the profiles
```

runtime 由 Xcode 自己安装；Viso 负责驱动它并记录你的默认选择。

### 模拟器 profile {#simulator-profiles}

```bash
viso ios simulator create iphone
viso ios simulator create ipad --preset tablet
viso ios simulator list
viso ios simulator start iphone
viso ios simulator stop iphone
viso ios simulator rm ipad
```

## 在 profile 上运行 {#run-on-a-profile}

```bash
viso run ios --device iphone
viso run android --device pixel
```

没启动的 profile 会在应用构建期间自动启动。不加 `--device` 时，`viso run` 依次使用：

1. 项目的本地默认值，在 `.viso/local.toml` 里；
2. 你机器的默认值，来自 `~/.viso/<platform>/config.toml`；
3. 唯一存在的那个 profile。

有多个且没有默认值时，交互式终端会列出它们让你选；一个都没有时，会提议创建一个标准的 `phone` profile。在 `--json` 下、非终端环境和 CI 里，它从不提问：直接以 `DEVICE_AMBIGUOUS` 或 `DEVICE_MISSING` 失败，并给出要运行的命令。

在 `.viso/local.toml` 里设置项目级默认值——它属于你的机器，不要进版本控制：

```toml [.viso/local.toml]
[ios]
device = "iphone"

[android]
device = "pixel"
```

### 其余都一样 {#everything-else-is-the-same}

在模拟器上，`viso run` 做的事和桌面一样：

- `.vs` 编辑原地打 patch，保留状态；
- Rust 编辑在后台重新构建、打包、安装，然后 warm restart；
- 被拒绝的编辑会在应用上方显示错误；
- `viso inspect` 和 `viso profile` 可以连接这个 session——传 `--target ios` 或 `--target android`。

应用的输出显示在终端里。系统日志用 `viso android adb --device pixel logcat`。

Ctrl-C 结束 session，但模拟器保持运行，所以下一次 `viso run` 几秒就能启动。

### 启动变量 {#launch-variables}

`--env KEY=VALUE` 在每个 target 上以同样的方式到达应用；用 `viso::platform::launch_var("KEY")` 读取：

```bash
viso run ios --env API_URL=http://localhost:8080
```

名字看起来像 secret（`TOKEN`、`SECRET`、`PASSWORD`、`KEY`……）的值永远不会被打印，即使加了 `--verbose`。

::: warning 注意
模拟器跑在你机器的 CPU 上，并转译它的 GPU 调用，所以在模拟器上 `viso profile` 得到的数字不能代表真机。
:::

## 状态放在哪里 {#where-the-state-lives}

```text
~/.viso/android/      the SDK Viso installed, its emulator profiles, your default
~/.viso/ios/          the simulator profiles, your default
.viso/local.toml      this project's defaults on this machine
```

设置 `VISO_HOME` 可以移动 `~/.viso`。这些都不进 `Viso.toml`。

## 下一步 {#next}

- [为 App Store 和 Play Store 打包](/zh/guide/packaging)
- [`viso android` 和 `viso ios` 参考](/zh/reference/cli#viso-android)
