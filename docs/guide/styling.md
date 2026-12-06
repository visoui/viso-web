# Styling

Every node can paint a background, a border, rounded corners and shadows. Reusable
looks — including how a control reacts to hover, press and focus — go in a `style`.
Colors and scales come from the `theme`, which follows the system's light or dark
scheme. This page covers all three.

## Painting a box

```vs
Column {
    width: 280dp
    gap: 6dp
    padding: 16dp
    corner_radius: 14dp
    background: theme.colors.surface
    border: Border { width: 1dp, color: theme.colors.outline }
    shadow: Shadow { y: 2dp, blur: 8dp, color: #0000001f }
    Text("A card") { font_weight: FontWeight::semibold }
    Text("Painted with the theme's surface color.") { color: theme.colors.muted }
}
```

| Property | Type | What it paints |
| --- | --- | --- |
| `background` | a color, a `Fill`, or a list of them | The box's fill layers, bottom first |
| `corner_radius` | length or `CornerRadius` | Rounded corners, one radius or each corner's own (a `%` is of the shorter side) |
| `corner_shape` | `CornerShape` | The corners' curve: `round`, `smooth`, `squircle`, … |
| `border` | `Border { width, color }` | A stroke inside the box; doesn't affect layout |
| `shadow` | a `Shadow` or a list | Drop shadows, or inner ones with `inset: true` |
| `opacity` | `F32`, 0–1 | Fades the node and its subtree as one layer |
| `clip` | `Bool` | Clips children to the box and its corners |
| `backdrop` | `Backdrop { .. }` | Frosted or liquid glass over what's behind |

None of these trigger layout: changing them only repaints the node.

### Colors

Color literals are hex, in sRGB, with an optional alpha:

| Literal | Meaning |
| --- | --- |
| `#3b6cf0` | Opaque |
| `#3b6cf033` | 20% alpha |
| `#fff`, `#fff8` | Short forms |

Give your palette names with `const`, exported from a kit file:

```vs [src/kit.vs]
export const PINK: Color = #fb7299
export const PINK_WASH: Color = #fb72991f
```

### Fills and gradients

`background` takes layers, painted in order from the bottom:

```vs
Stack { width: 150dp; height: 100dp; corner_radius: 12dp; background: Fill::linear { angle: 90deg, colors: [#3b6cf0, #e64980] } }
Stack { width: 150dp; height: 100dp; corner_radius: 12dp; background: Fill::radial { x: 0.3, y: 0.3, colors: [#ffffff, #7048e8] } }
Stack {
    width: 150dp
    height: 100dp
    corner_radius: 12dp
    background: [
        Fill::color(#1098ad),
        Fill::linear { colors: [#ffffffb0, #ffffff00], stops: [0.0, 0.5] },
    ]
}
```

| Fill | Fields |
| --- | --- |
| `Fill::color(c)` | A flat color (a bare color means this) |
| `Fill::linear { .. }` | `angle` (`180deg`, top to bottom, by default), `colors`, optional `stops` |
| `Fill::radial { .. }` | Center `x`, `y` (0–1 of the box), `colors`, optional `stops` |
| `Fill::image { .. }` | `asset`, `fit`, `opacity` — see [Assets](/guide/assets) |

Gradients interpolate in linear RGB, so they stay clean through the middle.

### Shadows

```vs
Stack { width: 90dp; height: 60dp; corner_radius: 8dp; background: theme.colors.background; shadow: theme.elevation.medium }
Stack {
    width: 90dp
    height: 60dp
    corner_radius: 8dp
    shadow: [
        Shadow { y: 6dp, blur: 16dp, color: #00000038 },
        Shadow { y: 1dp, blur: 0dp, color: #ffffff40, inset: true },
    ]
}
```

`Shadow` fields: `x`, `y` (offset, default `0dp`/`2dp`), `blur` (default `8dp`),
`spread`, `color`, `inset`.

### Corners

`corner_shape` picks the curve a box's corners take. `smooth` crosses the diagonal
where a `round` corner of the same radius does, but starts its turn further along each
side, so the curve never kinks where a side ends, like the continuous corners of
Apple's interfaces. `squircle` is a different curve, `superellipse(2)`: it fits in the same
square as `round`, so it looks squarer at the same radius. The others are `bevel`,
`scoop`, `square`, `notch` and `superellipse(k)`. The fill, border, shadows, `clip`,
hit testing and glass all follow the curve. Where a `CornerShape` is expected, the bare
variant is enough: `corner_shape: smooth`, `corner_shape: superellipse(3.0)`.

`corner_radius` takes one length for all four corners, or a `CornerRadius` for each
corner its own. Its corners are `top_start`, `top_end`, `bottom_end` and `bottom_start`.
Start and end follow the layout direction, so a right-to-left layout mirrors them. A
corner left out is sharp. `CornerRadius::top(v)`, `bottom(v)`, `start(v)` and `end(v)`
round the two corners of one side. Every corner takes the same `corner_shape`, and a
transition moves each corner to its own radius.

```vs
Row {
    gap: 12dp
    Stack { width: 80dp; height: 80dp; corner_radius: CornerRadius { top_start: 20dp }; corner_shape: smooth; background: #3b6cf0 }
    Stack { width: 80dp; height: 80dp; corner_radius: CornerRadius::top(16dp); corner_shape: smooth; background: #3b6cf0 }
    Stack {
        width: 120dp
        height: 48dp
        corner_radius: CornerRadius { top_start: 12dp, top_end: 12dp, bottom_end: 3dp, bottom_start: 12dp }
        corner_shape: smooth
        background: #34c759
    }
}
```

`concentric: true` keeps a box's corners an even distance from the nearest rounded box
around it. Each corner takes the matching corner's radius, less the gap between the two
corners. It is worked out again after each layout, so it follows the padding and the
outer radius as they change. The box's own `corner_radius` is the least each corner
takes. A corner far from the outer box's corner, or beside a sharp one, keeps it.

```vs
Column {
    width: 240dp
    padding: 10dp
    corner_radius: 16dp
    corner_shape: smooth
    background: #2b2d6e
    Column {
        width: fill
        padding: 10dp
        concentric: true
        corner_shape: smooth
        background: #6a3f9e
        Stack {
            width: fill
            height: 40dp
            concentric: true
            corner_radius: 4dp
            corner_shape: smooth
            background: #d6607a
        }
    }
}
```

### Ink on glass

`adaptive_ink: true` draws a node and its subtree in one ink: white over dark, black
over light. The ink is picked on the GPU from what lies behind the node, with no readback
and no frame of lag. On glass it reads what the glass shows, tint and all, so a label on
a `Backdrop::regular()` bar stays legible as the content behind the bar moves. Only the
node's coverage counts, not its own colors.

```vs
BlurView {
    height: 48dp
    padding: EdgeInsets { start: 22dp, end: 22dp }
    corner_radius: 50%
    corner_shape: smooth
    justify: Justify::center
    align: Align::center
    backdrop: Option::Some(Backdrop { interactive: true, ..Backdrop::regular() })
    Text("Share") { font_weight: FontWeight::semibold; adaptive_ink: true }
}
```

With `interactive: true`, a press lights the glass where it lands and ripples what lies
behind it.

## Styles

A `style` names a set of properties for one widget type, so you write a look once and
apply it anywhere:

```vs [src/kit.vs]
export style Filled for Button {
    background: theme.colors.primary
    color: theme.colors.on_primary
    corner_radius: 10dp
    padding: EdgeInsets::axes(inline: 16dp, block: 9dp)
    font_weight: FontWeight::semibold
    transition.background: Transition { duration: 120ms }

    when hover {
        background: theme.colors.primary_hover
    }
    when pressed {
        background: theme.colors.primary_hover
        scale: 0.97
    }
    when disabled {
        background: theme.colors.outline
        color: theme.colors.muted
    }
}
```

Apply styles with the `styles` list:

```vs
Button("Save") { styles: [Filled]; on click { save() } }
Button("Cancel") { styles: [Outlined, Compact] }
```

How styles combine:

1. Styles apply left to right; a later style overrides an earlier one.
2. Within a style, `when` blocks apply in source order after the base properties, so
   write them rest → `hover` → `pressed` → `focus_visible` → `disabled`.
3. A property written on the node itself **beats every style**. Keep state-dependent
   looks in the style, or the node's own value will hide them.

A style is checked against its widget: it can only set properties that widget has, and
`styles: [Filled]` on a `Text` is a type error. Styles can't hold handlers or state.

### State selectors

| Selector | True while |
| --- | --- |
| `hover` | The pointer is over the node (never on touch) |
| `pressed` | The primary button or finger is down on it |
| `focused` | It has the focus |
| `focus_visible` | It has a keyboard-given focus |
| `disabled` | `enabled: false` |
| `checked` | A `Toggle` or `CheckBox` is on |
| `selected` | A selected tab, segment or radio |
| `expanded` | A `Disclosure` is open |
| `invalid` | An input has `invalid: true` |
| `dragging`, `drop_over` | Being dragged / a drop target under a drag |

Combine them: `when hover && !disabled { .. }`, `when (focused || hover) { .. }`.

::: info
A layout property switched by `when` (say, `padding` on hover) needs a base value in
the same style without `when`; otherwise it's `E3711`.
:::

### Building on a style

A style can start from others with `:` — they apply first, then its own properties:

```vs
style Compact for Button {
    padding: EdgeInsets::axes(inline: 10dp, block: 4dp)
}

export style FilledCompact for Button: Filled + Compact {
    corner_radius: 6dp
}
```

### Styling your own components

A style for one of your components can set its inputs marked `@styleable`, and switch
on members marked `@selector`:

```vs
export component Pill {
    input label: String
    @styleable
    input tint: Color = #868e96
    @selector
    input selected: Bool = false

    view {
        Row {
            padding: EdgeInsets::axes(inline: 12dp, block: 6dp)
            corner_radius: 16dp
            background: tint
            Text(label) { color: #ffffff }
        }
    }
}

export style AccentPill for Pill {
    when selected { tint: theme.colors.accent }
}
```

```vs
Pill { label: "GPU"; selected: true; styles: [AccentPill] }
```

`@selector` works on `Bool` inputs, states and computeds; their names can't be the
standard ones like `hover`.

::: warning Planned
In a style for a user component, `when hover` / `pressed` / `focused` don't switch its
inputs yet (`E3711`). Put those looks in a style on a widget inside the component — as
`styles: [Round]` on its root `Stack`.
:::

## Transitions

`transition.<property>` eases a property to its new value instead of jumping:

```vs
Stack {
    width: 56dp
    height: 56dp
    corner_radius: 28dp
    background: if lit { theme.colors.primary } else { theme.colors.outline }
    translate: Offset { x: if there { 240dp } else { 0dp }, y: 0dp }
    transition.background: Transition { duration: 200ms }
    transition.translate: Transition { duration: 500ms, easing: Easing::ease_in_out }
}
```

Transitions work for `background`, `opacity`, `translate`, `scale`, `corner_radius`,
fixed `width`/`height` and text `color`, among others. Easings include `linear`,
`ease_in_out`, `out_back`, `out_bounce`, `out_elastic` and the springs. A spring takes
no duration: it moves as a mass would, carrying its speed into a change of target.
`Easing::spring(stiffness, damping, mass)` gives it by its physics, and
`Easing::spring_response(response, bounce)` by the seconds it takes to swing and how
much it bounces past the target: `0` not at all, more toward `1`, and below `0` it
creeps in. Transitions respect the system's reduced-motion setting.

```vs
transition.translate: Transition { easing: Easing::spring_response(0.35f32, 0.2f32) }
```

## The theme

`theme` is available in every view, style and computed. It holds the palette and
scales the built-in widgets draw with, so reading it keeps your UI consistent with
them:

```vs
Text("Muted note") { color: theme.colors.muted; font_size: theme.typography.caption_size }
Column { padding: theme.spacing.large; corner_radius: theme.radius.medium; shadow: theme.elevation.low }
```

| Group | Fields |
| --- | --- |
| `theme.colors` | `background`, `foreground`, `surface`, `on_surface`, `primary`, `on_primary`, `primary_hover`, `accent`, `muted`, `outline`, `error`, `on_error`, `focus_ring`, `scrim` |
| `theme.typography` | `base_size` (`14sp`), `caption_size` (`0.85em`), `title_size` (`1.25em`), `headline_size` (`1.6em`), `family` |
| `theme.spacing` | `xsmall` 2dp, `small` 4dp, `medium` 8dp, `large` 16dp, `xlarge` 24dp |
| `theme.radius` | `small` 4dp, `medium` 8dp, `large` 12dp |
| `theme.elevation` | `low`, `medium`, `high` (shadows) |
| `theme.motion` | `short` 100ms, `medium` 200ms, `long` 350ms, `standard`, `emphasized` (easings) |

### Light and dark

Out of the box, an app follows the system's color scheme and swaps between the
built-in light and dark themes as the system does. Everything that reads `theme`
repaints; nothing is laid out again.

Read the scheme in effect from `env.color_scheme`, and let the user choose with
`viso::appearance`:

```vs
import viso::appearance::{prefer_light, prefer_dark, follow_system}

export component AppearancePicker {
    state chosen: U32 = 2

    view {
        SegmentedControl {
            semantics.label: "Appearance"
            bind selected <=> chosen
            on selected_changed(e) {
                match e.value {
                    0 => { prefer_light() }
                    1 => { prefer_dark() }
                    _ => { follow_system() }
                }
            }
            Text("Light")
            Text("Dark")
            Text("System")
        }
    }
}
```

The choice applies to every window and reaches the system too, so what the system draws
for the window (its buttons, its material) follows it. It isn't saved; `@persist` the
choice and call it again at startup if you want it remembered (see
[Persistence](/guide/persistence)).

::: tip Colors that follow the scheme
Hard-coded colors like `#ffffff` stay the same in dark mode. For text and surfaces, read
`theme.colors.*`; reserve literals for brand colors that work on both.
:::

### Behind the window

A window can show the desktop through the parts the app leaves unpainted. Open it over a
material in Rust (`material` in the app's `window_config`, see
[Rust integration](/guide/rust-integration#the-application)), then switch materials from a
view as the app runs:

| `WindowMaterial` | Shows behind the window |
| --- | --- |
| `none` | Nothing: the app's own background |
| `mica`, `mica_alt` | The desktop's colors, heavily blurred and tinted (Mica on Windows, the window background on macOS) |
| `acrylic` | A lighter frost, for transient windows |
| `vibrancy` | macOS's sidebar vibrancy; Mica on Windows |
| `blur` | The desktop, blurred but not tinted |
| `transparent` | The desktop as it is |

```vs
import viso::appearance::{set_window_material, set_window_blur, WindowMaterial}

export component Backdrop {
    // What shows behind the window: blurred (0), clear (1) or solid (2).
    state behind: U32 = 0
    state blur: F32 = 30.0

    effect material when (behind) {
        transaction {
            set_window_material(match behind {
                1 => WindowMaterial::transparent,
                2 => WindowMaterial::none,
                _ => WindowMaterial::blur,
            })
        }
    }

    effect blurring when (blur) {
        transaction { set_window_blur(blur) }
    }

    view {
        Stack {
            width: fill
            height: fill
            // A tint over the desktop: its opacity sets how much shows through.
            Column { width: fill; height: fill; background: #1d2028; opacity: 0.65 }
            SegmentedControl {
                semantics.label: "Behind the window"
                bind selected <=> behind
                Text("Blurred")
                Text("Clear")
                Text("Solid")
            }
        }
    }
}
```

`set_window_blur(points)` sets how far `blur` blurs the desktop, and
`system_window_blur()` goes back to the system's radius. A window opened without a
material stays opaque whatever a view asks. The system draws materials on macOS and
Windows 11; elsewhere the window shows the theme's background, and where the user asked
the system to reduce transparency, `blur` is opaque.

### Declaring a theme

A `theme` declaration is a typed value of the theme record. Fields you leave out take
their defaults; `colors` and `elevation` have none, so a theme without a base gives
both. A theme can build on another with `:`, and `..` copies the rest of a group:

```vs [src/brand.vs]
export theme Brand {
    colors = ColorPalette {
        background: #ffffff,
        foreground: #1b1f24,
        surface: #f5f6f8,
        on_surface: #1b1f24,
        primary: #fb7299,
        on_primary: #ffffff,
        primary_hover: #e85d86,
        accent: #00aeec,
        muted: #69707e,
        outline: #d0d5dd,
        error: #d93a3a,
        on_error: #ffffff,
        focus_ring: #fb729999,
        scrim: #00000066,
    }
    elevation = ElevationScale {
        low: Shadow { y: 1dp, blur: 2dp, color: #00000024 },
        medium: Shadow { y: 2dp, blur: 6dp, color: #0000002e },
        high: Shadow { y: 6dp, blur: 16dp, color: #00000038 },
    }
    radius = RadiusScale { small: 6dp, medium: 10dp, large: 16dp }
}

export theme BrandRoomy: Brand {
    spacing = SpacingScale { large: 24dp, xlarge: 32dp }
    colors = ColorPalette { accent: #7048e8, ..Brand.colors }
}
```

The compiler checks every field's name and type, that nothing required is missing,
and that bases don't form a cycle.

::: warning Planned
Making a declared theme the running app's theme isn't exposed to app code yet: apps use
the built-in light and dark themes today. Meanwhile, keep brand colors in exported
`const`s and styles.
:::

Sources: [examples/theme](https://github.com/visoui/viso/tree/main/examples/theme), [examples/animation](https://github.com/visoui/viso/tree/main/examples/animation), [examples/tabs](https://github.com/visoui/viso/tree/main/examples/tabs).

## Next

- [Text](/guide/text) — typography, fonts and rich text
- [Assets](/guide/assets) — images as backgrounds
- [Accessibility](/guide/accessibility) — contrast, focus and reduced motion
