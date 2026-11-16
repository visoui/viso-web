# 生态

Viso 的核心只做 UI，其余能力都是选装的包，应用用到什么才带什么。本页讲三个层次的划分、怎样把包加进项目，以及怎样在 `.vs` 里调用插件。

<LinkCards :items="[
  { icon: '🧩', title: '平台插件', details: 'HTTP、安全存储、相机、定位、分享、Web 视图、推送、BLE……', link: '/zh/ecosystem/extensions' },
  { icon: '📈', title: '图表', details: '折线、面积、柱状、散点图与 sparkline。', link: '/zh/ecosystem/charts' },
  { icon: '⌨️', title: '代码编辑器', details: '多光标、高亮、折叠、查找替换、LSP。', link: '/zh/ecosystem/code-editor' },
  { icon: '🗺️', title: '地图', details: '矢量地图视图、瓦片、离线搜索、路线与导航。', link: '/zh/ecosystem/map' },
  { icon: '🎮', title: '游戏', details: '游戏运行时、刚体物理、竞速与天气 kit、联网。', link: '/zh/ecosystem/game' }
]" />

## 三个层次 {#three-layers}

| 层次 | 位置 | 放什么 |
|---|---|---|
| **核心** | `viso` crate | 布局、文本、widget、`.vs` 语言、渲染、热重载、打包。只做 UI。 |
| **Extras** | [viso 仓库](https://github.com/visoui/viso/tree/main/extras)的 `extras/` | 大多数应用用不上的大块 UI：图表、代码编辑器、地图视图、游戏运行时、WOFF2 解码 |
| **平台插件** | 独立的 `viso-ext` 仓库 | 统一跨平台 API 背后的系统服务：网络、存储、相机、定位、通知、传感器…… |

划分规则：要画东西的放核心或 extras，要和操作系统打交道的做成插件。从不打开相机的应用不链接任何相机代码，不是游戏的应用也不带游戏运行时。

### Extras

| Crate | 路径 | 提供什么 |
|---|---|---|
| `viso-charts` | `extras/charts` | [图表](/zh/ecosystem/charts)：折线、面积、柱状、散点、sparkline |
| `viso-code-editor` | `extras/code-editor` | [代码编辑器](/zh/ecosystem/code-editor)，带语言服务接口和 LSP 客户端 |
| `viso-map` | `extras/map` | [矢量地图视图](/zh/ecosystem/map)，可平移、缩放、旋转、倾斜 |
| `viso-game`、`viso-game-view` 等 | `extras/game/*` | [游戏运行时](/zh/ecosystem/game)，以及物理、kit 和服务端 |
| `viso-woff2` | `extras/woff2` | 把 Web 字体 WOFF2 解压成 TTF/OTF |

Viso 的文本引擎只读 TTF、OTF 和字体集合。`.woff2` 要先在 `Application::new` 里解压，再加载：

```rust
let sfnt = viso_woff2::decompress(&woff2_bytes).expect("a WOFF2 font");
cx.load_font(sfnt);
```

### 平台插件 {#platform-plugins}

`viso-ext` 里有二十多个插件，每个都用平台自己的 API（URLSession、Camera2、WinRT、D-Bus portal、浏览器……）实现，对外只有一套 Rust 接口。完整列表、平台支持和示例见[插件目录](/zh/ecosystem/extensions)。

## 添加包 {#add-a-package}

Viso 还没有发布到 crates.io，包都来自本地 checkout。建议放在同一个目录下：

```text
code/
├── viso/        框架，extras/ 在里面
├── viso-ext/    平台插件
└── my_app/      你的应用（viso new my_app --framework ../viso）
```

然后加上 path 依赖：

```toml [Cargo.toml]
[dependencies]
viso = { path = "../viso/crates/viso" }
# 一个 extra
viso-charts = { path = "../viso/extras/charts" }
# 平台插件
viso-net = { path = "../viso-ext/viso-net", features = ["json"] }
viso-secure-storage = { path = "../viso-ext/viso-secure-storage" }
```

用 `viso new my_game --template game` 创建的游戏项目已经依赖了 `viso-game-view`。

### 权限 {#permissions}

插件向操作系统要的东西由插件自己声明。manifest 条目、Info.plist 键、entitlement、Java 代码和 service worker 脚本都放在插件代码旁边（`android/manifest.xml`、`ios/Info.plist`、`ios/entitlements.plist`、`web/worker.js` 等），`viso build`、`viso run` 和 `viso package` 会把它们合并进应用，不需要手动复制。

应用只需提供用户能看到的那部分，也就是申请权限的理由，写在 `Viso.toml` 的 `[package.permissions]` 下：

```toml [Viso.toml]
[package]
name = "notes"
bundle_id = "com.example.notes"
version = "1.0.0"

[package.permissions]
camera = "Scans receipts into notes"
location = "Tags a note with where you wrote it"
```

| 插件 | 需要写的权限 | 插件自己带的声明 |
|---|---|---|
| `viso-camera` | `camera` | |
| `viso-audio`（录音） | `microphone` | |
| `viso-geolocator` | `location` | |
| `viso-network`（Wi-Fi 名称） | `location` | Android 的 Wi-Fi 与网络状态权限 |
| `viso-ble` | `bluetooth` | Android 的扫描、连接及旧版权限 |
| `viso-local-notification` | `notifications` | |
| `viso-auth` | `biometrics`（Face ID 的理由） | Android `USE_BIOMETRIC` |
| `viso-net` | `network`（Android release 构建） | |
| `viso-push` | `notifications`，用来显示推送 | APNs entitlement、后台模式、FCM receiver、Web worker |
| `viso-background` | | iOS 后台模式、Android job service、Web worker；任务 id 列在应用自己的 `ios/Info.plist` 里 |
| `viso-file-picker`、`viso-share` | 不需要 | 系统选择器和分享面板运行在应用之外 |

这些片段怎样合并、每项权限在各平台上会变成什么，见[打包指南](/zh/guide/packaging)。

### Capability {#capabilities}

Capability 和系统权限不是一回事，它是包授予自己 `.vs` 代码的能力。用到网络的 native 函数声明需要 `network.http`，再由包授予：

```toml [Viso.toml]
[package]
name = "osm-map"
capabilities = ["network.http", "clipboard.write"]
```

详见 [Rust 集成 → Capability](/zh/guide/rust-integration#capability)。

## 在 `.vs` 中使用插件 {#use-a-plugin-from-vs}

插件是 Rust 库，不会直接往 `.vs` 里加函数。应用把需要的功能包成一个小的 [native library](/zh/guide/rust-integration#native-library)，签名完全按 view 的需要来定。下面把分享面板做成 `.vs` 里的一个 action：

```rust [src/lib.rs]
use viso::native::{NativeLibrary, native};
use viso_share::ShareSheet;

/// What the app's views import from `app`.
pub static NATIVES: &[&NativeLibrary] = &[&APP];

static APP: NativeLibrary = NativeLibrary {
    path: "app",
    version: 1,
    functions: &[
        // The system's share sheet, with a link.
        native!(action "share_link" |_cx, url: String| -> () {
            let _ = ShareSheet::new().set_title("Share").add_url(url).share();
            Ok(())
        }),
    ],
    types: &[],
    traits: &[],
    derives: &[],
    widgets: &[],
    session: None,
};
```

```toml [Cargo.toml]
[package.metadata.viso.natives]
schema = "natives.json"
library = "NATIVES"
```

```vs [src/app.vs]
import app::{share_link}

export component Article {
    input url: String

    view {
        Button("Share") {
            on click { share_link(url) }
        }
    }
}
```

需要等待的操作写成 `native!(task ..)`，在 `.vs` 里 `await`。存储、HTTP、定位的例子见[插件目录](/zh/ecosystem/extensions)。`natives.json` 用 [Rust 集成](/zh/guide/rust-integration#native-library)里的测试保持同步。

## 插件的共同约定 {#plugin-conventions}

所有插件都遵循几条共同约定：

- **`Reply`**：所有异步调用都返回一个一次性 future，不需要 async runtime。可以在 native task 或 `ev.spawn_then(..)` 里 await，也可以用 `try_take()` 轮询。drop 掉就取消请求。
- **`ServiceError`**：各插件的失败形式都一样：`Cancelled`、`Denied`、`Disabled`、`TimedOut`、`Unsupported`、`Failed(reason)`。没有该服务的平台返回 `Unsupported`，不会编译失败。
- **Mock**：大多数插件提供 `::mock(..)`，按脚本应答，权限流程和错误分支都能在 headless 环境下测试。
- **线程**：系统在自己的线程上应答，`watch_*` 的回调在后台线程上运行。从 UI 线程调用不会阻塞 UI。
