# 持久化

给 state 标上 `@persist("key")`，它就能跨越应用的生命周期：在 view 挂载之前加载，变化时保存。本页介绍规则、能存什么、类型变化后旧值如何延续，以及各平台上数据存在哪里。

## 持久化一个 state

在 `state` 上加 `@persist` 并给出键：

```vs [src/tally.vs]
export component Tally {
    @persist("tally.count")
    state count = 0
    state taps = 0

    view {
        Column {
            padding: 16dp
            gap: 8dp
            Text("{count} in all, {taps} this run")
            Button("Count") {
                min_width: 96dp; min_height: 32dp
                on click { count += 1; taps += 1 }
            }
        }
    }
}
```

存储数据是一项 capability，包必须在 `Viso.toml` 中获得授权：

```toml [Viso.toml]
[package]
name = "tally"
capabilities = ["storage.persist"]
```

这就够了：不用写 Rust，也不用初始化。`count` 跨启动累计；`taps` 每次运行从零开始。

```rust [src/main.rs]
use viso::prelude::*;

struct Tally;

impl Application for Tally {
    fn new(_cx: &mut AppCx) -> Self {
        Tally
    }

    fn build(&mut self, cx: &mut BuildCx<'_>) {
        viso::view!("tally.vs")(cx);
    }
}

fn main() {
    viso::run::<Tally>();
}
```

## 何时加载与保存

- **加载**：在 view 的节点树构建之前，所以第一帧就显示存储的值。还没有存过的键从 state 的初始化器开始。
- **保存**：第一次改动之后一秒，只写值有变化的 state。期间的改动——一次拖动、一阵连续输入——合并成一次保存。写盘在后台线程进行。
- **落盘**：应用进入后台、窗口关闭或应用退出时，待写的内容被刷新，应用会等到它们写入磁盘。

## 规则

| 规则 | 违反时 |
|---|---|
| `@persist` 标在 component 或 system 的 `state` 上 | `E9106` |
| 键是非空字符串字面量，在应用内唯一 | `E9106`，指向第一次使用处 |
| 包授予了 `storage.persist` | 编译期 `E9106` |
| 该 component 是 view 自身的根组件，而不是挂在另一个组件 view 里的子组件（一个键只对应一个值） | `E9106` |
| 类型可以存储 | `E9106`，并指出哪一部分不行 |
| 该 state 没有同时标 `@sensitive`（它绝不能写到磁盘） | `E9106` |

几乎所有值类型都能存储：数字、`Bool`、`String`、enum、record、`List`、`Option`、`Result`、tuple 与 range，可以任意嵌套。闭包不行，没有声明 snapshot 的 native handle 也不行。

把持久化的 state 放在 Rust 挂载的那个组件（`view!` 指定的组件）里，再以 input 向下传递。

## Record 与 List

整个 record 或 list 也一样持久化。larder 示例保存用户的偏好与菜谱：

```vs
export component Larder {
    @persist("larder.prefs")
    state prefs: Preferences = Preferences {}
    @persist("larder.mine")
    state mine: List<Recipe> = []

    state timers: List<KitchenTimer> = []

    // ...
}
```

存储的值带着自己的类型以及其中 record 与 enum 的结构，所以即使代码变了也能正确读回。

## 修改持久化 state 的类型

存储的类型与声明的类型不同时，Viso 按热重载所用的同一套规则转换：

| 从 → 到 | 结果 |
|---|---|
| 相同类型 | 保留 |
| 整数到更宽的整数，`F32` 到 `F64` | 保留 |
| 整数到其他整数或浮点 | 值能被精确容纳时保留 |
| `T` 到 `Option<U>` | 转换后成为 `Some` |
| `List<T>` 到 `List<U>`，`Option<T>` 到 `Option<U>` | 逐个元素转换 |
| record 新增了带默认值的字段 | 新字段取默认值；删除的字段丢弃 |
| enum | 按 variant 名对应；被删除的 variant 无法转换 |

其他情况写一个迁移函数，`from` 是旧类型在源码中的写法：

```vs
@migrate(from: "I64")
fn positive(old: I64) -> Bool { old > 0 }
```

函数恰好有一个旧类型的参数，并显式声明返回类型，即 state 的新类型。

没有任何办法转换时，state 从初始化器开始并报告问题。原来存储的值会保留到该 state 第一次改变，所以退回旧版本仍能读到它。

## 加载或保存失败时

值无法加载或转换、或写入失败，都不会让应用停下。state 使用初始化器，错误写到标准错误输出：

```text
[viso] error[E9111]: @persist `tally.count`: ...
```

在没有为应用提供数据目录的平台上，什么都不会被存储；第一个带持久化 state 的 view 会报告一次。

由以不同方式标识类型的 Viso 版本存下的值仍然能加载：它的 record 与 enum 按名字和你的对应。名字有歧义、或含有 native 类型的值，从初始化器开始并报告 `E9111`。

## 数据存在哪里

每个值是应用数据目录下 `persist/` 里的一个文件。`<app>` 是可执行文件名。

| 平台 | 目录 |
|---|---|
| macOS | `~/Library/Application Support/<app>/persist/` |
| iOS | 应用容器的 `Library/Application Support/persist/` |
| Linux 与 BSD | `$XDG_STATE_HOME/<app>/persist/`（缺省 `~/.local/state/<app>/persist/`） |
| Windows | `%LOCALAPPDATA%\<app>\persist\` |
| Android | 应用的 files 目录（`getFilesDir()`）下的 `persist/` |
| Web | 页面源的 `localStorage`，键以 `<app>/` 为前缀 |

文件先写到临时文件、同步后再 rename 到位，所以崩溃不会留下写了一半的值。开发时想重置应用，删掉它的 `persist/` 目录即可。

::: warning 注意
`@persist` 是普通的本地存储，没有加密。密码与 token 请放进平台钥匙串，例如用 `viso-secure-storage` 扩展（见 [扩展](/zh/ecosystem/extensions)）。
:::

## 游戏中的持久化

`@persist` 同样可以用在 `system` 的 state 上，用来保存最高分和设置：

```vs
export system Night implements Startup + FixedUpdate + CollisionListener {
    state points = 0
    @persist("best")
    state top = 0

    // ...
}
```

游戏的 state 在第一个 tick 之前加载。写入发生在 tick 边界，只写变化的值，缺省每秒至多一次，且从不阻塞 tick。挂起或关闭游戏时会刷新写入。参见 [游戏](/zh/guide/game)。

## 在 Rust 中持久化

Rust 代码使用同一个存储，不需要 `.vs` 文件，也不需要授予 capability：

```rust
fn build(&mut self, cx: &mut BuildCx<'_>) {
    // 从该键下存储的值开始，没有存储的值时从 `false` 开始。
    let dark: State<bool> = cx.persisted("settings.dark", false);

    // 下次启动时打开返回栈里原有的页面。
    let nav = router_view(Route::Inbox, routes! {
        Route::Inbox => inbox,
        Route::Message(id) => |cx| message(cx, *id),
    })
    .persist("main")
    .build(cx);
}
```

- **单元格：** `cx.persisted(key, initial)` 返回 `State<T>`，`T` 可以是 `i32`、`f32`、`bool`、`Rgba` 或 `String`。它在 build 时加载。如果存储的值是另一种类型（这个键的类型改过），存储的值保持不动，单元格从 `initial` 开始。它的保存方式和 `@persist` state 相同：第一次改动的一秒后保存；应用进入后台、窗口关闭或应用退出时落盘。
- **返回栈：** `RouterView::persist(name)` 在栈每次变化时保存它。路由类型通过 `Display` 写成文本，再通过 `FromStr` 读回，深链接可以用同样的文本。如果存储的某个路由已经解析不出来，栈就在它之前截止。如果连根路由也解析不出来，视图打开初始路由。
- **滚动位置：** 用 `Scroll::persist(key)`；手工构建的视口用 `cx.persist_scroll(viewport, key)`。视口在第一次布局量出内容后打开在存储的位置。如果视口所在的页面被别的页面盖住，要等这个页面显示出来才恢复位置。

Rust 侧的键和 `.vs` 的键存在同一处，分别带前缀 `state/`、`route/` 和 `scroll/`。

## 热重载

热重载保留已经加载的值。应用运行期间新标上 `@persist` 的 state 会按键加载存储的值。在 `viso run` 下修改 Rust 代码会重启应用。旧进程结束前会写入所有等待保存的内容，所以新进程打开时，持久化的单元格、返回栈和滚动位置都和原来一样。没有调用 `persist` 的路由视图重新打开初始路由。参见 [热重载](/zh/guide/hot-reload)。

## 测试

示例的测试把存储换成内存中的实现（来自 `viso-view` crate，作为 dev-dependency），每个测试从空开始，还能检查写进去了什么：

```rust
use viso_view::persist::{MemoryStore, SharedStore};

let memory = MemoryStore::default();
viso_view::install_persistence(Some(SharedStore::new(memory.clone())));
// 挂载 view、点击，然后：
assert_eq!(memory.keys(), ["tally.count"]);
```

源码：[examples/persist](https://github.com/visoui/viso/tree/main/examples/persist)。
