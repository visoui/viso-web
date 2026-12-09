# 菜单、托盘与图标

桌面应用在窗口之外也有存在感：Dock、开始菜单或启动器里的图标，菜单栏，系统托盘里的图标，Dock 图标上的数字，图标旁的快捷方式。本页逐一讲解，最后讲应用自己画的标题栏。

| 内容 | 在哪里设置 | 平台 |
|---|---|---|
| 应用图标 | `Viso.toml` 的 `[package.icons]` | macOS、Windows、Linux、iOS、Android |
| 菜单栏 | `Application::menu` | macOS、Windows、Linux |
| 托盘图标及其菜单 | `viso::shell::set_tray` | macOS、Windows、Linux |
| 应用图标上的角标 | `viso::shell::set_badge` | macOS、Windows、Linux、iOS、已安装的 Web 应用 |
| 应用图标旁的快捷方式 | `viso::shell::set_app_shortcuts`、`[[package.shortcuts]]` | macOS、Windows、Linux、iOS、Android |
| 应用自己的标题栏 | `caption: false`、`SystemButtonsRoom`、`WindowDragArea` | macOS |

## 应用图标 {#the-app-icon}

给 `viso package` 一张至少 1024 px 的正方形 PNG：

```toml [Viso.toml]
[package]
name = "notes"
display_name = "Notes"
bundle_id = "com.example.notes"
version = "1.0.0"

[package.icons]
source = "assets/icon.png"
```

各平台需要的所有尺寸都从这一张图渲染：macOS `.app` 里的 `.icns`，iOS `.ipa` 里的 asset catalog，Windows 可执行文件的图标和 MSIX 图标，Linux `.desktop` 旁的 512 px 图标，以及 Android APK 里的启动器图标。没有源图时，包显示系统默认图标，`viso package` 会给出警告。

想给某个平台换一张图（比如 iOS 用铺满的方图，其他平台用透明 logo），就为它加一个表。没有单独设置的平台用 `[package.icons] source`：

```toml [Viso.toml]
[package.icons]
source = "assets/icon.png"

[package.icons.ios]
source = "assets/icon_ios.png"

[package.icons.android]
source = "assets/icon_android.png"
```

平台有 `macos`、`windows`、`linux`、`ios`、`android`。每张图只在打包对应平台时检查。

`viso run` 和 `viso build` 不生成 bundle，所以 Dock 里显示的是通用图标。要看到你的图标，先打包再打开：

```bash
viso package
open "dist/macos/Notes.app"
```

::: warning macOS 与 iOS 上图标的形状
从 macOS 26 起，所有应用图标都是圆角方块。没有铺满这个形状的图标（例如透明背景上的 logo）会被缩小，放在一块浅色底板上。想自己决定背景，就把背景画进源图：在 1024 px 画布中央画一个约 824 × 824 px 的圆角方块，填上想要的颜色，logo 放在里面。iOS 完全不接受透明：`viso package` 会把图标铺在白色上。Windows、Linux 和 Android 按原样显示透明图标。
:::

## 菜单栏 {#the-menu-bar}

在 `Application::menu` 里返回菜单。自定义菜单项带一个 `MenuCommandId`，用户选中时它会回到 `on_menu_command`。系统菜单项（Quit、Close、Minimize、Hide、Cut、Copy、Paste）做的就是系统自带菜单项做的事，标题和快捷键也按系统惯例。

```rust
use viso::platform::{Accel, Menu, MenuCommandId, SystemAction};
use viso::prelude::*;

const NEW_NOTE: MenuCommandId = MenuCommandId(1);
const SHOW_ALL: MenuCommandId = MenuCommandId(2);

impl Application for Notes {
    // …

    fn menu(&self) -> Option<Menu> {
        Some(Menu::Main {
            items: vec![
                // 在 macOS 上，第一个菜单是应用菜单，标题是应用名。
                Menu::sub(
                    "Notes",
                    [Menu::system(SystemAction::Hide), Menu::Line, Menu::system(SystemAction::Quit)],
                ),
                Menu::sub(
                    "File",
                    [
                        Menu::item("New Note", NEW_NOTE, Accel::primary("n")),
                        Menu::Line,
                        Menu::system(SystemAction::CloseWindow),
                    ],
                ),
                Menu::sub(
                    "Edit",
                    [
                        Menu::system(SystemAction::Cut),
                        Menu::system(SystemAction::Copy),
                        Menu::system(SystemAction::Paste),
                    ],
                ),
                Menu::sub("View", [Menu::item_plain("All Notes", SHOW_ALL)]),
            ],
        })
    }

    fn on_menu_command(&mut self, cx: &mut EventCx<'_>, command: MenuCommandId) {
        match command {
            NEW_NOTE => self.new_note(cx),
            SHOW_ALL => self.nav.reset(cx, Route::All),
            _ => {}
        }
    }
}
```

`cx` 属于最后获得焦点的窗口，和窗口根节点上的 handler 拿到的 context 一样。可以用它写 state、驱动 navigator、spawn 任务或打开窗口。

- `Accel::primary("n")` 在 macOS 上是 Command-N，在其他平台上是 Ctrl+N。用结构体字段加修饰键：`Accel { shift: true, ..Accel::primary("h") }` 是 Shift-Command-H。
- `Menu::Item { enabled: false, .. }` 显示为灰色、不可选的项。
- 不实现 `menu` 时，应用使用标准应用菜单，Quit 可用。

显示位置：

- **macOS**：屏幕顶部的系统菜单栏。
- **Windows**：窗口自己的菜单栏。自己绘制标题栏的窗口会把菜单栏画在标题栏下方。
- **Linux**：X11 和 Wayland 没有全局菜单栏，所以带 Viso 标题栏的窗口会把菜单栏画在标题栏下方。每个标题都有访问键，用 Alt 加字母打开。

各平台的习惯不同：Windows 和 Linux 应用通常以 **File** 开头，而不是应用菜单，所以用 `cfg!(target_os = "macos")` 选择第一个菜单。gallery 示例就是这样做的。

## 托盘图标 {#the-tray-icon}

`viso::shell::set_tray` 在 macOS 菜单栏、Windows 通知区域或 Linux 的 StatusNotifier 托盘里显示一个图标，带提示文字和菜单。可以在应用线程的任何地方调用：`Application::new`、handler、任务的续体或 `on_menu_command`。再次调用会替换图标，传 `None` 会移除它。

```rust
use viso::shell::{self, Tray, TrayEvent};

const OPEN: MenuCommandId = MenuCommandId(10);

impl Application for Notes {
    fn new(_cx: &mut AppCx) -> Self {
        if let Ok(icon) = shell::icon(&viso::asset!("tray.png")) {
            shell::set_tray(Some(Tray {
                tooltip: "Notes".into(),
                menu: vec![
                    Menu::item_plain("Open Notes", OPEN),
                    Menu::Line,
                    Menu::system(SystemAction::Quit),
                ],
                // macOS 上点击菜单栏图标会打开它的菜单。
                menu_on_click: cfg!(target_os = "macos"),
                ..Tray::new(icon)
            }));
        }
        Notes::default()
    }

    fn on_tray(&mut self, cx: &mut EventCx<'_>, event: TrayEvent) {
        if event == TrayEvent::DoubleClick {
            self.show_main_window(cx);
        }
    }
}
```

- 托盘菜单的选择和菜单栏一样，进入 `on_menu_command`。
- `on_tray` 收到 `Click` 和 `DoubleClick`。`menu_on_click` 让点击打开菜单时，`Click` 不会送达。右键总是打开菜单。Linux 托盘只报告单击。
- `viso::asset!("tray.png")` 把 `assets/` 里的文件嵌入程序。图标会缩放到托盘尺寸（16 到 22 pt），所以至少给 44 px，在高分屏上才清晰。
- 在 macOS 上，再给 `template` 一张单色版本：系统只用它的 alpha，并按浅色或深色菜单栏着色。
- `shell::tray_supported()` 告诉你平台是否显示托盘。在手机、Web 和没有 StatusNotifier 宿主的 Linux 桌面上为 false，这些地方的 set_tray 什么也不做。

## 应用图标上的角标 {#a-badge-on-the-app-s-icon}

```rust
use viso::shell::{self, AppBadge};

shell::set_badge(Some(AppBadge::Count(unread)));    // 0 清除角标
shell::set_badge(Some(AppBadge::Label("new".into())));
shell::set_badge(None);
```

| 平台 | 显示 |
|---|---|
| macOS | Dock 图标的角标 |
| Windows | 每个窗口任务栏按钮上的叠加图标，最多显示 `99+` |
| Linux | 停靠栏读取的启动器计数；只支持数字，所以标签只在内容是数字时显示 |
| iOS | 主屏幕图标上的数字，只支持数字，且需要用户允许通知角标 |
| Web | 已安装应用图标上的角标，需要浏览器支持 Badging API |
| Android | 不显示：启动器根据通知显示角标 |

`shell::badge_supported()` 告诉你属于哪种情况。`.vs` 视图用 [`viso::shell`](/zh/reference/stdlib#viso-shell) 的 `set_badge(n)`、`set_badge_label(s)` 和 `clear_badge()` 设置角标。

源码：[examples/shell](https://github.com/visoui/viso/tree/main/examples/shell)（托盘、托盘菜单、角标），[examples/gallery](https://github.com/visoui/viso/tree/main/examples/gallery)（带 Go 菜单的菜单栏），[examples/hello_world](https://github.com/visoui/viso/tree/main/examples/hello_world)（应用图标）。

## 应用图标旁的快捷方式 {#shortcuts-beside-the-app-s-icon}

像“新建笔记”“收件箱”这样的操作，会启动应用（或把它调到前台）并直达里面某处。它们出现在 Dock 菜单、任务栏的跳转列表、启动器的长按菜单、主屏幕的快捷操作里。这个功能在 facade 的 `app-shortcuts` feature 后面：

```toml
[dependencies]
viso = { version = "0.1", features = ["app-shortcuts"] }
```

```rust
use viso::shell::{self, AppShortcut};

impl Application for Notes {
    fn new(cx: &mut AppCx) -> Self {
        shell::set_app_shortcuts(vec![
            AppShortcut::new("new-note", "New Note"),
            AppShortcut::new("today", "Today").subtitle("Due now"),
        ]);
        Notes::default()
    }

    fn on_app_shortcut(&mut self, cx: &mut EventCx<'_>, id: &str) {
        match id {
            "new-note" => self.compose(cx),
            "today" => self.show_today(cx),
            _ => {}
        }
    }
}
```

新设的列表替换之前的，设空列表就清掉。id 只能含 ASCII 字母、数字和 `-`，最多 64 个字符，其他 id 的快捷方式会被丢掉。用户选中的那一项送到 `on_app_shortcut`，和打开应用的链接、文件按到达顺序排队；如果正是这次选中启动了应用，就等窗口出来后再送。

| 平台 | 出现在哪里 | 说明 |
|---|---|---|
| macOS | Dock 图标的菜单 | 副标题作为菜单项的提示；图标按 16 点绘制 |
| Windows | 跳转列表的任务（任务栏按钮和开始菜单项的菜单） | 选中后以 `--viso-shortcut=<id>` 启动程序，由已在运行的实例接手；声明了[文档类型](/zh/guide/packaging#files-that-open-the-app)的应用保留“最近”列表 |
| Linux | 启动器的操作，只来自 `[[package.shortcuts]]` | 桌面没有在运行时修改它们的 API |
| iOS | 主屏幕的快捷操作 | 图标不显示，因为快捷操作只能用资源目录里的图标 |
| Android | 启动器长按出现的快捷方式 | 副标题不显示 |
| Web | 无 | |

`shell::app_shortcuts_supported()` 告诉你 `set_app_shortcuts` 是否会显示出东西。

`.vs` 视图用 [`viso::shell`](/zh/reference/stdlib#viso-shell) 的 `set_app_shortcuts([AppShortcut::new(id, title)])` 提供快捷方式，用户选中时，视图里任何节点都能通过 `on app_shortcut(e)` 收到，时机在 `on_app_shortcut` 之后：

```vs
Column {
    on app_shortcut(e) { if e.id == "new-note" { compose() } }
}
```

窗口标题也可以这样修改。Rust 里 handler 调 `cx.set_window_title("Draft — Notes")`，续体和 effect 也一样；`.vs` 里视图调 `set_window_title(..)`。无论哪种，标题都在帧末设到代码所在的窗口上。

应用设置的快捷方式要等它运行过一次才出现。想让刚装好时就有，再在 `Viso.toml` 里声明（见 [`[[package.shortcuts]]`](/zh/reference/viso-toml#package-shortcuts)）。它们会成为 Linux 桌面项的操作和 iOS 的静态快捷操作，Linux 上也只有这些。iOS 把声明的排在前面；应用设置的快捷方式若与声明的同 id，就不再列出，免得出现两次：

```toml
[[package.shortcuts]]
id = "new-note"
title = "New Note"
```

源码：[examples/links](https://github.com/visoui/viso/tree/main/examples/links)（设置和声明快捷方式）。

## 自己画标题栏 {#a-title-bar-of-your-own}

自绘 chrome 且 `caption: false` 的窗口不画标题栏：应用内容一直延伸到窗口顶边，由应用在那里画自己的标题栏，就像带标签页的浏览器或地图应用那样。两个 widget 组成这条栏：[`SystemButtonsRoom`](/zh/reference/widgets#systembuttonsroom) 给系统窗口按钮留出位置，[`WindowDragArea`](/zh/reference/widgets#windowdragarea) 是拖动窗口的区域。

```rust
fn window_config(&self) -> WindowConfig {
    WindowConfig {
        title: "Atlas".to_owned(),
        // 在 Mac 上内容延伸到顶部，红绿灯浮在上面；
        // 其他平台保留框架的标题栏和它的按钮。
        caption: !cfg!(target_os = "macos"),
        ..WindowConfig::default()
    }
}
```

在 macOS 上，红绿灯下面那条栏不在内容的安全区内：`env.safe_area.top` 等于让按钮居中的那条栏的高度，避开它的内容就会落在按钮下方。全屏时系统把按钮放进自己的栏里，这时安全区和 `SystemButtonsRoom` 都不占位置。在 Windows 和 Linux 上只有框架的标题栏会画窗口按钮，所以那里请保留它。手机和浏览器没有标题栏；想让手机上的内容铺满全屏，用 `edge_to_edge: true`。

地图的标题栏只在指针停在上面时出现，以磨砂玻璃盖在地图上：

```vs
state over_bar = false

Stack {
    width: fill
    height: fill
    MapView { width: fill; height: fill }
    Row {
        stack.align: top
        width: fill
        backdrop: if over_bar {
            Some({ blur: 20dp, tint: #f7f7f9b8 })
        } else {
            None
        }
        on hover_enter { over_bar = true }
        on hover_leave { over_bar = false }
        SystemButtonsRoom {}
        WindowDragArea { width: fill; height: fill }
    }
    Search {
        stack.align: top_start
        margin: { top: env.safe_area.top + 16dp, start: 16dp }
    }
}
```

这条栏和按钮的位置一样高，所以地图上没有系统按钮时它不占位置：手机上、浏览器里、全屏时都是如此。它的玻璃随指针出现和消失。

## 下一步 {#next}

[构建与打包 →](/zh/guide/packaging)
