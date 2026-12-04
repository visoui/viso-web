# 文本

`Text` 绘制一个段落：单一样式或多个片段，可换行或截断，字体覆盖到的任何文字都能显示。本页介绍文字的尺寸与样式、换行、富文本与链接，以及如何打包字体，让文字在每个平台上看起来都一样。

## 显示文字

```vs
Text("Hello")
Text("{count} unread") { color: theme.colors.muted }
Text(tr("inbox.title")) { font_size: 22sp; font_weight: FontWeight::bold }
```

主参数是 `String`。值用插值写入，给用户读的文字用 `tr` 以便本地化（见 [国际化](/zh/guide/i18n)）。源文本始终按逻辑顺序书写——双向文本、断行与字形选择都由 Viso 处理，不要自己反转字符串或插入方向控制符。

## 属性

| 属性 | 类型 | 默认 |
| --- | --- | --- |
| `font_size` | 长度 | 继承（根节点为主题的 `base_size`，`14sp`） |
| `font_weight` | `FontWeight` | `regular` |
| `font_style` | `FontStyle` | `normal` |
| `font_family` | `FontFamily` | 主题的字体族 |
| `color` | `Color` | `theme.colors.foreground` |
| `line_height` | 长度 | 取自字体 |
| `soft_wrap` | `Bool` | `false` |
| `max_lines` | `Option<U32>` | 无 |
| `overflow` | `TextOverflow` | `clip` |
| `align` | `TextAlign` | `start` |
| `selectable` | `Bool` | `false` |
| `text_shadow` | `TextShadow` 或其列表 | 无 |
| `text_outline` | `TextOutline` | 无 |
| `spans` | `List<Span>` | 无 |

`Button` 接受同样的文本样式；`TextInput` 接受其中与字体相关的属性。

## 字号

```vs
Text("Display") { font_size: 40sp; font_weight: FontWeight::bold }
Text("Title") { font_size: 20sp; font_weight: FontWeight::semibold }
Text("Body") { font_size: 15sp }
Text("Caption") { font_size: theme.typography.caption_size; color: theme.colors.muted }
```

- **`sp`** 跟随用户的文字大小设置——字号请用它，应用就能尊重无障碍设置。
- **`em`** 相对父节点的字号：`font_size: 1.2em` 比周围文字大 20%。在其他属性中，`1em` 是节点自身的字号，适合写随文字缩放的间距。
- `font_size` 上的 `%` 相对父节点字号，所以 `120%` 等于 `1.2em`。

## 字重、字形与字体族

```vs
Text("Light") { font_weight: FontWeight::light }
Text("Bold italic") { font_weight: FontWeight::bold; font_style: FontStyle::italic }
Text("let x = 42;") { font_family: FontFamily::monospace }
Text("Brand headline") { font_family: FontFamily::named("Inter") }
```

| `FontWeight` | `thin` 100 · `light` 300 · `regular` 400 · `medium` 500 · `semibold` 600 · `bold` 700 · `heavy` 900 |
| --- | --- |
| `FontStyle` | `normal`、`italic` |
| `FontFamily` | `system_ui`、`serif`、`monospace`、`named("Family")` |

字重会选用最接近的可用字体。`FontFamily::named` 在应用打包的字体中查找该族（见下文）；找不到时由主 UI 字体绘制。

## 换行与截断

文字默认**不**换行——长字符串会停留在一行。要显示段落，给它宽度并打开 `soft_wrap`：

```vs
Text("Viso breaks lines by the Unicode rules, falls back across fonts, and keeps measured lines until the text, its style or its width change.") {
    width: fill
    soft_wrap: true
    line_height: 1.5em
}
```

限制行数，并以省略号结尾：

```vs
Text(post.body) {
    width: fill
    soft_wrap: true
    max_lines: Option::Some(3)
    overflow: TextOverflow::ellipsis
}
```

| 你想要 | 写法 |
| --- | --- |
| 单行，超出截断 | （默认） |
| 单行，超出显示 … | `overflow: TextOverflow::ellipsis` |
| 段落 | `width: fill; soft_wrap: true` |
| 最多 N 行，超出显示 … | 再加 `max_lines: Option::Some(N); overflow: TextOverflow::ellipsis` |
| 居中的行 | `align: TextAlign::center` |

`align` 取 `start`、`center` 或 `end`，在从右到左的文字中会翻转。

## 富文本

`spans` 用带样式的片段拼成一个段落。每个 `Span` 只设置自己要改的，其余取自 `Text`：

```vs
Text {
    width: fill
    font_size: 16sp
    soft_wrap: true
    spans: [
        Span { text: "Viso draws " },
        Span { text: "bold", font_weight: Option::Some(FontWeight::bold) },
        Span { text: ", " },
        Span { text: "colored", color: Option::Some(#7048e8) },
        Span { text: " and " },
        Span { text: "highlighted", background: Option::Some(#ffe066) },
        Span { text: " runs; E = mc" },
        Span { text: "2", font_size: Option::Some(70%), raise: Option::Some(0.5em) },
        Span { text: "." },
    ]
}
```

| `Span` 字段 | 效果 |
| --- | --- |
| `text` | 这段文字（必填） |
| `color`、`background` | 文字颜色、高亮底色 |
| `font_weight`、`font_style`、`font_family`、`font_size` | 这一段的字体变化 |
| `raise` | 抬高基线（负值降低）——上标与下标 |
| `underline`、`strikethrough` | 下划线、删除线（`Bool`） |
| `link` | 让这一段成为指向某个 URL 的链接 |

片段也是值：可以在 `computed` 中构造，或在列表里用 `if`；state 变化时只有这个段落重新排版：

```vs
Span { text: "{unread} unread", font_weight: Option::Some(FontWeight::bold), color: Option::Some(if urgent { theme.colors.error } else { theme.colors.primary }) }
```

### 链接

带 `link` 的片段可获得焦点，点击或按 Enter 激活。没有 handler 时由系统打开该 URL；处理 `link` 事件即可自行路由：

```vs
Text {
    width: fill
    soft_wrap: true
    on link(e) { opened = e.url; e.prevent_default() }
    spans: [
        Span { text: "Read the " },
        Span { text: "layout guide", link: Option::Some("myapp://layout"), color: Option::Some(theme.colors.primary), underline: true },
        Span { text: "." },
    ]
}
```

单独的链接用 `LinkLabel("Open the repository") { url: "https://github.com/visoui/viso" }`，一个节点就能做到。

### 可选择的文字

`selectable: true` 让用户可以选择并复制文字——拖动选择、双击选词、三击选段、触摸时长按——但不会变成可编辑。需要编辑的文字请用 `TextInput`。

### 文字阴影

```vs
Text("Lifted") { font_size: 30sp; text_shadow: TextShadow { y: 3dp, blur: 6dp, color: #00000059 } }
Text("Engraved") { font_size: 30sp; color: #9aa1ac; text_shadow: TextShadow { x: 1dp, y: 1dp, blur: 1dp, color: #00000080, inset: true } }
```

### 文字描边

`text_outline` 在字形下面、沿字形轮廓画一圈线：一圈光晕，让文字压在地图、照片或正在播放的视频上也看得清。`width` 是它超出字形边缘多远（默认 `1dp`）。描边外沿做了抗锯齿，emoji 沿自身轮廓描边。

```vs
Text("Shibuya") { font_size: 13sp; color: #2b2b2b; text_outline: TextOutline { width: 1.5dp, color: #ffffff } }
Text("Nice shot 🎉") { font_size: 20sp; color: #ffffff; text_outline: TextOutline { color: #000000 } }
```

描边只是文字下面多一个 glyph run，它的字形和文字本身的字形一样会被缓存，所以开销远小于用一圈阴影去模拟描边；文字旋转或缩放时它也保持清晰。半透明的描边作为一个整体绘制，相邻字母的描边重叠处不会变深；这个整体是单独的一层，所以同时显示很多文字时（地图标注、弹幕），用不透明的颜色开销更小。给带描边的文字加 text shadow，阴影由描边投出。导出 Web 时它变成 `-webkit-text-stroke`（宽度取两倍）加 `paint-order: stroke fill`。

## 字体 {#fonts}

### 随应用打包字体

把字体文件放进 `assets/fonts/`，并在 `Application::new` 中启用。`viso new` 创建的新项目已经写好了这行调用，`assets/fonts/` 则是空的：在你放入字体之前，文本用平台自带的字体绘制。

```text
my_app/
├── assets/
│   └── fonts/
│       ├── Inter-Regular.ttf
│       ├── Inter-Bold.ttf
│       └── NotoSansSC-Regular.otf
└── src/
    └── app.rs
```

```rust [src/app.rs]
impl Application for App {
    fn new(cx: &mut AppCx) -> Self {
        cx.use_packaged_fonts(viso::packaged_fonts!());
        App
    }
    // ...
}
```

`viso::packaged_fonts!()` 在构建时校验每个字体——解析不了的文件是编译错误，并指出文件名——记录每个字体的族、字重、字形与覆盖的文字，并嵌入字节。运行时在某个字体第一次被用到之前不做任何解析，所以十几个字体也不会拖慢启动。

启用打包字体后：

- UI 文字优先使用打包的正文字体族（若有覆盖拉丁字母的则用它），排在系统 UI 字体之前。
- 某段文字需要回退时，先尝试所有打包字体再求助系统，所以打包的中日韩或 emoji 字体会绘制这些字符。
- 只用打包字体绘制的文字在**每个平台上测量和绘制都一样**，headless 测试截图也不例外。回退到系统字体的文字则随平台而不同，所以如果截图要在不同机器上一致，就把截图里出现的字体都打包进来。

支持的格式为 `.ttf`、`.otf`、`.ttc` 与 `.otc`。不解码 WOFF2——请先转换成 TTF/OTF。在 `viso run` 下修改字体文件会热重载。

::: tip 提示
用户在运行时挑选的字体，可以在 `Application::new` 中用 `cx.load_font(bytes)` 或 `cx.load_font_file(path)` 加入。这样注册的字体成为主 UI 字体，排在打包字体族之前。
:::

### Web 上没有系统字体 {#the-web-has-no-system-fonts}

在浏览器中 Viso 自己绘制文字，用不了系统字体，所以 Web 构建需要的字体都要打包——文本里有中日韩文字或 emoji 的话也包括它们。见 [Web](/zh/guide/web)。

## 混合文字与 emoji

一个 `Text` 可以混合任何文字；Viso 按文字把它拆成若干段，并为每段找到字体：

```vs
Column {
    gap: 6dp
    Text("Quick zephyrs blow, vexing Jim.")
    Text("Καλημέρα, κόσμε · Съешь же ещё этих булок")
    Text("光与影，在这里相遇。こんにちは、世界")
    Text("مرحبا بالعالم")
    Text("🌈 ✨ 🚀 👩‍💻 🇯🇵")
}
```

- 回退按段而不是按字符进行：第一段中文只询问系统（或你打包的字体）一次，之后的段复用这个结果。
- 从右到左的文字按从右到左排列，方向混合的行遵循 Unicode 双向算法。
- emoji 序列——肤色、国旗、键帽、👩‍💻 这类组合序列——始终作为一个整体，以彩色绘制。
- 桌面、移动平台和 headless 测试会自动使用系统的 emoji 字体。在 Web 上，请在 `assets/fonts/` 中打包一个 emoji 字体。

## 下一步

- [资源](/zh/guide/assets)——图片、SVG 图标与 assets 目录
- [国际化](/zh/guide/i18n)——`tr`、复数与从右到左布局
- [无障碍](/zh/guide/accessibility)——文字缩放与可读的名称
