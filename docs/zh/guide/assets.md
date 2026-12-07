# 资源

图片、图标、视频和字体都放在项目的 `assets/` 目录里。用 `asset("…")` 指名一个文件；编译器会检查它是否存在、判断它是什么类型的文件，并且只打包你用到的文件。本页介绍如何显示图片和 SVG 图标、把图片用作背景，以及从 Rust 访问资源。

## assets 目录

`assets/` 与 `Viso.toml` 放在同一层：

```text
my_app/
├── Viso.toml
├── assets/
│   ├── fonts/
│   │   └── NotoSans-Regular.ttf
│   ├── icons/
│   │   ├── star.svg
│   │   └── close.svg
│   └── photos/
│       ├── day.png
│       └── night.jpg
└── src/
    └── app.vs
```

目录结构随你组织；只有 `fonts/` 有特殊含义（见 [字体](#fonts)）。

## 指名资源

`asset("path")` 接收相对 `assets/` 的路径，用 `/` 分隔：

```vs
Image(asset("photos/day.png"))
Svg(asset("icons/star.svg"))
```

- 路径必须是普通的字符串字面量——不能插值。要在资源之间选择，就在多个 `asset(..)` 值之间分支（见下文）。
- 不能跑出 `assets/`（`..` 与绝对路径会被拒绝）。
- 文件必须存在。拼错是编译错误，并会建议最接近的已有路径。

类型由文件的**字节**而不是扩展名决定：

| 文件 | 类型 | 由谁显示 |
| --- | --- | --- |
| PNG、JPEG、GIF、WebP、AVIF、BMP、ICO、QOI；OpenEXR、Radiance HDR 与 KTX2 纹理 | `ImageAsset` | `Image`、`Fill::image` |
| SVG | `SvgAsset` | `Svg` |
| MP4、QuickTime、WebM、Matroska | `VideoAsset` | `Video` |
| glTF 2.0（`.glb`、`.gltf`） | `ModelAsset` | 3D 场景与游戏 |
| WAV、Ogg（Vorbis、Opus）、MP3、FLAC | `SoundAsset` | 游戏 |
| Adobe `.cube` 颜色查找表 | `LookAsset` | 游戏画面调色（`kit.lut`） |

把 `SvgAsset` 绑到 `Image` 上（或反过来）是类型错误。Release 构建只打包 view 引用到的资源。

## 图片

```vs
Image(asset("photos/landscape.png")) {
    width: fill
    height: 240dp
    fit: cover
    corner_radius: 16dp
    semantics.label: "A landscape at dusk"
}
```

| 属性 | 类型 | 默认 |
| --- | --- | --- |
| 来源（主参数） | `ImageAsset` | — |
| `fit` | `ImageFit` | `contain` |
| `tint` | `Option<Color>` | 无——与每个像素相乘 |
| `animate` | `Bool` | `true`——播放 GIF、APNG、动画 WebP/AVIF |
| `url` | `String` | `""`——改为从网络加载（见下文） |

| `fit` | 放进形状不同的框时 |
| --- | --- |
| `contain` | 完整显示图片，居中，留边 |
| `cover` | 铺满框，居中，裁掉溢出部分 |
| `fill` | 拉伸到框的大小 |
| `tile` | 按图片自身尺寸重复铺满 |

图片的自然尺寸是其像素尺寸（1 px = 1 dp）；你给出的尺寸优先。解码不在帧路径上：像素就绪之前节点不绘制，但已按正确的尺寸参与布局。

`corner_radius` 让图片随框一起变圆角。在容器上加 `clip: true` 可以裁剪其中的图片。

### 事件

```vs
Image(asset("photos/day.png")) {
    on loaded(size) { natural = size }
    on failed { broken = true }
}
```

`loaded` 在绘制出来后报告自然尺寸；来源读不到或无法解码时触发 `failed`。

## SVG 图标

`Svg` 绘制矢量图，任意尺寸、任意缩放都清晰。`tint` 把每个填充和描边都画成它的颜色，各自保留原有的透明度，所以单色图标不论原本画成什么颜色，都能染成任何颜色：

```vs
Svg(asset("icons/close.svg")) {
    width: 20dp
    height: 20dp
    tint: theme.colors.foreground
}
```

构建把 SVG 光栅化为图像发布（`Viso.toml` 中 `images.svg = "raster"`）时，着色方式相同。

::: tip 提示
图标用单一颜色绘制，再用主题颜色的 `tint` 着色，一个文件就能同时适用于浅色与深色模式。多色图片不要写 `tint`：只有不着色时才保留原有的颜色。
:::

## 在资源之间选择

资源就是值：可以存进 state、作为 input 传递、用 `if`、`match` 或函数选择：

```vs
export component Gallery {
    state night = false

    view {
        Column {
            gap: 8dp
            Image(if night { asset("photos/night.jpg") } else { asset("photos/day.png") }) {
                fit: cover
                width: 320dp
                height: 160dp
                semantics.label: "Today's photo"
            }
            Button(if night { "Day" } else { "Night" }) { on click { night = !night } }
        }
    }
}
```

把一组图标写成函数：

```vs
fn icon(name: String) -> SvgAsset {
    match name {
        "home" => asset("icons/home.svg")
        "search" => asset("icons/search.svg")
        "star" => asset("icons/star.svg")
        _ => asset("icons/grip.svg")
    }
}
```

或作为组件的 input：

```vs
component Tool {
    input icon: SvgAsset
    input label: String
    event pressed()

    view {
        Stack {
            width: 36dp
            height: 36dp
            content_align: center
            focusable: true
            semantics.role: button
            semantics.label: label
            on click { emit pressed() }
            Svg(icon) { width: 20dp; height: 20dp; tint: theme.colors.foreground }
        }
    }
}
```

```vs
Tool { icon: asset("icons/close.svg"); label: "Close"; on pressed { open = false } }
```

只有 view 真正显示的资源才会被解码。

## 图片作背景

`Fill::image` 把图片画成框的一层背景——照片衬在标题下的卡片，或平铺的图案：

```vs
Stack {
    width: 320dp
    height: 160dp
    corner_radius: 12dp
    background: image { asset: asset("photos/night.jpg"), fit: cover }
    content_align: bottom_start
    Text("Tonight") { color: #ffffff; margin: 12dp }
}

Stack {
    width: fill
    height: 120dp
    background: [
        #1098ad,
        image { asset: asset("photos/checker.png"), fit: tile, opacity: 0.25 },
    ]
}
```

## 来自网络的图片

不给来源而设置 `url`，就从网络加载图片：

```vs
Image { url: user.avatar_url; width: 48dp; height: 48dp; corner_radius: 24dp; fit: cover }
```

字节由应用的图片加载器取回：在 Rust 中实现 `Application::image_loader`，返回一个包装你所用 HTTP 客户端的 `viso::ImageLoader`。没有加载器时，`url` 图片会失败。同一 URL 是同一个资源，只取一次。

## 视频

`Video` 用平台自带的播放器播放 `VideoAsset`（或 `url`）：

```vs
Video(asset("clip.mp4")) {
    width: fill
    height: 240dp
    controls: true
    bind playing <=> playing
    semantics.label: "Product tour"
}
```

`looping`、`muted`、`volume`、`rate` 和 `fullscreen` 控制播放；`progress` 和 `ended` 报告播放进度。

## 字体 {#fonts}

`assets/fonts/` 中的字体在构建时由 `viso::packaged_fonts!()` 找到，并通过 `cx.use_packaged_fonts(..)` 安装。字体不需要写 `asset(..)`。见 [文本](/zh/guide/text#fonts)。

## 从 Rust 访问

Rust 代码用 `viso::asset!` 嵌入同样的文件，检查规则相同，并通过 widgets crate 显示：

```rust
let star = viso::asset!("icons/star.svg");
viso::widgets::image_asset(star)
    .label("Star")
    .build(cx);
```

## 编辑资源

在 `viso run` 下，保存 `assets/` 中的图片、SVG 或字体会 [热重载](/zh/guide/hot-reload)：新版本解码完成前旧版本继续绘制，只有显示它的节点重绘。无法解码的文件会被报告（`E3713`），运行中的应用保留上一个版本。

## 下一步

- [文本](/zh/guide/text)——打包字体
- [样式](/zh/guide/styling)——填充、渐变与阴影
- [无障碍](/zh/guide/accessibility)——图片的标签
