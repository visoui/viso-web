# 生态

Viso 的核心只做 UI，其余能力都是选装的包，应用用到什么才带什么。本页讲三个层次的划分、怎样把包加进项目，以及怎样在 `.vs` 里调用插件。

<LinkCards :items="[
  { icon: '🧩', title: '平台插件', details: 'HTTP、安全存储、相机、定位、分享、视频、推送、BLE……', link: '/zh/ecosystem/extensions' },
  { icon: '📈', title: '图表', details: '折线、柱状、K 线、饼图、漏斗、雷达图与 sparkline，支持平移缩放。', link: '/zh/ecosystem/charts' },
  { icon: '⌨️', title: '代码编辑器', details: '多光标、35 种语言高亮、diff、折叠、LSP。', link: '/zh/ecosystem/code-editor' },
  { icon: '🗺️', title: '地图', details: '矢量地图视图、瓦片、GeoTIFF 与 GeoPackage、天气图层、路线。', link: '/zh/ecosystem/map' },
  { icon: '🎮', title: '游戏', details: '游戏运行时、物理、竞速／天气／AI／载具 kit、联网。', link: '/zh/ecosystem/game' }
]" />

## 三个层次 {#three-layers}

| 层次 | 位置 | 放什么 |
|---|---|---|
| **核心** | `viso` crate | 布局、文本、widget、`.vs` 语言、渲染、热重载、打包。只做 UI。 |
| **Extras** | [viso 仓库](https://github.com/visoui/viso/tree/main/extras)的 `extras/`，随框架一起发布 | 大多数应用用不上的大块功能：图表、编辑器、终端、数学公式排版、PDF、Web 视图、地图视图、游戏运行时、XR |
| **平台插件** | 独立的 `viso-ext` 仓库 | 统一跨平台 API 背后的系统服务：网络、存储、相机、定位、通知、传感器…… |

划分规则：窗口里要显示的东西放核心或 extras，在背后和操作系统打交道的做成插件。从不打开相机的应用不链接任何相机代码，不是游戏的应用也不带游戏运行时。

### Extras

| Crate | 路径 | 提供什么 |
|---|---|---|
| `viso-charts` | `extras/charts` | [图表](/zh/ecosystem/charts)：折线、面积、柱状、散点、K 线、OHLC、气泡、饼图、环形图、径向柱状图、漏斗图、雷达图、sparkline |
| `viso-code-editor` | `extras/code-editor` | [代码编辑器](/zh/ecosystem/code-editor)与 diff 视图，带语言服务接口和 LSP 客户端 |
| `viso-editors` | `extras/editors` | 带所见即所得 Markdown 模式的富文本编辑器，渐变、曲线、缓动编辑器，步进音序器和看板 |
| `viso-terminal` | `extras/terminal` | 终端视图：VT100/xterm 子集解析器、带回滚缓冲的屏幕，以及绘制它的 widget |
| `viso-latex` | `extras/math` | 用 OpenType 数学字体排版 LaTeX 公式，可单独显示，也可嵌在 Markdown 文档里 |
| `viso-pdf` | `extras/pdf` | 把 view 导出成文本可选的矢量 PDF；读取 PDF 并在阅读器中显示 |
| `viso-webview` | `extras/webview` | 叠放在节点上的平台自带 Web 视图 |
| `viso-map` | `extras/map` | [矢量地图视图](/zh/ecosystem/map)，可平移、缩放、旋转、倾斜 |
| `viso-game`、`viso-game-view` 等 | `extras/game/*` | [游戏运行时](/zh/ecosystem/game)，以及物理、kit 和服务端 |
| `viso-xr` | `extras/xr` | 基于 GLES 或 Vulkan 后端的 OpenXR 头显：每只眼的画面与深度、在世界中显示 view 的面板、手柄与手势 |
| `viso-woff2` | `extras/woff2` | 把 Web 字体 WOFF2 解压成 TTF/OTF |

#### 编辑器 {#editors}

`viso-editors` 里的每个编辑器都是一个 builder，返回一个 `Copy` 的 handle，用来读写它编辑的内容。指针能编辑的地方都有对应的键盘操作，也都对辅助技术可见。

```rust
use viso_editors::{gradient_editor, markdown_editor};

markdown_editor("# Notes\n\nSome **bold** text.").build(cx);
gradient_editor("Background").build(cx);
```

`rich_text_editor(doc)` 编辑块（标题、列表、引用、代码）和标记（粗体、斜体、链接、颜色）。`markdown_editor(src)` 在 CommonMark 文本上做同样的事，对它支持的子集原样写回。其余还有 `curve_editor`、`ease_editor`、`step_sequencer` 和 `kanban`。

#### 终端 {#terminal}

`terminal()` 绘制一个 `Terminal` 模型，并把用户的输入交给你。配合 `viso-pty` 插件就能运行 shell：

```rust
use viso_terminal::terminal;

let term = terminal()
    .on_input(move |cx, bytes| { /* write `bytes` to the pty */ })
    .build(cx);
// As the program writes: term.feed(cx, &output);
```

只有内容变化的行会重新排版，滚动时直接移动行而不是重画。handle 还能调整大小、在回滚缓冲中滚动、读取标题。

#### 数学公式 {#math}

`viso_latex::math(source)` 把公式画成一个节点。`LatexMath` 负责排版 Markdown 文档里的 `$…$` 和 `$$…$$`：

```rust
use viso::widgets::markdown;
use viso_latex::{LatexMath, math};

math(r"\frac{-b \pm \sqrt{b^2-4ac}}{2a}").display().font_size(20.0).build(cx);
markdown("Euler: $e^{i\\pi} + 1 = 0$.").math(LatexMath::new()).build(cx);
```

它能读 LaTeX 和 amsmath 的数学语法（分式、根式、上下标与上下限、矩阵、`cases`、`aligned`、重音、数学字母表等），按 TeX 的方式排版，自带 New Computer Modern Math 字体。

#### PDF

```rust
use viso_pdf::{Margins, PageSize, Pdf};

let reply = viso_pdf::export(
    Pdf::new(|cx| {
        // Build the document's view, as any other.
    })
    .size(PageSize::A4)
    .margins(Margins::all(48.0))
    .title("Invoice 42"),
);
```

等 view 的文本和图片就绪后，`export` 会返回文件字节。盒子、路径和渐变都是矢量，文本可以选中。`page_break` 和 `keep_together` 控制分页。`viso_pdf::read` 用来打开 PDF 文件，`pdf_view(doc)` 显示它，支持缩放和文本选择。

#### Web 视图 {#web-view}

`web_view(source)` 在 macOS 与 iOS 上是 WKWebView，Android 上是 `android.webkit.WebView`，Windows 上是 WebView2，X11 下的 Linux 上是 WebKitGTK，web 上是 iframe。示例见[原生控件](/zh/guide/native-widgets#平台视图)。没有平台 Web 视图的环境（headless、Wayland、未装 WebView2 运行时的 Windows）里，盒子保持空白，第一个事件是 `WebEvent::Failed`。

#### 字体 {#fonts}

Viso 的文本引擎只读 TTF、OTF 和字体集合。`.woff2` 要先在 `Application::new` 里解压，再加载：

```rust
let sfnt = viso_woff2::decompress(&woff2_bytes).expect("a WOFF2 font");
cx.load_font(sfnt);
```

### 平台插件 {#platform-plugins}

`viso-ext` 里有二十五个以上的插件，每个都用平台自己的 API（URLSession、Camera2、WinRT、D-Bus portal、浏览器……）实现，对外只有一套 Rust 接口。完整列表、平台支持和示例见[插件目录](/zh/ecosystem/extensions)，[插件教程](/zh/tutorials/plugins)则用其中三个一步步做出一个小应用。

## 添加包 {#add-a-package}

框架、extras 和平台插件都已发布到 crates.io：

```toml [Cargo.toml]
[dependencies]
# 由 `viso new` 写入，后端在 `[features]` 里
viso = { version = "0.1.0", default-features = false }
# 一个 extra
viso-charts = "0.1"
# 平台插件
viso-net = { version = "0.1", features = ["json"] }
viso-secure-storage = "0.1"
```

如果想基于插件源码开发，把 [`viso-ext`](https://github.com/visoui/viso-ext) 克隆到应用旁边，用 path 指过去：`viso-net = { path = "../viso-ext/viso-net" }`。如果想基于框架源码开发，用 `viso new my_app --framework ../viso` 创建应用，extras 用 path 指向 `../viso/extras/…`。用 `viso new my_game --template game` 创建的游戏项目已经依赖了 `viso-game-view`。

### 权限 {#permissions}

插件向操作系统要的东西由插件自己声明。manifest 条目、Info.plist 键、entitlement、Java 代码、来自 Maven 的 Android 库和 service worker 脚本都放在插件代码旁边（`android/manifest.xml`、`android/maven.txt`、`ios/Info.plist`、`ios/entitlements.plist`、`web/worker.js` 等），`viso build`、`viso run` 和 `viso package` 会把它们合并进应用，不需要手动复制。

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
| `viso-call` | `microphone`，视频通话再加 `camera` | iOS VoIP 与音频后台模式和推送 entitlement、Android Telecom 权限与服务 |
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
