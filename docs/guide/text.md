# Text

`Text` draws a paragraph: one style or many spans, wrapped or truncated, in any script
the fonts cover. This page covers sizing and styling text, wrapping, rich text and
links, and how to package fonts so text looks the same on every platform.

## Showing text

```vs
Text("Hello")
Text("{count} unread") { color: theme.colors.muted }
Text(tr("inbox.title")) { font_size: 22sp; font_weight: FontWeight::bold }
```

The primary argument is a `String`. Use interpolation for values, and `tr` for text the
user reads in their language (see [Internationalization](/guide/i18n)). Source text is
always in logical order — Viso handles bidirectional text, line breaking and glyph
selection, so never reverse strings or insert direction marks yourself.

## Properties

| Property | Type | Default |
| --- | --- | --- |
| `font_size` | length | inherited (the theme's `base_size`, `14sp`, at the root) |
| `font_weight` | `FontWeight` | `regular` |
| `font_style` | `FontStyle` | `normal` |
| `font_family` | `FontFamily` | the theme's family |
| `color` | `Color` | `theme.colors.foreground` |
| `line_height` | length | from the font |
| `soft_wrap` | `Bool` | `false` |
| `max_lines` | `Option<U32>` | none |
| `overflow` | `TextOverflow` | `clip` |
| `align` | `TextAlign` | `start` |
| `selectable` | `Bool` | `false` |
| `text_shadow` | `TextShadow` or a list | none |
| `text_outline` | `TextOutline` | none |
| `spans` | `List<Span>` | none |

`Button` takes the same text styles; `TextInput` takes the font ones.

## Sizes

```vs
Text("Display") { font_size: 40sp; font_weight: FontWeight::bold }
Text("Title") { font_size: 20sp; font_weight: FontWeight::semibold }
Text("Body") { font_size: 15sp }
Text("Caption") { font_size: theme.typography.caption_size; color: theme.colors.muted }
```

- **`sp`** follows the user's text-size setting — use it for font sizes so your app
  respects accessibility settings.
- **`em`** is relative to the parent's font size: `font_size: 1.2em` is 20% bigger than
  the surrounding text. In other properties `1em` is the node's own size, handy for
  spacing that scales with text.
- `%` on `font_size` is of the parent's size, so `120%` equals `1.2em`.

## Weights, styles and families

```vs
Text("Light") { font_weight: FontWeight::light }
Text("Bold italic") { font_weight: FontWeight::bold; font_style: FontStyle::italic }
Text("let x = 42;") { font_family: FontFamily::monospace }
Text("Brand headline") { font_family: FontFamily::named("Inter") }
```

| `FontWeight` | `thin` 100 · `light` 300 · `regular` 400 · `medium` 500 · `semibold` 600 · `bold` 700 · `heavy` 900 |
| --- | --- |
| `FontStyle` | `normal`, `italic` |
| `FontFamily` | `system_ui`, `serif`, `monospace`, `named("Family")` |

The nearest available face is used for a weight. `FontFamily::named` looks the family up
among the fonts your app packages (below); if none matches, the main UI font draws it.

## Wrapping and truncation

Text does **not** wrap by default — a long string stays on one line. For a paragraph,
give it a width and turn on `soft_wrap`:

```vs
Text("Viso breaks lines by the Unicode rules, falls back across fonts, and keeps measured lines until the text, its style or its width change.") {
    width: fill
    soft_wrap: true
    line_height: 1.5em
}
```

Limit the lines and end with an ellipsis:

```vs
Text(post.body) {
    width: fill
    soft_wrap: true
    max_lines: Option::Some(3)
    overflow: TextOverflow::ellipsis
}
```

| You want | Write |
| --- | --- |
| One line, cut off | (default) |
| One line, with … | `overflow: TextOverflow::ellipsis` |
| A paragraph | `width: fill; soft_wrap: true` |
| At most N lines, with … | add `max_lines: Option::Some(N); overflow: TextOverflow::ellipsis` |
| Centered lines | `align: TextAlign::center` |

`align` takes `start`, `center` or `end`, which flip in right-to-left text.

## Rich text

`spans` builds one paragraph from styled pieces. Each `Span` sets only what it changes;
the rest comes from the `Text`:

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

| `Span` field | Effect |
| --- | --- |
| `text` | The piece of text (required) |
| `color`, `background` | Text color, highlight |
| `font_weight`, `font_style`, `font_family`, `font_size` | Font changes for this piece |
| `raise` | Shift the baseline up (negative: down) — super- and subscripts |
| `underline`, `strikethrough` | Lines (`Bool`) |
| `link` | Makes the piece a link to a URL |

Spans are values: build them in a `computed` or with `if` inside the list, and only that
paragraph reshapes when state changes:

```vs
Span { text: "{unread} unread", font_weight: Option::Some(FontWeight::bold), color: Option::Some(if urgent { theme.colors.error } else { theme.colors.primary }) }
```

### Links

A span with `link` is focusable and activates on click or Enter. With no handler the
system opens the URL; handle `link` to route it yourself:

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

For a link on its own, `LinkLabel("Open the repository") { url: "https://github.com/visoui/viso" }`
does the same in one node.

### Selectable text

`selectable: true` lets users select and copy text — drag, double-click for a word,
triple-click for a paragraph, long-press on touch — without making it editable. For
editable text, use `TextInput`.

### Text shadows

```vs
Text("Lifted") { font_size: 30sp; text_shadow: TextShadow { y: 3dp, blur: 6dp, color: #00000059 } }
Text("Engraved") { font_size: 30sp; color: #9aa1ac; text_shadow: TextShadow { x: 1dp, y: 1dp, blur: 1dp, color: #00000080, inset: true } }
```

### Text outlines

`text_outline` draws a line round the glyphs, under them: a halo that keeps text legible over
a map, a photo or a playing video. `width` is how far it reaches past the glyphs' edge
(`1dp` by default). Its rim is antialiased, and emoji are outlined round their silhouette.

```vs
Text("Shibuya") { font_size: 13sp; color: #2b2b2b; text_outline: TextOutline { width: 1.5dp, color: #ffffff } }
Text("Nice shot 🎉") { font_size: 20sp; color: #ffffff; text_outline: TextOutline { color: #000000 } }
```

An outline is one more glyph run under the text, its glyphs cached like the text's own, so
it costs far less than a ring of shadows faking one, and it stays sharp when the text turns
or scales. A translucent outline is drawn as one piece, so neighbouring letters don't darken
where their outlines overlap; that piece is a layer of its own, so where many texts show at
once — map labels, bullet comments — an opaque color costs less. A text shadow on outlined text is cast by the outline. In the
web export it becomes `-webkit-text-stroke`, twice the width, with `paint-order: stroke fill`.

## Fonts {#fonts}

### Packaging fonts with your app

Put font files in `assets/fonts/` and turn them on in `Application::new`. New projects
from `viso new` already make the call, with an empty `assets/fonts/`: until you add a
face, text draws in the platform's own fonts.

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

`viso::packaged_fonts!()` validates every font at build time — a file that doesn't parse
is a compile error naming it — records each face's family, weight, style and scripts,
and embeds the bytes. Nothing is parsed at runtime until a face is first needed, so a
dozen fonts don't slow startup.

With packaged fonts in use:

- UI text draws with a packaged text family (one covering Latin, if any does) ahead of
  the system UI font.
- Every packaged face is tried before the system when a run needs a fallback, so a
  packaged CJK or emoji font draws those characters.
- Text drawn only in packaged faces measures and draws **the same on every platform**,
  headless test snapshots included. Text that falls back to a system font looks like
  that platform's, so package every face a snapshot shows if it must match across
  machines.

Accepted formats are `.ttf`, `.otf`, `.ttc` and `.otc`. WOFF2 isn't decoded — convert it
to TTF/OTF first. Editing a font under `viso run` hot-reloads it.

::: tip
A font a user picks at runtime can be added with `cx.load_font(bytes)` or
`cx.load_font_file(path)` in `Application::new`. Such a face becomes the primary UI
font, ahead of the packaged family.
:::

### The web has no system fonts

In the browser Viso draws text itself and can't use the system's fonts, so package
every font your web build needs — including CJK and emoji if your text has them. See
[Web](/guide/web).

## Mixed scripts and emoji

One `Text` can mix any scripts; Viso splits it into runs by script and finds a font for
each:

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

- Fallback works per run, not per character: the first Chinese run asks the system (or
  your packaged fonts) once, and later runs reuse the answer.
- Right-to-left scripts lay out right to left, and mixed-direction lines follow the
  Unicode bidirectional rules.
- Emoji sequences — skin tones, flags, keycaps, joined sequences like 👩‍💻 — stay one
  cluster and are drawn in color.
- On desktop, mobile and in headless tests the system's emoji font is used
  automatically. On the web, package an emoji font in `assets/fonts/`.

## Next

- [Assets](/guide/assets) — images, SVG icons and the assets folder
- [Internationalization](/guide/i18n) — `tr`, plurals and right-to-left layouts
- [Accessibility](/guide/accessibility) — text scale and readable names
