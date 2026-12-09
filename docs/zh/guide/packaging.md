# 构建与打包

`viso build` 产出能运行的东西；`viso package` 产出能发布的东西——经过优化，带上名字、版本和图标，并且签好名。本页两者都讲：构建 profile、包需要的元数据、权限、深链接和文档类型、各平台的签名，以及每次构建留下的清单。

## `viso build`

```bash
viso build                             # for this machine, dev profile
viso build --release                   # the release profile
viso build ios                         # an iOS Simulator .app
viso build android                     # an APK for the emulator
viso build web-gpu --profile shipping  # the smallest web bundle, precompressed
viso build headless                    # for tests and tooling
```

`viso build` 只构建，不启动任何东西。输出写到 `dist/<platform>/`，旁边附一份 `artifact.json`：

```text
Built headless (dev) in 4.3 s
  binary     dist/headless/my_app         25.7 MiB
  manifest   dist/headless/artifact.json  341 B
```

Cargo 运行之前，构建会先做 `viso check` 的全部检查；有错误就在这里停下。构建结果按所有输入缓存，没有变化的构建会被复用并报告为 `unchanged`。`dist/<platform>/` 是原子替换的：里面要么是旧的完整输出，要么是新的完整输出。

### Profile {#profiles}

**target** 决定应用跑在哪里；**profile** 决定它怎么构建。profile 只有三个：

| Profile | 用途 | `opt_level` | `strip` | `source_maps` | `symbols` | Dev runtime |
|---|---|---|---|---|---|---|
| `dev` | `viso run`、日常构建 | `0` | 否 | 是 | 否 | 有 |
| `release` | 试一试 release 构建 | `3` | 否 | 否 | 是 | 无 |
| `shipping` | 要发布的东西；`viso package` 的默认值 | `s`（体积） | 是 | 否 | 是 | 无 |

```bash
viso build --profile release
viso build --release          # the same
```

profile 的设置来自 `Viso.toml` 里的 `[profile.<name>]`，覆盖在其默认值之上：

```toml [Viso.toml]
[profile.release]
source_maps = true

[profile.shipping]
opt_level = 3
```

`viso config show --profile shipping` 显示某个 profile 最终解析成什么，以及每个值来自哪里。

::: info 说明
profile 永远不会和 target 组合成 `web-release`、`android-debug` 这样的名字。要写成 `viso build web-gpu --profile release`。
:::

## `viso package`

```bash
viso package                   # this machine: macOS, Windows or Linux
viso package ios               # an .ipa
viso package android           # an APK and an app bundle
viso package web-gpu           # a site directory and a zip
viso package --dry-run         # say what it would make, build nothing
```

默认构建 `shipping` profile。可以用 `--profile release`；`dev` 不行——包里永远不含 dev runtime。

| 平台 | 在 `dist/<platform>/` 里写出 |
|---|---|
| macOS | `<Display Name>.app`，以及带 `/Applications` 链接的 `<name>-<version>-<arch>.dmg` |
| Windows | `<name>-<version>-<arch>.zip`，有图标时还有 `<name>-<version>-<arch>.msix` |
| Linux | `<name>-<version>-<arch>.tar.gz`：可执行文件、`.desktop` 条目、512 px 图标 |
| iOS | `<name>-<version>.ipa`，面向真机，图标编译进 asset catalog |
| Android | `<name>-<version>.apk` 和 `.aab`，每个 ABI 一个库 |
| Web（`web-gpu`、`web-dom`、`web-hybrid`） | `site/` 和 `<name>-<version>-<target>.zip` |

归档由 Viso 自己写出：同样的文件得到同样的字节。

### 调试符号 {#debug-symbols}

`release` 和 `shipping` 的安装包会把程序的调试符号保留在 `dist/<platform>/symbols/` 里，放在安装包旁边，不放进包里。线上的崩溃报告（见 [`viso-crash`](/zh/ecosystem/extensions#viso-crash)）只能用崩溃那次构建的符号来还原调用帧，所以每个版本的 `symbols/` 要和它一起保存。

| 平台 | `symbols/` 里有什么 |
|---|---|
| macOS、iOS | `<bin>.dSYM`，链接时由 `dsymutil` 打包 |
| Windows | `<bin>.pdb`，由链接器写出 |
| Linux | `<bin>.debug`，用 `objcopy` 拆出；发布的程序按文件名链接到它 |
| Android | `native-debug-symbols.zip`，每个 ABI 未 strip 的库，正是 Play Console 接收的格式 |

程序用行号表构建，能给出每一帧的函数、文件和行号；`source_maps` 打开时则保留全部调试信息。发布出去的程序不带这些信息。Linux 和 Android 上程序还带有 build id，崩溃服务端靠它把程序和符号对上。Linux 上拆分需要 `objcopy` 或 `llvm-objcopy`，在 PATH 上或 Rust 工具链里都行（`rustup component add llvm-tools`）。都没有时，`PACKAGE_SYMBOLS` 发出警告，安装包不带符号。Web 包的调试信息是它的 [source map](/zh/guide/web#how-each-profile-builds-for-the-web)。不想保留符号，就在 `[profile.<name>]` 里设 `symbols = false`，或设置 `VISO_SYMBOLS=false`。

## 描述应用 {#describe-the-app}

`viso package` 读取 `Viso.toml` 的 `[package]`：

```toml [Viso.toml]
[package]
name = "notes"
display_name = "Notes"          # the name under the icon; `name` by default
bundle_id = "com.example.notes" # needed on macOS, iOS and Android
version = "1.0.0"               # needed everywhere
build = 42                      # iOS CFBundleVersion, Android versionCode; 1 by default
orientation = "portrait"        # any, portrait or landscape

[package.icons]
source = "assets/icon.png"      # a square PNG of at least 1024 px
```

所有尺寸的图标都从这一张源图渲染，某个平台也可以在 `[package.icons.ios]`、`[package.icons.android]` 等表里单独指定；各平台拿到什么，以及 macOS 怎样处理不是圆角方块的图标，见 [菜单、托盘与图标](/zh/guide/desktop#the-app-icon)。这些在构建开始之前就全部检查完，每个问题都指向对应行：

```text
error[C0006]: `package.version` is required to package
 = note: add `version = "1.0.0"` under `[package]`

error[C0006]: `package.bundle_id` is required to package for macOS
 = note: add `bundle_id = "com.example.app"` under `[package]`

warning[C0006]: no `[package.icons] source`: the app shows the system's default icon
 = note: add `[package.icons]` with `source = "assets/icon.png"`, a square PNG of at least 1024 pixels
```

### 权限 {#permissions}

```toml [Viso.toml]
[package.permissions]           # what the app asks for, and the reason the system shows
camera = "Scans receipts into notes"
microphone = "Records voice notes"
network = "Syncs notes with your account"
```

| 权限 | 变成 |
|---|---|
| `camera`、`microphone`、`location`、`photos`、`contacts`、`bluetooth`、`notifications` | Apple 平台上的 Info.plist 用途说明和 entitlement，Android 上的 `<uses-permission>`，Windows MSIX 里的 capability |
| `biometrics` | iOS 上 Face ID 的说明，Android 上的 `USE_BIOMETRIC`；Touch ID 和 Windows Hello 不需要 |
| `calendars` | Apple 平台上日历的用途说明和 entitlement，Android 上的 `READ_CALENDAR` 和 `WRITE_CALENDAR`，MSIX 里的 `appointments` |
| `reminders` | Apple 平台上提醒事项的用途说明；Android 和 Windows 没有提醒事项 |
| `network` | Android 上的 `INTERNET`、MSIX 里的 capability；release 构建只有声明了它才能联网 |

### 打开应用的链接 {#links-that-open-the-app}

```toml [Viso.toml]
[package.links]
schemes = ["notes"]             # notes://… opens the app
hosts = ["notes.example.com"]   # https://notes.example.com/… opens it on iOS and Android
```

每一项都会变成平台能读懂的形式：Apple 平台上的 `CFBundleURLTypes` 和 associated domains，Android 上的 intent filter，MSIX 里的 protocol extension，Linux `.desktop` 条目里的 scheme handler。每个 host 的站点都要通过 `/.well-known/apple-app-site-association`（iOS）和 `/.well-known/assetlinks.json`（Android）为应用作证：`viso package` 会把这两个文件写到 `dist/<platform>/well-known/` 下，直接上传即可——iOS 的那个按 team 标识应用（`[package.ios] team_id`，没有就用 provisioning profile 里的），Android 的那个写 APK 签名证书的指纹。如果应用由 Google Play 重新签名，还要把 Play Console 里显示的指纹加进 `assetlinks.json`。开发构建也声明同样的链接，所以模拟器也能打开它们；`viso run --open-url notes://open/42` 会带着链接启动应用，就像系统转交链接那样。

应用在 `Application::on_open_url` 里按顺序收到每一个链接——启动它的那个，以及运行期间到达的每一个：

```rust
fn on_open_url(&mut self, cx: &mut viso::ui::EventCx<'_>, url: &str) {
    if let Some(id) = url.strip_prefix("notes://open/") {
        // write state, spawn a task, open a window
    }
}
```

在 `.vs` 里，任何节点都可以用 `on open_url(e)` 处理它，时机在应用之后；[`viso::url`](/zh/reference/stdlib#viso-url) 用来拆解 `e.url`。把链接路由到某个页面，见[导航](/zh/guide/navigation#deep-links)。

### 打开应用的文件 {#files-that-open-the-app}

```toml [Viso.toml]
[[package.documents]]
name = "Notes Document"     # 系统对这类文件的称呼
extensions = ["note"]
owned = true                # 应用自己的文件类型，由它向系统声明

[[package.documents]]
name = "Markdown"
extensions = ["md", "markdown"]
role = "viewer"             # "editor"（默认）表示能打开也能保存
```

这样在 Finder 或资源管理器里双击、从「打开方式」选择、或者把文件拖到 Dock 图标上，都会用这个应用打开。每个类型都会变成平台能读懂的形式：Apple 平台上的 `CFBundleDocumentTypes`（`owned` 的类型另有一个导出类型声明，标识符是 `<bundle id>.<扩展名>`），Android 上的 `ACTION_VIEW` intent filter，MSIX 里的文件类型关联，Linux `.desktop` 条目里的 `MimeType=`，旁边再附一个 shared-mime-info 文件（`<name>.xml`，放到 `~/.local/share/mime/packages/`），声明系统不认识的扩展名。`mime` 写 MIME 类型；常见的扩展名（`txt`、`md`、`json`、`pdf`、`png`……）已经自带。

应用在 `Application::on_open_files` 里收到这些文件，和链接按到达顺序排在一起：

```rust
fn on_open_files(&mut self, cx: &mut viso::ui::EventCx<'_>, paths: &[std::path::PathBuf]) {
    for path in paths {
        // read it, open a window for it
    }
}
```

在 `.vs` 里，`on open_files(e)` 以 `e.paths` 收到同一批文件。读写文档用 `viso::documents`，它在文档原来的位置上操作：

```rust
fn on_open_files(&mut self, cx: &mut viso::ui::EventCx<'_>, paths: &[std::path::PathBuf]) {
    let path = paths[0].clone();
    cx.spawn(async move {
        let Ok(bytes) = viso::documents::read(&path).await else { return };
        // ……用户编辑……
        let _ = viso::documents::save(&path, bytes).await;
    });
}
```

两者都在应用线程之外执行，保存会原地写入整个文档。Android 上路径是应用缓存里的副本，`save` 会通过出借文档的那个应用把它写回原文档。这要求出借方允许写入，一般「编辑」打开的都允许；只借给你读的文档，保存会失败并说明原因。iOS 上编辑器类型（`role = "editor"`，默认值）的文档从「文件」或 iCloud 云盘原地打开，本次运行期间一直对应用开放；只做查看的应用拿到的是 `Documents/Inbox` 里的副本。Web 上，项目有图标或文档类型时，`viso package web` 会写出 `manifest.webmanifest`，站点就能安装成应用；在 Chrome 或 Edge 里安装后，它就能打开这些文件：每个文件以 `/opened/<n>/<名字>` 的路径送达，第一次保存前浏览器会先征得用户同意。其他平台上路径就是文件本身。Windows 和 Linux 上，应用第二次启动时会把文件转给已经在运行的实例；没有从 MSIX 安装的 Windows 构建，启动时会把自己加到这些扩展名的「打开方式」列表里。

### 图标旁的快捷方式 {#shortcuts-beside-the-icon}

`[[package.shortcuts]]` 列出从安装起就出现在应用图标旁的操作：Linux `.desktop` 项里的操作（以 `--viso-shortcut=<id>` 启动可执行文件），以及 iOS `Info.plist` 里的 `UIApplicationShortcutItems`。其他平台由应用运行时自己设置。见[菜单、托盘与图标](/zh/guide/desktop#shortcuts-beside-the-app-s-icon)。

### 链接的 package 能声明什么 {#what-linked-packages-declare}

应用链接的 package——[扩展](/zh/ecosystem/extensions)里的某个插件，或者应用自己——可以在代码旁边携带平台声明。只要链接它，其余什么都不用做：

```text
some-plugin/
├── android/java/…            Java compiled into the APK
├── android/manifest.xml      joins the Android manifest
├── android/res/…             Android resources linked into the APK
├── android/maven.txt         Android libraries from Maven the APK takes in
├── ios/Info.plist            merges into the iOS Info.plist
├── ios/entitlements.plist    entitlements the iOS app is signed with
├── ios/extensions/<Name>/    an iOS app extension, compiled from Swift
├── macos/Info.plist          merges into the macOS Info.plist
├── macos/entitlements.plist  entitlements the macOS app is signed with
└── web/worker.js             runs in the app's service worker
```

manifest 和 plist 按 key 合并；应用自己的文件最后合并，所以它能补上只有它知道的东西。两个互相冲突的声明是错误，报错会同时点名两个文件，并且在构建开始前就检查。

#### iOS app extension {#ios-app-extensions}

主屏小组件、通知服务、分享面板都是 app extension：应用携带的一个独立小程序，由系统在应用之外运行。package 把它放在 `ios/extensions/<Name>/`：

```text
ios/extensions/VisoWidget/
├── Info.plist            its NSExtension: the extension point, a principal class
├── Widget.swift          its Swift, at any depth
└── entitlements.plist    optional
```

Viso 用 SDK 自带的 `swiftc` 把这些 Swift 编译成 `PlugIns/<Name>.appex`。扩展的 id 是 `<bundle_id>.<Name>`，版本和应用相同。`Info.plist` 里的 `$(PRODUCT_MODULE_NAME)` 会替换成 `Name`；在这里写 `MinimumOSVersion`，可以让这个扩展要求比应用更高的最低 iOS 版本。如果 Swift 没变，构建会复用上次编译的结果。`Name` 必须是合法的 Swift module 名。

应用和它的扩展通过 app group 共享数据。应用或扩展的 entitlements 文件里，只要写了 `com.apple.security.application-groups` 并给一个空 array，就是请 Viso 分配一个：用 `[package.ios] app_group`，没设就用 `group.<bundle_id>`。Viso 用它签名应用和每个扩展，并以 `VisoAppGroup` 写进各自的 Info.plist，运行时从这里读取。在真机上，每个扩展用 `[package.ios] extension_profiles` 里属于它的 provisioning profile 签名，而且每个 profile 都必须允许这个 group。

package 也可以让某个扩展只在应用打开它的某个 feature 时才带上：在它的 `Cargo.toml` 里用 `[package.metadata.viso.extensions]` 写明 feature。没打开这个 feature 的应用不带这个扩展，也不需要为它准备 profile：

```toml
[package.metadata.viso.extensions]
VisoNotificationService = { feature = "images" }
```

#### Android 资源 {#android-resources}

package 的 `android/res/` 按 Android 的惯例存放资源：`values/`、`layout/`、`xml/`、`drawable/` 等。Viso 用 `aapt2` 编译这些资源，和应用自己的资源一起链接进 APK。所有 package 共用一个资源命名空间：后面的 package 重新定义同名资源会覆盖前面的，应用自己的又覆盖所有 package 的。资源名请加前缀（如 `viso_widget_title`）。manifest 片段照常引用它们（`@xml/viso_widget_info`）。要在 Java 里读取，就在 `Cargo.toml` 里写明它们的 `R` 类所在的 Java 包：

```toml
[package.metadata.viso.android]
namespace = "dev.viso.widget"
```

这样 Java 里就能用 `dev.viso.widget.R.layout.viso_widget`。这个 `R` 包含应用的全部资源。

#### Android 库 {#android-libraries}

有些 Android SDK 只以 Maven 库的形式发布，比如 Play Billing 就是一个 AAR。需要它的 package 在 `android/maven.txt` 里写明，每行一个 `group:artifact:version`：

```text
# The Play Billing client.
com.android.billingclient:billing:9.1.0
```

只有链接了这个 package 的应用才会下载。Viso 像 Gradle 那样解析这些库（所有依赖，每个取依赖图里要求的最高版本），从 Google 的 Maven 仓库或 Maven Central 下载到 `~/.viso/android/maven`，并用仓库发布的 SHA-1 校验每个文件。APK 和 bundle 会收入每个库的类、资源、manifest 条目、native 库和 assets。下载过一次之后，离线也能构建。解析或下载失败时，构建以 `ENV_ANDROID_LIBRARY` 停止。

## 签名 {#signing}

```bash
viso package --signing auto        # the default
viso package --signing required    # only with a real identity
viso package --signing off
```

`auto` 用你配置的或它找到的身份签名。找不到时，就按平台允许的程度签——macOS 上 ad hoc，Android 上 debug keystore，iOS 和 Windows 上不签——并警告 `PACKAGE_UNSIGNED`。`required` 则直接以 `PACKAGE_SIGNING` 失败。你点名了但找不到的身份，在 `auto` 下也是错误：Viso 绝不会悄悄换成别的身份签名。

| 平台 | 身份 | `auto` 找不到时 |
|---|---|---|
| macOS | `[package.macos] identity`，否则 keychain 里第一个 `Developer ID Application:`；hardened runtime、带时间戳，然后公证并 staple | ad hoc（只能在本机运行） |
| iOS | `[package.ios] identity`（否则 keychain 里的 Apple Distribution，再其次 Development）加 `provisioning_profile`；每个 app extension 用 `extension_profiles` 里写着它的那个 profile | 不签 |
| Android | `[package.android] keystore` 和 `key_alias`；密码来自环境变量 | debug keystore |
| Windows | `[package.windows] identity`，系统证书库里的证书，用 `signtool` 签 | 不签 |
| Linux、Web | — | — |

::: code-group

```toml [macOS]
[package.macos]
identity = "Developer ID Application: Example (ABCDE12345)"
notary_profile = "example-notary"    # saved with `xcrun notarytool store-credentials`
```

```toml [iOS]
[package.ios]
team_id = "ABCDE12345"
provisioning_profile = "signing/notes.mobileprovision"
extension_profiles = ["signing/notes-widget.mobileprovision"]   # one per app extension
```

```toml [Android]
[package.android]
keystore = "signing/release.jks"
key_alias = "upload"
abis = ["arm64-v8a", "armeabi-v7a"]   # arm64-v8a, armeabi-v7a, x86_64, x86
```

```toml [Windows]
[package.windows]
identity = "Example Ltd"                           # subject name or SHA-1 thumbprint
timestamp_url = "http://timestamp.example.com"
publisher = "CN=Example Ltd, O=Example Ltd, C=US"  # the certificate's exact subject
```

:::

::: danger 警告
secret 永远不写进 `Viso.toml`。密钥留在 keychain 或证书库里。Android keystore 的密码由签名工具自己从 `VISO_ANDROID_KEYSTORE_PASSWORD` 读取（key 的密码不同时还有 `VISO_ANDROID_KEY_PASSWORD`）。macOS 公证也可以从 `VISO_NOTARY_KEY`、`VISO_NOTARY_KEY_ID` 和 `VISO_NOTARY_ISSUER` 读取 App Store Connect API key。日志、`--verbose` 输出和 `artifact.json` 只写身份的名字，从不写 secret。
:::

```bash
export VISO_ANDROID_KEYSTORE_PASSWORD=…   # from your CI's secret store
viso package android --signing required
```

### Windows

可执行文件在构建时就链接进了图标和版本信息。Windows 的版本号是四个最大 65535 的数字，所以 `version` 和 `build` 必须在这个范围内。

有图标时，`viso package` 还会写出 MSIX。签名的 MSIX 需要把 `publisher` 设为签名证书的完整 subject；publisher 与签名不一致的包，Windows 会拒绝安装。未签名的 MSIX 在开发机上这样安装：

```powershell
Add-AppxPackage -AllowUnsigned .\notes-1.0.0-x86_64.msix
```

## 桌面应用的更新 {#updates-for-desktop-apps}

桌面应用可以借 [`viso-updater`](/zh/ecosystem/extensions#network-and-data) 插件，从你托管的更新源自行更新。先生成项目的更新密钥：

```bash
viso updater keygen
```

它会打印一个公钥和一个 secret。公钥写进 `Viso.toml`，构建时内置到应用里：

```toml
[package.update]
feed = "https://example.com/notes/update.json"
public_key = "WMbijmNn6dZQXunA6b/2bG8t1/ljjvDRhHMWIU2XMu4="
```

secret 用来签每个版本。它只打印这一次，所以要存进 CI 的机密存储，绝不放进仓库。把它放进 `VISO_UPDATE_SIGNING_KEY` 后，macOS、Windows、Linux 上的 `viso package` 会在安装包旁写出 `update.json`。这个文件记录包的大小、SHA-256，以及对这两项和版本号的 Ed25519 签名。

- 没有 secret 时照常打包，并警告 `PACKAGE_UPDATE_UNSIGNED`。
- secret 对应的公钥不是项目的公钥时，在构建前就以 `PACKAGE_UPDATE_KEY` 失败。

各平台分别打包后，把它们的条目合并成更新源：

```bash
viso updater feed mac/update.json win/update.json linux/update.json \
    --notes "Faster sync" --out site/notes/update.json
```

每个条目都会用项目的公钥校验。把更新源和安装包放在一起上传。安装包放在别处时，用 `--base-url` 传入那个地址。

只有同时满足以下几点，应用才会安装：

- 版本比自己新；
- 下载到的文件大小和 SHA-256 与条目一致；
- 条目能用构建时内置的公钥验证通过。

macOS 上用磁盘映像里的 `.app` 替换已安装的 bundle。Windows 和 Linux 上用 zip 或 tar.gz 里的文件替换程序所在目录里的文件。MSIX 安装由 Windows 自己更新，手机和 Web 由各自的商店或站点更新。

## 构建前先检查 {#check-before-you-build}

```bash
viso package android --dry-run
```

会打印元数据、选中的签名身份、步骤以及要写出的文件——并且校验它们，所以缺身份、缺文件在这里就会失败，不用等漫长的构建：

```text
warning[PACKAGE_UNSIGNED]: the package is signed with the debug keystore: a store refuses it
 = note: name the release keystore in `[package.android] keystore` and `key_alias`

Package android (shipping)
  id           com.example.myapp
  name         My App
  version      1.0.0 (3)
  orientation  any
  permissions  camera
  signing      signed with the debug keystore
  steps        1. compile for arm64-v8a
               2. split each library's debug symbols into symbols/native-debug-symbols.zip
               3. pack and align my_app-1.0.0.apk
               4. lay out the app bundle my_app-1.0.0.aab
               5. sign both with the debug keystore
  output       dist/android/my_app-1.0.0.apk
               dist/android/my_app-1.0.0.aab
               dist/android/symbols
```

## `artifact.json`

每次构建和打包都会在输出旁边写一份清单：

```json
{"project":"notes","version":"1.0.0","build":42,"target":"macos","profile":"shipping",
 "build_id":"…","toolchain":"rustc 1.99.1 (…)",
 "signing":{"policy":"auto","status":"signed","identity":"Developer ID Application: Example (ABCDE12345)"},
 "artifacts":[{"kind":"app-bundle","path":"Notes.app","size":…,"hash":"sha256:…"},
              {"kind":"dmg","path":"notes-1.0.0-aarch64.dmg","size":…,"hash":"sha256:…"}]}
```

`signing.status` 是 `none`、`ad-hoc`、`debug-keystore` 或 `signed`。把它和你的 release 一起发布，任何人都能核对自己下载的东西。

## 一个发布任务 {#a-release-job}

```bash
set -e
viso test --json
viso package --dry-run --signing required
viso package --signing required    # fails rather than shipping unsigned
```

## 下一步 {#next}

- [所有 `[package]` key](/zh/reference/viso-toml#package)
- [`viso build` 和 `viso package` 的选项](/zh/reference/cli#viso-package)
