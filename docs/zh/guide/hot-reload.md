# Hot reload

`viso run` 让你的应用在你工作时一直运行：保存一个 `.vs` 文件，改动就出现在运行中的应用里，状态完好无损。本页说明哪些改动原地生效、哪些状态会保留、哪些需要重新构建，以及为什么 release 构建里这一切都不存在。

## 一张图看懂 {#how-it-works-in-one-picture}

```text
you save a file
      │
      ▼
viso run (on your machine)
      │  compile, type-check, validate
      ├── .vs view / behavior / shader ──▶ typed patch ──▶ applied at the next frame
      ├── message catalog              ──▶ typed patch ──▶ applied at the next frame
      ├── asset / font                 ──▶ resource patch, decoded off the UI thread
      └── Rust                         ──▶ rebuild in the background ──▶ warm restart
```

编译器跑在你的机器上，而不是应用里。应用收到的是一个已经检查过的小 patch，并在帧边界原子提交。编译不过的编辑永远到不了应用。

## 哪些改动原地生效 {#what-reloads-in-place}

| 你改了 | 会发生什么 | 状态 |
|---|---|---|
| `.vs` 文件（布局、样式、文字、handler、computed 值、结构） | 原地打 patch | 保留 |
| `.vs` 文件里声明的 shader | 在 UI 线程之外编译，在帧边界换上 | 保留 |
| `i18n/*.toml` | 原地打 patch | 保留 |
| `assets/` 下的图片、SVG 或字体 | 重新加载；只有显示它的节点重绘 | 保留 |
| `.vs` 里的游戏 system | 在两个 fixed tick 之间打 patch | 保留 World 和兼容的 system state |
| Rust 代码，包括 `ui!` 和 `component!` 的内容 | 重新构建，然后 [warm restart](#rust-changes-warm-restart) | 带过去 |

一次 `.vs` 编辑从编译完成到生效通常只要几毫秒。结构性编辑——加一个节点、给子树套一层 `Column`、加一个 `if`——也是 patch，不是重启。

::: tip 提示
`.vs` 文件原地生效；内联的 `ui!` 和 `component!` 是 Rust 代码，要走 Rust 重新构建。页面、主题和大组件放在 `.vs` 文件里，循环最快。
:::

## 哪些状态会保留 {#what-state-is-kept}

状态按声明的身份匹配——所属组件和 state 名——而不是按行号。挪动代码、添加兄弟节点、调整成员顺序，所有值都在。

- **类型不变**：原样保留。
- **安全转换**：保留并转换——更宽的整数（`I32` → `I64`）、`F32` → `F64`、`T` → `Option<T>`、record 新增了带默认值的字段、enum 的 variant 重新排序。
- **不兼容**：只有这一个 state 回到初始值，其余 reload 照常生效，并给出一条点名该 state 的警告（`E5101`）。
- **改名或删除**：改名的 state 就是新 state，从初始值开始。
- **新增**：新 state 从初始值开始；patch 没有丢失任何值，所以它是普通 patch，不是 scoped reset。

`viso run` 会写出每次 patch 对 state 做了什么：

```text
✓ src/counter.vs patch r3 -> r4   2 ms   reset `label`, added `extra`, renamed `count` -> `taps` (from its initializer)   (scoped reset)
```

一个组件在同一次编辑中失去它唯一一个某类型的 state、又新增一个该类型的 state 时，报告为改名。JSON `dev` event 在 `states` 下带同样的名字（`reset`、`added`、`dropped`、`renamed`）；只有名字，不带值。

除了你声明的 state，Viso 还会带上用户正在进行的操作：哪个节点有焦点、滚动位置、正在编辑的文字（包括选区和输入法组字）、选中的 tab 或导航子页面，以及进行中的过渡动画。

### 手动迁移状态 {#migrating-a-state-by-hand}

类型变化没有自动转换时，写一个迁移函数。reload 提交时它会以旧值运行一次：

```vs
@migrate(from: "I64")
fn positive(old: I64) -> Bool { old > 0 }
```

原来是 `I64` 的 `Bool` state 现在以 `old > 0` 开始，而不是被重置。

## 编辑被拒绝时 {#when-an-edit-is-rejected}

无法解析、类型检查或校验失败的编辑会被整体拒绝：

- 运行中的应用保持最后一个好的版本，毫发无损；
- `viso run` 打印诊断，带诊断码和位置；
- 应用在窗口上方显示错误，直到你修好或撤销这次编辑。

永远不会只应用一半：一个涉及多个文件、或同时涉及 view 和游戏的 patch，要么全部提交，要么全部不提交。

## Rust 改动：warm restart {#rust-changes-warm-restart}

Rust 是提前编译的，所以 Viso 不往运行中的进程里注入机器码。它的做法是：

1. `viso run` 在后台重新构建，旧应用继续运行。
2. 构建失败时，你看到 rustc 的错误，旧应用照常运行。
3. 构建成功时，旧应用交出一份状态快照后退出；新构建启动，并在第一帧之前恢复状态。

快照里有每个 view 和游戏的状态、你的 Rust `build` 分配的 state cell（按分配位置匹配）、焦点、滚动、文本编辑，以及窗口的大小和位置。在空闲的机器上，应用不可用的时间不到 200 ms。

应用自己持有的状态——比如 Rust 结构体里的导航栈——用 `AppCx::dev_state` 注册：

```rust
impl Application for App {
    fn new(cx: &mut AppCx) -> Self {
        cx.dev_state(
            "history",
            || save_history(),            // old process: capture as bytes
            |bytes| load_history(bytes),  // new process: restore
        );
        App
    }
    // …
}
```

不在 `viso run` 下时，这两个闭包会被丢弃，永远不会被调用。

## 跨 session 保留状态 {#keeping-state-between-sessions}

默认情况下，快照只存在 `viso run` 的内存里。想明天接着今天的进度，加上 `--keep-state`：

```bash
viso run --keep-state
```

停止 session 时，应用状态会写到 `target/viso/dev/` 下，只有你本人可读；下一次 `viso run --keep-state` 会恢复它。绝不能落盘的状态用 `@sensitive` 标记——它会被排除，所有 secure 输入框的文字也一样：

```vs
component Login {
    @sensitive state token = ""
    state user = ""
}
```

用 `AppCx::dev_state` 注册的内容永远不会落盘：它只在 warm restart 之间交接，所以下一个 session 会从头开始。Rust 分配的 `State<String>` 的文本同样如此：Rust 没有 `@sensitive`，所以它的文本跨 warm restart 保留，但不写入磁盘。

## 所有 target 上的 hot reload {#hot-reload-on-every-target}

`viso run ios`、`viso run android` 和 `viso run web-gpu` 跑的是和桌面同一种 dev session：`.vs` 编辑原地打 patch，Rust 编辑在新构建打包安装完之后 warm restart。

DOM 类的 Web target 则是重建页面：`web-dom` 下，`.vs` 编辑会重写页面并刷新，不重新编译 Rust；`web-hybrid` 下，`.vs` 编辑会重新构建应用并刷新页面。见 [Web](/zh/guide/web)。

## 在某次 session 里关掉它 {#turning-it-off-for-a-session}

```bash
viso run --no-hot-reload
```

session 照常监视、编译每次编辑并报告诊断，但什么都不发给应用。用它来判断问题出在 reload 还是你的代码本身。

## Release 构建里没有这些 {#release-builds-have-none-of-this}

Hot reload 是 **dev** 构建的属性，不是运行时开关：

| | `dev`（`viso run` 构建的） | `release`、`shipping` |
|---|---|---|
| Dev runtime 和 patch 接收器 | 编译进去 | 不存在 |
| 接收 patch 的网络监听 | 有 | 不存在 |
| View 的行为 | bytecode，可被 patch 替换 | 编译成 Rust |
| 启动时解析 `.vs` | 无 | 无 |

没有任何设置能在 release 或 shipping 构建里重新打开 hot reload——`Viso.toml` 会拒绝这样的配置——release 的帧循环里也没有为它准备的每帧检查。`viso run` 永远构建 `dev`，没有 `--release`；要试 release 构建，用 [`viso build --release`](/zh/reference/cli#viso-build) 或 [`viso package`](/zh/guide/packaging)。

::: details 详情
`viso run` 绑定一个 loopback 端口，并把地址和每个 session 随机生成的 token 交给启动的应用。应用连上后，报告它挂载了哪些 `.vs` 文件、是用哪份源码构建的，之后就开始接收 patch。token 不对的连接会被直接丢弃。在模拟器上，同一条通道会被转发；在浏览器里，页面连回提供它的 dev server。
:::

## 下一步 {#next}

- [`viso run` 的选项](/zh/reference/cli#viso-run)
- [调试运行中的应用](/zh/guide/debugging)
- [排查编辑不生效的问题](/zh/guide/troubleshooting#an-edit-does-not-show-up)
