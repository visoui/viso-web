# 测试

`viso test` 运行 Viso 项目里的各种测试——Rust 单元测试、UI scenario、快照比对和确定性的游戏 tape——全部 headless、并行，在每台机器上结果一致。本页介绍每种测试怎么写、怎么跑。

## `viso test`

```bash
viso test                  # every domain: unit, ui, game
viso test unit             # cargo test
viso test ui               # every scenario under tests/ui/
viso test ui clicks        # one scenario: tests/ui/clicks.tape
viso test game             # every tape under tests/game/
```

每个用例打印一行，最后给出统计：

```text
test ui clicks ... ok
test result: ok. 1 passed; 0 failed; 0 skipped
```

运行全部测试域时，在这里没有可运行内容的域——比如没有 `tests/game/`——会被记为 skipped。如果你显式指定了一个没有内容的域，则会报错。

| 选项 | 含义 |
|---|---|
| `--filter <PATTERN>` | 只跑名字包含 `PATTERN` 的用例 |
| `--exact` | `--filter` 要求名字完全相等 |
| `--fail-fast` | 遇到第一个失败的用例就停止 |
| `--nocapture` | 显示每个用例的输出，而不只是失败用例的 |
| `--jobs <N>` | 同时最多跑 `N` 个用例 |

## 单元测试 {#unit-tests}

`viso test unit` 为项目的 Rust 代码运行 `cargo test`，并把测试框架跑过的每个测试报告为一个用例。像在任何 Rust crate 里一样写就行。

## UI scenario {#ui-scenarios}

UI scenario 是 `tests/ui/` 下的文本文件，每行一步，`#` 开头为注释。它像用户一样驱动应用——输入经过平台层，与真实点击走同一条路由——并通过**无障碍树**检查应用显示了什么：

```text [tests/ui/clicks.tape]
# The counter counts each click.
expect "0 clicks"
click button "Click me"
expect "1 click"
click "Click me"
expect "2 clicks"
```

因为 scenario 读取的是无障碍树，通过的 scenario 同时也证明了你的控件带有屏幕阅读器能朗读的标签。

### 步骤 {#steps}

```text
surface 390x844@3            header, optional: window size and scale
settle 30                    header, optional: frames to wait for the app to settle (default 120)
click <node>                 move the pointer to the node's center, press, release
hover <node>
type "hello"                 commit text to the focused node
key Primary+Shift+Z          Primary is Command on Apple platforms, Control elsewhere
scroll <node> 0 240          scroll over the node, in logical pixels
wait 30                      let 30 frames run
wait for "Saved"             let frames run until the node is shown (at most 600)
wait for button "Retry" 60   … or at most 60 frames
clock pause                  hold the clock: animations and timers stop
clock advance 250            move the clock on by 250 ms, held or not
clock resume                 let the clock go on
expect "Saved"               a node with this label is shown
expect no "Error"            no such node is shown
expect checkbox "Agree" checked
expect slider "Volume" value 0.5
expect snapshot "home"       take a snapshot and compare it to its golden
```

### 查找节点 {#finding-nodes}

节点可以通过以下方式找到：

- 无障碍标签：`"Save"`；
- 角色加标签：`button "Save"`、`checkbox "Agree"`、`text_field "Name"`；
- 括号里的 [inspector 选择器](/zh/guide/debugging#selectors)：`(Toolbar > #save)`、`([role=check_box][checked])`。

按树序取第一个正在显示的匹配节点。可以期望的状态有：`focused`、`checked`、`unchecked`、`selected`、`expanded`、`collapsed`、`value <number>`。

按键可以是字母、数字、`F1`–`F12`、`Enter`、`Escape`、`Tab`、`Space`、`Backspace`、`Delete`、方向键、`Home`、`End`、`PageUp` 和 `PageDown`，修饰键有 `Shift`、`Ctrl`、`Alt`、`Logo` 和 `Primary`。

### 自动等待 {#waiting-is-automatic}

每一步都会等应用安定下来——没有动画在跑、没有文字等待提交——或者等过了 settle 帧数。你永远不用写 sleep。

运行中的游戏永远不会安定：它的 viewport 每帧都在绘制，所以每一步都要等满 settle 帧数。针对游戏的 scenario 应设置较小的 `settle` 和较小的 `surface`，因为它读的是标签而不是像素：

```text [tests/ui/pause.tape]
surface 480x270@1
settle 4
expect "Score"
key P
wait for "Paused"
```

如果某个东西在应用安定之后才出现——比如 task 的返回、延迟弹出的 toast——用 `wait for <node>` 让帧继续跑，直到它出现；一直没出现就判失败。想测动画进行到一半的样子，先用 `clock pause` 停住时钟，再用 `clock advance <ms>` 一步步推进：

```text [tests/ui/menu.tape]
clock pause
click "Menu"
clock advance 120
expect snapshot "menu-opening"
clock resume
wait for "Settings"
```

### 某一步失败时 {#when-a-step-fails}

第一个失败的步骤会结束整个 scenario，并在对应行报告，同时列出窗口当时显示的标签：

```text
error[TEST_EXPECTATION]: no "3 clicks" is shown; the window shows "1 click", "Click me"
 --> tests/ui/wrong.tape:3:1
  |
3 | expect "3 clicks"
  | ^^^^^^^^^^^^^^^^^

test ui wrong ... FAILED
test result: FAILED. 0 passed; 1 failed; 0 skipped
```

### 默认 headless {#headless-by-default}

Scenario 以 headless 方式运行：每个都在独立的进程和目录里并行执行，由软件光栅器在固定 surface 上绘制，时钟固定为每帧前进 1/60 秒。文字优先用项目打包的字体，缺字时回退到本机字体。除此之外，结果在每台机器、每个 CI 上都一样，不需要 GPU 或显示器；把快照里出现的字体都打包进来，快照也就处处一致。

在 `Viso.toml` 里为所有 scenario 设置默认 surface：

```toml [Viso.toml]
[test.surface]
width = 390
height = 844
scale = 3
```

### 在模拟器或浏览器上 {#on-a-simulator-emulator-or-browser}

同样的 scenario 也能在真实 target 上跑：

```bash
viso test ui --target ios --device iphone
viso test ui --target android --device pixel
viso test ui --target web-gpu
```

每个用例都通过一个 `viso run` session 全新启动应用，并在其中播放 scenario。快照步骤只在 headless 下拍摄，在设备上会被跳过。`web-gpu` 使用 headless 的 Chrome、Chromium 或 Edge——设置 `VISO_CHROME` 来指定；一个都找不到时，用例记为跳过而不是失败。

::: warning 规划中
`--target web-dom` 和 `web-hybrid` 上的 UI scenario，以及 `viso test web` 测试域，目前还不可用。
:::

## 快照 {#snapshots}

快照是窗口这一帧的 PNG，外加节点树、布局、绘制和合批的文本形式。scenario 里的 `expect snapshot "<name>"` 会拍一张；没有快照步骤、但存在同名 golden 的 scenario 会在结束时拍一张。

Golden 放在 `tests/snapshots/`：

```text
tests/snapshots/home.headless.png
tests/snapshots/home.headless.json    size, surface, tree hash, tolerance
```

```bash
viso snapshot capture              # write every snapshot as its golden
viso snapshot capture home         # only those tests/ui/home.tape takes
viso snapshot compare              # compare every snapshot to its golden
viso snapshot update               # rewrite only the goldens that are missing or changed
viso snapshot update --filter settings
viso test ui --update-snapshots    # run the tests, rewriting changed goldens
```

除非你明确要求，golden 永远不会改变。比较是感知式的：像素先合成到白底上再比较，golden 的 `tolerance` 规定单个像素能偏离多少（`threshold`，默认 `0.05`）以及能有多少个像素偏离（`pixels`，默认 `0`）。

快照不一致时，`target/viso/snapshots/` 下会写出新图、它的树和一张 `.diff.png`：golden 以浅灰显示，超过阈值的像素标红，较小的差异标黄，只有一边才有的区域标品红。

### 单独给组件拍快照 {#snapshot-a-component-alone}

用组件名代替 scenario 名，就能把组件单独拍下来，其 input 取默认值：

```bash
viso snapshot capture ui::Card
```

::: tip 提示
`tests/snapshots/` 要进版本控制。CI 上快照不一致时，把 `target/viso/snapshots/` 作为构建产物发布出来，就能看到差异图。
:::

## 游戏 tape {#game-tapes}

对于[游戏 system](/zh/guide/game)，`tests/game/` 下的 scenario 是一条输入 tape 加上期望，每条期望在对应 tick 运行之后检查：

```text [tests/game/jump.tape]
# Space jumps once per press.
seed 1
1: press jump
2: expect Player.jumps == 1
3: release jump
4: press jump
5: expect Player.jumps == 2
```

每一行是一个头部（`seed`、`tick_rate`、`ticks`）、`<tick>: <输入>` 或 `<tick>: expect <System.state> == <值>`，`#` 开始注释。tick 从 0 开始数，某个 tick 的输入在它运行之前生效：

```text
30: press Jump               按住一个动作，带按下边沿
40: release Jump             松开它
50: tap Jump                 在这个 tick 内按下并松开
60..120: axis move = (1, 0)  从 60 起推动移动向量，到 120 回到 (0, 0)
60..=120: press Left         含 120 的区间：120 运行之后才松开
```

动作的名字与游戏的 `InputAction` 枚举一致（默认动作集是 `jump`，`@derive(InputAction) enum Act { Jump }` 则是 `Jump`）。tape 记录的是动作和移动向量，而不是按键，所以重新映射输入不会让它失效。

期望读取的是 `@probe` state，用 `==` 与写成 JSON 的值比较：数字、`true` 或 `false`、字符串，或者写成字符串的枚举成员（`"over"`）。每帧运行一个 fixed tick，所以运行是确定性的：同一个构建、同一条 tape 得到同一个快照哈希，结果里会报告它。

tape 在构建指定的物理引擎上步进：内建的 `arcade`，或应用安装的 `viso-game-rigid` crate 提供的 `rigid`、`planar`。构建指定了没有安装的引擎时无法运行（`E9116`）。

```bash
viso test game                          # every tape
viso test game jump --frames 600        # one, for 600 fixed ticks
viso test game jump --seed 1234         # override the tape's random seed
viso test game --tape runs/jump.tape    # replay a recorded tape
viso test game jump --sheet jump.png    # also draw the run as a sheet of frames
```

用 `viso game record` 从运行中的游戏录一条 tape，加上期望行，它就成了一个测试。见[调试](/zh/guide/debugging#games)。

加上 `--json` 时，每个 tick 会多一个带 `@probe` state 值的 `trace` 事件。

## 在 CI 里 {#in-ci}

```bash
set -e
viso fmt --check
viso check --a11y strict --json
viso test --json
```

UI 测试不需要 GPU 或显示器。每种结果都有稳定的退出码——`0` 通过，`1` 测试或检查失败，`3` 环境缺东西，`4` 构建失败，`5` runner 崩溃——CI 永远不用解析英文。

## 下一步 {#next}

- [调试](/zh/guide/debugging)：查看 scenario 看到的那棵树。
- [`viso test` 和 `viso snapshot` 的选项](/zh/reference/cli#viso-test)
