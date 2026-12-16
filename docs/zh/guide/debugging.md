# 调试

Viso 让你在终端里看清运行中的应用：节点树以及每个节点在哪声明、某个节点为什么重绘、上一帧画了什么、一帧里每个阶段花了多久。本页介绍 `viso inspect`、`viso profile`、`viso dump`、`viso preview` 以及游戏相关命令。

这些命令都可以连接你机器上的 `viso run` session，也可以自己启动一次 **headless 运行**——不需要 session。加上 `--json` 后它们输出机器可读的事件，[编辑器扩展](/zh/guide/editor-setup)的 Inspector 和 Profile 视图就是这样做出来的。

## `viso inspect`

保持 `viso run` 运行，另开一个终端：

```bash
viso inspect                  # attach and follow what happens in the first window
viso inspect tree             # every node, window by window, with its box and source
viso inspect query '#save'    # the nodes a selector selects
viso inspect node '#save'     # everything the app holds for them
viso inspect frame            # what the last frame drew: counters, batches, caches
viso inspect state            # each state's value, and what reads it
viso inspect events           # input, focus changes, nodes marked dirty and why
viso inspect lint             # controls with no name, cut-off text, low contrast, overlaps
viso inspect drive 'click "Save"'   # play scenario steps against the running app
```

### 节点树 {#the-tree}

```bash
viso inspect tree
```

按深度缩进、每行一个地打印所有节点——类型、名字和样式，声明它的 `.vs` 行，它的盒子，以及无障碍角色和标签：

```text
Button#save.Primary  src/home.vs:16:13  [24, 180 120×40]  button "Save"
```

### 选择器 {#selectors}

选择器的写法类似 CSS：

| 选择器 | 选中 |
|---|---|
| `Button`、`Card` | 某种 widget 类型的节点，或你某个组件的根节点 |
| `#save` | 声明为 `node save: …` 的节点 |
| `.Primary` | 应用了某个样式的节点 |
| `[role=check_box]`、`[checked]` | 按属性：`role`、`label`、`hint`、`value`、`checked`、`selected`、`expanded`、`focused`、`focusable`、`shown`、`kind` |
| `Toolbar Button` | 后代 |
| `Toolbar > Button` | 直接子节点 |
| `A, B` | 任一 |

```bash
viso inspect query 'Toolbar > Button'
viso inspect query '[role=check_box][checked]'
viso inspect node 12:1          # a node by its ID, index:generation
```

同样的选择器也能用在 [UI scenario](/zh/guide/testing#finding-nodes) 里。

### 它为什么重绘？ {#why-did-this-repaint}

```bash
viso inspect node '#count'
```

显示应用为某个节点持有的一切：解析后的布局、样式和内容；它在窗口坐标和局部坐标下的盒子；有滚动或平移的祖先链；当前的 dirty class；交互状态（hovered、pressed、focused……）；事件到达它的路由；**它绑定的 state**，包括当前值和声明位置；以及它产生的绘制 primitive 和这些 primitive 落入的 draw batch。

要实时观察：

```bash
viso inspect events
```

```text
#12    f3     input  pointer_down (60, 20) → Button#tap 6:0
#14    f4     dirty  Text#count 5:0  measure, layout, paint, semantics  ← state taps = 2  src/app.vs:2:5
#15    f4     focus  none → TextInput#name 9:0
```

每一行是一个输入事件及它经过的节点、一次焦点移动，或一个被标记为 dirty 的节点——附上它失效的 class 和原因：state 写入、computed 值、动画、任务完成、reload、资源、窗口变化。`--seconds <S>` 在指定时长后停止。

`viso run --inspect` 会在 `viso run` 的终端里打印同样的事件流。

### 这一帧画了什么？ {#what-did-the-frame-draw}

```bash
viso inspect frame
```

报告窗口的上一帧：计数（节点、primitive、draw call、batch、instance、上传字节、被裁掉的 primitive）、按提交顺序列出的每个 draw batch、它重绘的 damage 区域，以及它持有的 GPU 资源和缓存——pipeline、字形图集、shaped run、已解码和已驻留的资源。`--window <N>` 选择另一个窗口。

### state 里存着什么？ {#what-does-a-state-hold}

```bash
viso inspect state
viso inspect state items --json
```

列出一个窗口的 state：先逐个 View 列出，再列出应用 Rust 代码分配的 cell。Rust cell 以分配它的那一行命名：

```text
window 0: 2 states
src/app.vs
  taps: I64 = 2  src/app.vs:2:5
      read by 5:0 (measure, layout, paint, semantics)
rust
  src/main.rs:20 = true
      read by 1 effect
```

值按源码的写法显示：文本显示文本本身，list 显示它的元素，record 按声明顺序显示字段，每种最多显示 32 个。每个 state 下面一行列出读取它的东西：它变化时标记的节点及失效的 class，以及读取它的 computed、effect 和 structure hook（控制流、router view）各有几个。给出名字时只列出这个名字的 state。`--window <N>` 选择另一个窗口。headless 运行只列出 View 的 state。

### 用户会在哪里卡住？ {#what-would-trip-a-user-up}

```bash
viso inspect lint
viso inspect lint --rule low-contrast --target headless --scenario login
```

会检查每个窗口里的四类问题：

| 规则 | 找出 |
|---|---|
| `unnamed-interactive` | 能获得焦点或可操作、却既没有自己的 label、里面也没有文字的节点 |
| `truncated-text` | 被盒子截掉、丢了行或以省略号结尾的文字 |
| `low-contrast` | 与下方背景对比度低于 4.5:1（24 px 起为 3:1）的文字，即 WCAG 的要求 |
| `overlap` | 同一层里可见区域互相交叠的两个控件 |

每条结果都会给出节点及其源码位置。`--rule` 选择规则（可以重复给多个）。有结果时退出码为 `1`，所以配合 headless 运行可以直接当作 CI 检查。

### 驱动运行中的应用 {#drive-the-running-app}

`viso inspect drive` 把 [scenario 步骤](/zh/guide/testing#steps)播放到运行中应用的第一个窗口上，每步都等应用安定后执行，并逐条报告：

```bash
viso inspect drive 'click button "Sign in"' 'wait for "Welcome"'
viso inspect drive 'clock pause' 'click "Menu"' 'clock advance 120' 'expect "Settings"'
viso inspect drive --file tests/ui/login.tape --json
```

```text
ok    click button "Sign in"
ok    wait for "Welcome"
```

第一个失败的步骤会结束播放并以 `1` 退出；用 `clock pause` 停住的时钟在步骤结束后会恢复。想把应用手动带到某个状态——或者让 agent 来做——再用 `inspect` 查看时，它很顺手。`drive` 需要一个 `viso run` session。

### 不需要 session {#without-a-session}

除 `drive` 之外，任何 `inspect` 命令加上 `--target headless` 都可以 headless 运行，还可以先播放一个 UI scenario：

```bash
viso inspect tree --target headless
viso inspect query 'Text' --target headless --scenario clicks
viso inspect events --target headless --scenario login
```

要连接模拟器上的 session，传 `--target ios` 或 `--target android`（有多个时再加 `--device`）。`viso inspect --run` 会替你启动 `viso run`，在应用连上后自动附加；`--attach <id>` 按 `viso run` 报告的 ID 选择 session。

## `viso profile`

```bash
viso profile                              # five seconds of the running app's frames
viso profile --frames 600                 # exactly 600 frames
viso profile ios --device iphone --seconds 10
viso profile headless --scenario scroll   # a headless run playing a scenario
viso profile --chrome trace.json          # also a Chrome trace, for Perfetto
viso profile --drive resize --frames 120  # the cost of resizing, frame by frame
```

它为每一帧记录各阶段的耗时——`input`、`flush`、`text`、`layout`、`style`、`paint`、`semantics`、`upload`、`submit`——GPU 时间，以及这一帧做了什么：节点数、dirty 节点、重新测量和重新布局的节点、primitive、draw call、batch、pipeline 切换、上传、shaped run、字形光栅、damage。汇总给出每项的 p50、p95 和最大值。对游戏，它还会按阶段、按 system 采样每个 fixed tick。

完整 trace 写在 `target/viso/traces/` 下（或 `--output <path>`）；`--chrome <path>` 另外写一份 Chrome trace-event JSON，供 Perfetto 或 `chrome://tracing` 打开。

`--drive` 在采样期间每帧让窗口经历一次变化，所以测到的正是它的代价：`resize`、`rescale`（DPI 变化）或 `recreate`（surface 丢失后重建）。

### 统计内存分配 {#counting-allocations}

要统计每帧的堆分配次数，在应用里装上计数分配器：

```rust [src/main.rs]
#[global_allocator]
static ALLOCATOR: viso::alloc::Counting = viso::alloc::Counting::system();
```

### 在屏幕上显示帧时间 {#frame-time-on-screen}

```bash
viso run --profile-frame
```

在每个窗口角落画出帧时间和 GPU 时间（最近一秒的 p50/p95），并在终端每秒打印一行。

::: warning 注意
dev 构建没有优化，模拟器的计时也不能代表真机。要拿来对比的数字，请 profile headless 运行或 release 构建。目前 GPU 时间由 Metal 后端和 headless 运行报告，其他后端列为不可用。
:::

## `viso dump`

编译器的中间形式——用来理解一个 view 最终变成了什么，或者报告编译器 bug：

```bash
viso dump ui-ir src/app.vs           # the view a file mounts, node by node
viso dump reactive-ir Counter        # what each state of Counter invalidates
viso dump behavior-ir --symbol App.increment src/app.vs
viso dump module-graph               # every module and its imports
viso dump hir src/app.vs --out hir.txt
```

| 种类 | 显示 |
|---|---|
| `ast` | 语法树 |
| `hir` | 类型化 HIR：成员及其类型、effect 和读取 |
| `ui-ir` | 每个 view 的 retained 树模板 |
| `reactive-ir` | 绑定边，以及每个响应式源会使什么失效 |
| `behavior-ir` | handler 和 computed 值编译成的代码 |
| `shader-ir` | 检查过的 shader 程序 |
| `system-ir` | 按调度顺序排列的游戏 system，及其 hook 和 state |
| `module-graph` | 模块、它们的文件、import 和声明 |

想知道"这个 state 一变会影响到哪些东西"，`reactive-ir` 是最快的答案。

## `viso preview`

在最小的 capability 集合下，headless 地单独显示某个 `.vs` 文件的组件——适合生成的代码：

```bash
viso preview gen/card.vs
viso preview gen/card.vs Card --grant clipboard.write
```

view 只拿到 `ui.basic`、`gpu.draw.sandboxed` 和 `asset.read.package`，外加每个 `--grant`。调用其他任何东西都会被报告（`E6103`）并回滚，view 继续运行。结果是 `target/viso/preview/` 下的一张 PNG 和一棵树。

## 游戏 {#games}

对于带[游戏 system](/zh/guide/game) 的项目，可以和 `viso run` 正在运行的游戏交互：

```bash
viso game peek movement Player.score               # read any state of a system
viso game record movement --output runs/jump.tape  # restart the World, record 10 s of play
viso game record movement --output runs/long.tape --seconds 30
viso game replay movement --seconds 3              # rerun the last 3 s on the code running now
```

`movement` 按 `.vs` 文件指定游戏。`replay` 是改逻辑时的利器：改一个 system，保存，然后在新代码上重放刚才几秒的操作。录下的 tape 可以用 `viso test game --tape runs/jump.tape` 回放。

## 看看 CLI 都运行了什么 {#see-what-the-cli-runs}

```bash
viso build -v
```

`--verbose` 打印解析后的配置、`viso` 运行的每个外部程序及其参数，以及每个阶段的耗时。secret 显示为 `<hidden>`。

## 下一步 {#next}

- [编辑器配置](/zh/guide/editor-setup)：VSCode 里的 Inspector、Events 和 Profile 视图。
- [`viso inspect` 和 `viso profile` 的选项](/zh/reference/cli#viso-inspect)
