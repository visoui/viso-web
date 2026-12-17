# 导航

Viso 没有需要配置的全局路由器。小应用用一个 state 加 `match` 切换页面；`Tabs`、`NavigationStack`、`Modal` 与 `Sheet` 覆盖常见形态；需要返回栈、深链接和类型化参数时，路由就是一个 Rust enum，由 `RouterView` 显示。

## 选择模式

| 需求 | 做法 |
|---|---|
| 用户在几个分区之间切换 | state + `match`，配 `Tabs` 或自己的标签栏 |
| 按下标选择、彼此滑动覆盖的页面 | `NavigationStack` |
| 类型化路由的返回栈、系统返回、深链接 | Rust 路由 enum + `RouterView` |
| 提醒框、确认框或操作表 | [`viso::dialog`](/zh/reference/stdlib#viso-dialog) |
| 页面之上自己画的对话框 | `Modal` |
| 从边缘滑入的面板 | `Sheet` |

## 标签页

`Tabs` 的子节点就是各个标签，`selected` 是选中的下标。在下方用 `match` 显示对应页面：

```vs
export component Account {
    state tab: U32 = 0

    view {
        Column {
            gap: 12dp
            Tabs {
                semantics.label: "Account"
                bind selected <=> tab
                Text("Profile")
                Text("Security")
                Text("Billing")
            }
            match tab {
                0 => { Text("Your name, photo and the address people see.") }
                1 => { Text("Your password, two-factor sign-in and sessions.") }
                _ => { Text("Your plan, the card on file and past invoices.") }
            }
        }
    }
}
```

整个 `Tabs` 是一个 Tab 停靠点，方向键在标签之间移动。手机风格的底部标签栏用任意 Row 都行：vcall 示例自己搭了一个，`Role::tab_list` 的 `Row` 里放标为 `semantics.role: tab` 的条目，再用一个 enum state 记录当前分区。

## 页面栈

`NavigationStack` 显示其子节点中的一个（`current`），并在它们之间滑动切换：下标变小就是向后滑。Escape、Backspace 和鼠标的后退键也会返回。

```vs
export component Mail {
    state step: U32 = 0

    view {
        NavigationStack {
            width: fill
            height: fill
            bind current <=> step
            Column {
                padding: 16dp
                gap: 10dp
                Text("Inbox") { font_size: 18sp; font_weight: bold }
                Button("Open the first") { on click { step = 1 } }
            }
            Column {
                padding: 16dp
                gap: 10dp
                Text("Lunch on Friday?") { font_size: 18sp; font_weight: bold }
                Button("Back") { on click { step = 0 } }
            }
        }
    }
}
```

页面是普通的子节点，所以某一页可以是一个 `match` 或 `if`，显示用户打开的那一项，vcall 示例在窄窗口上就是这样做的。

## 用 `RouterView` 做类型化路由

需要真正的返回栈时，在 Rust 中定义路由，让 `.vs` 读取并驱动它。`04-navigation` 示例是一个邮件应用，有收件箱、邮件页和设置页。

**1. 路由 enum。** 派生 `NativeData` 并指定路径。在 `.vs` 中 variant 名是 Rust 名的 snake case：`Route::inbox`、`Route::message { id }`。

```rust [src/lib.rs]
use viso::native::{NativeData, NativeLibrary};
use viso::prelude::*;

/// A page of the app.
#[derive(Debug, Clone, PartialEq, NativeData)]
#[native(path = "mail::Route")]
pub enum Route {
    Inbox,
    Message { id: i64 },
    Settings,
}

/// The app's native libraries: the route enum its views import.
pub static NATIVES: &[&NativeLibrary] = &[&MAIL];

static MAIL: NativeLibrary = NativeLibrary {
    path: "mail",
    version: 1,
    functions: &[],
    types: &[Route::TYPE],
    traits: &[],
    derives: &[],
    widgets: &[],
    session: None,
};
```

**2. 声明 library**：写在 `Cargo.toml` 里，附一个供工具读取的 schema 文件，由测试保持同步（见 [Rust 集成](/zh/guide/rust-integration)）：

```toml [Cargo.toml]
[package.metadata.viso.natives]
schema = "natives.json"
library = "NATIVES"
```

**3. 挂载路由器。** 在 `build` 中为每个路由给出页面（任何 `view!` 都行，路由的字段作为 input 传入），再把路由器交给外壳 view：

```rust [src/lib.rs]
pub struct Mail {
    nav: Option<Navigator<Route>>,
}

impl Application for Mail {
    fn new(cx: &mut AppCx) -> Self {
        cx.use_packaged_fonts(viso::packaged_fonts!());
        Mail { nav: None }
    }

    fn build(&mut self, cx: &mut BuildCx<'_>) {
        let nav = cx.handle();
        self.nav = Some(nav);
        let router = router_view(
            Route::Inbox,
            routes! {
                Route::Inbox => viso::view!("inbox.vs"),
                Route::Message { id } => viso::view!("message.vs", id: *id),
                Route::Settings => viso::view!("settings.vs"),
            },
        )
        .navigator(nav);
        viso::view!("shell.vs", nav: router)(cx);
    }
}
```

**4. 在 `.vs` 中驱动。** 外壳组件接收一个 `Navigator<Route>` input，并在页面出现的位置放一个 `RouterView`：

```vs [src/shell.vs]
import mail::Route

component Shell {
    input nav: Navigator<Route>
    state editing = false

    computed title: String = match nav.current() {
        Route::inbox => "Inbox"
        Route::message { id } => "Message {id}"
        Route::settings => "Settings"
    }

    view {
        Column {
            Row {
                width: fill
                padding: 8dp
                gap: 8dp
                align: center
                Button("Back") {
                    visible: nav.can_pop()
                    on click { let _ = nav.pop() }
                }
                Text(title)
                Button("Message 5") { on click { nav.push(Route::message { id: 5 }) } }
                Button("Settings") { on click { nav.replace(Route::settings) } }
                Toggle("Editing") { bind checked <=> editing }
            }
            RouterView {
                navigator: nav
                on back_requested(e) {
                    if editing { e.prevent_default() }
                }
            }
        }
    }
}
```

`Navigator` 不需要 import。它的方法：

| 方法 | 种类 | 作用 |
|---|---|---|
| `current() -> R` | 读取 | 栈顶的路由 |
| `can_pop() -> Bool` | 读取 | 是否有可返回的页面 |
| `depth() -> I64` | 读取 | 栈中的页面数 |
| `push(route)` | 命令 | 在栈顶打开 `route` |
| `replace(route)` | 命令 | 把栈顶页面换成 `route` |
| `pop() -> Bool` | 命令 | 返回一页 |
| `reset(route)` | 命令 | 让 `route` 成为唯一的页面 |

读取可以写在 view 和 computed 中，栈一变就更新，不论是谁改的。命令写在 action 和 handler 中；同一个 handler 里的多次导航一起生效。

行为要点：

- 页面以路由值为 key。仍在栈中的页面保留自己的 state：上例中打开邮件时，下面的收件箱仍保留草稿计数。
- 系统返回（Android Back、Escape、鼠标后退键）先把 `back_requested` 发给最内层显示多于一页的 `RouterView`。handler 没有调用 `e.prevent_default()` 就执行 pop。只剩根页面时，事件交给平台。
- 切换页面后，焦点移到新页面的第一个 heading，没有时移到页面根节点。

### 页面之间共享的 state

每个页面和外壳都是各自独立的视图，彼此不能通过 input 传递 state。它们都需要的 state 改用 `@shared`：示例的设置页选择签名和显示密度，消息页显示签名，外壳的工具栏随开关变化显示密度。

```vs [src/settings.vs]
component Settings {
    @shared("mail.compact")
    state compact = false
    @shared("mail.signature")
    state signature = "Sent from Viso"

    view {
        Column {
            padding: 16dp
            gap: 8dp
            Text("Settings")
            Toggle("Compact") { bind checked <=> compact }
            Button("Sign as Ann") { on click { signature = "Ann" } }
        }
    }
}
```

```vs [src/shell.vs]
// 外壳里，和其他 state 写在一起，并放进工具栏：
@shared("mail.compact")
state compact = false

Text(if compact { "Compact" } else { "Roomy" })
```

声明了 `@shared("mail.signature")` 的消息页，只要在修改之后推入，就会显示 `Ann`。规则见[共享 state](/zh/guide/state#sharing-state)。

## 深链接 {#deep-links}

在 `Viso.toml` 中声明应用能打开的 scheme：

```toml [Viso.toml]
[package.links]
schemes = ["mail"]
```

每个链接——启动应用的那个和之后到达的每一个——都会送到每个写了 `on open_url` handler 的节点。外壳用 [`viso::url`](/zh/reference/stdlib#viso-url) 读取它，再驱动 navigator：

```vs
import mail::Route
import viso::text::parse_int
import viso::url::{host, path}

component Shell {
    input nav: Navigator<Route>
    view {
        Column {
            // `mail://message/9` 和 `mail://settings` 在收件箱之上打开各自的页面，
            // 不管之前显示的是什么。
            on open_url(e) {
                let page = host(e.url)
                if page == "message" {
                    match parse_int(path(e.url).first() ?? "") {
                        Some(id) => {
                            nav.reset(Route::inbox)
                            nav.push(Route::message { id: id })
                        }
                        None => {}
                    }
                } else if page == "settings" {
                    nav.reset(Route::inbox)
                    nav.push(Route::settings)
                }
            }
            RouterView { navigator: nav }
        }
    }
}
```

同样的链接会先送到 `Application::on_open_url`，适合在 Rust 里解析的应用。那样就在 `build` 里保存 navigator，在那里驱动它：

```rust
// `Route::parse` 是应用自己的函数：`mail://message/9` → `Route::Message { id: 9 }`。
fn on_open_url(&mut self, cx: &mut EventCx<'_>, url: &str) {
    let (Some(nav), Some(route)) = (self.nav, Route::parse(url)) else {
        return;
    };
    // 链接在收件箱之上打开它的页面，不管之前显示的是什么。
    nav.reset(cx, Route::Inbox);
    if route != Route::Inbox {
        nav.push(cx, route);
    }
}
```

外壳的标题和返回按钮随之更新，因为它们读取了 `nav`。iOS 与 Android 的通用链接见 [打包](/zh/guide/packaging)。

## 对话框与 Sheet

提醒框、确认框和操作表一行就够了。平台负责绘制对话框，task 拿到回答：

```vs
import viso::dialog::confirm

task remove() -> Bool {
    await confirm({ title: "删除这个相册？", action: "删除", destructive: true })
}
```

见 [`viso::dialog`](/zh/reference/stdlib#viso-dialog)。内容要自己画的对话框，或 Sheet，是写在 view 中它所属位置的浮层，绑定到一个 `Bool`：

```vs
Modal {
    bind open <=> confirm
    Column {
        width: 360dp
        max_width: 90%
        gap: 12dp
        padding: 22dp
        corner_radius: 16dp
        background: theme.colors.surface
        semantics.role: dialog
        semantics.label: "Delete the album?"
        Text("Delete the album?") { font_size: 18sp; font_weight: bold }
        Row {
            gap: 8dp
            Button("Cancel") { on click { confirm = false } }
            Button("Delete") { on click { confirm = false } }
        }
    }
}

Sheet {
    bind open <=> sheet
    bind detent <=> detent
    detents: [40%, 90%]
    Column {
        width: fill
        height: fill
        padding: 20dp
        background: theme.colors.surface
        semantics.role: dialog
        semantics.label: "Share"
        Text("Share") { font_size: 18sp; font_weight: bold }
        Button("Close") { on click { sheet = false } }
    }
}
```

`Sheet` 默认从底部滑到某个 `detents` 位置；`edge: trailing` 是侧边面板，`edge: top` 是顶部横幅。浮层不要写在 `Scroll` 里面。参见 [组件参考](/zh/reference/widgets)。

## 随窗口调整

导航的形态常随窗口变化：宽窗口上列表与详情并排，手机上是页面栈。读取 `env.size_class` 来选择：

```vs
computed wide: Bool = env.size_class == Expanded

view {
    if wide {
        Row {
            width: fill
            height: fill
            ChatList { /* ... */ }
            ChatPane { /* ... */ }
        }
    } else {
        NavigationStack {
            width: fill
            height: fill
            bind current <=> chat_page
            ChatList { /* ... */ }
            ChatPane { /* ... */ }
        }
    }
}
```

尺寸类别见 [布局](/zh/guide/layout)。

源码：[examples/04-navigation](https://github.com/visoui/viso/tree/main/examples/04-navigation)、[examples/vcall](https://github.com/visoui/viso/tree/main/examples/vcall)、[examples/gallery](https://github.com/visoui/viso/tree/main/examples/gallery)。
