# 异步任务

view 在 `action` 中修改 state，在 `task` 中等待，用 `effect` 响应变化，用 `resource` 按 key 加载数据。异步工作归启动它的组件所有：组件消失时它被取消，结果总是以普通 state 变化的形式回到 UI。

## 基本构件

| 声明 | 是什么 | 能否 `await` | 写 state |
|---|---|---|---|
| `action` | 同步的变更单元，一个 transaction | 否 | 是 |
| `task` | 可挂起、返回一个值的计算 | 是 | 否，它返回结果 |
| `start` | action 用来运行 task 的语句，附带处理结果的 handler | — | handler 可以写 |
| `effect` | 在所列值的变化提交之后运行的代码 | 否 | 在 `transaction { }` 内 |
| `resource` | 按 key 加载的数据，带 loading、ready、error 等状态 | 由 loader 进行 | — |

## Action

action 同步运行，把它的写入作为一个 transaction 提交；出现故障时整个 transaction 回滚。同一个输入事件运行的 handler（事件冒泡时节点自身及其祖先的）共用一个 transaction：后面的 handler 出现故障时，前面 handler 的写入也一起回滚，其余 handler 不再运行。computed、effect 和 UI 在提交之后统一更新一次。

```vs
action increment(by: I64 = 1) {
    count += by
    emit changed(count)
}
```

action 不能 `await`。要等待什么，就在 action 里启动一个 task。

## Task 与 `start`

task 的声明和函数一样，可以 `await`。action 用 `start` 运行它，用 `as` 命名一个槽位，并处理结果：

```vs
import viso::time

export component Larder {
    state notice = ""
    state showing = false

    // 提示显示三秒。
    task linger() -> I64 {
        await time::sleep(3s)
        0
    }

    // 显示 `message`；后来的提示各自显示三秒。
    action show(message: String) {
        notice = message
        showing = true
        start linger() as lingering {
            policy = [TaskPolicy::keep_latest]
            success (_v) { showing = false }
        }
    }

    view { /* ... */ }
}
```

返回 `Result` 的 task 可以用 `error` handler 处理 `Err`，任何 task 都可以有 `cancelled` handler：

```vs
task send(attempt: I64) -> Result<String, String> {
    await time::sleep(600ms)
    if attempt == 1 { return Err("The server is busy. Try again.") }
    Ok("ok")
}

action submit() {
    phase = Phase::sending
    tries += 1
    start send(tries) as sending_job {
        policy = [TaskPolicy::keep_latest]
        success (_v) { phase = Phase::done }
        error (why) { phase = Phase::failed(why) }
        cancelled { phase = Phase::editing }
    }
}
```

要点：

- task 启动时取得参数以及组件 input 与 state 的快照。它不能写 state，而是交回结果。
- 每个 handler 都在 UI 上以新的 transaction 运行，读到的是当前 state，可以随意写入。
- action 不等待：`start` 立即返回。
- `start` 只接受 task 调用，不接受函数或 action。

## Task 策略

命名槽位（`as slot`）持有正在运行的 task。`policy` 决定同一槽位上已有 task 在运行时，新的 `start` 怎么处理：

| 策略 | 已有 task 运行时的新 start |
|---|---|
| `TaskPolicy::keep_latest` | 取消正在运行的（其 `cancelled` handler 会运行），启动新的 |
| `TaskPolicy::drop_new` | 被忽略 |
| `TaskPolicy::queue` | 排队，一次一个 |
| `TaskPolicy::parallel(n)` | 至多 `n` 个同时运行，其余排队 |

有了 `keep_latest`，边输入边搜索不用额外代码就是正确的：每次按键重新开始搜索，只有最后一次查询的结果会落地。

```vs
task search(q: String) -> List<String> {
    await time::sleep(400ms)
    let mut out: List<String> = []
    for f in fruits() { if f.contains(q) { out.push(f) } }
    out
}

action look(q: String) {
    start search(q.trim().to_lowercase()) as searching {
        policy = [TaskPolicy::keep_latest]
        success (list) { found = list }
        cancelled { superseded += 1 }
    }
}
```

```vs
TextInput {
    placeholder: "Type a fruit"
    bind value <=> query
    on changed(e) { look(e.value) }
}
```

一个 `start` 块恰好只能有一个策略，而且只能用在命名槽位上（否则报 `E4302`）。

## 定时器与时钟

`viso::time` 提供定时所需的一切：

| Native | 种类 | 作用 |
|---|---|---|
| `time::sleep(d)` | task | 等待 `Duration` `d`（`100ms`、`3s`） |
| `time::now()` | action | 宿主时钟已运行的秒数，`F64` |
| `Stopwatch::start()`、`.elapsed_ms()` | handle | 测量一段时间 |

`sleep` 由帧时钟计时，所以在 headless 测试中是确定的。重复定时器就是在 `success` 里启动下一次的 task：

```vs
task tick() -> I64 {
    await time::sleep(100ms)
    1
}

// 运行时按十分之一秒计数。
action step() {
    start tick() as ticker {
        policy = [TaskPolicy::keep_latest]
        success (_n) {
            if running {
                ticks += 1
                step()
            }
        }
    }
}
```

## Effect

effect 在 transaction 提交之后、当 `when (...)` 中所列的值发生变化时运行。view 用它响应不是自己造成的变化，比如一个新的 input：

```vs
component Composer {
    input chat: I64
    state draft = ""

    // 新打开的会话从空输入框开始。
    effect fresh when (chat) {
        transaction {
            draft = ""
        }
    }

    view { /* ... */ }
}
```

何时运行由 `run` 决定：

| 策略 | 运行时机 | 何时为缺省 |
|---|---|---|
| `EffectRun::mount` | 组件挂载时运行一次 | 没有 `when` 时 |
| `EffectRun::change` | 所列值每次变化时，挂载时不运行 | — |
| `EffectRun::mount_and_change` | 挂载时以及每次变化时 | 有 `when` 列表时 |

```vs
effect note_count when (count) run EffectRun::change {
    transaction {
        runs = untracked(runs) + 1
    }
}
```

规则：

- 依赖恰好就是 `when` 列表。在 body 中读取其他响应式值会得到诊断，除非包在 `untracked(...)` 里。
- effect 只能在 `transaction { ... }` 内写 state 或调用组件 action，写入在下一帧生效。
- effect 可以以 `cleanup { ... }` 块结尾。cleanup 在 effect 再次运行之前、组件消失时以及热重载替换它之前运行，不能写 state。
- 连续 16 帧只因自己的写入而被唤醒的 effect 会被停止并报告（`E4202`）。

effect 也可以启动工作：larder 的计时器页面在运行中的计时器数量变化时重新开始一秒一次的时钟。

```vs
effect clock when (running) {
    transaction { if running > 0 { tick() } }
}
```

## Resource

resource 是按 key 加载的数据。key 变化时重新加载，任何时候都处于五种状态之一，view 用 `match` 分别显示：

```vs
export component ProfileCard {
    state who: U32 = 0

    task fetch(id: I64) -> Result<Profile, String> {
        await time::sleep(700ms)
        Ok(person(id))
    }

    resource profile: Resource<Profile, String> {
        load = fetch(who as I64 + 1)
        key = who
        policy = [ResourcePolicy::keep_latest, ResourcePolicy::cache_for(30s)]
    }

    view {
        Column {
            match profile.state {
                ResourceState::idle => { Text("Nothing asked for yet.") }
                ResourceState::loading => { Spinner { label: "Loading" } }
                ResourceState::ready(p) => { Text(p.name) }
                ResourceState::error(why) => {
                    Column {
                        Text(why) { color: theme.colors.error }
                        Button("Try again") { on click { profile.reload() } }
                    }
                }
                ResourceState::reloading(p) => { Text(p.name) { opacity: 0.5 } }
            }
        }
    }
}
```

`load` 与 `key` 必须给出。只有当 key 仍是加载时的那个，结果才会写入，所以过期的结果永远不会覆盖新的。`profile.reload()` 绕过缓存重新加载当前 key，原先有值时期间显示 `reloading(v)`；这里的 "Try again" 就是这样重试的。它和写入一样，只能写在 action 或 handler 里。

| 策略 | 作用 |
|---|---|
| `ResourcePolicy::keep_latest` | key 改变时取消进行中的加载 |
| `ResourcePolicy::debounce(d)` | 等 key 稳定 `d` 之后才加载 |
| `ResourcePolicy::cache_for(d)` | 每个结果缓存 `d`；回到某个 key 时立即显示 |
| `ResourcePolicy::cache_errors` | 错误也缓存（需要 `cache_for`） |

`scope = ResourceScope::shared` 让该组件的所有实例按 key 共享一次加载和一份缓存；缺省的 `ResourceScope::component` 让每个实例各自加载。

## 网络请求

`.vs` 没有内建 HTTP。应用改为向 view 提供用 Rust 写的领域函数，比如 `search(query)` 或 `profile(id)`，用 `viso-net` 扩展实现：它通过各平台自己的网络栈发送请求。native `task` 返回一个 future，`.vs` 像等待其他 task 一样 await 它。

```rust [src/lib.rs]
use viso::native::{NativeLibrary, native};

static OSM: NativeLibrary = NativeLibrary {
    path: "osm",
    version: 1,
    functions: &[
        // The places a query names, those near the view first.
        native!(task "search" async |_cx, query: String, lat: f64, lon: f64, zoom: f64| -> Result<Vec<Place>, String> {
            Ok(async move { Ok(osm::search(query, lat, lon, zoom).await) })
        })
        .requires(&["network.http"]),
    ],
    types: &[Place::TYPE],
    traits: &[],
    derives: &[],
    widgets: &[],
    session: None,
};
```

```rust [src/osm.rs]
async fn get(request: viso_net::RequestBuilder) -> Result<Json, String> {
    let response = request.send().await.map_err(|e| e.to_string())?;
    if !response.is_success() {
        return Err(format!("The server answered {}", response.status()));
    }
    response.json::<Json>().await.map_err(|e| e.to_string())
}
```

```vs [src/app.vs]
import osm::{Place, search}

task find_places(q: String, la: F64, lo: F64, z: F64) -> Result<List<Place>, String> {
    await search(q, la, lo, z)
}

action run_search() {
    busy = true
    start find_places(query.trim(), at_lat, at_lon, at_zoom) as looking {
        policy = [TaskPolicy::keep_latest]
        success (answer) { busy = false; results = answer }
        error (e) { busy = false; problem = e }
    }
}
```

函数声明 `network.http` capability，包授予它。Android release 构建还需要网络权限：

```toml [Viso.toml]
[package]
name = "osm-map"
capabilities = ["network.http"]

[package.permissions]
network = "Loads the map and looks up places from OpenStreetMap"
```

URL、鉴权、重试与解码都留在 Rust 里；view 看到的是类型化的 record 和一个 `Result`。编写 native library 见 [Rust 集成](/zh/guide/rust-integration)，完整应用见 osm-map 示例。

## 取消

task 会被自动取消：

- `keep_latest` 槽位在已有 task 运行时启动了新的；
- 启动 task 的组件被卸载（页面关闭、`if` 变为 false、`for` 的条目被移除）；
- 热重载替换了代码（各 `cancelled` handler 先以旧代码运行）。

被新 task 取代或因热重载被取消时，`cancelled` handler 会运行；组件已不存在时，它的任何 handler 都不运行。取消不是错误。

task 运行中发生 fault（溢出、除零、越界等程序错误，不是 `Err`）时，它结束且不交付结果：`cancelled` handler 会运行，所以 `sending` 之类的阶段不会卡住，fault 也会被报告。loader 发生 fault 的 resource 回到加载前的状态：`reloading(v)` 回到 `ready(v)`，`loading` 回到 `idle`。native task 通过丢弃其 future 来取消，对 `viso-net` 而言就是取消请求。

## Rust 中的异步

Rust 代码通过 `EventCx::spawn_then` 使用同一套机制：运行一个 future，再在 UI 上带着它的输出回调：

```rust
// `fetch_count()` 是你自己的 `async fn`，返回 `i32`。
let loaded = cx.state_of(0);
cx.component(&button("Load").on_click(move |ev| {
    ev.spawn_then(fetch_count(), move |cx, n| {
        loaded.set(cx, n);
    });
}));
```

future 不需要自带异步运行时。`spawn_then` 返回 task 的 id，`ev.cancel_task(id)` 丢弃它，回调就不会运行。定时器就是一次 sleep：`viso::time::sleep(d)` 和 `.vs` 的 `time::sleep` 走同一个帧时钟。

```rust
let hint = cx.state_of(false);
cx.component(&button("Show hint later").on_click(move |ev| {
    ev.spawn_then(viso::time::sleep(Duration::from_secs(2)), move |cx, ()| {
        hint.set(cx, true);
    });
}));
```

`cx.effect(node, |cx| ..)` 在本帧之后运行 body，之后每当 body 读过的 state 变化就再运行一次。它用 `cx.spawn` 或 `cx.spawn_then` 启动的 task 属于这一次运行：effect 再次运行或 `node` 被移除时取消。`cx.on_cleanup(|cx| ..)` 注册一个可以写 state 的撤销操作，在下一次运行之前、以及 `node` 被移除之后运行。

```rust
let query = cx.state_of(String::new());
let results = cx.state_of(0);
let list = /* … 显示结果的节点 … */;
cx.effect(list, move |cx| {
    let q = query.get(cx).unwrap_or_default();
    // 再次输入会取消上一次搜索：即防抖。
    cx.spawn_then(async move {
        viso::time::sleep(Duration::from_millis(300)).await;
        search(&q).await
    }, move |cx, n| {
        results.set(cx, n);
    });
    None
});
```

参见 [Rust 集成](/zh/guide/rust-integration)。

源码：[examples/05-async](https://github.com/visoui/viso/tree/main/examples/05-async)、[examples/gallery](https://github.com/visoui/viso/tree/main/examples/gallery)（tasks 与 resources 页面）、[examples/larder](https://github.com/visoui/viso/tree/main/examples/larder)、[examples/osm-map](https://github.com/visoui/viso/tree/main/examples/osm-map)。
