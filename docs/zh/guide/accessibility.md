# 无障碍

每个 Viso 应用都有一棵无障碍树，供屏幕阅读器、切换控制和语音控制读取——通过 AccessKit 对接 VoiceOver、TalkBack、Narrator 与 Orca，在 Web 上则是 ARIA。内置 widget 会替你填好这棵树。本页介绍哪些是免费得到的、如何用 `semantics` 描述自己的控件、键盘焦点如何工作，以及如何用 `viso check --a11y strict` 把关。

## 免费得到的

- **角色。** `Button` 是按钮，`Toggle` 是复选框，`Slider` 是滑块，`TextInput` 是文本框，`VirtualList` 是列表，并报告每一行在集合中的位置。
- **名称。** `Text` 或 `Button` 以其文字命名；`Toggle` 或 `CheckBox` 以其标签命名。
- **状态。** 选中、数值与范围、展开、选择都由 widget 自身的属性投影出来——无需重复填写。
- **键盘。** 交互 widget 可获得焦点，像点击一样响应 Enter 和 Space；组合 widget（`Tabs`、`RadioGroup`、`SegmentedControl`、列表）只占一个 Tab 停靠点，内部用方向键移动。
- **禁用。** `enabled: false` 让节点及其子树不可交互，Tab 会跳过，并被读作已禁用。

所以，用标准 widget 和真实文字搭建的 view，写出来就是无障碍的。

## `semantics` 属性

| 属性 | 类型 | 用途 |
| --- | --- | --- |
| `semantics.role` | `Role` | 说明自定义控件是什么 |
| `semantics.label` | `String` | 给没有文字的东西命名——图标按钮、图片 |
| `semantics.hint` | `String` | 描述激活它会发生什么 |
| `semantics.value` | `String` | 读出自定义控件的值 |
| `semantics.heading_level` | `U8` | 标明标题级别（配合 `Role::heading`） |
| `semantics.live` | `LiveRegion` | 播报变化：`polite` 或 `assertive` |
| `semantics.hidden` | `Bool` | 把装饰从树中移除（仍会绘制） |
| `semantics.merge` | `Bool` | 把一组节点读作一项 |

修改这些属性只更新无障碍树——从不影响布局或绘制。

### 图标与图片的标签

只有图标的按钮没有文字可读，要给它标签：

```vs
Button("✕") { semantics.label: "Close"; on click { open = false } }

Svg(asset("icons/bell.svg")) {
    width: 22dp
    height: 22dp
    tint: Option::Some(theme.colors.foreground)
    semantics.label: "Notifications"
}
```

带 `semantics.label` 的 `Image` 或 `Svg` 被读作带该描述的图片；**没有**标签的则视为装饰并跳过。对纯装饰来说这是正确的默认——但每张有含义的图片都要加标签。

### 标题

标题让屏幕阅读器用户能在各节之间跳转：

```vs
Text("Settings") {
    font_size: 28sp
    font_weight: FontWeight::bold
    semantics.role: Role::heading
    semantics.heading_level: 1
}
```

每个页面一个一级标题，各节用二级标题。

### 合并与隐藏

一个带图标、标题和副标题的列表行，对屏幕阅读器来说是三个节点。`semantics.merge: true` 让它成为一项，名称是子节点标签按顺序的连接；`semantics.hidden: true` 去掉纯装饰：

```vs
Row {
    gap: 12dp
    padding: 12dp
    focusable: true
    semantics.role: Role::link
    semantics.merge: true
    semantics.hint: "Opens the article"
    on click { open(article.id) }
    Svg(asset("icons/star.svg")) { width: 22dp; height: 22dp; semantics.hidden: true }
    Column {
        Text("Retained mode, explained") { font_weight: FontWeight::semibold }
        Text("5 min read") { font_size: 12sp; color: theme.colors.muted }
    }
}
```

能自己行动的子节点——可获得焦点、有 handler 或含链接——在合并节点内仍是独立的项。

### 实时区域

带 `semantics.live` 的文字在变化时会被播报。状态与表单错误用 `polite`（排队等候），只有紧急打断才用 `assertive`：

```vs
Text(status) { semantics.live: LiveRegion::polite; color: theme.colors.muted }

if issue != "" {
    Text(issue) { color: theme.colors.error; semantics.live: LiveRegion::polite }
}
```

`Toast` 本身就是 polite 的实时区域。

## 自定义控件

用容器拼出的控件——可点击的 `Row`、星级评分、色块——必须向辅助技术提供内置 widget 会提供的信息。对于处理 `click`、`tap`、`double_tap`、`long_press`、`drag_*`、`swipe`、`pinch_*` 或 `key_down` 的非交互节点（包括你组件的根节点），Viso 要求三件事：

1. **角色**，且不是 `group`：`semantics.role: Role::button`。
2. **名称**：`semantics.label`，或其内部的文字。
3. **键盘路径**：`focusable: true` 加 `click` handler（只处理 `tap` 或指针事件不算）。

缺少 (1) 或 (2) 报 `E3704`；缺少 (3) 报 `E3708`。

```vs
component Rating {
    input value: I64
    event changed(value: I64)

    view {
        Row {
            gap: 4dp
            focusable: true
            semantics.role: Role::slider
            semantics.label: "Rating"
            semantics.value: "{value} of 5 stars"
            on key_down(e) {
                match e.key {
                    Key::arrow_right => { if value < 5 { emit changed(value + 1) } }
                    Key::arrow_left => { if value > 1 { emit changed(value - 1) } }
                    _ => {}
                }
            }
            on click {}
            for n in [1, 2, 3, 4, 5] key n {
                Svg(asset("icons/star.svg")) {
                    width: 26dp
                    height: 26dp
                    tint: Option::Some(if n <= value { #f59f00 } else { theme.colors.outline })
                    semantics.hidden: true
                    on click { emit changed(n) }
                }
            }
        }
    }
}
```

对屏幕阅读器而言，这是一个名为 "Rating"、读作 "3 of 5 stars" 的滑块，方向键可以调节它。

常用角色：`button`、`link`、`check_box`、`radio`、`slider`、`tab`、`tab_list`、`text_field`、`search_field`、`heading`、`image`、`list`、`list_item`、`navigation`、`dialog`、`status`、`menu`、`menu_item`、`progress_indicator`。完整列表见 [widget 参考](/zh/reference/widgets)。

## 用 `viso check` 检查

无障碍问题默认是警告。在本地和 CI 中把它们变成错误：

```bash
viso check --a11y strict
```

`viso new` 创建的新项目开箱即可通过 `--a11y strict`。见 [检查](/zh/guide/checking) 与 [诊断](/zh/reference/diagnostics)。

`viso check` 看的是源码。要检查应用实际显示出来的样子——数据加载之后、scenario 走到的每个状态——就对它运行 `viso inspect lint`。它会找出没有名称的控件、被截断的文字、低于 WCAG 对比度的文字以及互相重叠的控件：

```bash
viso inspect lint --target headless --scenario clicks
```

见[调试](/zh/guide/debugging#what-would-trip-a-user-up)。

## 键盘与焦点

- **顺序。** Tab 与 Shift+Tab 在当前作用域内按源码顺序移动——不受布局、图层或方向影响。要改顺序就改源码；没有正数的 tab index。
- **`focusable: true`** 让任意节点进入 Tab 顺序。交互 widget 本来就是。
- **焦点环。** 键盘移动焦点时，Viso 在节点周围绘制平台样式的焦点环。只有当你用 `when focus_visible` style 自己绘制时，才设 `focus_ring: false`。
- **`autofocus: true`** 在节点首次挂载时聚焦它。
- **从代码聚焦。** [具名节点](/zh/guide/views#named-nodes) 可以在 handler 中被聚焦：

```vs
TextInput { placeholder: "Email"; semantics.label: "Email"; bind value <=> email; on submitted { password.focus() } }
node password: TextInput { placeholder: "Password"; secure: true; semantics.label: "Password"; bind value <=> secret }
```

- **陷阱。** `FocusScope { trap: true }` 让 Tab 在其中循环，就像对话框那样，并在它消失时交还焦点。`Modal` 与 `Sheet` 会替你困住焦点。
- **快捷键。** `KeyShortcut` 添加组合键；`primary` 在 Apple 系统上是 Command，其他平台是 Control：

```vs
KeyShortcut {
    chord: KeyChord { key: Key::char('s'), primary: true }
    scope: ShortcutScope::window
    on triggered { save() }
}
```

- **访问键。** `Button` 上的 `access_key: "s"` 让 Alt+S（非 Apple 系统）按下它，按住 Alt 时该字母显示下划线。

::: warning 规划中
`on focus` 与 `on blur` handler 尚未投递。请在 style 中用 `when focused` / `when focus_visible` 表现焦点。
:::

## 尊重用户设置

从 `env` 读取用户的设置；每一项变化只会重新求值读取它的部分：

| 设置 | 如何遵循 |
| --- | --- |
| 大字体（`env.text_scale`） | 字号用 `sp`，让容器能长大；段落用 `soft_wrap` 换行 |
| 减少动态效果（`env.reduced_motion`） | 内置过渡与动画已经遵循；做大幅度运动前先检查它 |
| 降低透明度（`env.reduced_transparency`） | 玻璃背景会自行调整 |
| 高对比度（`env.high_contrast`） | 开启时加强边框与次要文字 |
| 深色模式（`env.color_scheme`） | 使用 `theme.colors.*`，文字就能保持对比度 |

```vs
Text(caption) {
    color: if env.high_contrast { theme.colors.foreground } else { theme.colors.muted }
}
```

重要的功能不要只依赖悬停——触摸屏没有悬停，`hover_*` 事件在那里从不触发。

## 快速检查清单

- 每个只有图标的控件和每张有含义的图片都有 `semantics.label`。
- 每个可点击的容器都有角色、名称、`focusable: true` 和 `click` handler。
- 页面有标题；状态与错误是实时区域。
- 字号用 `sp`；段落会换行。
- `viso check --a11y strict` 通过，`viso inspect lint` 没有发现问题。
- 你只用键盘、以及用平台的屏幕阅读器试过这个应用。

## 下一步

- [检查](/zh/guide/checking)——`viso check` 及其选项
- [测试](/zh/guide/testing)——自动化 UI 测试
- [文本](/zh/guide/text)——文字缩放与换行
