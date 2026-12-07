# Assets

Images, icons, video and fonts live in your project's `assets/` folder. You name a file
with `asset("…")`; the compiler checks it exists, works out what kind of file it is, and
ships only the files you use. This page shows how to show images and SVG icons, use
pictures as backgrounds, and reach assets from Rust.

## The assets folder

`assets/` sits next to `Viso.toml`:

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

Organize it however you like; `fonts/` is the one folder with a special meaning (see
[Fonts](#fonts)).

## Naming an asset

`asset("path")` takes a path relative to `assets/`, written with `/`:

```vs
Image(asset("photos/day.png"))
Svg(asset("icons/star.svg"))
```

- The path must be a plain string literal — no interpolation. To choose between
  assets, branch between `asset(..)` values (below).
- It can't leave `assets/` (`..` and absolute paths are rejected).
- The file must exist. A typo is a compile error that suggests the closest existing
  path.

The type comes from the file's **bytes**, not its extension:

| File | Type | Shown by |
| --- | --- | --- |
| PNG, JPEG, GIF, WebP, AVIF, BMP, ICO, QOI; OpenEXR, Radiance HDR and KTX2 textures | `ImageAsset` | `Image`, `Fill::image` |
| SVG | `SvgAsset` | `Svg` |
| MP4, QuickTime, WebM, Matroska | `VideoAsset` | `Video` |
| glTF 2.0 (`.glb`, `.gltf`) | `ModelAsset` | 3D scenes and games |
| WAV, Ogg (Vorbis, Opus), MP3, FLAC | `SoundAsset` | games |
| Adobe `.cube` colour table | `LookAsset` | a game's colour grading (`kit.lut`) |

Binding an `SvgAsset` to an `Image` (or the reverse) is a type error. A release build
packages only the assets its views reference.

## Images

```vs
Image(asset("photos/landscape.png")) {
    width: fill
    height: 240dp
    fit: cover
    corner_radius: 16dp
    semantics.label: "A landscape at dusk"
}
```

| Property | Type | Default |
| --- | --- | --- |
| source (primary) | `ImageAsset` | — |
| `fit` | `ImageFit` | `contain` |
| `tint` | `Option<Color>` | none — multiplies every pixel |
| `animate` | `Bool` | `true` — plays GIF, APNG, animated WebP/AVIF |
| `url` | `String` | `""` — load from the network instead (below) |

| `fit` | What happens in a box of another shape |
| --- | --- |
| `contain` | All of the image shows, centered, letterboxed |
| `cover` | The box is filled, centered, the overflow cropped |
| `fill` | The image is stretched to the box |
| `tile` | The image repeats at its own size |

An image's natural size is its pixel size (1 px = 1 dp); sizes you give win. Images
decode off the frame path: until the pixels are ready the node doesn't draw, but it
already lays out at the right size.

`corner_radius` rounds the image with its box. Add `clip: true` on a container to clip
an image inside it.

### Events

```vs
Image(asset("photos/day.png")) {
    on loaded(size) { natural = size }
    on failed { broken = true }
}
```

`loaded` reports the natural size once drawn; `failed` fires when the source can't be
read or decoded.

## SVG icons

`Svg` draws vector art at any size, crisp at any scale. `tint` paints every fill and
stroke in its color, each keeping its own transparency, so a one-color icon takes any
color, whatever color it was drawn in:

```vs
Svg(asset("icons/close.svg")) {
    width: 20dp
    height: 20dp
    tint: theme.colors.foreground
}
```

A build that ships SVGs as images (`images.svg = "raster"` in `Viso.toml`) colors them
the same way.

::: tip
Draw icons in one color and color them with `tint` from the theme, so one file works
in light and dark mode. Leave `tint` out of a many-colored picture: it keeps its colors
only without one.
:::

## Choosing between assets

Assets are values: store them in state, pass them as inputs, and pick them with `if`,
`match` or a function:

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

An icon set as a function:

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

And as a component input:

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

Only the assets a view actually shows are decoded.

## Images as backgrounds

`Fill::image` paints an image as one of a box's background layers — a card with a photo
behind its caption, or a tiled pattern:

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

## Images from the network

Set `url` instead of a source to load an image from the web:

```vs
Image { url: user.avatar_url; width: 48dp; height: 48dp; corner_radius: 24dp; fit: cover }
```

The bytes are fetched by the app's image loader, which you provide in Rust by
implementing `Application::image_loader` to return a `viso::ImageLoader` wrapping
whatever HTTP client you use. Without one, a `url` image fails. The same URL is one
resource, fetched once.

## Video

`Video` plays a `VideoAsset` (or a `url`) with the platform's own player:

```vs
Video(asset("clip.mp4")) {
    width: fill
    height: 240dp
    controls: true
    bind playing <=> playing
    semantics.label: "Product tour"
}
```

`looping`, `muted`, `volume`, `rate` and `fullscreen` control playback; `progress` and
`ended` report it.

## Fonts {#fonts}

Fonts in `assets/fonts/` are found at build time by `viso::packaged_fonts!()` and
installed with `cx.use_packaged_fonts(..)`. You never write `asset(..)` for them. See
[Text](/guide/text#fonts).

## From Rust

Rust code embeds the same files with `viso::asset!`, with the same checks, and shows
them through the widgets crate:

```rust
let star = viso::asset!("icons/star.svg");
viso::widgets::image_asset(star)
    .label("Star")
    .build(cx);
```

## Editing assets

Under `viso run`, saving an image, SVG or font in `assets/` [hot reloads](/guide/hot-reload)
it: the old version keeps drawing until the new one is decoded, and only nodes showing
it repaint. A file that can't be decoded is reported (`E3713`) and the running app keeps
the previous version.

## Next

- [Text](/guide/text) — packaging fonts
- [Styling](/guide/styling) — fills, gradients and shadows
- [Accessibility](/guide/accessibility) — labels for images
