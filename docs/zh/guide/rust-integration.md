# Rust 集成

每个 Viso 应用都是一个 Rust crate。Rust 掌管入口、窗口以及与外部世界打交道的部分；`.vs` 掌管 view。本页介绍 `Application` trait、把 Viso 代码带进 Rust 的三个宏、Rust builder API，以及 native library：`.vs` 代码可以调用的 Rust 函数、类型与 capability。

## 应用

应用是一个实现了 `Application` 的类型，由 `viso::run` 运行。下面是 `viso new` 生成的内容：

::: code-group

```rust [src/main.rs]
mod app;

use app::App;

fn main() {
    viso::run::<App>();
}
```

```rust [src/app.rs]
use viso::prelude::*;

/// The app, whose view is `app.vs`.
pub struct App;

impl Application for App {
    fn new(cx: &mut AppCx) -> Self {
        // Text renders with the faces in `assets/fonts/`, the same on every
        // platform and in headless snapshots; while it holds none, in the
        // platform's fonts.
        cx.use_packaged_fonts(viso::packaged_fonts!());
        App
    }

    fn build(&mut self, cx: &mut BuildCx<'_>) {
        viso::view!("app.vs")(cx);
    }
}
```

:::

`new` 在启动时运行一次，此时还没有窗口；`build` 构建窗口内容。其他方法都有缺省实现，需要时再写：

| 方法 | 调用时机 |
|---|---|
| `new(cx: &mut AppCx) -> Self` | 启动时一次 |
| `build(&mut self, cx: &mut BuildCx)` | 构建窗口内容 |
| `window_config(&self) -> WindowConfig` | 启动窗口的标题、尺寸等 |
| `on_open_url(&mut self, cx: &mut EventCx, url: &str)` | 每个打开应用的链接（见 [导航](/zh/guide/navigation)） |
| `on_open_files(&mut self, cx: &mut EventCx, paths: &[PathBuf])` | 每次被要求打开应用[文档类型](/zh/guide/packaging#files-that-open-the-app)的文件 |
| `on_lifecycle(&mut self, cx: &mut EventCx, event: Lifecycle)` | `Suspended`、`Resumed` 与 `LowMemory` |
| `menu(&self)`、`on_menu_command(&mut self, cx: &mut EventCx, command)` | 应用菜单栏（见 [菜单、托盘与图标](/zh/guide/desktop)） |
| `on_tray(&mut self, cx: &mut EventCx, event: TrayEvent)` | 托盘图标被点击 |
| `on_app_shortcut(&mut self, cx: &mut EventCx, id: &str)` | 用户选中了[应用图标旁的快捷方式](/zh/guide/desktop#shortcuts-beside-the-app-s-icon)之一 |
| `memory_budget()`、`image_loader()` | 调整内存与图片加载 |

```rust
fn window_config(&self) -> WindowConfig {
    WindowConfig {
        title: "Moonmint".to_owned(),
        size: (960.0, 600.0),
        ..WindowConfig::default()
    }
}
```

| `WindowConfig` 字段 | 默认值 | 含义 |
|---|---|---|
| `title` | `"Viso"` | 窗口标题 |
| `size` | `(800.0, 600.0)` | 初始尺寸，单位为点 |
| `chrome` | `WindowChrome::SelfDrawn` | `SelfDrawn`：内容铺满窗口直到顶边，窗口按钮由框架绘制（macOS 上是浮在上面的系统按钮）；`Native`：系统标题栏 |
| `caption` | `true` | 自绘 chrome 时，绘制一条标题居中的标题栏；应用自己画标题栏时设为 `false` |
| `edge_to_edge` | `false` | 在手机或浏览器标签页里，`true` 让内容铺满整个屏幕，延伸到状态栏、刘海和 Home 指示条下面；需要避开的部分由你按 `env.safe_area` 和 `env.keyboard_inset` 留出。`false` 让所有内容都避开它们。桌面上不起作用 |
| `persist` | `Some("main")` | 跨启动保存窗口尺寸、位置和最大化状态时使用的名字；`None` 表示不保存 |
| `material` | `WindowMaterial::None` | 应用未绘制的地方，系统在窗口背后显示什么；之后可以从 view 切换（见 [样式](/zh/guide/styling#窗口背后)） |

`AppCx` 是启动上下文，负责加载字体：`use_packaged_fonts(viso::packaged_fonts!())` 内嵌 `assets/fonts/` 中的字体（文件夹为空时，文本使用平台字体），`load_font(bytes)` 与 `load_font_file(path)` 添加其他字体。启动参数用 `viso::platform::launch_var("NAME")` 读取，在包括移动端在内的所有平台上都可用。

## 挂载 `.vs` 文件：`view!`

`viso::view!("file.vs")` 在 crate 编译时编译一个 `.vs` 文件，路径相对于 Rust 文件。它展开为一个闭包，把该文件导出的组件（或唯一的组件）构建进 `BuildCx`：

```rust
fn build(&mut self, cx: &mut BuildCx<'_>) {
    viso::view!("inbox.vs")(cx);
}
```

根组件的 input 可以按名字从 Rust 传入：

```rust
viso::view!("app.vs", opened: self.source.clone(), muted: self.muted)(cx);
```

标量（`Bool`、`I32`、`F32`、`I64`、`F64`、`String`）按值传递，`RouterView` 成为 `Navigator` input。类型不符、未知的名字、缺少没有默认值的 input 都是编译错误。

view 的诊断就是指向 `.vs` 文件的 Rust 编译错误。该文件、`i18n/` 中的目录和 `Viso.toml` 都是编译依赖，编辑它们会触发重新编译。`viso run` 期间这些文件还会热重载，无需重新编译。

根组件只构建一次的具名节点会以类型化 handle 返回：

```rust
let view = viso::view!("editor.vs")(cx);
let save: Handle<kind::Button> = view.nodes.save_button;
```

## 内联 Viso：`component!` 与 `ui!`

小块代码可以直接写在 Rust 文件里。`component!` 声明一个完整组件；`ui!` 是无状态的 view 片段：

::: code-group

```rust [component!]
viso::component! {
    Counter {
        state count = 0;
        view {
            Column {
                Text("{count}")
                Button("Add") {
                    on click { count += 1; }
                }
            }
        }
    }
}
```

```rust [ui!]
let page = viso::ui! {
    Column {
        Text("Counter")
        Counter {}
    }
};
```

:::

- `component!` 展开为一个 struct，每个 state 一个 `StateId` 字段；`Counter::build(cx)` 返回它以及挂载好的 view。
- `ui!` 返回一个 `|cx| -> Handle` 闭包。它不能声明 state，也不读取 Rust 变量。不是 widget 的节点类型就是作用域内的 Rust 组件，原样挂载：这里的 `Counter` 由上面的 `component!` 声明。这类节点不接受属性、handler 或子节点。
- Rust 的词法分析会把 `1em` 读成写坏的数字，所以 `em` 长度请写在 `.vs` 文件里。
- 内联代码通过重新编译更新；`viso run` 会保留 state 重启应用。

`component!` 把它的 state 交给 Rust，Rust 通过 `State` 读写：

```rust
viso::component! {
    Draft {
        @persist("draft.words")
        state words = 0;
        view {
            Text("{words} words") { width: 200dp; height: 40dp }
        }
    }
}

fn build(&mut self, cx: &mut BuildCx<'_>) {
    let (Draft { words }, _) = Draft::build(cx);
    self.words = Some(State::from_id(words));
}

fn on_lifecycle(&mut self, cx: &mut EventCx<'_>, event: Lifecycle) {
    if let (Lifecycle::Suspended, Some(words)) = (event, self.words) {
        words.set(cx, 41);
    }
}
```

## Builder API

宏的底下是一套普通的 Rust API。可以完全用它构建 view，也可以和 `.vs` 混用：

```rust
use viso::prelude::*;

struct Counter {
    count: Option<State<i32>>,
}

impl Application for Counter {
    fn new(_cx: &mut AppCx) -> Self {
        Counter { count: None }
    }

    fn build(&mut self, cx: &mut BuildCx<'_>) {
        let count = cx.state_of(0);
        self.count = Some(count);

        cx.flex(
            FlexStyle {
                axis: Axis::Row,
                gap: 12.0,
                padding: Inset::all(16.0),
                size: Sizing::fill(),
                ..Default::default()
            },
            |cx| {
                // Clicking the button increments the count.
                cx.component(
                    &button("Count")
                        .size(Sizing::fixed(96.0, 48.0))
                        .on_click(move |ev| {
                            count.update(ev, |n| n + 1);
                        }),
                );

                // A bar that carries the count as its accessible label.
                let bar = cx.leaf(LeafStyle {
                    size: Sizing::fixed(160.0, 24.0),
                    style: BoxStyle::solid(Rgba { r: 0.15, g: 0.75, b: 0.45, a: 1.0 }),
                });
                let bar = cx.semantics(bar, Semantics::role(Role::Label).with_label("Count"));
                cx.bind(count, bar, DirtyClass::SEMANTICS);
                cx.bind(count, bar, DirtyClass::PAINT);
            },
        );
    }
}
```

| 调用 | 作用 |
|---|---|
| `cx.flex(style, \|cx\| ..)` | 按 `FlexStyle`（axis、gap、padding、对齐、尺寸）布局的容器 |
| `cx.leaf(style)` | 没有子节点的盒子 |
| `cx.masonry(MasonryStyle { .. }, \|cx\| ..)` | 瀑布流：子节点排进等宽的列（`lanes` 列，或按 `min_lane` 能放下的列数），每个放到当前最短的那一列下面 |
| `label("..")`、`button("..")` | widget builder，以 `.build(cx)` 或 `cx.component(&..)` 结束 |
| `cx.state_of(initial)` | 响应式 `State<T>` 单元（`i32`、`f32`、`bool`、`Rgba` 或 `String`） |
| `cx.computed(\|cx\| ..)` | 一个 `State<T>`，存放闭包对它读取的 state 算出的值；其中任一变化的那一帧重新计算 |
| `label("").text_from(text)` | 显示一个 `State<String>` 并跟随它变化的 label |
| `state.get(cx)`、`.set(cx, v)`、`.update(cx, f)` | 在 handler 中读写；写入另一种类型的值不会生效 |
| `cx.bind(state, node, DirtyClass::..)` | state 变化时只重新派生该节点的这一部分 |
| `cx.semantics(node, ..)` | 节点在辅助技术中的角色与标签 |
| `cx.handle()` | 控件的类型化 handle，在控件构建时填充 |
| `cx.owned(\|cx\| ..)` | 构建一块你会自己释放再重建的部分：它创建的 state 和添加的绑定随它的节点一起释放 |

修改 state 从不重建树：只有绑定到它的节点、按绑定时的 dirty class 更新。computed 在同一帧的 flush 中、在任何读取它的地方之前重新计算，结果与上次相同则下游什么都不变；它的闭包只读不写。state 与 app 同寿，除非它是在 `cx.owned` 里（或列表行、页面、`.vs` region 里）创建的，那样它会随那里构建的节点一起释放。`ev.spawn_then(future, |cx, value| ..)` 在 handler 中运行一个 future，并带着结果回到 UI；要等待的定时器是 `viso::time::sleep(d)`；`cx.effect(node, |cx| ..)` 在它读过的 state 变化时再次运行，并取消上一次运行启动的 task（见 [异步任务](/zh/guide/async#rust-中的异步)）。

### Widget 库

`.vs` widget 背后的 builder，以及许多目前只有 Rust 才有的 widget，都在 `viso::widgets` 里；prelude 已经引入了常用的那些。每个都是一个 `Component`：配置好后用 `cx.component(&..)` 构建（需要返回 handle 的则用 `.build(cx)`）。

控件可以把它的值放在你的 state 里：`toggle(..)`、`checkbox(..)` 用 `.bind(State<bool>)`，`radio_group(..)`、`select(..)`、`tabs()` 用 `.bind(State<i32>)`（序号，`-1` 表示无），`text_input(..)` 用 `.bind(State<String>)`。从别处写入该 state 会在控件上显示出来，但不调用它的 `on_change`；用户的修改会写入 state，并调用一次 `on_change`。

```rust
use viso::widgets::{breadcrumb, rating};

cx.component(&breadcrumb(["Home", "Photos", "Summer"]).on_select(|_ev, step| {
    // Go back to step `step`.
}));
cx.component(&rating(4).label("Your rating").on_change(|_ev, stars| {
    // Save `stars`.
}));
```

| 分组 | Builder |
|---|---|
| 选择 | `select`、`combo_box`、`multi_select`、`tree_select`、`tag_field`、`transfer`、`wheel_picker`、`rating`、`range_slider`、`date_picker`、`time_picker`、`calendar`、`hotkey_editor` |
| 操作 | `split_button`、`speed_dial`、`toolbar`（空间不够时按优先级把工具收进“更多”菜单）、`menu`、`menu_bar`、`context_menu`、`radial_menu` |
| 结构 | `accordion`、`breadcrumb`、`pagination`、`adaptive_navigation`、`adaptive_split`、`splitter`、`dock`、`file_tree`、`pager`、`carousel` |
| 数据 | `data_grid`、`lazy_grid`、`property_inspector`、`timeline` |
| 浮层与提示 | `popup`、`popover`、`tooltip`、`tour`、`banner`、`empty_state`、`skeleton_rect`、`skeleton_text`、`skeleton_circle` |
| 展示 | `level_meter`、`needle_meter`、`waveform`、`voice_wave`、`qr_code`、`markdown`、`html` |

Command 给应用的操作起名字、配快捷键。`Commands` 注册表保存每个 `command(id, title)` 的分类、默认快捷键和要执行的动作；`rebind` 换上用户自己的快捷键并返回冲突，`save`/`load` 只保存用户改过的部分。`command_keys(&commands)` 让窗口里任何地方按下快捷键都能执行对应的 command，`command_palette(&commands)` 则是一个输入即可查找 command 的命令面板：

```rust
use viso::ui::Key;
use viso::widgets::{Commands, Shortcut, command};

let commands = Commands::new();
commands.add(command("file.save", "Save").category("File").shortcut(Shortcut::primary(Key::S)));
commands.add(command("file.save_all", "Save All").category("File"));
// Taking Ctrl/Cmd+S for "Save All" reports the clash with "Save".
let conflicts = commands.rebind("file.save_all", [Shortcut::primary(Key::S)]);
```

### 一行对话框 {#dialogs-in-a-line}

`viso::dialog` 让 handler 弹出提醒框、确认框或操作表。用 `spawn_then` 启动：窗口显示平台样式的对话框，回调拿到回答。

```rust
use viso::dialog::{action_sheet, confirm};

button("Delete").on_click(move |ev| {
    ev.spawn_then(
        confirm("Delete the album?").message("Its photos go too.").destructive("Delete"),
        move |cx, yes| {
            if yes {
                albums.set(cx, Vec::new());
            }
        },
    );
});
button("Photo").on_click(move |ev| {
    ev.spawn_then(
        action_sheet(["Take Photo", "Remove Photo"]).destructive(1),
        move |cx, picked: Option<usize>| {
            picked_photo.set(cx, picked);
        },
    );
});
```

`alert(title)` 结束时返回 `()`，`confirm(title)` 返回是否采取了动作，`action_sheet(options)` 返回选中项的序号（取消时为 `None`）。三者都有 `.message(..)`；`.action(..)` 和 `.cancel(..)` 改按钮的文字。同一时间只显示一个，按提问的先后排队。取消 task（`ev.cancel_task(id)`）会关闭它的对话框。`.vs` 里的同样对话框见 [`viso::dialog`](/zh/reference/stdlib#viso-dialog)。

### 把 view 画成图片

`viso::picture::render` 把一个 view 离屏画成图片，比如分享用的卡片、主屏小组件的图片或缩略图。这个 view 用 builder API 在应用的第一个窗口里构建，所以能用窗口的字体、主题和图片，但不会显示在屏幕上。

```rust
use viso::picture::{self, Picture};

let reply = picture::render(Picture::new(320.0, |cx| {
    label("Shared from my app").font_size(20.0).build(cx);
}));
ev.spawn(async move {
    if let Ok(image) = reply.await {
        let png = image.to_png();
        // Share or save `png`.
    }
});
```

- `Picture::new(width, view)` 宽 `width` dp，高度随内容。`.height(h)` 把高度定为 `h` dp，内容从顶部开始排。
- `.scale(s)` 设置每 dp 对应的设备像素数，默认跟窗口一致。文字按窗口的倍率光栅化，换成别的倍率时会被重采样。
- 等 view 的文字和图片都就绪后，reply 才会返回结果，一般在一帧或几帧之后。
- 图片是直通 alpha 的 RGBA，view 没画到的地方是透明的。`to_png()` 编码成 PNG；`to_jpeg(&JpegOptions::default())` 编码成 JPEG，会丢掉 alpha。
- 画一张图的开销大约相当于这个 view 的一帧，外加等 GPU 画完，所以回读的那一帧会稍晚一些。偶尔出图没问题，不要每帧都调用。大图编码要花一些时间，最好放到 UI 线程之外去做。
- 没有打开的窗口时，以及在 Web 上（GPU 只能异步回读），返回 `Unsupported`；图片超过设备最大纹理尺寸时返回 `Failed`。

## Native library

native library 是一组供 `.vs` 代码 import 的 Rust 函数与类型。view 通过它调用 Rust 能做的任何事：网络 API、文件选择器、你自己的引擎。

**声明 library**：一个 static，每个函数是一个 `native!`，它的 Rust 签名就是 schema：

```rust [src/lib.rs]
use viso::native::{NativeLibrary, native};
use viso::prelude::*;

/// The app's native libraries: what its views import from `tv`.
pub static NATIVES: &[&NativeLibrary] = &[&TV];

static TV: NativeLibrary = NativeLibrary {
    path: "tv",
    version: 1,
    functions: &[
        // The system's picker; the path or URL the player opens, none when
        // the user cancels.
        native!(task "pick_video" async |_cx| -> Option<String> {
            let reply = pick::dialog();
            Ok(async move { Ok(pick::located(reply.await)) })
        }),
        // What a path or URL is called: its last segment.
        native!(fn "file_name" |_cx, path: String| -> String { Ok(pick::file_name(&path)) }),
    ],
    types: &[],
    traits: &[],
    derives: &[],
    widgets: &[],
    session: None,
};
```

| 种类 | 在 `.vs` 中 | 用途 |
|---|---|---|
| `native!(fn ..)` | 任何地方都能调用，包括 view 与 computed | 无副作用的读取或计算 |
| `native!(action ..)` | 在 action 与 handler 中 | 同步的副作用 |
| `native!(task .. async ..)` | 在 task 中 `await` | 需要等待的一切：body 返回 future，丢弃即取消 |

body 返回 `Ok(value)`。`Err(NativeError::new(..))` 是运行时故障，会回滚当前 transaction，所以可预期的失败请以 `Result` 值返回：`-> Result<Profile, String>`，由 `.vs` 去 match。

native 接收或返回的 **record 与 enum** 派生 `NativeData`，并列在 `types` 中。`.vs` 读取 record 的字段，把 enum 当作自己的 enum 使用（variant 名为 snake case）：

```rust
#[derive(Debug, Clone, PartialEq, NativeData)]
#[native(path = "osm::Place")]
pub struct Place {
    pub id: i64,
    pub name: String,
    pub lat: f64,
    pub lon: f64,
}
```

native 也可以接收或返回 prelude 里的 record，`.vs` 照常用字面量写它。`viso::native::KeyChord` 就是 prelude 的 `KeyChord`，所以全局快捷键库可以直接接收视图写出的组合键：`native!(task "register" async |_cx, chord: KeyChord| -> ..)`，调用时写 `register(KeyChord { key: Key::char('k'), primary: true })`。

**在 `Cargo.toml` 中指明 library**，并在旁边放一份 JSON schema，供不编译 Rust 就要编译 `.vs` 的工具（`viso check`、语言服务器）使用：

```toml [Cargo.toml]
[package.metadata.viso.natives]
schema = "natives.json"
library = "NATIVES"
```

**用测试保持 schema 同步**。`natives.json` 与代码不一致时测试失败；以 `BLESS=1` 运行即可写出该文件：

```rust
#[cfg(test)]
mod tests {
    #[test]
    fn schema() {
        viso::native::check(super::NATIVES, "natives.json");
    }
}
```

**在 `.vs` 中 import**，和标准库一样。不需要注册代码：`view!` 会找到应用自身包及其直接依赖中的 library。

```vs
import tv::{pick_video, file_name}

task choose() -> Option<String> {
    await pick_video()
}
```

应用自己的包可以像上面这样携带 library（放在它的 library target，即 `src/lib.rs` 中）。多个应用共用的 library 放进单独的 crate，它不带默认 feature 依赖 `viso`，以免替应用选择 feature：

```toml
[dependencies]
viso = { version = "0", default-features = false }

[dev-dependencies]
viso = "0"
```

::: tip 提示
`viso schema` 显示 view 能调用的一切的类型化接口，包括你的 native：`viso schema tv::file_name`、`viso schema --list natives`。参见 [检查](/zh/guide/checking)。
:::

## Capability

访问应用之外资源的 native 声明它需要的 capability，包在 `Viso.toml` 中授予：

```rust
native!(task "search" async |_cx, query: String| -> Result<Vec<Place>, String> {
    Ok(async move { Ok(osm::search(query).await) })
})
.requires(&["network.http"]),
```

```toml [Viso.toml]
[package]
name = "osm-map"
capabilities = ["network.http", "clipboard.write"]
```

| Capability | 需要它的 |
|---|---|
| `storage.persist` | `@persist` state |
| `network.http` | 使用网络的 native |
| `clipboard.read`、`clipboard.write` | `viso::clipboard` |
| `audio.play` | 播放声音的 native |

在授权之外调用 native 会以 `E6103` 故障：handler 的写入回滚，view 继续运行。授权被编译进 module，所以热重载永远无法扩大它。

只在部分平台存在的 native 用 `.only_on(&["ios", "android"])` 声明。在其他平台的构建中调用它是 `E6104`，由 `viso check <target>` 与 `viso build <target>` 报告。

## Rust widget 与原生视图

library 还可以携带用 Rust 实现的 widget，在 `.vs` 中像其他节点一样书写；Rust 代码也可以在节点上放置平台视图（web view、地图）。参见 [原生控件](/zh/guide/native-widgets)。

源码：[examples/hello_world](https://github.com/visoui/viso/tree/main/examples/hello_world)、[examples/01-counter](https://github.com/visoui/viso/tree/main/examples/01-counter)、[examples/video-player](https://github.com/visoui/viso/tree/main/examples/video-player)、[examples/04-navigation](https://github.com/visoui/viso/tree/main/examples/04-navigation)。
