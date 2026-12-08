# Viso.toml 参考

`Viso.toml` 位于项目根目录，描述整个项目：它的身份、如何构建和打包，以及它的测试、游戏和 Web 页面如何运作。本页列出每个 section 和 key 的类型、默认值和示例。

只有 `[package] name` 是必填的，其余都有默认值。

```toml [Viso.toml]
[package]
name = "my_app"
language = "1.0"

[i18n]
source = "en"
```

## 值如何检查与解析 {#how-values-are-checked-and-resolved}

每个读取项目的命令都会先检查 `Viso.toml`，每个问题都指向对应行：

| 代码 | 问题 |
|---|---|
| `C0004` | 未知的 key——诊断会建议你可能想写的那个 |
| `C0005` | 值的类型不对 |
| `C0006` | 缺少必填的 key（`name` 永远必填；打包时还有打包相关的 key） |
| `C0007` | 值超出范围，或不在允许的取值内 |
| `C0008` | 某个 profile 试图在 `release` 或 `shipping` 中打开 hot reload |
| `C0009` | `[profile.<name>]` 不是 `dev`、`release` 或 `shipping` |

每个 key 独立解析，取第一个设置了它的层：

```text
command-line flags                       flag
VISO_* environment variables             env
[profile.<name>] in Viso.toml            profile
the rest of Viso.toml                    manifest
Viso's defaults                          default
```

环境变量有 `VISO_PROFILE`、`VISO_OPT_LEVEL`、`VISO_SOURCE_MAPS`、`VISO_STRIP` 和 `VISO_SYMBOLS`；无法解析的值是错误（`C0010`）。`viso config show` 列出每个 key 的值和来源层；见 [`viso config`](/zh/reference/cli#viso-config)。

::: info 说明
不在 Viso.toml 里的东西：target 永远不是配置——它总是命令的参数。你默认的模拟器放在本机的 `.viso/local.toml` 里，签名密码等 secret 来自环境变量。
:::

## `[package]`

项目的身份。

| Key | 类型 | 默认值 | 含义 |
|---|---|---|---|
| `name` | string | **必填** | 项目名；所有产物都以它命名 |
| `language` | string | — | `.vs` 源码使用的 Viso 语言版本；`viso new` 写入 `"1.0"` |
| `version` | string | — | 版本号，如 `1.0.0`：一到三个数字，可带 `-pre` 和 `+build`。打包时必填 |
| `build` | integer | `1` | 构建号，同一版本每次上传都递增：iOS 的 `CFBundleVersion`、Android 的 `versionCode`；1 到 2100000000 |
| `bundle_id` | string | — | 反向域名标识符，如 `com.example.notes`。为 macOS、iOS 和 Android 打包时必填 |
| `display_name` | string | `name` | 应用图标下显示的名字；最多 30 个字符 |
| `orientation` | string | `"any"` | `any`、`portrait` 或 `landscape`，用于移动端 |
| `capabilities` | array of strings | `[]` | 授予 package 的 capability，编译期检查、运行时授予：`storage.persist`、`network.http`、`clipboard.write`…… |

```toml
[package]
name = "notes"
language = "1.0"
display_name = "Notes"
bundle_id = "com.example.notes"
version = "1.0.0"
build = 42
orientation = "portrait"
capabilities = ["storage.persist"]
```

代码需要但 package 没被授予的 capability 是编译错误——比如 `@persist` state 需要 `storage.persist`。见[持久化](/zh/guide/persistence)。

### `[package.icons]`

| Key | 类型 | 默认值 | 含义 |
|---|---|---|---|
| `source` | string | — | 至少 1024 px 的正方形 PNG，相对项目根目录；所有尺寸的图标都由它渲染。没有时，包显示系统默认图标（警告） |

`[package.icons.<platform>]` 给某个平台单独指定图标，key 同样是 `source`。平台有 `macos`、`windows`、`linux`、`ios`、`android`；没有单独设置的平台用 `[package.icons] source`。

```toml
[package.icons]
source = "assets/icon.png"           # 下面没列出的平台都用这张

[package.icons.android]
source = "assets/icon_android.png"

[package.icons.ios]
source = "assets/icon_ios.png"       # 不透明：iOS 不显示透明
```

### `[package.permissions]`

应用申请的每项权限，以及系统询问时显示的理由。理由不能为空。

| Key | 平台效果 |
|---|---|
| `camera`、`microphone`、`location`、`photos`、`contacts`、`bluetooth`、`notifications` | Apple 平台上的 Info.plist 用途说明和 entitlement，Android 上的 `<uses-permission>`，MSIX capability |
| `biometrics` | iOS 上的 `NSFaceIDUsageDescription`，Android 上的 `USE_BIOMETRIC` |
| `calendars` | Apple 平台上的 `NSCalendarsFullAccessUsageDescription`、旧版的 `NSCalendarsUsageDescription` 和日历 entitlement，Android 上的 `READ_CALENDAR` 和 `WRITE_CALENDAR`，MSIX 里的 `appointments` |
| `reminders` | Apple 平台上的 `NSRemindersFullAccessUsageDescription` 和 `NSRemindersUsageDescription`；其他平台不需要 |
| `network` | Android 上的 `INTERNET` 和 `ACCESS_NETWORK_STATE`，MSIX 里的 `internetClient`；release 构建只有声明了它才能联网 |

```toml
[package.permissions]
camera = "Scans receipts into notes"
network = "Syncs notes with your account"
```

### `[package.links]`

打开应用的 URL；见[打包](/zh/guide/packaging#links-that-open-the-app)。

| Key | 类型 | 默认值 | 含义 |
|---|---|---|---|
| `schemes` | array of strings | `[]` | 自定义 scheme，小写，不带 `://`，2 到 39 个字符，不能是系统已有的（`http`、`https`、`file`、`mailto`……） |
| `hosts` | array of strings | `[]` | 小写 DNS 名，其 `https` 链接在 iOS 和 Android 上打开应用；`*.` 表示所有子域名 |

```toml
[package.links]
schemes = ["notes"]
hosts = ["notes.example.com"]
```

### `[[package.documents]]`

打开应用的一种文件，每种一个表；见[打包](/zh/guide/packaging#files-that-open-the-app)。

| Key | 类型 | 默认值 | 含义 |
|---|---|---|---|
| `name` | string | 必填 | 系统对这类文件的称呼，1 到 60 个字符 |
| `extensions` | array of strings | 必填 | 小写，不带点：字母、数字、`-`、`_`、`+`；每个扩展名只能属于一个类型 |
| `mime` | array of strings | `[]` | 小写 MIME 类型，如 `text/markdown`；常见扩展名的已经内置 |
| `role` | string | `"editor"` | `editor` 能打开也能保存；`viewer` 只显示 |
| `owned` | bool | `false` | 这是应用自己的文件类型，由它向系统声明 |

```toml
[[package.documents]]
name = "Notes Document"
extensions = ["note"]
owned = true
```

### `[[package.shortcuts]]` {#package-shortcuts}

应用首次运行前就出现在图标旁的快捷方式，每个一个表，会成为 Linux 桌面项的操作和 iOS 的静态快捷操作。见[菜单、托盘与图标](/zh/guide/desktop#shortcuts-beside-the-app-s-icon)。

| Key | 类型 | 默认值 | 含义 |
|---|---|---|---|
| `id` | string | 必填 | `on_app_shortcut` 收到的值：ASCII 字母、数字和 `-`，最多 64 个字符；不能重复 |
| `title` | string | 必填 | 1 到 40 个字符 |
| `subtitle` | string | 无 | 最多 80 个字符，在 iOS 上显示在标题下方 |

```toml
[[package.shortcuts]]
id = "new-note"
title = "New Note"
```

### `[package.update]` {#package-update}

桌面应用检查更新的更新源，以及所装内容必须使用的签名密钥。两个 key 要么都写，要么都不写。见[桌面应用的更新](/zh/guide/packaging#updates-for-desktop-apps)。

| Key | 类型 | 默认值 | 含义 |
|---|---|---|---|
| `feed` | string | — | 更新源的 URL：`https`；`http` 只能指向 `localhost`、`127.0.0.1` 或 `[::1]` |
| `public_key` | string | — | `viso updater keygen` 打印的 Ed25519 公钥，Base64 |

```toml
[package.update]
feed = "https://example.com/notes/update.json"
public_key = "WMbijmNn6dZQXunA6b/2bG8t1/ljjvDRhHMWIU2XMu4="
```

### `[package.macos]`

| Key | 类型 | 默认值 | 含义 |
|---|---|---|---|
| `identity` | string | keychain 里第一个 `Developer ID Application:` | 签名身份，按 keychain 里的名字 |
| `notary_profile` | string | — | `xcrun notarytool store-credentials` 保存的 keychain profile，用于公证 |
| `provisioning_profile` | string | — | 要嵌入的 Developer ID provisioning profile，相对项目根目录；只有 profile 才允许的 entitlement（如推送）需要它 |

### `[package.ios]`

| Key | 类型 | 默认值 | 含义 |
|---|---|---|---|
| `team_id` | string | — | Apple Developer 团队：10 个大写字母和数字 |
| `identity` | string | keychain 里的 Apple Distribution，再其次 Development | 签名身份 |
| `provisioning_profile` | string | — | 要嵌入并用于签名的 provisioning profile，相对项目根目录 |
| `extension_profiles` | string 数组 | — | 应用各个扩展的 provisioning profile，相对项目根目录；每个 profile 签它所写 id（`<bundle_id>.<Name>`）的那个扩展 |
| `app_group` | string | `group.<bundle_id>` | package 需要 app group 时，应用和扩展共用的那个 group：`group.` 加反向域名 |

### `[package.android]`

| Key | 类型 | 默认值 | 含义 |
|---|---|---|---|
| `keystore` | string | debug keystore | release keystore，相对项目根目录 |
| `key_alias` | string | — | 其中的 key；有 `keystore` 时必填 |
| `abis` | array of strings | `["arm64-v8a"]` | 包携带的 ABI：`arm64-v8a`、`armeabi-v7a`、`x86_64`、`x86` |

keystore 的密码永远不写在这里：它们从 `VISO_ANDROID_KEYSTORE_PASSWORD` 和 `VISO_ANDROID_KEY_PASSWORD` 读取。

### `[package.windows]`

| Key | 类型 | 默认值 | 含义 |
|---|---|---|---|
| `identity` | string | — | 系统证书库里的签名证书：subject 名或 SHA-1 thumbprint |
| `timestamp_url` | string | — | `http://` 或 `https://` 的 RFC 3161 时间戳服务器 |
| `publisher` | string | `CN=<display_name>` | MSIX 声明的 publisher：证书的完整 subject，如 `CN=Example Ltd, O=Example Ltd, C=US`；给 MSIX 签名时必填 |

```toml
[package.windows]
identity = "Example Ltd"
timestamp_url = "http://timestamp.example.com"
publisher = "CN=Example Ltd, O=Example Ltd, C=US"
```

## `[profile.<name>]`

某个 profile 如何构建。`<name>` 是 `dev`、`release` 或 `shipping`——没有别的。

| Key | 类型 | `dev` | `release` | `shipping` | 含义 |
|---|---|---|---|---|---|
| `opt_level` | integer or string | `0` | `3` | `"s"` | `0`、`1`、`2`、`3`、`"s"`（或 `"size"`） |
| `source_maps` | bool | `true` | `false` | `false` | 保留调试信息 |
| `strip` | bool | `false` | `false` | `true` | 去掉符号 |
| `symbols` | bool | `false` | `true` | `true` | `viso package` 把程序的调试符号保留在安装包旁边的 `symbols/` 里；见[调试符号](/zh/guide/packaging#debug-symbols) |

```toml
[profile.release]
source_maps = true

[profile.shipping]
opt_level = 3
```

构建是否带 dev runtime 和 hot reload 由 profile 决定——`dev` 带，`release` 和 `shipping` 不带——没有任何 key 能改变它：在 `release` 或 `shipping` 下写 `hot_reload = true` 是错误。

### `[profile.<name>.web]`

该 profile 的 Web 构建如何优化。见 [Web](/zh/guide/web#how-each-profile-builds-for-the-web)。

| Key | 类型 | `dev` | `release` | `shipping` | 含义 |
|---|---|---|---|---|---|
| `optimize` | string | `"none"` | `"speed"` | `"size"` | `none`、`speed` 或 `size`，经由 `wasm-opt` |
| `strip` | bool | 跟随 profile 的 `strip` | ← | ← | 去掉 name 和 producers section |
| `source_maps` | bool | 跟随 profile 的 `source_maps` | ← | ← | 为浏览器调试器保留调试信息 |
| `brotli` | bool | `false` | `false` | `true` | 每个文件旁边放一份 `.br` |
| `gzip` | bool | `false` | `false` | `true` | 每个文件旁边放一份 `.gz` |
| `split` | string | `"auto"` | `"auto"` | `"auto"` | `auto`、`on` 或 `off`：把模块拆成启动部分和懒加载部分；`auto` 只拆不带调试信息的 shipping 构建 |
| `threads` | string | `"auto"` | `"auto"` | `"auto"` | `auto`、`on` 或 `off`：共享内存的多线程模块；`auto` 即关闭 |
| `fonts` | string | `"full"` | `"subset"` | `"subset"` | `full` 整份嵌入打包的字体；`subset` 只嵌入启动子集，需要某个字形时再下载完整文件 |
| `font_prefetch` | bool | `true` | `true` | `true` | 首帧之后立即下载完整字体文件 |

```toml
[profile.shipping.web]
optimize = "size"
brotli = true
split = "auto"
```

## `[web]`

| Key | 类型 | 默认值 | 含义 |
|---|---|---|---|
| `default_target` | string | — | `web-gpu`、`web-dom` 或 `web-hybrid`：`viso serve` 不带 target 时服务哪个。不影响 `run`、`build`、`package` 或 `check` |

### `[web.serve]`

| Key | 类型 | 默认值 | 含义 |
|---|---|---|---|
| `port` | integer | `8000` | dev server 的端口，1 到 65535；被占用时使用下一个空闲端口 |
| `open` | bool | `false` | 启动时在浏览器里打开页面 |

```toml
[web]
default_target = "web-gpu"

[web.serve]
port = 9000
open = true
```

## `[target.android]`

| Key | 类型 | 默认值 | 含义 |
|---|---|---|---|
| `min_sdk` | integer | — | 最低 Android API level |
| `gpu` | string | `"auto"` | `auto`（设备能打开 Vulkan 就用 Vulkan，否则 OpenGL ES 3；两者都编译进去）、`vulkan` 或 `gles`（只编译那一个） |

```toml
[target.android]
min_sdk = 26
gpu = "auto"
```

`auto` 时，可以用启动变量 `VISO_GPU=vulkan|gles` 强制其中一个：`viso run android --env VISO_GPU=gles`。

## `[target.ios]`

| Key | 类型 | 默认值 | 含义 |
|---|---|---|---|
| `minimum_os` | string | — | 最低 iOS 版本，如 `"17.0"`：一到三个数字 |

## `[target.<name>]` — device target {#target-name-device-targets}

其他所有 `[target.<name>]` 都声明一个 **device target**：你命名的一块嵌入式板卡，用 `viso build <name>` 构建到 `dist/<name>/`，用 `viso run <name>` 运行。

```toml
[target.panel]
profile = "embedded-gpu"
triple  = "aarch64-unknown-linux-gnu"
display = { width = 1024, height = 600, format = "xrgb8888", rotation = 90 }
budget  = { heap = "48MiB", glyph_atlas = "4MiB", images = "16MiB" }
fonts   = { charset = ["latin", "gb2312"], bake = [14, 18, 24] }
locales = ["zh-Hans", "en"]
workers = 1
deploy  = "root@192.168.1.20"
```

| Key | 类型 | 默认值 | 含义 |
|---|---|---|---|
| `profile` | string | **必填** | footprint profile：`desktop`、`mobile`、`web`、`embedded-gpu`（Linux，GLES 3 或 Vulkan，DRM/KMS 显示）或 `embedded-cpu`（Linux，软件光栅，DRM/KMS 显示） |
| `triple` | string | 本机的 | Rust target triple；embedded profile 必须是 Linux triple |
| `gpu` | string | `"gles"` | `gles` 或 `vulkan`，仅用于 `embedded-gpu` |
| `display` | table | 面板的首选模式 | `width` 和 `height`，像素（1–16384，须同时写），`format`（`xrgb8888`、`rgb565`、`argb8888`），`rotation`（`0`、`90`、`180`、`270`，顺时针） |
| `budget` | table | profile 的 | 字节预算：`heap`、`gpu`、`faces`、`shaping`、`glyph_atlas`、`images`，每项是 `"48MiB"` 这样的大小或字节数 |
| `workers` | integer | profile 的 | 主线程之外的线程数，0 到 256 |
| `fonts` | table | — | 仅 embedded profile：`charset`（`ascii`、`latin`、`greek`、`cyrillic`、`gb2312`、`U+XXXX`、`U+XXXX-YYYY`）——动态文字可能出现的字符，字体按它取子集；`bake`（字号 1–1024 px/em）——构建期光栅化的字形；`rasterizer`（bool，默认 `true`）——`false` 时不链接字形光栅器，须同时写 `bake` |
| `locales` | array of strings | 消息目录的 locale | 仅 embedded profile：板卡文字使用的 BCP 47 locale |
| `deploy` | string | — | `user@host[:port]`：`viso run <name>` 经 SSH 部署的板卡；后面跟端口时 IPv6 地址要加方括号 |
| `images` | table | `[images]` | 与 [`[images]`](#images) 相同的 key，为这块板卡覆盖它们 |

名字以小写字母开头，之后是小写字母、数字、`-` 和 `_`，最多 64 个字符，且不能是内建 target（`ios`、`headless`、`web-gpu`……）或其他 `dist/` 目录名（`macos`、`windows`、`linux`、`web`）。

`viso run <name> --emulate` 在 Mac 的窗口里运行 `embedded-cpu` target，使用它的面板尺寸、预算和 worker 数。

## `[i18n]`

| Key | 类型 | 默认值 | 含义 |
|---|---|---|---|
| `source` | string | `"en"` | 源 BCP 47 locale，其目录 `i18n/<source>.toml` 声明全部消息 |

见[本地化](/zh/guide/i18n)。

## `[images]`

release 构建（`release` 或 `shipping`；`dev` 从不转换）如何把 `assets/` 下的图片转换成 target 采样的纹理格式。Web 和 headless 构建不转换。

| Key | 类型 | 默认值 | 含义 |
|---|---|---|---|
| `convert` | bool | `true` | `false` 时原样发布文件，在设备上解码 |
| `quality` | string | `"high"` | `lossless`、`high`、`balanced` 或 `compact`：构建可以用多少画质换体积 |
| `svg` | string | `"vector"` | `vector` 发布路径；`raster` 在构建期光栅化 SVG，设备上不链接 SVG 解析器；两者的 `tint` 着色相同 |
| `svg_scale` | number | `2`（板卡上 `1`） | 光栅化 SVG 每个文档单位的像素数 |
| `fit` | bool | `true` | 在有显示尺寸的板卡上，把超出显示所需的大图预先缩小 |

```toml
[images]
quality = "balanced"
svg = "raster"
```

见[资源](/zh/guide/assets)。

## `[test.surface]`

headless 运行中每个窗口的 surface——用于 `viso test`、`viso snapshot` 以及 headless 的 `inspect`/`profile`。

| Key | 类型 | 默认值 | 含义 |
|---|---|---|---|
| `width` | integer | `1280` | 逻辑像素，1 到 16384 |
| `height` | integer | `720` | 逻辑像素，1 到 16384 |
| `scale` | number | `1` | 每个逻辑像素的设备像素数，大于 0、至多 8 |

```toml
[test.surface]
width = 390
height = 844
scale = 3
```

UI scenario 的 `surface` 头部会覆盖它。见[测试](/zh/guide/testing)。

## `[simulation]`

游戏模拟。见[游戏](/zh/guide/game)。

| Key | 类型 | 默认值 | 含义 |
|---|---|---|---|
| `tick_rate` | integer | `60` | 每秒的 fixed tick 数，1 到 1000 |
| `determinism` | string | `"same_binary"` | `same_binary`：同一构建在同一 target 上逐 tick 重放一致；`cross_platform`：所有 Tier-1 target 产生相同的快照哈希 |
| `physics` | string | 由宿主决定 | 物理引擎：`arcade`，或插件提供的，如 `rigid`、`planar` |
| `collision_delivery` | string | `"event_major"` | `event_major`：每个接触先交给所有 listener 再处理下一个；`listener_major`：所有接触先交给一个 listener 再处理下一个 |
| `max_contacts` | integer | `1024` | 一个 tick 最多交给碰撞 listener 的接触数，1 到 1048576 |
| `net` | string | — | `rollback` 或 `server`；单机游戏不写 |

```toml
[simulation]
tick_rate = 60
physics = "planar"
```

## `[world]`

游戏世界的布局和流式加载预算。不写的 key 取游戏运行时的默认值。

| Key | 类型 | 含义 |
|---|---|---|
| `cell_size` | number | 实体分组所用地面网格的边长，单位米（大于 0，至多 100000）；不写时为单个区域 |
| `reduced_every` | integer | 降频区域的行每隔这么多 tick 查询一次，1 到 65535（默认 `4`） |
| `stream_lead` | integer | 从决定加载一个网格到把它拼接进来的 tick 数，1 到 600 |
| `resident_cells` | integer | 同时驻留的网格数上限，1 到 65535 |
| `prefetch_radius` | integer | 焦点周围提前解码网格的范围，整数米，0 到 100000 |
| `decode_threads` | integer | 解码网格的线程数，0 到 64 |
| `pool_bytes` | size | 保留以供复用的空闲页 |
| `dormant_bytes` | size | 以页形式保留的休眠网格 |
| `gpu_bytes` | size | 一个视口在 GPU 上保持驻留的量 |
| `upload_bytes_per_frame` | size | 一个视口每帧上传的量 |

size 是带 `B`、`KiB`、`MiB` 或 `GiB` 单位的字符串（`"64MiB"`），或字节数。`viso game bake` 用 `cell_size` 把场景烘焙成关卡。

## `[packs.<name>]`

与源码分开获取的资源归档——比如 CC0 模型——由 `viso game fetch` 解压到 `assets/packs/<name>/`。名字由小写字母、数字、`-` 和 `_` 组成。

| Key | 类型 | 默认值 | 含义 |
|---|---|---|---|
| `url` | string | **必填** | zip 的下载地址：`https://`，或磁盘镜像的 `file://` |
| `sha256` | string | **必填** | 归档的摘要，64 位十六进制；不匹配的下载会被拒绝 |
| `strip` | string | — | 只保留归档里这个目录，并去掉其前缀（`"Models/GLB format"`） |

```toml
[packs.blocks]
url = "https://example.com/blocks.zip"
sha256 = "0f1e2d3c4b5a69788796a5b4c3d2e1f00f1e2d3c4b5a69788796a5b4c3d2e1f0"
strip = "Models/GLB format"
```

## `[export.html]`

| Key | 类型 | 默认值 | 含义 |
|---|---|---|---|
| `out_dir` | string | `"dist-html"` | `viso export html` 的输出目录，相对项目根目录且在项目内 |

## `[export.solid]`

| Key | 类型 | 默认值 | 含义 |
|---|---|---|---|
| `out_dir` | string | `"web-solid"` | `viso export solid` 的输出目录，相对项目根目录且在项目内 |
| `package_manager` | string | `"npm"` | 打印的后续步骤所用的包管理器：`npm`、`pnpm`、`yarn` 或 `bun` |

见[导出](/zh/guide/export)。

## `[workspace]`

| Key | 类型 | 默认值 | 含义 |
|---|---|---|---|
| `members` | array of strings | `[]` | 成员项目目录，相对本根目录 |

## 完整示例 {#a-complete-example}

```toml [Viso.toml]
[package]
name = "notes"
language = "1.0"
display_name = "Notes"
bundle_id = "com.example.notes"
version = "1.0.0"
build = 42
capabilities = ["storage.persist", "network.http"]

[package.icons]
source = "assets/icon.png"

[package.permissions]
camera = "Scans receipts into notes"
network = "Syncs notes with your account"

[package.links]
schemes = ["notes"]

[[package.documents]]
name = "Notes Document"
extensions = ["note"]
owned = true

[package.android]
keystore = "signing/release.jks"
key_alias = "upload"

[i18n]
source = "en"

[profile.release]
source_maps = true

[profile.shipping.web]
optimize = "size"

[web]
default_target = "web-gpu"

[web.serve]
port = 9000

[test.surface]
width = 390
height = 844
scale = 3

[export.html]
out_dir = "dist-html"
```
