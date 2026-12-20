# 原生控件

内建 widget 不够用时，可以用 Rust 自己写。有两种：**Rust widget**，由 Viso 绘制，在 `.vs` 中像其他节点一样书写；以及**平台视图**，由操作系统自己的视图（浏览器、视频画面）显示在某个节点的盒子上。

| | Rust widget | 平台视图 |
|---|---|---|
| 谁来绘制 | Viso，绘制 widget 构建的节点 | 操作系统，叠在节点上 |
| 在哪里使用 | `.vs`（以及 Rust） | Rust |
| 裁剪、变换、浮层 | 与普通节点一样 | 跟随盒子及其裁剪；覆盖盒子内的一切 |
| 例子 | 仪表、视频播放器、地图 | `viso-webview` |

## Rust widget

Rust widget 在 native library 中声明，带有自己的属性和事件，由一个在自己盒子里构建内容的类型实现。`11-native-widget` 示例在一个单独的包里实现了仪表（gauge），再由一个 `.vs` 面板使用它。

### 在 `.vs` 中使用

```vs [src/panel.vs]
export component Panel {
    state level: F32 = 0.25
    state presses = 0

    view {
        Column {
            padding: 16dp
            gap: 12dp

            Gauge {
                label: "Volume"
                bind level <=> level
                width: 200dp
                corner_radius: 6dp
                on pressed(at) { presses += 1 }
            }
            Text("{presses}")
        }
    }
}
```

不需要 import：应用依赖该包，widget 的名字就能解析。除了自己的属性（`label`、`level`）和事件（`pressed`），Rust widget 还接受所有节点都有的东西：布局、变换、焦点、`semantics.*`、过渡、外观（`corner_radius`、`background` 等）与标准事件。它不接受子节点。

### 声明

包在其 library 中列出 widget，属性与事件按位置给出：

```rust [gauge/src/lib.rs]
use viso::native::{
    NativeLibrary, NativeWidget, RustWidget, Value, WidgetEvent, WidgetEvents, WidgetImpl,
    WidgetProperty,
};

/// The package's native libraries: the gauge's schema.
pub static NATIVES: &[&NativeLibrary] = &[&DIALS];

/// The package's Rust widgets.
pub static WIDGETS: &[WidgetImpl] = &[WidgetImpl {
    name: "Gauge",
    new: || Box::<Gauge>::default(),
}];

static DIALS: NativeLibrary = NativeLibrary {
    path: "dials",
    session: None,
    version: 1,
    functions: &[],
    types: &[],
    traits: &[],
    derives: &[],
    widgets: &[NativeWidget::rust("Gauge")
        .properties(&[&PROPERTIES])
        .events(&[&EVENTS])],
};

/// Its own properties, by place.
static PROPERTIES: [WidgetProperty; 2] = [
    WidgetProperty::new("level", "F32").two_way(),
    WidgetProperty::new("label", "String").localizable(),
];
const LEVEL: usize = 0;
const LABEL: usize = 1;

/// Its own events, by place: a press sets the level, and reports where.
static EVENTS: [WidgetEvent; 2] = [
    WidgetEvent::new("level_changed", "F32"),
    WidgetEvent::new("pressed", "F32"),
];
const LEVEL_CHANGED: usize = 0;
const PRESSED: usize = 1;
```

双向属性 `p` 由名为 `p_changed` 的事件写回，事件载荷就是新值，`bind level <=> level` 监听的正是它。`.localizable()` 标记显示用户可见文本的属性，[本地化](/zh/guide/i18n) 的检查会作用于它。

manifest 指明 library、widget 与 schema 文件：

```toml [gauge/Cargo.toml]
[dependencies]
viso = { workspace = true, default-features = false }

[package.metadata.viso.natives]
schema = "natives.json"
library = "NATIVES"
widgets = "WIDGETS"
```

### 实现

`RustWidget` 有两个必须实现的方法。`build` 在节点首次显示时运行，在 widget 的盒子里构建内容；`set` 在 widget 自有属性的值每次变化时收到新值（相等的值不会重复交付）：

```rust [gauge/src/lib.rs]
impl RustWidget for Gauge {
    fn build(&mut self, cx: &mut BuildCx<'_>, _node: NodeId, events: &WidgetEvents) {
        // TRACK and FILL are the gauge's two colors.
        let filled = |weight: f32, color: Rgba| LeafStyle {
            size: Sizing {
                width: Length::Fill { weight },
                height: Length::Fill { weight: 1.0 },
            },
            style: BoxStyle::solid(color),
        };
        let (mut fill, mut rest) = (None, None);
        let track = cx.flex(
            FlexStyle {
                axis: Axis::Row,
                size: Sizing {
                    width: Length::Fill { weight: 1.0 },
                    height: Length::Fixed(12.0),
                },
                style: BoxStyle::solid(TRACK),
                ..FlexStyle::default()
            },
            |cx| {
                fill = Some(cx.leaf(filled(0.0, FILL)).id());
                rest = Some(cx.leaf(filled(1.0, TRACK)).id());
            },
        );
        let id = track.id();
        let events = events.clone();
        cx.on_pointer(track, move |ev| {
            if ev.phase() == DispatchPhase::Capture {
                return;
            }
            let (Some(p), Some(rect)) = (ev.pointer().copied(), ev.rect_of(id)) else {
                return;
            };
            if p.phase != PointerPhase::Down || rect.w <= 0.0 {
                return;
            }
            let level = ((p.x - rect.x) / rect.w).clamp(0.0, 1.0);
            events.fire(ev, LEVEL_CHANGED, Value::Float(f64::from(level)));
            events.fire(ev, PRESSED, Value::Float(f64::from(level)));
        });
        cx.semantics(track, Semantics::role(Role::Slider));
        (self.track, self.fill, self.rest) = (Some(id), fill, rest);
    }

    fn set(&mut self, cx: &mut StructureCx<'_>, property: usize, value: &Value) {
        match property {
            LEVEL => {
                self.level = value.as_float().unwrap_or_default().clamp(0.0, 1.0) as f32;
                if let (Some(fill), Some(rest)) = (self.fill, self.rest) {
                    cx.store.set_flex_child_weight(fill, Axis::Row, self.level);
                    cx.store.set_flex_child_weight(rest, Axis::Row, 1.0 - self.level);
                }
            }
            LABEL => self.label = value.as_str().unwrap_or_default().to_owned(),
            _ => return,
        }
        // Names the track by its label and level, for assistive technology.
        self.describe(cx);
    }
}
```

`events.fire(cx, index, payload)` 运行 view 对该事件的 handler。handler 直接挂上，不经过树的事件路由，所以 Rust widget 的事件不能在 `capture` 阶段捕获。热重载保留 widget 实例以及已交付给它的值。

类型为 `Shader` 的属性不走 `set`，而是交给第三个可选方法 `set_shader(cx, property, program, value)`：它拿到编译好的 brush program 和 view 写入的参数值，构建后交付一次，之后任一项变化时再次交付。游戏视口就是这样接收后处理 pass 的。

属性一变就要重建自身一部分的 widget，把重建放进另一个可选方法 `settled(cx)`，不要写在 `set` 里。它在 `build` 之后那一轮 `set` 结束时调用一次，之后每轮只要交付过值就再调用一次，所以一帧里改了几个属性也只重建一次。构建依赖首批属性值的 widget 也可以在这里构建。

### 测试

两个测试保证包的一致：schema 文件与代码相符，每个声明的 widget 都有实现。

```rust
#[cfg(test)]
mod tests {
    #[test]
    fn schema() {
        viso::native::check(super::NATIVES, "natives.json");
    }

    #[test]
    fn widgets() {
        viso::native::check_widgets(super::NATIVES, super::WIDGETS);
    }
}
```

video-player 示例中的 `Player` 是一个更大的 Rust widget：它包装了框架的视频播放，并加上页面需要的属性与事件（`url`、`bind playing`、`on progress(at)`、`on ended(..)`）。

::: info 说明
HTML 导出不支持 Rust widget，请使用 web 构建。参见 [导出](/zh/guide/export)。
:::

## 平台视图

平台视图是叠放在节点上的操作系统原生视图。`viso-webview` crate 就是一例：macOS 与 iOS 上是 WKWebView，Android 上是 `android.webkit.WebView`，Windows 上是 WebView2，X11 下的 Linux 上是 WebKitGTK，web 上是 iframe。

```rust
use viso_webview::{WebEvent, WebSource, WebViewHandle, web_view};

let browser: WebViewHandle = cx.handle();
button("Back").on_click(move |ev| browser.go_back(ev)).build(cx);
web_view(WebSource::url("https://viso.im/"))
    .on_event(move |event, states| {
        if let WebEvent::Title(title) = event {
            // Show the page's title.
        }
    })
    .handle(browser)
    .build(cx);
```

web view 填满分配给它的空间（`.size(..)` 可以改变），随布局与滚动跟随盒子移动，盒子隐藏时随之隐藏，节点释放时随之消失。它自己处理盒子内的输入，所以滚动、文本输入和链接都与平台浏览器中一致。它的事件（`Started`、`Progress`、`Loaded`、`Failed`、`Title`、`History`）在下一个帧边界到达；handle 可以加载页面、前进后退、刷新、停止，以及用 `eval` 运行脚本。

::: warning 注意
平台视图会覆盖窗口在其盒子内绘制的一切，包括 Viso 的弹出层和菜单。不要让浮层落在它的区域里。
:::

没有平台 web view 的地方（headless 构建、Wayland 下或未安装 WebKitGTK 的 Linux、没有 WebView2 运行时的 Windows），盒子保持空白，第一个事件是 `WebEvent::Failed`。在 web 上，其他源的页面无法执行脚本，也不能前进后退。

### 自己实现

平台视图是一个实现了 `NativeView` 的类型，用 `cx.native_view` 挂到节点上。每帧布局之后，节点位置变化时，Viso 会用节点所在的位置调用 `place`：

```rust
use viso::ui::native::{NativePlace, NativeView};

struct Shown(Rc<RefCell<os::Browser>>);

impl NativeView for Shown {
    fn place(&mut self, place: &NativePlace) {
        self.0.borrow_mut().place(place);
    }
}

let node = cx.leaf(LeafStyle {
    size: Sizing::fill(),
    ..Default::default()
});
cx.native_view(node, Shown(browser));
```

| `NativePlace` 字段 | 含义 |
|---|---|
| `window` | 窗口的原始 handle，用来放置平台视图 |
| `frame` | 节点的盒子，以逻辑点计，从窗口左上角起 |
| `clip` | 上层裁剪之后 `frame` 剩下的部分；完全不可见时为空 |
| `scale` | 每逻辑点的设备像素数 |
| `shown` | 是否显示：未隐藏、不透明且 `clip` 非空 |

要把消息传回来，`cx.native_events(node, |event, states| ..)` 返回一个 `NativeSender`。任何线程都可以 `send`；handler 在下一个帧边界运行，可以写 state。节点释放后视图被丢弃（平台视图随之移除），`send` 返回 `false`。

源码：[examples/11-native-widget](https://github.com/visoui/viso/tree/main/examples/11-native-widget)、[examples/video-player](https://github.com/visoui/viso/tree/main/examples/video-player)。`viso-webview` crate 是框架自带的扩展库之一：[extras/webview](https://github.com/visoui/viso/tree/main/extras/webview)。
