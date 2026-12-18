# Widgets

This page lists every built-in widget you can write in a `.vs` view, along with its properties, events and children. Start with [Common properties](#common-properties), which every widget takes, and then look up the widgets you need.

## Reading this page

- **Primary**: you can write the primary property in parentheses after the widget name. `Text("Hi")` is the same as `Text { text: "Hi" }`.
- **Two-way**: the property can sit on the left of `bind`, as in `bind value <=> name;`. The widget writes changes back through its `changed` event, or through `<property>_changed` for a second two-way property. If you write `value: name;` instead, the property is controlled: it only changes when your handler changes the state.
- **Styleable**: a `style` can set the property, including under `when hover` and other state selectors. See [Styling](/guide/styling).
- **Localizable**: the property shows text that people read, so give it `tr("key")`. See [Internationalization](/guide/i18n).
- **Children**: bare child nodes go into the widget's default slot. *Any number*, *at most one* and *none* say how many it takes.

Unless a section says otherwise, every widget takes the [common properties](#common-properties), the `semantics.*` and `transition.*` groups, and the [standard events](#standard-events). A widget's own properties come on top of those.

### Value promotions

On the right of a property binding, a few conversions happen for you at compile time:

| You write | Expected type | Becomes |
| --- | --- | --- |
| `640dp` | `Option<MixedLength>` | `Option::Some(640dp)`. Any `T` promotes to `Option<T>` |
| `100% - 32dp` | `Sizing` | `Sizing::fixed(100% - 32dp)` |
| `12dp` | `EdgeInsets` | `EdgeInsets::all(12dp)` |
| `12dp` | `CornerRadius` | `CornerRadius::all(12dp)` |
| `#3b6cf0` | `List<Fill>` | `[Fill::color(#3b6cf0)]`. `Color` promotes to `Fill`, and `T` to `List<T>` |
| `center`, `fill`, `semibold` | an enum | `Align::center`, `Sizing::fill {}`, `FontWeight::semibold` |
| `fill { weight: 2.0 }`, `superellipse(3.0)` | an enum | `Sizing::fill { weight: 2.0 }`, `CornerShape::superellipse(3.0)` |

The promotions apply to property bindings and record fields. Writing a variant, a record or a function without its type works wherever the expected type is known, arguments and typed `let` included (see [Expressions](/reference/dsl/expressions#values-written-short)). If the name is also a state, an input or a function in scope, the compiler reports the ambiguity.

## Common properties

### Layout

Every node except `Fragment` takes these. A style may set all of them except `styles`.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `width` | `Sizing` | per widget | `%` is of the parent's content box |
| `height` | `Sizing` | per widget | |
| `min_width` | `MixedLength` | `0dp` | |
| `min_height` | `MixedLength` | `0dp` | |
| `max_width` | `Option<MixedLength>` | `None` | no upper bound when `None` |
| `max_height` | `Option<MixedLength>` | `None` | |
| `padding` | `EdgeInsets` | `EdgeInsets::zero()` | containers, `Button` and `TextInput` only. Anywhere else it is a compile error |
| `margin` | `EdgeInsets` | `EdgeInsets::zero()` | can be negative and never collapses |
| `corner_radius` | `CornerRadius` | `0dp` | each corner's radius: a length is every corner's; `CornerRadius { top_start, top_end, bottom_end, bottom_start }` or `CornerRadius::top`/`bottom`/`start`/`end`, start and end following the layout direction; a `%` is of the box's shorter side |
| `corner_shape` | `CornerShape` | `CornerShape::round` | the corners' curve: `round`, `smooth`, `squircle`, `bevel`, `scoop`, `square`, `notch` or `superellipse(k)` |
| `concentric` | `Bool` | `false` | keeps each corner an even distance from the matching corner of the nearest rounded box around it. Its own `corner_radius` is the least each corner takes |
| `adaptive_ink` | `Bool` | `false` | draws the node and its subtree in one ink, white over dark and black over light, picked from what lies behind it |
| `background` | `List<Fill>` | `[]` | layers, painted bottom first |
| `border` | `Option<Border>` | `None` | drawn inside the box and doesn't take layout space |
| `shadow` | `List<Shadow>` | `[]` | outer or `inset`. `theme.elevation.*` are shadows |
| `backdrop` | `Option<Backdrop>` | `None` | makes the box glass: blurs, saturates and tints what is behind it |
| `ripple` | `Bool` | platform | press ink. On by default for `Button` and `Chip` on Android |
| `glass_merge` | `Dp` | `0dp` | merges identical child glass closer than this into one surface |
| `styles` | `List<StyleRef<T>>` | `[]` | styles to apply, such as `styles: [Filled]` |

`Sizing` decides how a box takes up room on one axis:

| Value | Meaning |
| --- | --- |
| a length, or `Sizing::fixed(v)` | that size, clamped by `min_*`/`max_*` |
| `fill`, or `Sizing::fill { weight: 2.0 }` | a share of the space left on a flex main axis, and the full available size on other axes |
| `fit` | the content's size, kept within the available room |
| `min_content` / `max_content` | the narrowest size the content allows / its unwrapped size |

Leaves such as `Text`, `Button` and `Image` default to `fit` on both axes. A view's root fills the window. The container defaults are listed with each container below. `100%` isn't the same as `fill`: a percentage is of the parent's content box, while `fill` takes a share of the space that is left. See [Layout](/guide/layout).

::: details The records these properties take
```vs
export record EdgeInsets {
    top: MixedLength = 0dp
    end: MixedLength = 0dp
    bottom: MixedLength = 0dp
    start: MixedLength = 0dp
}
export record CornerRadius {
    top_start: MixedLength = 0dp
    top_end: MixedLength = 0dp
    bottom_end: MixedLength = 0dp
    bottom_start: MixedLength = 0dp
}
export record Border { width: Dp = 1dp; color: Color }
export record Shadow {
    x: Dp = 0dp
    y: Dp = 2dp
    blur: Dp = 8dp
    spread: Dp = 0dp
    color: Color
    inset: Bool = false
}
export enum Fill {
    color(Color)
    linear { angle: Angle = 180deg; colors: List<Color>; stops: List<F32> = []; inset: EdgeInsets = 0dp }
    radial { x: F32 = 0.5; y: F32 = 0.5; colors: List<Color>; stops: List<F32> = []; inset: EdgeInsets = 0dp }
    image { asset: ImageAsset; fit: ImageFit = cover; opacity: F32 = 1.0; inset: EdgeInsets = 0dp }
}
```
`EdgeInsets` also has the constructors `EdgeInsets::zero()`, `EdgeInsets::all(v)` and `EdgeInsets::axes(inline: a, block: b)`. `CornerRadius` has `CornerRadius::all(v)`, and `top(v)`, `bottom(v)`, `start(v)` and `end(v)` for the two corners of one side. `Backdrop` has the fields `blur` (`30dp`), `saturation` (`1.8`), `tint` (`#ffffff40`), `noise`, `luminosity`, `refraction`, `bevel` (`20dp`), `dispersion`, `highlight`, `light` (`315deg`), `adaptive`, `fallback` and `interactive`. The presets are `Backdrop::regular()` and `Backdrop::clear()`.
:::

### Transform and visibility

Transforms apply after layout, so they never move siblings. Hit testing uses the transformed shape.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `translate` | `Offset` | `Offset::zero()` | physical `x`/`y`, not flipped in right-to-left layouts. No `%` |
| `scale` | `F32` | `1.0` | around `transform_origin` |
| `rotation` | `Angle` | `0deg` | clockwise |
| `transform_origin` | `Alignment2D` | `Alignment2D::center` | |
| `opacity` | `F32` | `1.0` | clamped to 0..1. A node at `0.0` can still be hit |
| `clip` | `Bool` | `false` | clips the subtree's painting and hits to the rounded box |
| `visible` | `Bool` | `true` | `false` keeps the layout space but hides the node from painting, hits and accessibility. Use `if` to remove the space too |
| `sticky` | `Bool` | `false` | holds the node at the start edge of the nearest scroll viewport until its parent pushes it off |
| `hero` | `Option<String>` | `None` | a shared-element tag that flies between pages of a `NavigationStack` |
| `paint` | `Shader` | — | draws the node and its subtree offscreen, then through a brush shader that samples what they drew; the value is the shader's parameters. Not styleable. See [Shaders](/guide/shaders#paint) |

### Focus, pointer and drag

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `focusable` | `Bool` | `false`, or `true` for interactive widgets | Tab order is source order |
| `autofocus` | `Bool` | `false` | read once, at first mount |
| `focus_ring` | `Bool` | `true` | `false` when you draw focus yourself, for example with `when focus_visible` |
| `access_key` | `String` | none | Alt plus the key activates the node. It has no effect on Apple systems |
| `enabled` | `Bool` | `true` | `false` makes the subtree inert and turns on `disabled` |
| `cursor` | `Cursor` | inherited | `pointer`, `text`, `grab`, `not_allowed`, `resize_ew`, … |
| `drag_axis` | `Option<Axis>` | `None` | limits a drag to one axis, so the other axis still scrolls |
| `drag` | `Option<String>` | `None` | makes the node a drag-and-drop source carrying this text |
| `drag_kind` | `String` | `"text"` | `"text"`, `"uri"`, `"files"` (one path per line) or a kind the app names |
| `drop_accepts` | `List<String>` | `[]` | makes the node a drop target for these kinds |
| `drop_operation` | `DropOperation` | `DropOperation::move` | `move`, `copy` or `link` |

### `semantics.*`

These change only the accessibility tree. See [Accessibility](/guide/accessibility).

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `semantics.role` | `Role` | the widget's role | must be a constant `Role::…` |
| `semantics.label` | `Option<String>` | from content | localizable. The accessible name |
| `semantics.hint` | `Option<String>` | `None` | localizable |
| `semantics.value` | `Option<String>` | from the widget | for custom controls. Standard widgets project their own value |
| `semantics.live` | `LiveRegion` | `LiveRegion::off` | `polite` or `assertive`. Must be a constant |
| `semantics.hidden` | `Bool` | `false` | removes the subtree from the tree but still paints it |
| `semantics.heading_level` | `Option<U8>` | `None` | use with `Role::heading` |
| `semantics.merge` | `Bool` | `false` | reads the subtree as one item. Must be a constant |

Default roles: `Button` → `button`. `Toggle` and `CheckBox` → `check_box`. `Chip` → `check_box` when it has `selected`, otherwise `button`. `Slider` and `Knob` → `slider`. `TextInput` → `text_field`. `NumberField` and `Stepper` → `spin_button`. `Tabs` → `tab_list`, and each tab is `tab`. Each option of a `RadioGroup` or `SegmentedControl` is `radio`. `Text`, `LinkLabel` and `Badge` → `label`. `Avatar` → `image`. `Modal` and `Sheet` → `dialog`. `Toast` → `status`. The three progress widgets → `progress_indicator`. `NavigationStack` → `navigation`. `VirtualList` → `list`. Other containers → `group`. `Image`, `Svg`, `Video` and `CameraView` read as `image` when they have a `semantics.label`. Without one, they are decoration.

If you put `click`, `tap`, `long_press`, `drag_*`, `swipe`, `pinch_*` or `key_down` handlers on a plain container, the compiler warns unless the node has a role other than `group`, a name, and `focusable: true` with an `on click`.

### `transition.*`

Each member eases one property of the same node whenever that property's value changes after mount. The members are `transition.translate`, `transition.scale`, `transition.rotation`, `transition.opacity`, `transition.background`, `transition.color`, `transition.corner_radius`, `transition.width` and `transition.height`. Each takes a `Transition`:

| Field | Type | Default |
| --- | --- | --- |
| `duration` | `Duration` | `200ms` |
| `delay` | `Duration` | `0ms` |
| `easing` | `Easing` | `Easing::ease_out` (`linear`, `ease_in_out`, `out_back`, `out_bounce`, `cubic_bezier(..)`, `spring(stiffness, damping, mass)`, `spring_response(response, bounce)`, …) |
| `reduced` | `ReducedMotion` | `ReducedMotion::instant`: skips the motion when the system asks for reduced motion |

```vs
Stack {
    width: 120dp
    height: 120dp
    corner_radius: if lit { 60dp } else { 12dp }
    background: if lit { #f08c00 } else { #3b6cf0 }
    transition.background: { duration: 400ms }
    transition.corner_radius: { duration: 400ms, easing: out_back }
}
```

`width` and `height` animate only between fixed sizes, and they lay out on every frame. The other members animate without layout.

### Standard events

A node only takes part in an input when it declares a handler for it. Routed events go capture → target → bubble, and a handler can call `e.stop_propagation()` or `e.prevent_default()`.

| Event | Payload | Routed | Fires when |
| --- | --- | --- | --- |
| `click` | `ClickEvent` | yes | a tap, Enter or Space on the focused node, or an assistive technology's click |
| `tap`, `double_tap` | `TapEvent` | yes | the pointer only. `tap` waits out the double-tap time when the node also has `double_tap` |
| `long_press` | `LongPressEvent` | yes | a press held for 500 ms |
| `drag_start`, `drag_move`, `drag_end` | `DragEvent` | yes | a pan past the slop |
| `swipe` | `SwipeEvent` | yes | a drag released at 400 dp/s or faster |
| `pinch_start`, `pinch_move`, `pinch_end` | `PinchEvent` | yes | two fingers, a trackpad pinch or rotation, or Control with the wheel |
| `pointer_down`, `pointer_move`, `pointer_up` | `PointerEvent` | yes | raw pointer samples |
| `hover_enter`, `hover_leave` | `HoverEvent` | no | the mouse only. Never make a feature depend on hover alone |
| `key_down`, `key_up` | `KeyEvent` | yes, along the focus chain | key presses and releases |
| `link` | `LinkEvent` | yes | a link in the node's text, or in text under it, is activated |
| `drop`, `drop_enter`, `drop_leave` | `DropEvent` | yes | a drop target receives data |
| `drop_end` | `DropEnd` | yes | the source's drag ended, either dropped or put back |
| `animation_end` | `AnimationEnd` | no | an animation started from a node reference ended |
| `open_url` | `OpenUrlEvent` | no | the app is opened with a link it declares |
| `open_files` | `OpenFilesEvent` | no | the app is asked to open files of its document types |

The payload fields are:

- `ClickEvent { position: Option<Point>, modifiers }`. `position` is `None` for keyboard and assistive activation.
- `TapEvent`, `LongPressEvent` and `HoverEvent` have `{ position, pointer_kind }`.
- `PointerEvent { position, button, buttons, pointer_kind, modifiers }`.
- `DragEvent { position, delta, total, velocity }`.
- `SwipeEvent { direction, position, velocity }`.
- `PinchEvent { position, scale, rotation, scale_delta, rotation_delta, pan }`.
- `KeyEvent { key, repeat, modifiers }`.
- `LinkEvent { url }`.
- `DropEvent { position, kind, text, files, operation }` and `DropEnd { operation }`.
- `AnimationEnd { target, finished }`.
- `OpenUrlEvent { url }` and `OpenFilesEvent { paths: List<String> }`. They come from the app, not from input: every mounted node declaring one hears each link or batch of files, after the app's `Application::on_open_url` / `on_open_files`, including the link that started the app. A web page hears its own URL when it has a `#` fragment, at load and on each change; it is never opened with files.

Positions are in the node's local dp.

::: warning Planned
The schema already declares `pointer_cancel` (`PointerEvent`), `scroll` (`ScrollEvent`), `focus` and `blur` (`FocusEvent`), but the runtime doesn't deliver them yet. A handler for any of them fails to compile with a "does not deliver … yet" error. Until then, use a scroll viewport's `scroll_changed` instead of `scroll`.
:::

### State selectors

Styles switch on these with `when`. A widget supports the selectors that fit what it is.

| Selector | True when |
| --- | --- |
| `hover`, `pressed` | the pointer is over the node / the primary button is held on it |
| `focused`, `focus_visible` | the node has focus / the focus arrived by keyboard or assistive technology |
| `disabled` | `enabled: false` |
| `checked`, `selected`, `expanded`, `invalid` | the widget's own state (`Toggle`/`CheckBox`, a selected tab or option, `Disclosure`, `TextInput`) |
| `dragging`, `drop_over` | the node is being dragged / a drop it accepts is over it |

## Layout

### Row

Lays out its children along the inline axis, from start to end. Defaults to `fit` × `fit`.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `gap` | `MixedLength` | `0dp` | the space between neighbours |
| `justify` | `Justify` | `Justify::start` | `start`, `center` or `end` along the main axis |
| `align` | `Align` | `Align::start` | `start`, `center`, `end` or `stretch` on the cross axis |

**Events:** `reordered(ReorderEvent { from, to })`. Handling it makes the row a reorderable list. **Children:** any number.

```vs
Row {
    width: fill
    gap: 8dp
    align: center
    Text("Volume") { width: 72dp }
    Slider { width: fill; semantics.label: "Volume"; bind value <=> volume }
}
```

### Column

The same as `Row`, along the block axis (top to bottom): `gap`, `justify`, `align`, and the `reordered` event. Defaults to `fit` × `fit`. **Children:** any number.

```vs
Column {
    width: fill
    on reordered(e) {
        let chore = chores.remove(e.from as I64)
        chores.insert(e.to as I64, chore)
    }
    for chore in chores key chore {
        Row {
            width: fill
            Text(chore) { width: fill }
            ReorderHandle { width: 40dp; height: 40dp; semantics.label: "Move " + chore }
        }
    }
}
```

### Flex

A flex container whose main axis is a value, so one container can lay out as a row or a column. It takes `gap`, `justify`, `align`, plus:

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `axis` | `Axis` | `Axis::row` | `row` or `column` |

**Children:** any number.

```vs
Flex {
    axis: if column { Axis::column } else { Axis::row }
    gap: spacing * 1dp
    Text("A")
    Text("B")
}
```

### Wrap

Lays out its children along a line and starts a new line when the next child doesn't fit, which suits tags and chips. Defaults to `fill` × `fit`.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `gap` | `MixedLength` | `0dp` | between neighbours on a line |
| `row_gap` | `MixedLength` | `0dp` | between lines |
| `justify` | `Justify` | `Justify::start` | distributes each line's leftover width |
| `align` | `Align` | `Align::start` | places children within their line |

**Children:** any number. A `fill`-width child takes a whole line.

```vs
Wrap {
    width: fill
    gap: 8dp
    row_gap: 8dp
    for name in cuisines() key name {
        Chip { label: name }
    }
}
```

### Grid

A track grid. Defaults to `fill` × `fill`, so write `height: fit` for a grid that sizes to its rows.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `columns` | `List<Track>` | `[]` | `Track::fixed(v)`, `Track::fr(n)`, `Track::auto`, `Track::minmax(min, max)`, `Track::fit_content(v)`. `tracks(n, t)` repeats a track |
| `rows` | `List<Track>` | `[]` | |
| `auto_rows` | `Track` | `Track::auto` | the track for implicit rows |
| `column_gap` | `MixedLength` | `0dp` | |
| `row_gap` | `MixedLength` | `0dp` | |
| `align_items` | `GridAlign` | `GridAlign::stretch` | `stretch`, `start`, `center` or `end` |
| `areas` | `List<String>` | `[]` | one string per row of space-separated names, with `.` for an empty cell. Must be a constant |
| `adaptive_columns` | `Option<AdaptiveColumns>` | `None` | as many columns as fit, each at least `min` wide. Replaces `columns` |

**Children:** any number. Rows and columns count from 0. Children without a position flow row by row into the free cells.

Each child of a `Grid` can also set:

| Child property | Type | Default |
| --- | --- | --- |
| `grid.column` | `Option<U16>` | `None` |
| `grid.row` | `Option<U16>` | `None` |
| `grid.column_span` | `U16` | `1` |
| `grid.row_span` | `U16` | `1` |
| `grid.area` | `Option<String>` | `None`: a name from `areas`, resolved at compile time |

```vs
Grid {
    width: fill
    height: fit
    columns: [fixed(120dp), fr(1.0), fr(2.0)]
    auto_rows: fixed(52dp)
    column_gap: 8dp
    row_gap: 8dp
    Text("120dp")
    Text("1fr")
    Text("2fr")
    Text("spans two columns") { grid.column_span: 2 }
}
```

### Stack

Layers its children in one box as big as the largest child. Defaults to `fit` × `fit`.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `content_align` | `Alignment2D` | `Alignment2D::top_start` | `top_start`, `top`, `top_end`, `start`, `center`, `end`, `bottom_start`, `bottom`, `bottom_end` |

**Children:** any number. Each child can also set:

| Child property | Type | Default | Notes |
| --- | --- | --- | --- |
| `stack.align` | `Option<Alignment2D>` | `None` | overrides `content_align` for this child |
| `stack.layer` | `I32` | `0` | paint order, low to high. Reading and focus order stay in source order |

The `stack.*` properties also work on children of `Island`, `DragPreview`, `ReorderHandle`, `NavigationStack`, `Modal`, `Sheet` and `Toast`.

```vs
Stack {
    Avatar { name: "Alan Turing"; width: 56dp; height: 56dp }
    Badge { count: 7; stack.align: top_end }
}
```

### Absolute

Places each child by insets from its content box. The children don't affect the container's size. Defaults to `fill` × `fill`.

**Children:** any number. Each child can also set:

| Child property | Type | Default | Notes |
| --- | --- | --- | --- |
| `absolute.top`, `absolute.bottom` | `Option<MixedLength>` | `None` | `%` is of the content box's height |
| `absolute.start`, `absolute.end` | `Option<MixedLength>` | `None` | `%` is of its width. The edges follow the layout direction |

A `fit` child given both insets on an axis stretches between them. A child given neither sits at the top start. Use `translate` rather than insets for anything that moves every frame.

```vs
Absolute {
    width: fill
    height: 180dp
    Text("top start") { absolute.top: 12dp; absolute.start: 12dp }
    Text("bottom, 30% in") { absolute.bottom: 12dp; absolute.start: 30% }
}
```

### Splitter

Two panes and a bar between them that the pointer or the keys move, the panes re-laid out live as it goes. Its first child is the leading pane and its second the trailing one; the bar stands between them. A drag moves the bar under the pointer, the grab point held; with the bar focused, the arrows step it 10dp (Shift 50dp), Home and End send it to the ends, and Enter folds the leading pane to its least and back. Neither pane goes below its least. The bar is a separator named by `label`: a share reads as its percentage, a pinned pane as its extent. It shows the resize cursor and lights under the pointer and while dragged. Defaults to `fill` × `fill`; the panes stretch across it.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `at` | `SplitAt` | `SplitAt::fraction(0.5)` | **two-way**. Where the bar stands: `fraction(f)` the leading pane's share of the room, both panes growing with the splitter; `start(d)` or `end(d)` the leading or the trailing pane's extent, kept as the splitter resizes. A move keeps the kind |
| `axis` | `Axis` | `Axis::row` | `row` sets the panes side by side, `column` stacks them |
| `label` | `String` | `""` | localizable. Names the bar |
| `min_lead`, `min_trail` | `Dp` | `0dp` | the least the leading and the trailing pane keep across |

**Events:** `changed(SplitChanged { value })`, where the bar stands after a move. **Children:** exactly two, the panes, written as they are (not by `if`, `for` or `match`). The splitter sizes them along its axis.

```vs
Splitter {
    bind at <=> sidebar
    label: "Sidebar"
    min_lead: 160dp
    min_trail: 240dp
    Column { Text("Files") }
    Column { Text("Editor") }
}
```

### AdaptiveSplit

A list beside its detail where there is room, one in front of the other where there is not. Its first child is the list and its second the detail. From the size class `side_by_side` names up, the list stands `list_width` wide with a divider and the detail fills the rest. Narrower, one pane fills the split: the detail while `detail` is true, else the list. With the detail in front, Escape, Backspace or the system back action returns to the list and reports it. The size class is the one at the split: the window's, or the nearest `AdaptiveScope`'s. Both panes build once and move between the two arrangements without rebuilding, so their state, scroll and focus survive a resize. Focus in a pane that folds away moves to the pane in front. Defaults to `fill` × `fill`.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `detail` | `Bool` | `false` | **two-way**. Whether the detail is in front while the panes stack |
| `side_by_side` | `SizeClass` | `SizeClass::Expanded` | the narrowest size class the panes stand side by side at |
| `list_width` | `Dp` | `320dp` | the list's width beside the detail |
| `page_transition` | `PageTransition` | `native` | how the stacked panes trade places |

**Events:** `changed(ToggleChanged { value })`, false as a back gesture returns to the list. **Children:** exactly two, the list and the detail, written as they are (not by `if`, `for` or `match`).

```vs
AdaptiveSplit {
    side_by_side: SizeClass::Medium
    list_width: 280dp
    bind detail <=> reading
    Column { for m in mail key m.id { MailRow { mail: m; on click { open = m; reading = true } } } }
    Column { Letter { mail: open } }
}
```

### AdaptiveNavigation

An app's top-level destinations beside the page of the one selected, laid out by the size class at it: a bar below the page when `Compact`, an 80dp rail before it when `Medium`, a 240dp sidebar with each caption beside its icon when `Expanded`. The size class is the one at the navigation: the window's, or the nearest `AdaptiveScope`'s. Its children are the pages, one per destination in order; each fills the room beside the strip on each axis it does not size. Pressing a destination selects it and reports it; the arrows along the strip (mirrored right to left), Home and End move the selection from a focused destination. Every page builds once and only the selected one shows, so a page keeps its state, scroll and focus across a switch or a resize. Defaults to `fill` × `fill`.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `selected` | `U32` | `0` | **two-way**. The destination selected, by its index |
| `destinations` | `List<NavigationDestination>` | `[]` | each destination's `label` and its optional `icon: Option<IconName>` |
| `page_transition` | `PageTransition` | `native` | how the pages turn |

**Events:** `selected_changed(SelectionChanged { value })`, as the user selects a destination; code writing the bound `selected` turns the page without reporting it. **Children:** the pages, one per destination. The strip is a `tab_list`, each destination a `tab`.

```vs
AdaptiveNavigation {
    destinations: [
        NavigationDestination { label: "Home", icon: Some(IconName::dot) },
        NavigationDestination { label: "Search", icon: Some(IconName::search) },
        NavigationDestination { label: "Settings", icon: Some(IconName::more) },
    ]
    bind selected <=> place
    Home {}
    Search {}
    Settings {}
}
```

### AdaptiveScope

A column that sets `env.size_class` for its subtree from the width its parent gives it, so a panel adapts to the room it is given rather than to the window. It classifies that room, not its own `width`: to classify a box you size, put the scope inside it with `width: fill`. It takes `gap`, `justify` and `align`, plus:

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `basis` | `Option<MixedLength>` | `None` | classifies by this constant `dp` width instead of the incoming width |
| `layout_direction` | `Option<LayoutDirection>` | `None` | `ltr` or `rtl` for the subtree. `None` keeps the parent's direction |

**Children:** any number. The subtree is only rebuilt when the size class changes, not on every change of width.

```vs
AdaptiveScope {
    width: fill
    gap: 10dp
    layout_direction: if rtl { Some(LayoutDirection::rtl) } else { None }
    Row { width: fill; Text("Start"); Text("End") }
}
```

### FileTree

A tree of folders and files, from flat entries: each `TreeEntry` names the folder it stands in by its key (`parent: None` for a root), and a folder's entries stand in the order they come. Only the rows on screen are mounted, so a tree of thousands scrolls. A folder's arrow, or Right and Left, opens and closes it; Up and Down move the selection, Home and End go to the ends, typing jumps to a name, and a double click or Enter opens a file. A folder with `loaded: false` and no entries yet asks for them with `load` as it first opens; append them to `entries`. A new `entries` list replaces the rows in place: an entry handed over again under its key keeps its open and selected state, so the scroll and the focus stay. An entry whose folder is missing is not shown. Defaults to `fill` × `fill`.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `entries` | `List<TreeEntry>` | `[]` | **primary**. `key: I64`, `label: String`, `parent: Option<I64> = None`, `folder: Bool = false`, `loaded: Bool = true` |
| `selected` | `List<I64>` | `[]` | **two-way**. The keys selected, in the order they were |
| `open` | `List<I64>` | `[]` | **two-way**. The folders open |
| `multi` | `Bool` | `false` | Shift selects a range, the primary modifier and Space add or take one away |
| `label` | `String` | `""` | its name to assistive technology |

**Events:** `selected_changed(List<I64>)` and `open_changed(List<I64>)` as the user changes them; `activated(I64)`, the file opened; `load(I64)`, the folder whose entries are asked for. Code writing `selected` or `open` changes the tree without reporting it. **Children:** none. The tree is a `tree`, each row a `tree_item`.

```vs
state files: List<TreeEntry> = [
    { key: 1, label: "src", folder: true },
    { key: 2, label: "main.rs", parent: Some(1) },
    { key: 3, label: "assets", folder: true, loaded: false },
]
state open: List<I64> = [1]

FileTree(files) {
    label: "Project"
    bind open <=> open
    on activated(key) { show(key) }
    on load(key) { files.push({ key: 4, label: "logo.svg", parent: Some(key) }) }
}
```

In a web export the page lays out the open rows through the DOM, with the same pointer and keys; its rows are not virtual.

### DataGrid

A table of text: each of `rows` is its cells' text, in the order of `columns`. Rows and columns are both virtual, so only the cells in view are mounted and ten thousand rows scroll as smoothly as ten; the headers stay at the top. A press on a sortable header sorts by its column, again the other way: numbers by their value, other text by its letters. The grid sorts itself, so `rows` stays as you gave it, and every row it reports, selected or activated, is the row's place in `rows`; after a sort the same rows stay selected. A press selects a row, Shift extends, the primary modifier adds or takes one away, and a drag selects as it goes; the arrows, Home and End, Page Up and Page Down move, Space toggles a row, the primary modifier with A selects all and with C copies the selection as tab-separated text. A double click, Enter or F2 activates a cell. A header's edge drags its column wider, the header itself to another place. New `rows` keep the sort, the scroll and the rows still selected. Defaults to `fill` × `fill`.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `rows` | `List<List<String>>` | `[]` | **primary**. Each row's cells' text |
| `columns` | `List<GridColumn>` | `[]` | `title: String`, `width: Dp = 120dp`, `sortable: Bool = false`, `align: TextAlign = TextAlign::start` |
| `selected` | `List<I64>` | `[]` | **two-way**. The rows selected, by their place in `rows` |
| `label` | `String` | `""` | its name to assistive technology |

**Events:** `selected_changed(List<I64>)` as the user changes the selection; `sorted(GridSort)` with `column: U32` and `descending: Bool`; `activated(GridCell)` with `row: I64` and `column: I64`. Code writing `selected` changes the selection without reporting it. **Children:** none. The grid is a `grid`, each row a `row`, each header a `column_header` with its sort and each cell a `grid_cell`.

```vs
state orders: List<List<String>> = [
    ["#1001", "Ada", "42.50"],
    ["#1002", "Brook", "7.25"],
]
state picked: List<I64> = []

DataGrid(orders) {
    label: "Orders"
    columns: [
        { title: "Order", width: 90dp, sortable: true },
        { title: "Customer", width: 150dp, sortable: true },
        { title: "Amount", width: 100dp, sortable: true, align: TextAlign::end },
    ]
    bind selected <=> picked
    on activated(cell) { open(orders[cell.row][0]) }
}
```

In a web export the page lays out the rows through the DOM, with the same clicks and keys; its rows are not virtual, and its columns don't resize or move.

### Dock

An editor's panels in splits and tab groups that the user rearranges. Its children are its panels, each a `DockPanel`, numbered 0, 1, 2… in the order written; `layout` arranges them by those numbers. Every group shows a strip of its panels' tabs. A press on a tab shows its panel, as do Enter and Space on a focused tab, and Left and Right show the one beside it. The bar between a split's two sides drags, each side keeping at least 48dp; focused, the arrows, Home and End move it. A tab dragged onto a group's strip or middle joins that group, and near one of its edges splits the group with the panel on that side; a hint shows where it would land. Each panel builds once and moves between groups whole, so it keeps its state, scroll and focus. Defaults to `fill` × `fill`.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `layout` | `DockLayout` | `DockLayout::tabs {}` | **two-way**. `tabs { panels: List<U32> = [], selected: U32 = 0 }` is a group of panels, the one at `selected` shown; `split { axis: Axis = Axis::row, at: F32 = 0.5, first, second }` stands two layouts along `axis`, the first taking `at` of the room. A panel the layout leaves out joins its first group, so the default holds them all in one |
| `label` | `String` | `""` | localizable. Names the dock |

**Events:** `changed(DockChanged { value })`, the layout after a change the user made. A layout written by code rearranges the panels without reporting it; one equal to the dock's own does nothing, so binding `layout` and saving it is safe. **Children:** `DockPanel`s only, written as they are (not by `if`, `for` or `match`). The dock is a `region`, each strip a `tab_list` of `tab`s, each panel a `tab_panel` and each bar a `separator`.

`DockPanel` takes `title: String` (**primary**, localizable), its tab's text and its name; it lays out what it holds as a `Column`.

```vs
state layout = DockLayout::split {
    axis: Axis::row,
    at: 0.25,
    first: DockLayout::tabs { panels: [0] },
    second: DockLayout::tabs { panels: [1, 2] },
}

Dock {
    label: "Editor"
    bind layout <=> layout
    DockPanel("Files") { FileList {} }
    DockPanel("main.rs") { Editor { file: "main.rs" } }
    DockPanel("Terminal") { Terminal {} }
}
```

In a web export the page builds the splits and groups through the DOM and moves the panels into them, with the same presses, keys and drags.

### SafeArea

A column padded by however much of its box the system's safe area (notch, status bar, home indicator) covers. It takes `gap`, `justify` and `align`. The runtime sets its padding, so writing `padding` on it is an error; pad its content instead. Nested regions only pad once. **Children:** any number.

### KeyboardAvoiding

A column padded by however much of its box the software keyboard covers. Otherwise it is the same as `SafeArea`. **Children:** any number.

```vs
SafeArea {
    width: fill
    height: fill
    KeyboardAvoiding {
        width: fill
        height: fill
        TextInput { width: fill; placeholder: "Message"; bind value <=> draft }
    }
}
```

### BlurView

A column of glass: like `Column`, with `gap`, `justify` and `align`, but its `backdrop` defaults to the standard glass `Backdrop {}`. **Children:** any number.

```vs
BlurView {
    width: 220dp
    padding: 16dp
    corner_radius: 22dp
    backdrop: { blur: 24dp, tint: #ffffff50 }
    Text("Frosted") { font_weight: bold; color: #ffffff }
}
```

### Fragment

A grouping that creates no node: its children join the parent's slot directly. It takes no properties and no events. It doesn't count as a parent, so its children can use the `grid.*`, `stack.*` or `absolute.*` properties of the real parent. This is handy when a component's view has to yield several nodes. **Children:** any number.

```vs
view {
    Fragment {
        Text(tr(day_key(day))) { font_weight: medium }
        for c in planned_courses() key c {
            MealCell { course: c }
        }
    }
}
```

### Island

Marks one component for the GPU renderer to draw when a web target splits the page between the DOM and the renderer. On every other target it acts as a `Stack` of that one child, with `content_align` and `stack.*`. **Children:** at most one: a single node of a component declared in the same file. Islands don't nest. See [Web](/guide/web).

```vs
Island {
    width: 200dp
    height: 100dp
    Chart { title: name; on picked(e) { last = e.at } }
}
```

## Scrolling and lists

### Scroll

A viewport over one child. It always clips, and it defaults to `fill` × `fill`.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `axis` | `Axis` | `Axis::column` | the scroll axis |
| `across` | `Bool` | `false` | also scrolls on the other axis. Must be a constant |
| `scroll_bars` | `Bool` | `true` | constant |
| `tail` | `Bool` | `false` | starts at the end and follows growth while it rests there, as a log or a chat does |
| `refreshing` | `Bool` | `false` | whether a pull-to-refresh is still running |
| `snap` | `Snap` | — (no snapping) | `start`, `center`, `end` or `pages`. Snaps to the content node's children |
| `snap_inset` | `MixedLength` | `0dp` | a constant `dp` inset where items come to rest |
| `page_dots` | `Bool` | `false` | overlays dots that show and move the resting item |

**Events:**
- `scroll_changed(ScrollChanged { offset, viewport, content })` arrives after layout, at most once per frame.
- `refresh` makes the viewport support pull-to-refresh.
- `snap_changed(SelectionChanged)` reports the index of the item the viewport rests on.
- `reordered(ReorderEvent)` makes the rows reorderable.

**Children:** at most one. A named scroll can call `scroll_to(offset, smooth)` and `scroll_by(delta, smooth)`, and any named node can call `scroll_into_view(smooth)`.

```vs
node list: Scroll {
    width: fill
    height: 240dp
    refreshing: refreshing
    on refresh { refresh() }
    on scroll_changed(e) { viewport = (e.viewport.height / 1dp) as I64 }
    Column {
        width: fill
        for name in names key name {
            Text(name)
        }
    }
}
```

### VirtualList

A scrolling list that only mounts the rows in view, plus a few on either side. Rows that leave the window are reused. Defaults to `fill` × `fill`.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `axis` | `Axis` | `Axis::column` | |
| `estimated_extent` | `MixedLength` | `30dp` | the size assumed for a row before it is measured. No `%` |
| `overscan` | `U32` | `4` | rows mounted beyond the viewport. Must be a constant |
| `across`, `scroll_bars`, `tail` | `Bool` | `false`, `true`, `false` | as on `Scroll` |
| `refreshing` | `Bool` | `false` | as on `Scroll` |
| `snap`, `snap_inset`, `page_dots` | `Snap`, `MixedLength`, `Bool` | —, `0dp`, `false` | as on `Scroll`. The items are the rows |
| `pages` | `Bool` | `false` | makes every row exactly one viewport long, so the list works as a pager |
| `columns` | `U16` | — (one lane) | lays the rows out in this many lanes |
| `min_column` | `MixedLength` | — | as many lanes as fit at this minimum width |
| `masonry` | `Bool` | `false` | puts each item at the end of the shortest lane |
| `gap`, `column_gap` | `MixedLength` | `0dp` | the space between items / between lanes |

**Events:**
- `visible_range_changed(VisibleRange { first, last, count })`.
- `refresh`.
- `snap_changed(SelectionChanged)`.
- `reordered(ReorderEvent)`.

**Children:** exactly one `for … key …`, which is the row template. The compiler rejects a missing `key`, a second `for`, or any other child. Each row root can also set:

| Row property | Type | Default | Notes |
| --- | --- | --- | --- |
| `list.full_line` | `Bool` | `false` | spans every lane, like a banner in a grid |

A row root with `sticky: true` (evaluated per item) is a sticky group header. A named list can call `scroll_to_index(i, smooth)` and `scroll_to_key(key, smooth)`, even for rows it has never mounted. A row's local `state` is dropped when the row is recycled, so keep lasting data in the model.

```vs
node list: VirtualList {
    width: fill
    height: fill
    estimated_extent: 52dp
    semantics.label: "People"
    on visible_range_changed(e) { first = e.first; last = e.last }
    for i in all key i {
        Row {
            width: fill
            padding: { start: 16dp, end: 16dp, top: 8dp, bottom: 8dp }
            Text(row_name(i))
        }
    }
}
```

### ReorderHandle

The grip for a row in a reorderable list, which is a `Row`, `Column`, `Scroll` or `VirtualList` that handles `reordered`. Dragging the grip lifts the row, and the other rows make way. It is a `Stack` (with `content_align` and `stack.*`) that is focusable, has the role `button` and the cursor `grab`. With the keyboard, Space lifts the row, the arrow keys move it and Space drops it. The list's `reordered` event reports the move. Your handler moves the data. **Children:** any number. See the `Column` example above.

### DragPreview

The preview of a drag-and-drop source. Write it as a direct child of the node that has `drag`. It stays hidden until a drag starts, then follows the pointer. It is a `Stack` with `content_align` and `stack.*`. **Children:** any number.

```vs
Row {
    focusable: true
    semantics.role: button
    semantics.label: name
    drag: name
    drag_kind: "fruit"
    Text(name)
    DragPreview {
        Row { padding: 8dp; corner_radius: 20dp; background: tint(hue); Text(name) }
    }
}
```

### SwipeRow

A list row that slides aside to reveal actions. Its first child that isn't a `SwipeActions` is the content. Its `SwipeActions` children wait under each edge. A vertical drag still scrolls the list, and only one row is open at a time. It clips by default.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `full_swipe` | `FullSwipe` | `FullSwipe::trailing` | the edges that a full swipe across runs: `none`, `leading`, `trailing` or `both` |

**Events:** `full_swiped(FullSwipeEvent { edge })`. **Children:** any number: the content plus up to one `SwipeActions` per edge.

As in iOS Mail, a row dragged past the full-swipe mark arms. A haptic ticks, the outermost action (the one farthest from the content) slides in to the content's edge, and the other actions slide under the content. Give the panel the outermost action's color, so that color fills the row past the actions and once the row is armed. Dragging back short of the mark undoes it.

### SwipeActions

The action panel for one edge of a `SwipeRow`. It is a row with `gap`, `justify` and `align`.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `edge` | `SwipeEdge` | `SwipeEdge::trailing` | `leading` or `trailing` |

**Children:** any number.

```vs
SwipeRow {
    width: fill
    on full_swiped { mails.retain(|m| m != mail) }
    Row { width: fill; padding: 12dp; Text(mail.subject) }
    SwipeActions {
        edge: trailing
        background: #3b6cf0
        Button("Flag") { width: 76dp; height: fill; background: #f08c00; color: #ffffff }
        Button("Archive") { width: 86dp; height: fill; background: #3b6cf0; color: #ffffff }
    }
}
```

### InteractiveViewer

Pan and zoom its content by dragging, pinching, the wheel or the keys. The content lays out once at scale 1 and is centered. After that, panning and zooming only move its transform. It is interactive and clips by default.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `min_scale` | `F32` | `1.0` | |
| `max_scale` | `F32` | `4.0` | |
| `pan_margin` | `MixedLength` | `0dp` | lets the content move this far past its bounds |
| `double_tap` | `Option<F32>` | `2.5` | the scale a double tap zooms to. `None` turns double tap off |

**Events:** `zoom_changed(ZoomChanged { scale, pan })`. **Children:** at most one. A named viewer can call `zoom_to(scale, smooth)` and `zoom_by(factor, smooth)`.

```vs
InteractiveViewer {
    width: fill
    height: 340dp
    max_scale: 6.0
    semantics.label: "A landscape at dusk"
    Image(asset("photos/landscape.png")) { width: 640dp; height: 400dp }
}
```

## Text

### Text style properties

`Text`, `LinkLabel`, `Button`, `TextInput`, `NumberField`, `Chip`, `Badge` and `Avatar` all take these. All of them are styleable except `selectable` and `locale`. See [Text](/guide/text).

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `font_size` | `MixedLength` | `1em` (inherited) | `%` and `em` are of the parent's size. The root size is `theme.typography.base_size` |
| `font_weight` | `FontWeight` | `FontWeight::regular` | `thin`, `light`, `regular`, `medium`, `semibold`, `bold`, `heavy` |
| `font_style` | `FontStyle` | `FontStyle::normal` | `normal` or `italic` |
| `font_family` | `Option<FontFamily>` | the theme's family | `system_ui`, `serif`, `monospace`, `named("…")` |
| `line_height` | `Option<MixedLength>` | from the font | |
| `color` | `Color` | `theme.colors.foreground` | |
| `text_shadow` | `List<TextShadow>` | `[]` | `TextShadow { x, y: 1dp, blur: 2dp, color, inset }` |
| `text_outline` | `Option<TextOutline>` | `None` | `TextOutline { width: 1dp, color }`, drawn under the glyphs |
| `soft_wrap` | `Bool` | `false` | wraps at the box's width |
| `max_lines` | `Option<U32>` | `None` | |
| `overflow` | `TextOverflow` | `TextOverflow::clip` | `ellipsis` needs `max_lines` or no wrapping |
| `align` | `TextAlign` | `TextAlign::start` | `start`, `center` or `end` |
| `selectable` | `Bool` | `false` | lets people select and copy a `Text` |
| `locale` | `Option<Locale>` | `env.locale` | |

`TextInput` doesn't take `max_lines` or `overflow`.

### Text

Shows a run of text, or rich text made of spans.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `text` | `String` | `""` | **primary**, localizable |
| `spans` | `List<Span>` | `[]` | when not empty, the spans replace `text`, each with its own style |
| `selectable` | `Bool` | `false` | select and copy, with no typing |

A `Span` has `text`, plus optional `color`, `background`, `font_weight`, `font_style`, `font_family`, `font_size` and `raise`, and the flags `underline` and `strikethrough`. Its `link: Option<String>` makes the span a link: it becomes focusable and fires `link` with `LinkEvent { url }`. If no handler calls `prevent_default()`, the system opens the URL. **Children:** none.

```vs
Text {
    width: fill
    soft_wrap: true
    on link(e) { opened = e.url; e.prevent_default() }
    spans: [
        { text: "Read the " },
        { text: "layout guide", link: "app://layout", underline: true },
        { text: ".", font_weight: bold },
    ]
}
```

### LinkLabel

Text that is a single link. It is focusable and activates on a click or Enter. Without an `on link` handler, the system opens its `url`. Unless you set `color`, it is drawn in link blue.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `text` | `String` | `""` | **primary**, localizable |
| `url` | `String` | `""` | when empty, the label is plain text |

**Children:** none.

```vs
LinkLabel("Open the Viso repository") { url: "https://github.com/visoui/viso" }
```

### Markdown and Html

A document: `source` laid out as native text. `Markdown` reads headings, paragraphs, emphasis, strong, strikethrough, inline code, links, block quotes, bullet, ordered and task lists (nested too), fenced code, tables and rules. `Html` reads a fragment into the same model: paragraphs, headings, emphasis, lists, quotes, links, tables and `details`. It keeps text and structure only: no script runs and nothing loads, and an image shows its `alt` text. A new `source` rewrites the text in place. Links are focusable link runs; activating one bubbles a standard `link` event, and without an `on link` handler the system opens it. Defaults to `fill` × fit.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `source` | `String` | `""` | **primary**, **two-way**. The Markdown or HTML |
| `selectable` | `Bool` | `false` | the text can be selected and copied |
| `font_size` | `MixedLength` | `14dp` | the body text; headings scale from it |
| `color` | `Option<Color>` | `None` | the body ink; the theme's `foreground` when unset |

**Events:** `changed(String)`, the whole new source after a task box is ticked. Task boxes toggle only when the view takes the change, with `on changed` or `bind source <=>`; a fixed source shows them disabled. **Children:** none.

```vs
state notes = "# Plan\n\n- [ ] Write\n- [x] Read\n"

Markdown { bind source <=> notes; selectable: true }
Html("<h2>Digest</h2><p>One <b>two</b> three</p>") {}
```

In a web export the page renders the same subset through the DOM (never `innerHTML`); HTML is parsed and copied through an allowlist that keeps only web, mail and in-site links.

## Input

Every interactive widget is focusable by default, honours `enabled`, and treats Space and Enter on it as a click.

### Button

A push button. It takes the text style properties and `padding`. **Events:** `click`, from the standard events. **Children:** none.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `text` | `String` | `""` | **primary**, localizable |

```vs
Button("Save") {
    styles: [Filled]
    access_key: "s"
    enabled: !saving
    on click { save() }
}
```

### SplitButton

A button running its main action, joined to a chevron that opens the others: its `MenuItem` and `Separator` children are the menu, which opens below the whole button. A press on the main half reports `triggered`; a press on the chevron, or Down or Up on either half, opens the menu, the keyboard lighting its first item. The chevron is a button named "More actions" that announces whether the menu is expanded; the menu behaves as a `Menu`'s.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `text` | `String` | `""` | **primary**, localizable. The main half's caption |

**Events:** `triggered`, the main half pressed; each item reports its own `triggered`. **Children:** `MenuItem` and `Separator` only.

```vs
SplitButton("Save") {
    on triggered { save() }
    MenuItem("Save as…") { on triggered { save_as() } }
    Separator {}
    MenuItem("Save all") { on triggered { save_all() } }
}
```

### SpeedDial

A floating action button that opens a column of labelled actions above it, its plus turning into a cross. A press on an action, its caption or its round button, runs it and shuts the dial; a second press on the main button or Escape shuts it, the focus back on the main button. The main button is named by `label` and announces whether the dial is expanded; each action is a button named by its caption. Place it where it floats, at the end of a `Stack` for example.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `label` | `String` | `""` | **primary**, localizable. The main button's name |
| `actions` | `List<String>` | `[]` | the actions, top to bottom |

**Events:** `selected_changed(SelectionChanged { value })`, the index of the action pressed. **Children:** none, because the framework builds its parts.

```vs
SpeedDial("Create") {
    actions: ["Photo", "Note", "Reminder"]
    on selected_changed(e) { create(e.value) }
}
```

### Toolbar

A row of tools that folds the least important into a more list as its width runs short, and brings them back as it widens. Each tool has a `priority`; the lowest fold first, and of two with the same priority the later one. The more button at the row's end opens the folded tools in a menu below it, right-aligned to it; a pick, a press outside it or Escape closes it, the focus back on the more button. The toolbar is a group named by `label`; each tool is a button named by its caption, and the more button is named by `more_label` and announces whether its list is expanded. Give it a width it can run short of, `fill` in a resizable pane for example.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `tools` | `List<ToolbarTool>` | `[]` | the tools, start to end |
| `label` | `String` | `""` | localizable. The toolbar's name |
| `more_label` | `String` | `""` | localizable. The more button's name; "More" when empty |

`ToolbarTool` is a record: `label: String`, `priority: I32 = 0` and `enabled: Bool = true`; a tool not enabled shows dimmed and cannot be pressed, in the row or the list.

**Events:** `selected_changed(SelectionChanged { value })`, the index of the tool pressed, in the row or the list. **Children:** none, because the framework builds its parts.

```vs
Toolbar {
    width: fill
    label: "Format"
    tools: [
        ToolbarTool { label: "Bold", priority: 5 },
        ToolbarTool { label: "Italic", priority: 4 },
        ToolbarTool { label: "Link", priority: 2 },
        ToolbarTool { label: "Code" },
    ]
    on selected_changed(e) { format(e.value) }
}
```

### TextInput

A single-line or multi-line text field with platform editing, selection, undo, input-method support and an edit menu. It takes the text style properties and `padding`.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `value` | `String` | `""` | **two-way** |
| `placeholder` | `String` | `""` | localizable. Shown while the field is empty |
| `secure` | `Bool` | `false` | password entry: dots, no copy, no undo history |
| `multiline` | `Bool` | `false` | wraps the text, and Enter inserts a newline |
| `input` | `InputKind` | `InputKind::text` | `text`, `digits`, `integer`, `decimal`, `phone`, `email`, `url`, `search`. Picks the soft keyboard and filters what is typed |
| `autofill` | `Option<Autofill>` | `None` | what the system may fill the field with: `username`, `password`, `new_password`, `one_time_code`, `email`, `name`, `given_name`, `family_name`, `phone`, `street_address`, `postal_code`, `city`, `country`, `card_number`, `card_expiry`, `card_security_code`, `birth_date`, `url`. iOS, Android and the web offer saved logins, strong passwords, codes from messages and contact details; a `secure` field naming none is a password field. On Android the system sees every such field on screen, so one fill completes a login's name and password together |
| `max_length` | `Option<U32>` | `None` | counted in characters |
| `invalid` | `Bool` | `false` | exposes the field as invalid and turns on `when invalid` |

**Events:** `changed(TextChanged { value })`, and `submitted`, which fires on Enter, or on primary+Enter when `multiline`. **Children:** none.

```vs
TextInput {
    width: fill
    input: InputKind::email
    placeholder: "name@example.com"
    invalid: email_bad
    semantics.label: "Email"
    bind value <=> email
    on submitted { next.focus() }
}
```

### NumberField

A field that holds a number in bounds. While unfocused, you can drag across it to scrub the value. While focused, Up and Down step the value, and Enter settles the text to the bounds and precision. It takes the text style properties.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `value` | `F64` | `0.0` | **two-way** |
| `min`, `max` | `Option<F64>` | `None` | |
| `step` | `F64` | `1.0` | |
| `precision` | `Option<U8>` | `None` | the number of decimals shown. Defaults to as many as `step` has |

**Events:** `changed(NumberChanged { value })`. **Children:** none.

```vs
NumberField {
    width: 140dp
    min: 0.0
    max: 10.0
    step: 0.1
    semantics.label: "Width"
    bind value <=> width
}
```

### Toggle

A switch drawn before its label.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `checked` | `Bool` | `false` | **two-way** |
| `label` | `String` | `""` | **primary**, localizable. It is also the accessible name |

**Events:** `changed(ToggleChanged { value })`. **Children:** none.

```vs
Toggle("Airplane mode") {
    bind checked <=> airplane
    on changed(e) { if e.value { wifi = false } }
}
```

### CheckBox

A check box drawn before its label. It has the same properties and events as `Toggle`.

```vs
CheckBox("Email") { bind checked <=> email }
```

### Chip

A compact chip. Give it `selected` to make it a filter chip that toggles, and `removable` to give it a remove cross. A chip with neither behaves like a button. It takes the text style properties.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `selected` | `Bool` | not selectable | **two-way**. Present means the chip toggles and has the role `check_box` |
| `removable` | `Bool` | `false` | draws a cross at the end |
| `label` | `String` | `""` | localizable |

**Events:**
- `changed(ToggleChanged)` reports the flipped value.
- `removed` fires on a click on the cross, or Delete or Backspace while the chip has focus.
- `click` fires for a chip that doesn't select.

**Children:** none.

```vs
Chip {
    label: name
    selected: picked.contains(name)
    on changed(e) { toggle(name, e.value) }
}
```

### Stepper

Minus and plus buttons that step a number. Holding one down repeats the step. Its default size is 96 × 32 dp.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `value` | `F64` | `0.0` | **two-way** |
| `min`, `max` | `Option<F64>` | `None` | |
| `step` | `F64` | `1.0` | |
| `wrap` | `Bool` | `false` | goes round from one bound to the other. Needs both bounds |
| `tint` | `Option<Color>` | text color | styleable |
| `label` | `String` | `""` | localizable. The accessible name |

**Events:** `changed(NumberChanged)`. **Children:** none.

```vs
Stepper {
    min: 1.0
    max: 8.0
    label: "Guests"
    bind value <=> guests
}
```

### Slider

A value in a range, set by dragging, by clicking the track, or with the arrow keys, Page Up and Page Down, Home and End.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `value` | `F32` | `0.0` | **two-way** |
| `min`, `max` | `F32` | `0.0`, `1.0` | |
| `step` | `Option<F32>` | `None` | snaps the value to a grid |
| `origin` | `Option<F32>` | `None` | the value the fill starts from. A double click returns to it |
| `marks` | `Bool` | `false` | a tick at each step |
| `axis` | `Axis` | `Axis::row` | `column` stands the slider up, growing upward |
| `tint` | `Option<Color>` | `None` | styleable. The fill color |

**Events:** `changed(SliderChanged { value })`. **Children:** none.

```vs
Slider {
    width: fill
    min: 1.0
    max: 5.0
    step: 1.0
    marks: true
    semantics.label: "Rating"
    bind value <=> rating
}
```

### Knob

A slider drawn as a dial. Drag up or right to turn it. It takes the same properties as `Slider` except `marks` and `axis`. Its default size is 40 × 40 dp. **Events:** `changed(SliderChanged)`. **Children:** none.

```vs
Knob { width: 56dp; height: 56dp; semantics.label: "Gain"; bind value <=> gain }
```

### RangeSlider

A stretch of a range picked between two thumbs on one track. The thumbs never pass each other and stay `min_gap` apart. A press on the track carries the nearer thumb there; each thumb is a Tab stop of its own, stepped with the arrow keys, Page Up and Page Down, Home and End. Assistive technology reads a group named by `label` holding two sliders. On the web it is two of the browser's range inputs over one track.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `value` | `ValueRange` | the whole range | **two-way**. `ValueRange { low, high }` |
| `min`, `max` | `F32` | `0.0`, `1.0` | |
| `step` | `Option<F32>` | `None` | snaps both thumbs to a grid |
| `min_gap` | `F32` | `0.0` | the least distance between the thumbs |
| `marks` | `Bool` | `false` | a tick at each step |
| `axis` | `Axis` | `Axis::row` | `column` stands the slider up, growing upward |
| `thumb_labels` | `List<String>` | `["Minimum", "Maximum"]` | the two thumbs' names |
| `label` | `String` | `""` | localizable. The slider's name |
| `tint` | `Option<Color>` | `None` | styleable. The fill color |

**Events:** `changed(ValueRangeChanged { value })`. **Children:** none, because the framework builds its parts. Its default size is 160 × 24 dp along its axis.

```vs
state price = ValueRange { low: 20.0, high: 80.0 }

RangeSlider {
    width: fill
    label: "Price"
    max: 100.0
    step: 5.0
    min_gap: 10.0
    thumb_labels: ["Lowest", "Highest"]
    bind value <=> price
}
```

### Rating

A row of stars choosing a score. A press on a star scores it; with `clearable`, a press on the score clears it. It is one slider to assistive technology, focusable as one Tab stop: the arrow keys step the score, Home and End go to none and to all. A `read_only` rating shows a score and takes no input. On the web it is a `role="slider"` row of star shapes.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `value` | `U32` | `0` | **two-way**. The stars lit |
| `max` | `U32` | `5` | |
| `clearable` | `Bool` | `false` | a press on the score clears it |
| `read_only` | `Bool` | `false` | shows the score, takes no input |
| `label` | `String` | `"Rating"` | localizable. The slider's name |
| `tint` | `Option<Color>` | `None` | styleable. The lit stars' color |

**Events:** `changed(SelectionChanged { value })`. **Children:** none, because the framework builds its parts.

```vs
Rating { label: "Your rating"; clearable: true; bind value <=> stars }
```

### ComboBox

A text field over a list of options that filters as you type. A closed set only accepts its options. With `free_text`, it accepts any text.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `value` | `String` | `""` | **two-way**. The chosen option's label |
| `options` | `List<String>` | `[]` | |
| `free_text` | `Bool` | `false` | takes any text on Enter or when focus leaves |
| `placeholder` | `String` | `""` | localizable |
| `empty_text` | `String` | `"No matches"` | localizable |
| `label` | `String` | `""` | localizable. The field's name |

**Events:** `changed(TextChanged)`. **Children:** none, because the framework builds its parts.

```vs
ComboBox {
    width: 260dp
    label: "Fruit"
    placeholder: "Pick a fruit"
    options: fruits()
    bind value <=> fruit
}
```

### Select

A button that shows the chosen option and opens a list of the options under it. Arrow keys, Home, End and Page Up/Down move through the list, typing jumps to the option that starts with what was typed, Enter or Space picks, and Escape closes it. On the web it exports as the page's own `<select>`.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `selected` | `Option<U32>` | `None` | **two-way**. The chosen option's index |
| `options` | `List<String>` | `[]` | |
| `placeholder` | `String` | `""` | localizable. Shown while nothing is chosen; never offered as an option |
| `label` | `String` | `""` | localizable. The field's name |

**Events:** `selected_changed(ChoiceChanged { value })`, with the chosen index. **Children:** none, because the framework builds its parts.

```vs
state country: Option<U32> = None

Select {
    width: 240dp
    label: "Country"
    placeholder: "Choose a country"
    options: countries()
    bind selected <=> country
}
```

### MultiSelect

A field naming the options checked in the list of check boxes it opens below it. The list stays open while checking: a press on an option, or Space or Enter on the highlighted one, flips it, and Escape, Tab or a press outside closes the list. Up, Down, Home, End and Page Up/Down move through the list, and typing jumps to the option that starts with what was typed. The field names the checked options, counts them past `summary_after` ("4 chosen"), or shows the placeholder while none is.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `chosen` | `List<U32>` | `[]` | **two-way**. The checked options' indices, ascending |
| `options` | `List<String>` | `[]` | |
| `placeholder` | `String` | `""` | localizable. Shown while none is checked |
| `label` | `String` | `""` | localizable. The field's name |
| `summary_after` | `U32` | `3` | how many checked options the field names before it counts them |

**Events:** `changed(ChosenChanged { value })`, with the checked indices. **Children:** none, because the framework builds its parts.

```vs
state topped: List<U32> = [0]

MultiSelect {
    width: 280dp
    label: "Toppings"
    placeholder: "No toppings"
    options: ["Basil", "Mushroom", "Olive", "Tomato"]
    bind chosen <=> topped
}
```

### TreeSelect

A field choosing one leaf of a tree. It names the leaf chosen by its path ("Fruit / Apple"), or shows the placeholder. A press, Enter or Space opens the tree in a popup below it: a folder row folds its children away or shows them, and a leaf row chooses itself and closes the popup. Up and Down move between the rows that show, Right opens a folder and Left shuts it. The entries are flat, as a [FileTree](#filetree)'s are, each naming the folder it is in.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `entries` | `List<TreeEntry>` | `[]` | `key: I64`, `label: String`, `parent: Option<I64> = None`, `folder: Bool = false` |
| `selected` | `Option<I64>` | `None` | **two-way**. The key of the leaf chosen |
| `placeholder` | `String` | `"Choose…"` | localizable. Shown while none is chosen |
| `label` | `String` | `""` | localizable. The field's name |

**Events:** `selected_changed(Option<I64>)`, with the key of the leaf chosen. **Children:** none. The field is a `button` whose value is the path, the popup a `tree` and each row a `tree_item`.

```vs
state food: Option<I64> = None

TreeSelect {
    label: "Food"
    entries: [
        TreeEntry { key: 1, label: "Fruit", folder: true },
        TreeEntry { key: 2, label: "Apple", parent: Some(1) },
        TreeEntry { key: 3, label: "Vegetables", folder: true },
        TreeEntry { key: 4, label: "Leek", parent: Some(3) },
    ]
    bind selected <=> food
}
```

In a web export the page builds the same control from the same properties and keys.

### Transfer

Two lists side by side, items moved between them. A press, Enter or Space marks or clears a row; between the lists, one button moves the marked rows across to the right and one moves them back. Each list is 200 × 240 dp under its title.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `items` | `List<String>` | `[]` | primary. Every item, on one side or the other |
| `right` | `List<I64>` | `[]` | **two-way**. The places in `items` of those on the right, ascending |
| `left_title`, `right_title` | `String` | `"Available"`, `"Chosen"` | localizable |

**Events:** `right_changed(List<I64>)` after each move. **Children:** none. Each list is a `list` named by its title, each row a `list_item`.

```vs
state team: List<I64> = [1]

Transfer(["Ada", "Grace", "Linus"]) {
    left_title: "People"
    right_title: "Team"
    bind right <=> team
}
```

In a web export the page builds the same control from the same properties and keys.

### TagField

Tags typed into one field, each shown as a removable chip before the caret. Typing the separator or pressing Enter turns what is typed into a tag, and pasting `a, b, c` adds three. Backspace in the empty field takes the last tag back, and a chip's cross, or Delete or Backspace on a focused chip, removes it. Blank and repeated tags are dropped. By default it is as wide as its parent and as tall as its lines of chips.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `tags` | `List<String>` | `[]` | **two-way** |
| `placeholder` | `String` | `""` | localizable. Shown while nothing is typed |
| `label` | `String` | `""` | localizable. The field's name |
| `separator` | `String` | `","` | its first character splits typed text into tags |
| `max` | `U32` | `0` | the most tags it holds; `0` for no limit |

**Events:** `changed(TagsChanged { value })`, with the tags. **Children:** none, because the framework builds its parts.

```vs
state labels: List<String> = ["design"]

TagField {
    label: "Labels"
    placeholder: "Add a label"
    max: 6
    bind tags <=> labels
}
```

### Calendar

One month as six weeks under its title and the buttons to the month before and after. A press on a day picks it, and a day of the month before or after turns there too. The arrows move a day or a week, Page Up and Page Down a month (with Shift, a year), Home and End go to the ends of the week, and Enter or Space picks. The weeks start on the locale's first day. Days outside `min` and `max` are shown but cannot be picked. A date written to `value` from outside turns the calendar to its month.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `value` | `Option<Date>` | `None` | **two-way**. The picked day |
| `min` | `Option<Date>` | `None` | the first day that may be picked |
| `max` | `Option<Date>` | `None` | the last day that may be picked |
| `week_numbers` | `Bool` | `false` | ISO week numbers before each week |
| `label` | `String` | `""` | localizable. The calendar's name |

**Events:** `changed(DateChanged { value })`, with the day picked. **Children:** none, because the framework builds its parts.

```vs
state day: Option<Date> = Some(Date { year: 2026, month: 11, day: 12 })

Calendar {
    label: "Start"
    min: Some(Date { year: 2026, month: 11, day: 1 })
    bind value <=> day
}
```

### DatePicker

A field showing a date, with a calendar glyph, or the placeholder before one is picked. A press on it, or Space, Enter, Alt+Down or F4, opens a [Calendar](#calendar) in a panel below it. Picking a day closes the panel, and Escape or a press outside closes it unchanged. It takes the calendar's `min`, `max` and `week_numbers`. On the web it is the browser's own date field.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `value` | `Option<Date>` | `None` | **two-way** |
| `min` | `Option<Date>` | `None` | |
| `max` | `Option<Date>` | `None` | |
| `week_numbers` | `Bool` | `false` | in its calendar |
| `placeholder` | `String` | `""` | localizable. Shown before a date is picked |
| `label` | `String` | `""` | localizable. The field's name |

**Events:** `changed(DateChanged { value })`. **Children:** none.

```vs
state due: Option<Date> = None

DatePicker {
    width: 260dp
    label: "Due"
    placeholder: "Due date"
    bind value <=> due
}
```

### RangeCalendar

A [Calendar](#calendar) that picks a range of days. A first press starts the range and a second ends it, with the days between on a band. A drag from one day to another also picks the days between. While the end is being picked, the day under the pointer or the focus previews the range, and days that would make it shorter than `min_days` or longer than `max_days` show quieter; pressing one starts a new range there. Shift with the arrows moves the end the range did not start from.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `value` | `Option<DateRange>` | `None` | **two-way**. The range picked, written once both ends are |
| `min` | `Option<Date>` | `None` | the first day that may be picked |
| `max` | `Option<Date>` | `None` | the last day that may be picked |
| `min_days` | `U32` | `1` | the fewest days a range holds |
| `max_days` | `U32` | `0` | the most days a range holds; `0` for no limit |
| `week_numbers` | `Bool` | `false` | |
| `label` | `String` | `""` | localizable. The calendar's name |

**Events:** `changed(DateRangeChanged { value })`, with the range picked. **Children:** none.

```vs
state stay: Option<DateRange> = None

RangeCalendar {
    label: "Stay"
    min_days: 2
    max_days: 14
    bind value <=> stay
}
```

### DateRangePicker

A field showing a range in brief ("Nov 12 – 18, 2026"), or the placeholder before one is picked, that opens a [RangeCalendar](#rangecalendar) in a panel below it, the way a [DatePicker](#datepicker) opens its calendar. A range picked closes the panel. On the web it is two of the browser's date fields, the first day and the last.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `value` | `Option<DateRange>` | `None` | **two-way** |
| `min` | `Option<Date>` | `None` | |
| `max` | `Option<Date>` | `None` | |
| `min_days` | `U32` | `1` | |
| `max_days` | `U32` | `0` | `0` for no limit |
| `week_numbers` | `Bool` | `false` | in its calendar |
| `placeholder` | `String` | `""` | localizable. Shown before a range is picked |
| `label` | `String` | `""` | localizable. The field's name |

**Events:** `changed(DateRangeChanged { value })`. **Children:** none.

```vs
state trip: Option<DateRange> = None

DateRangePicker {
    width: 300dp
    label: "Trip"
    placeholder: "Trip dates"
    bind value <=> trip
}
```

### TimePicker

A time of day set one part at a time: the hour, the minute, the second when `seconds` is set, and AM or PM where the locale's clock runs to twelve. Each part is its own Tab stop. Up and Down step it (the minute by `minute_step`), Home and End go to its ends, Left and Right move between parts, and typed digits set it. A time outside `min` and `max` is held to them. On the web it is the browser's own time field.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `value` | `Option<Time>` | `None` | **two-way** |
| `min` | `Option<Time>` | `None` | |
| `max` | `Option<Time>` | `None` | |
| `seconds` | `Bool` | `false` | adds the second |
| `minute_step` | `U32` | `1` | how far Up and Down move the minute |
| `label` | `String` | `""` | localizable. The picker's name |

**Events:** `changed(TimeChanged { value })`. **Children:** none.

```vs
state alarm: Option<Time> = Some(Time { hour: 7, minute: 30 })

TimePicker {
    label: "Alarm"
    minute_step: 5
    bind value <=> alarm
}
```

### WheelPicker

A column of options that scrolls and snaps under a band across its middle; the option resting in the band is chosen. A drag or a flick coasts and settles on one, a press on an option turns it to the band, Up and Down step one, and Home and End go to the ends. Five rows show at once. Its role is a slider whose value is the chosen option.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `selected` | `U32` | `0` | **two-way**. The chosen option's index |
| `options` | `List<String>` | `[]` | |
| `label` | `String` | `""` | localizable. The picker's name |

**Events:** `selected_changed(SelectionChanged { value })`. **Children:** none.

```vs
state size: U32 = 2

WheelPicker {
    label: "Size"
    options: ["XS", "S", "M", "L", "XL"]
    bind selected <=> size
}
```

### SearchField

A search box with a magnifier, a clear button and a list of suggestions.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `value` | `String` | `""` | **two-way**. The query |
| `suggestions` | `List<String>` | `[]` | up to 8 are shown |
| `debounce` | `Duration` | `0ms` | the pause in typing before the query is reported |
| `placeholder` | `String` | `"Search"` | localizable |
| `label` | `String` | `""` | localizable |

**Events:** `changed(TextChanged)`, and `submitted`, which fires on Enter or when a suggestion is taken. **Children:** none.

```vs
SearchField {
    width: 360dp
    label: "Search languages"
    debounce: 150ms
    suggestions: matching(query)
    bind value <=> query
    on submitted { searched = query }
}
```

### CodeField

A verification-code or PIN entry: a row of cells, one character each. One hidden text field takes typing, input methods, paste and the system's autofill, and the cells show what it holds; the cell to fill next shows the caret. If you don't set a size, it is as wide as its cells.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `value` | `String` | `""` | **two-way**. The characters filled so far |
| `length` | `U32` | `6` | how many cells, up to 12 |
| `input` | `InputKind` | `InputKind::digits` | `text` takes letters and digits |
| `secure` | `Bool` | `false` | shows dots, and assistive technology reads no value |
| `autofill` | `Option<Autofill>` | `one_time_code` | the code from a message, offered by iOS, Android and the web. `None` for a PIN the user makes up |
| `invalid` | `Bool` | `false` | the cells wear the error look; turning `true` shakes the row and plays the error haptic. Clearing the value is up to you |
| `label` | `String` | `"Code"` | localizable. The field's accessible name |

**Events:** `changed(TextChanged { value })`, and `submitted`, which fires when the last cell fills, or on Enter once it is full. **Children:** none.

```vs
CodeField {
    label: "Sign-in code"
    invalid: wrong
    bind value <=> code
    on changed(e) { wrong = false }
    on submitted {
        if code != expected {
            wrong = true
            code = ""
        }
    }
}
```

### ColorPicker

A saturation and value square with hue and opacity bars, plus a hex field. If you don't set `width`, it is 232 dp wide.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `value` | `Color` | `#417ed9` | **two-way** |
| `alpha` | `Bool` | `true` | `false` keeps the color opaque and hides the opacity bar |
| `wheel` | `Bool` | `false` | rings the square with a hue wheel |
| `label` | `String` | `""` | localizable. The group's name |

**Events:** `changed(ColorChanged { value })`. **Children:** none.

```vs
ColorPicker { label: "Paint"; wheel: true; alpha: false; bind value <=> paint }
```

### RadioGroup

A column whose direct children are its options. A text-only option gets a radio circle. An option with children draws itself, for example with `when selected`. The group is one Tab stop, and the arrow keys move the choice. It takes `gap`, `justify` and `align`.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `selected` | `U32` | `0` | **two-way**. The index of the selected child |

**Events:** `selected_changed(SelectionChanged)`. **Children:** any number.

```vs
RadioGroup {
    gap: 10dp
    semantics.label: "Size"
    bind selected <=> size
    Text("Small")
    Text("Medium")
    Text("Large")
}
```

### SegmentedControl

A row of segments with a sliding thumb. A text segment takes an equal share of the width. Like a radio group, it is one Tab stop.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `selected` | `U32` | `0` | **two-way** |
| `tint` | `Option<Color>` | text color | styleable. Colors the track, thumb and dividers |

**Events:** `selected_changed(SelectionChanged)`. **Children:** any number, one per segment.

```vs
SegmentedControl {
    width: 260dp
    semantics.label: "Calendar view"
    bind selected <=> view_at
    for name in views() key name {
        Text(name)
    }
}
```

### PropertyInspector

Named properties in groups, each row a name beside the editor its value takes: a switch for a flag, a number field within its range for a number, a text field, a select for one of several choices, and a swatch for a color that opens a [ColorPicker](#colorpicker) in a popover. A run of properties with the same `group` sits under one heading. It fills its parent's width.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `properties` | `List<InspectorProperty>` | `[]` | **two-way**. `key: String`, `name: String`, `value: PropertyValue`, `group: String = ""` |
| `name_width` | `Dp` | `120dp` | the width of the names' column |

`PropertyValue` is `flag(Bool)`, `number { value: F64; min: F64 = 0.0; max: F64 = 100.0; step: F64 = 1.0 }`, `text(String)`, `choice { options: List<String>; chosen: U32 = 0 }` or `color(Color)`.

**Events:** `properties_changed(List<InspectorProperty>)`, with every property after an edit, and `edited(PropertyEdit { key, value })` with the edit alone. Written back unchanged, the inspector isn't built again, so the editor in use keeps the focus. **Children:** none. It is a `group` named "Properties"; each editor is named by its row.

```vs
state card: List<InspectorProperty> = [
    InspectorProperty { key: "title", name: "Title", value: PropertyValue::text("Hello"), group: "Text" },
    InspectorProperty { key: "size", name: "Size", value: PropertyValue::number { value: 18.0, min: 10.0, max: 40.0 }, group: "Text" },
    InspectorProperty { key: "bold", name: "Bold", value: PropertyValue::flag(false), group: "Text" },
    InspectorProperty { key: "ink", name: "Color", value: PropertyValue::color(#3b6cf0), group: "Look" },
]

PropertyInspector {
    width: 340dp
    bind properties <=> card
    on edited(e) { saved = e.key }
}
```

In a web export the editors are the browser's own switch, number field, text field, select and color input.

## Media

Assets come from `asset("…")`, which the compiler checks against the project's `assets/` folder. See [Assets](/guide/assets).

`ImageFit` is `contain`, `cover`, `fill` or `tile`. An `Image`'s, `Video`'s or `CameraView`'s `tint` multiplies its pixels, so a white icon takes the tint's color. An `Svg`'s `tint` paints it in the tint's color, each pixel keeping its own transparency, whether the build ships it as paths or as an image.

### Image

A raster image. Animated GIF, APNG, WebP and AVIF images play.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `source` | `ImageAsset` | — (draws nothing) | **primary** |
| `url` | `String` | `""` | when not empty, replaces `source` and is fetched by the app's image loader |
| `fit` | `ImageFit` | `ImageFit::contain` | styleable |
| `tint` | `Option<Color>` | `None` | styleable |
| `animate` | `Bool` | `true` | `false` holds the first frame |

**Events:** `loaded(SizeDp)` arrives once the image is drawn. `failed` fires when the source can't be read or decoded. **Children:** none.

```vs
Image(asset("photos/landscape.png")) {
    width: fill
    height: 240dp
    corner_radius: 16dp
    fit: cover
    semantics.label: "A landscape at dusk"
}
```

### Svg

A vector image.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `source` | `SvgAsset` | — | **primary** |
| `fit` | `ImageFit` | `ImageFit::contain` | styleable |
| `tint` | `Option<Color>` | `None` | styleable. Recolors a monochrome icon |

**Events:** `loaded(SizeDp)`, `failed`. **Children:** none.

```vs
Svg(asset("icons/bell.svg")) {
    width: 22dp
    height: 22dp
    tint: theme.colors.foreground
    semantics.label: "Notifications"
}
```

### Icon

One of the built-in glyphs the controls draw for themselves, filling its box: 16 × 16 dp unless sized, its strokes growing with it. Untinted it takes the theme's foreground and follows the theme. It is an image; name it with `semantics.label`, or hide it with `semantics.hidden` when the text beside it says the same.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `name` | `IconName` | — | **primary**. `check`, `cross`, `plus`, `minus`, `chevron_up`, `chevron_down`, `chevron_start`, `chevron_end`, `chevrons_up_down`, `search`, `calendar`, `dot`, `menu` or `more` |
| `tint` | `Option<Color>` | `None` | styleable. `None` follows the theme's foreground |

**Children:** none.

```vs
Icon(search) { width: 20dp; height: 20dp; semantics.label: "Search" }
```

### QrCode

A QR code of its text, encoded again whenever the text changes. Give it a square size. Text too long for any QR symbol draws a blank square.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `text` | `String` | — | **primary**. What the code encodes |
| `ecc` | `QrEcc` | `QrEcc::medium` | error correction: `low` (about 7% may be lost), `medium` (15%), `quartile` (25%), `high` (30%) |
| `quiet` | `U16` | `4` | modules of quiet zone around the code |
| `themed` | `Bool` | `false` | draw in the theme's foreground on its background instead of black on white |
| `label` | `String` | `""` | localizable. The accessible name; the node reads as an image |

**Children:** none.

```vs
QrCode(link) { width: 160dp; height: 160dp; ecc: high; label: "Invite link" }
```

### Video

A video played by the platform's own player. It can play an asset, a file, an `https://` URL or an HLS playlist.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `source` | `Option<VideoAsset>` | `None` | **primary** |
| `url` | `String` | `""` | when not empty, plays this instead |
| `fit` | `ImageFit` | `ImageFit::contain` | styleable |
| `tint` | `Option<Color>` | `None` | styleable |
| `playing` | `Bool` | `false` | **two-way**. Written back when the clip ends |
| `looping` | `Bool` | `false` | |
| `muted` | `Bool` | `false` | |
| `volume` | `F32` | `1.0` | 0 to 1 |
| `rate` | `F32` | `1.0` | playback speed |
| `controls` | `Bool` | `false` | overlays the framework's control bar |
| `fullscreen` | `Bool` | `false` | **two-way** |

**Events:**
- `playing_changed(Bool)`.
- `fullscreen_changed(Bool)`.
- `progress(VideoProgress { position, duration, playing, waiting })`.
- `ended`.
- `loaded(SizeDp)`.
- `failed`.

**Children:** none.

```vs
Video(asset("clip.mp4")) {
    width: fill
    height: 320dp
    controls: true
    looping: looping
    bind playing <=> playing
    semantics.label: "A test pattern with a tone"
}
```

### CameraView

A live camera feed.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `facing` | `Option<CameraFacing>` | `None` (the platform's default camera) | `front`, `back` or `external` |
| `device` | `String` | `""` | a platform camera ID. Takes precedence over `facing` |
| `fit` | `ImageFit` | `ImageFit::cover` | styleable |
| `tint` | `Option<Color>` | `None` | styleable |
| `playing` | `Bool` | `true` | **two-way**. Pausing releases the camera |
| `mirror` | `Option<Bool>` | `None` (cameras that face the user are mirrored) | |

**Events:**
- `playing_changed(Bool)`.
- `loaded(SizeDp)` arrives with the first frame.
- `failed` fires when there is no such camera or permission was denied.

**Children:** none.

```vs
CameraView {
    facing: back
    width: fill
    height: 240dp
    bind playing <=> on
    semantics.label: "Camera"
}
```

### ShaderView

A box painted by a `shader` declared in `.vs`. You bind its parameters like any other property. See [Shaders](/guide/shaders).

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `shader` | `Shader` | — | a shader record, such as `Plasma { a: …, b: …, speed: … }` |

**Children:** none.

```vs
ShaderView {
    shader: Plasma { a: #4b3fd8, b: #1fa2c4, speed: speed }
    width: fill
    height: 200dp
    semantics.label: "A moving plasma"
}
```

## Feedback

None of these are interactive, and none take focus.

### ProgressBar

A pill-shaped track that fills from its start edge. With no `value`, it sweeps to show work of unknown length. Its default size is 160 × 4 dp.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `value` | `Option<F32>` | `None` | `None` means the length is unknown |
| `min`, `max` | `F32` | `0.0`, `1.0` | |
| `tint` | `Option<Color>` | accent blue | styleable |
| `label` | `String` | `""` | localizable. The accessible name |

**Children:** none.

```vs
ProgressBar { width: fill; value: done; label: "Upload" }
```

### ProgressRing

A 32 dp ring that fills clockwise from the top. It has the same properties as `ProgressBar`.

```vs
ProgressRing { value: done; tint: #0ca678; label: "Sync" }
```

### Spinner

The system's spinner. It says work is happening without saying how far along it is. Its default size is 20 dp.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `tint` | `Option<Color>` | accent blue | styleable |
| `label` | `String` | `""` | localizable |

```vs
Spinner { label: "Loading" }
```

### Skeleton

A block of a quiet colour standing in for content on its way: a rectangle, a circle, or lines of text with the last one short. A band of light sweeps across it, or it fades and comes back; every skeleton in a window moves on one clock, and under reduced motion or out of sight it stands still and wakes no frames. On an axis it fits, it takes its shape's own length: 120 × 16 dp for a rectangle, 40 dp for a circle, 200 dp wide for text. It takes no focus and assistive technology does not see it.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `shape` | `SkeletonShape` | `rect` | `rect`, `circle` or `text` |
| `lines` | `U32` | `3` | the lines of `text`, at least one |
| `look` | `ShimmerLook` | `wave` | `wave` sweeps a band of light; `pulse` fades |

**Children:** none, because the framework builds its parts.

```vs
Skeleton { shape: text; lines: 2; width: fill; height: fit }
```

### Placeholder

Shows a skeleton until its content has come. Its first child is the skeleton, its second the content. While `loading` is true the skeleton shows, announced as a progress indicator named by `label`; once it turns false the content shows instead, fading in (at once under reduced motion).

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `loading` | `Bool` | `false` | |
| `label` | `String` | `"Loading"` | localizable. The skeleton's accessible name |

**Children:** two: the skeleton, then the content.

```vs
Placeholder {
    loading: loading
    label: "Loading profile"
    Row {
        gap: 12dp
        Skeleton { shape: circle; width: 40dp; height: 40dp }
        Skeleton { shape: text; width: fill; height: fit }
    }
    ProfileCard {}
}
```

### Badge

A count in a pill, or a dot when there is no count. It takes the text style properties, and its text defaults to 11 sp white.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `count` | `Option<I32>` | `None` (an 8 dp dot) | |
| `max` | `I32` | `99` | above this, shows `99+` |
| `tint` | `Option<Color>` | `#b3261e` | styleable |
| `label` | `String` | `""` | localizable. The accessible name, used instead of the count |

**Children:** none.

```vs
Badge { count: count as I32; max: 9; tint: #3b6cf0 }
```

### Avatar

A person's photo cropped to a circle, or their initials on a color picked from the name. The same name always gets the same color. Its default size is a 40 dp circle. It takes the text style properties.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `name` | `String` | — | localizable. The source of the initials and the accessible name |
| `image` | `Option<ImageAsset>` | `None` | the photo, which covers the circle |
| `tint` | `Option<Color>` | picked from `name` | styleable |

**Children:** none.

```vs
Avatar { name: "Ada Lovelace"; image: asset("photos/portrait.png") }
```

### LevelMeter

A level along a track, like an audio meter: lit in a calm, a warning (from 70%) and a hot color (from 90%), in segments or as a continuous fill. It rises at once, falls back slowly and holds its peak for a moment. Its default size is 160 × 8 dp, or 8 × 120 dp along `Axis::column`.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `value` | `F32` | `min` | clamped to `min..=max` |
| `min`, `max` | `F32` | `0.0`, `1.0` | |
| `axis` | `Axis` | `Axis::row` | `Axis::column` fills upward |
| `segments` | `U16` | `24` | the cells it is drawn in; `0` for a continuous fill |
| `tint` | `Option<Color>` | `theme.colors.primary` | styleable. The calm zone's color |
| `label` | `String` | `""` | localizable. The accessible name; the reading is its value |

**Children:** none.

```vs
LevelMeter { value: level; axis: column; segments: 0; label: "Input" }
```

### NeedleMeter

A needle over a dial of ticks and zones, easing to each new reading. Its default size is 120 × 96 dp.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `value` | `F32` | `min` | clamped to `min..=max` |
| `min`, `max` | `F32` | `0.0`, `100.0` | |
| `ticks` | `U16` | `11` | major ticks on the dial, at least 2 |
| `tint` | `Option<Color>` | `theme.colors.foreground` | styleable. The needle's color |
| `label` | `String` | `""` | localizable. The accessible name |

**Children:** none.

```vs
NeedleMeter { value: speed; max: 120.0; ticks: 7; label: "Speed" }
```

### Waveform

A recording's envelope as rounded bars, the part played lit. Changing `played` repaints the one node. Seekable, it is a slider: a press or a drag seeks to the point under the pointer, Left and Right step by a twentieth, Page Up and Page Down by a fifth, Home and End go to the ends. It fills its parent's width and is 32 dp tall.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `samples` | `List<F32>` | `[]` | primary. Samples from `-1` to `1` |
| `played` | `F32` | `0.0` | **two-way**. How much has played, `0` to `1` |
| `seekable` | `Bool` | `false` | whether a press or a key seeks |
| `bar`, `gap` | `Dp` | `2dp`, `2dp` | the bars' width and the room between them; `bar: 0dp` draws a filled envelope |
| `tint` | `Option<Color>` | `theme.colors.primary` | the part played |
| `label` | `String` | `""` | localizable. The accessible name |

**Events:** `played_changed(F32)` with where a seek went. **Children:** none. It is a `slider` when seekable and an `image` otherwise.

```vs
state played: F32 = 0.0

Waveform(message) {
    height: 40dp
    label: "Voice message"
    seekable: true
    bind played <=> played
}
```

### VoiceWave

A row of rounded bars that swell with the level of a voice heard and ripple while it speaks, settling to dots in silence. A new level repaints the one node; it wakes no frames once still, and doesn't ripple when motion is reduced. Its default size is 12 dp a bar wide and 28 dp tall.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `level` | `F32` | `0.0` | primary. The level heard, `0` to `1` |
| `bars` | `U16` | `5` | |
| `tint` | `Option<Color>` | `theme.colors.primary` | |
| `label` | `String` | `""` | localizable. The accessible name |

**Children:** none. It is an `image`.

```vs
VoiceWave(mic_level) { bars: 7; label: "Listening" }
```

### Banner

A strip in the page's flow telling the user something: a title, a `message`, an action and a close button on a tint of its `tone`, with an accent bar at its start. It fills the width and fits its height unless sized. It is a status announced politely, or at once for `warning` and `error`. The close button only reports `removed`; the page decides whether the banner goes, usually by an `if` round it.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `title` | `String` | `""` | localizable. The primary property |
| `message` | `String` | `""` | localizable |
| `tone` | `Tone` | `info` | `info`, `success`, `warning` or `error` |
| `action` | `String` | `""` | localizable. The action button's caption; no button when empty |
| `dismissible` | `Bool` | `false` | whether it has a close button |

**Events:** `triggered`, the action pressed, and `removed`, the close button pressed; neither carries a payload. **Children:** none, because the framework builds its parts.

```vs
if offline {
    Banner("You are offline") {
        message: "Changes are saved on this device."
        tone: warning
        action: "Retry"
        dismissible: true
        on triggered { reconnect() }
        on removed { offline = false }
    }
}
```

### EmptyState

What a view shows when it has nothing to show: a large `glyph`, a title, a `message` on why, and the primary action that would fill it, centred. It fills what holds it unless sized. It is a group named by its title.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `title` | `String` | `""` | localizable. The primary property |
| `message` | `String` | `""` | localizable |
| `glyph` | `String` | `""` | a large character above the title, such as an emoji |
| `action` | `String` | `""` | localizable. The button's caption; no button when empty |

**Events:** `triggered`, the action pressed. **Children:** none, because the framework builds its parts.

```vs
EmptyState("No messages") {
    width: fill
    height: fill
    message: "Messages you receive show up here."
    action: "Write one"
    on triggered { compose() }
}
```

### Timeline

Events down a rail, each a dot beside its title, time and detail: a done event's dot is filled, the current one's ringed in the accent, one still to come hollow. It is a list named "Timeline", each entry a list item announcing its title, time and where it stands. It takes no input.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `events` | `List<TimelineEntry>` | `[]` | top to bottom |

`TimelineEntry` is a record: `title: String`, `time: String = ""`, `detail: String = ""` and `state: TimelineState = pending`, one of `done`, `current` and `pending`.

**Children:** none, because the framework builds its parts.

```vs
Timeline {
    events: [
        TimelineEntry { title: "Ordered", time: "Mon 9:12", state: TimelineState::done },
        TimelineEntry { title: "Shipped", detail: "In transit", state: TimelineState::current },
        TimelineEntry { title: "Delivered" },
    ]
}
```

## Navigation and overlays

### Tabs

A row whose children are tabs. `selected` picks a tab, and a `match` below it shows that tab's page. The tabs are one Tab stop, and the arrow keys move between them. It doesn't take `gap`, `justify` or `align`, so space the tabs with their own padding.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `selected` | `U32` | `0` | **two-way** |

**Events:** `selected_changed(SelectionChanged)`. **Children:** any number, one per tab.

```vs
Column {
    Tabs {
        semantics.label: "Account"
        bind selected <=> tab
        Row { padding: 8dp; Text("Profile") }
        Row { padding: 8dp; Text("Security") }
    }
    match tab {
        0 => { Text("Your name and photo.") }
        _ => { Text("Your password and sessions.") }
    }
}
```

### Breadcrumb

The path to where the user is: its `steps` between separators, the last the current place, each before it a link back. A press, Enter or Space on an earlier step reports its index. Past `max_shown` steps the middle folds behind an ellipsis button that unfolds it. It is a navigation landmark named "Breadcrumb".

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `steps` | `List<String>` | `[]` | the last is the current place |
| `max_shown` | `U32` | `0` | the most steps shown before the middle folds (at least three). `0` never folds |
| `separator` | `String` | `"/"` | what lies between steps |

**Events:** `selected_changed(SelectionChanged { value })`, the index of the step chosen. **Children:** none, because the framework builds its parts.

```vs
Breadcrumb {
    steps: ["Home", "Documents", "Viso"]
    on selected_changed(e) { folder = e.value }
}
```

### Pagination

Previous and next buttons round the page numbers: the first and last page, the `current` page with `siblings` either side, and an ellipsis for each run left out, so the row keeps one width. A press on a number, or on previous or next, goes there; Left and Right step a page, Home and End go to the ends. Pages count from one. It is a navigation landmark named "Pagination".

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `current` | `U32` | `1` | **two-way**. Counted from one |
| `count` | `U32` | `1` | the pages |
| `siblings` | `U32` | `1` | the pages shown either side of the current one |

**Events:** `current_changed(SelectionChanged { value })`. **Children:** none, because the framework builds its parts.

```vs
Pagination { count: 24; bind current <=> page }
```

### NavigationStack

A stack of pages that shows only its `current` child and slides between pages. Moving to a smaller index counts as going back. Escape, Backspace and the system back action request the previous page. It clips by default. It takes `content_align`, and its children take `stack.*`.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `current` | `U32` | `0` | **two-way** |
| `page_transition` | `PageTransition` | `PageTransition::native` | styleable. `native`, `slide`, `shared_axis`, `fade` or `none` |

**Events:** `current_changed(SelectionChanged)`. **Children:** any number, one per page.

```vs
NavigationStack {
    width: fill
    height: 200dp
    bind current <=> step
    Column { Text("Inbox"); Button("Open") { on click { step = 1 } } }
    Column { Text("Message"); Button("Back") { on click { step = 0 } } }
}
```

### RouterView

The outlet for typed routes defined in Rust. Its pages come from the Rust `routes!` table, and the `Navigator` you pass in drives it. It fills the space you give it. See [Navigation](/guide/navigation).

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `navigator` | `Navigator<R>` | — | required |

**Events:** `back_requested(BackRequest)` fires before a system back action pops a page. Call `e.prevent_default()` to keep the page. **Children:** none.

```vs
RouterView {
    navigator: nav
    on back_requested(e) { if editing { e.prevent_default() } }
}
```

### Disclosure

A section that expands. Its first child is the header, and the rest are the body. A click on the header, or Space or Enter, flips `expanded`. A folded body leaves layout, painting and the accessibility tree. It is a column with `gap`, `justify` and `align`.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `expanded` | `Bool` | `false` | **two-way**. Turns on `when expanded` |

**Events:** `changed(ToggleChanged)`. **Children:** any number.

```vs
Disclosure {
    width: fill
    gap: 6dp
    bind expanded <=> shipping
    Text("Shipping") { font_weight: semibold }
    Text("Orders ship within two working days.") { width: fill; soft_wrap: true }
}
```

### Accordion

Stacked `Disclosure` sections of which one at most is open: the one `open` names, by its place among them, or none. A click on a section's header, or Enter or Space on the section focused, opens it and shuts the one open; on the open section it shuts it. Up and Down move the focus to the next section or the one before, Home and End to the first and the last. Each section folds as a `Disclosure` does, and its header announces whether it is expanded and which of how many it is. Sections an `if`, `for` or `match` writes are sections too, so a list of questions makes one. It fills its width, and its sections stretch to it; it takes `gap`.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `open` | `Option<U32>` | `None` | **two-way**. The section open |

**Events:** `changed(ChoiceChanged { value })`, the section now open, or `None`. **Children:** `Disclosure` only; bind and handle the accordion's `open` and `changed`, not a section's `expanded`.

```vs
Accordion {
    bind open <=> faq
    for question in questions key question.id {
        Disclosure {
            gap: 6dp
            Text(question.title) { font_weight: semibold }
            Text(question.answer) { width: fill; soft_wrap: true }
        }
    }
}
```

Layers (`Modal`, `Sheet` and `Toast`) draw above the window's content but stay where you write them, keeping their owner, handlers and reading order. They take no layout space. Write them outside any scroll view.

### Modal

A dialog layer with a dim scrim, its content centered. It moves focus inside and keeps Tab there. Escape or a click on the scrim requests closing it, and focus returns where it was when it closes. It takes `content_align`, and its children take `stack.*`. For a plain alert, confirmation or action sheet, [`viso::dialog`](/reference/stdlib#viso-dialog) asks in one line and draws the platform's dialog.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `open` | `Bool` | `false` | **two-way** |

**Events:** `changed(ToggleChanged)` fires with `false` when the modal asks to close. **Children:** any number.

```vs
Modal {
    bind open <=> confirm
    Column {
        width: 360dp
        padding: 22dp
        corner_radius: 16dp
        background: theme.colors.surface
        semantics.role: dialog
        semantics.label: "Delete the album?"
        Text("Delete the album?") { font_weight: bold }
        Button("Delete") { on click { confirm = false } }
    }
}
```

### Sheet

A panel that slides in from an edge and rests at detents. Its first child is the panel. Dragging the panel moves it between detents, or dismisses it. It takes `content_align`, and its children take `stack.*`.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `open` | `Bool` | `false` | **two-way** |
| `detent` | `U32` | `0` | **two-way**. The index into `detents` |
| `detents` | `List<MixedLength>` | `[]` (the whole panel) | up to 4, smallest first. `%` is of the window along the slide |
| `edge` | `SheetEdge` | `SheetEdge::bottom` | `bottom`, `top`, `leading` or `trailing`. Must be a constant |
| `dismissible` | `Bool` | `true` | a drag below the smallest detent closes the sheet. Must be a constant |

**Events:** `changed(ToggleChanged)`, `detent_changed(SelectionChanged)`. **Children:** any number.

```vs
Sheet {
    bind open <=> sheet
    bind detent <=> detent
    detents: [40%, 90%]
    Column {
        width: fill
        height: fill
        padding: 20dp
        background: theme.colors.surface
        Text("Share") { font_weight: bold }
    }
}
```

### Toast

A notice layer at the bottom of the window. It doesn't take focus and never closes itself, so its owner decides when it closes. Its own box lets the pointer through, and only its content can be hit. Its content is announced politely. It takes `content_align`, and its children take `stack.*`.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `open` | `Bool` | `false` | one-way |

**Events:** only the standard events. **Children:** any number.

```vs
Toast {
    open: showing
    Row {
        margin: { bottom: 28dp }
        padding: 12dp
        corner_radius: 12dp
        background: #1f2328
        Text(message) { color: #ffffff }
    }
}
```

### Popup

Content shown against an anchor while `open`: its first child is the anchor and the rest are the content, placed by `placement` and flipped or moved to stay in the window. A press outside the content and its anchor, or Escape, requests closing it; a press on the anchor does not, so the anchor's own click can toggle it. Opening moves focus into the content, and closing gives it back to where it was.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `open` | `Bool` | `false` | **two-way** |
| `placement` | `Placement` | `Placement::bottom` | the side (`bottom`, `top`, `leading`, `trailing`) and the alignment along it (`_start`, `_end`, or centred) |
| `arrow` | `Option<Color>` | none | an arrow of this colour from the content toward the anchor's middle |
| `dismissible` | `Bool` | `true` | `false` keeps it open through a press outside and Escape |
| `match_anchor` | `Bool` | `false` | the content is as wide as the anchor |

**Events:** `changed(ToggleChanged)` fires with `false` when the popup asks to close. **Children:** the anchor, then any number.

```vs
Popup {
    bind open <=> sharing
    placement: Placement::bottom_start
    arrow: theme.colors.background
    Button("Sharing") { on click { sharing = !sharing } }
    Column {
        width: 240dp
        padding: 14dp
        corner_radius: 12dp
        background: theme.colors.background
        shadow: { y: 6dp, blur: 20dp, color: #00000030 }
        Text("Shared with 3 people") { font_weight: semibold }
        Button("Done") { on click { sharing = false } }
    }
}
```

### Tooltip

Says its text by its content once the pointer rests on it, at once while another tooltip has just shown, while focus is inside it by keyboard, or after a long press on touch. It goes when the pointer leaves, on a press or on Escape. The text is the content's description to assistive tech.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `text` | `String` | `""` | primary. Localizable |
| `placement` | `Placement` | `Placement::bottom` | where the bubble sits against the content |
| `delay` | `Duration` | `500ms` | how long the pointer rests before it shows |

**Events:** only the standard events. **Children:** any number.

```vs
Tooltip("Bold (⌘B)") {
    Button("B") { on click { bold = !bold } }
}
```

### Tour

A guided walk through a page: each `TourStep` in it, in reading order, explains what it holds in a bubble beside it, and `step` names the one shown, by its place among them, or none while the walk is not running. Set `step` to `Some(0)` to start it. The bubble sits below its step's content, above it when there is no room, kept in the window; it shows the step's title and text, which step of how many it is, and Skip, Back and Next, which reads Done on the last. It takes the focus as it shows; the right and left arrows go on and back, and Escape skips. Skip stops the walk, and Done stops it and reports `ended`. Steps of a tour inside it belong to that tour. The bubble is a dialog named by its title, its text as the value.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `step` | `Option<U32>` | `None` | **two-way**. The step shown; bind it |

**Events:** `changed(ChoiceChanged { value })`, the step to show now, or `None` when the walk stops; `ended` when Done is pressed on the last step. **Children:** any number, with `TourStep`s anywhere among them.

### TourStep

One step of the `Tour` it is in: its children are what it explains, laid out where you write them.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `title` | `String` | `""` | primary. Localizable |
| `text` | `String` | `""` | localizable. What it says about its content |

**Events:** only the standard events. **Children:** any number.

```vs
Tour {
    bind step <=> tour
    on ended { toured = true }
    Row {
        TourStep("Find anything") {
            text: "Search messages, people and files from here."
            Button("Search") {}
        }
        TourStep("Write a message") {
            text: "Start a new conversation."
            Button("Compose") {}
        }
    }
}
Button("Take the tour") { on click { tour = Some(0) } }
```

### Menu

A menu opened off an anchor: its first children are the anchor, and its `MenuItem`s and `Separator`s are the menu that opens below it when the anchor is pressed, or on Down, Enter or Space while focus is on it. The pointer lights the item under it, and a rest on an item with items of its own opens them beside it. The arrow keys move through the items, Right opens a submenu and Left closes it, a typed letter jumps to the next item it begins, Enter or a press picks an item and Escape closes a level. A pick, a press outside or Escape on the first level closes the menu, and focus goes back to the anchor.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `placement` | `Placement` | `Placement::bottom_start` | where the menu opens against its anchor, flipped or moved to stay in the window |

**Events:** only the standard events. **Children:** the anchor, then any number of `MenuItem` and `Separator`, in `if`, `match` and `for` too.

```vs
Menu {
    Button("Edit") {}
    MenuItem("Cut") {
        shortcut: KeyChord { key: Key::char('x'), primary: true }
        on triggered { cut() }
    }
    MenuItem("Show ruler") { bind checked <=> ruler }
    Separator {}
    MenuItem("Share") {
        MenuItem("Mail") { on triggered { share_by_mail() } }
        MenuItem("Messages") { on triggered { share_by_message() } }
    }
    MenuItem("Delete") { enabled: false }
}
```

### ContextMenu

Content whose menu opens where it was asked for: a secondary click, a long press on touch, or the Menu key or Shift+F10 while focus is inside. The menu sits at that point, flipped to stay in the window, and works as a `Menu`'s does.

**Events:** only the standard events. **Children:** the content, then any number of `MenuItem` and `Separator`.

```vs
ContextMenu {
    Text("Right-click here") { width: fill; height: 120dp }
    MenuItem("Rename") { on triggered { renaming = true } }
    Separator {}
    MenuItem("Move to Trash") { on triggered { trash() } }
}
```

### MenuItem

An entry of a menu: its label, and at its end the shortcut it shows. With `checked` it is a check item, and with `radio: true` as well a radio item, its mark showing while checked. An item with items of its own is a submenu: it opens them beside it instead of being picked. In a `MenuBar` each item is a title and its items the menu below it.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `text` | `String` | `""` | primary. Localizable. An `&` before a letter makes it the access key, underlined while Alt is held (`&&` is an `&`) |
| `shortcut` | `KeyChord` | none | shown the platform's way (`⌘X`, `Ctrl+X`). It only shows the chord; a `KeyShortcut` makes it work |
| `checked` | `Bool` | none | **two-way**. Makes it a check item |
| `radio` | `Bool` | `false` | with `checked`, a radio item |
| `enabled` | `Bool` | `true` | `false` dims it, and the keys pass over it |

**Events:** `triggered()` when it is picked; before it, a check item's `changed(ToggleChanged)` with its new state (`true` for a radio item). **Children:** any number of `MenuItem` and `Separator`, its submenu.

### Separator

A rule between a menu's items, starting a new section of radio items.

**Events:** none. **Children:** none.

### MenuBar

A window's menus in a row: each `MenuItem` is a title, and its items the menu that opens below it when the title is pressed. While one is open, the pointer crossing another title opens that one instead, and Left and Right move along the titles. Alt alone or F10 takes the keyboard to the bar, and Alt with a title's access key opens its menu. On macOS an app's own bar goes to the system menu bar instead (see [Menus, Tray & Icons](/guide/desktop)); a `MenuBar` draws one in the window.

**Events:** only the standard events. **Children:** any number of `MenuItem`.

### RadialMenu

Content whose items open in a ring round where it was asked for: a secondary click, a long press on touch, or the Menu key or Shift+F10 while focus is inside. The items go clockwise from the top, each an equal wedge round a hole, the ring kept inside the window. Pressing, flicking toward a wedge and letting go picks it, the direction counting even past the ring; a click leaves the ring open and a click on a wedge picks it. The arrow keys and Tab walk the enabled items, Home and End go to the ends, a letter jumps to the next item starting with it, and Enter or Space picks. A click in the hole, a press outside or Escape closes it, and the focus goes back.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `items` | `List<RadialChoice>` | `[]` | each a `label` and `enabled` (default `true`); a disabled one dims, and neither the pointer nor the keys pick it |
| `label` | `String` | none | localizable. The ring's accessible name |

**Events:** `selected_changed(SelectionChanged { value })`, the place of the item picked. **Children:** the content. The ring is a `menu`, each item a `menu_item`.

```vs
RadialMenu {
    label: "Message actions"
    items: [
        RadialChoice { label: "Reply" },
        RadialChoice { label: "Forward" },
        RadialChoice { label: "Delete", enabled: false },
    ]
    on selected_changed(e) { act(e.value) }
    Text("Right-click here") { width: fill; height: 160dp }
}
```

```vs
MenuBar {
    MenuItem("&File") {
        MenuItem("New") { on triggered { new_document() } }
        MenuItem("Open Recent") {
            MenuItem("notes.md") { on triggered { open("notes.md") } }
        }
    }
    MenuItem("&View") {
        MenuItem("Sidebar") { bind checked <=> sidebar }
    }
}
```

### CommandPalette

A searchable list of commands over the window, as an editor's palette is. Each of `commands` has an id, a title and a category, shown as `Category: Title`. While `open`, the palette lists every enabled command, those run lately first, with the focus in its field; typing narrows them by a fuzzy match on the category and title (letters in order, word starts and runs of them scoring higher), the letters matched lit. Up and Down move the highlight, Enter or a click runs it; Escape or a press outside closes the palette and the focus goes back. A command's `shortcut` shows at the end of its row and runs it anywhere in the window when no focused node takes the key. The palette is a layer: it takes no room where it is written, but write it outside a scroll, whose content moves it.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `commands` | `List<PaletteCommand>` | `[]` | `id: String`, `title: String`, `category: String = ""`, `shortcut: Option<KeyChord> = None`, `enabled: Bool = true`; a disabled command is neither listed nor run |
| `open` | `Bool` | `false` | **two-way**. Whether it shows; it writes back `false` when it closes itself |
| `placeholder` | `String` | `"Type a command"` | what the empty field shows; localizable |
| `label` | `String` | `"Commands"` | its name to assistive technology; localizable |

**Events:** `triggered(String)` with the id of the command run, from the palette or by its shortcut; `open_changed(Bool)` when it closes itself (Escape, a press outside, a pick). Bind `open`: a palette given a constant `open` can't be opened again by the same value. **Children:** none. The panel is a `dialog`, the field a `search_field`, the list a `list_box` and each row a `list_option`.

```vs
state palette = false

Stack {
    width: fill
    height: fill
    Editor {}
    KeyShortcut {
        chord: KeyChord { key: Key::char('k'), primary: true }
        scope: ShortcutScope::window
        on triggered { palette = true }
    }
    CommandPalette {
        bind open <=> palette
        commands: [
            PaletteCommand { id: "file.save", title: "Save", category: "File", shortcut: Some(KeyChord { key: Key::char('s'), primary: true }) },
            PaletteCommand { id: "view.sidebar", title: "Toggle Sidebar", category: "View" },
        ]
        on triggered(id) { run(id) }
    }
}
```

In a web export the page draws the palette as a fixed layer with the same matching, keys and clicks, and registers each command's shortcut with the window.

## Title bar

The pieces of a title bar an app draws itself, in a window with `caption: false` (see [A title bar of your own](/guide/desktop#a-title-bar-of-your-own)).

### SystemButtonsRoom

The room the system's window buttons take: on macOS, the traffic lights, which float over a window that draws its own title bar. It is as wide as they are. If its height is fixed or fits its content, it is as tall as the bar that centres them; `height: fill` makes it as tall as its row instead. It takes no room where no buttons sit over the content: on Windows and Linux, in a full-screen window, on a phone and in a browser. It follows the window as it goes full screen and back. **Events:** none. **Children:** none.

### WindowDragArea

A band that drags the window, as a title bar does: a press on it moves the window, and a double click zooms or minimizes it, as the system's settings say. It is a box that fills its parent unless sized, and it draws nothing. A press anywhere in its box drags the window, even on a control laid over it, so put it where the bar is empty. In a browser it is a plain box. **Events:** none. **Children:** none.

```vs
Row {
    width: fill
    height: 40dp
    SystemButtonsRoom { height: fill }
    WindowDragArea { width: fill; height: fill }
    Button("Share")
}
```

## Focus and keyboard

### FocusScope

A column that groups focus. It takes no standard events.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `trap` | `Bool` | `false` | keeps Tab cycling inside the scope |
| `restore_focus` | `Bool` | `true` | when the scope goes away, focus returns to where it was before |

**Children:** any number. `Modal` and `Sheet` already trap focus.

```vs
FocusScope {
    trap: trapped
    Row {
        gap: 10dp
        Button("Inside 1")
        Button("Inside 2")
    }
}
```

### KeyShortcut

An invisible node that takes no space and listens for a key chord. Its only event is `triggered`. In a conflict, the shortcut nearest the focus wins. While a text field has focus, chords without Control, Alt or Command don't fire.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `chord` | `KeyChord` | — | required. `KeyChord { key: Key::char('s'), primary: true }`. `primary` is Command on Apple systems and Control elsewhere. Also takes `shift`, `alt` and `control` |
| `scope` | `ShortcutScope` | `ShortcutScope::parent` | `parent` (focus is inside the parent) or `window` |

**Events:** `triggered`. **Children:** none.

```vs
KeyShortcut {
    chord: { key: char('k'), primary: true }
    scope: window
    on triggered { search.focus() }
}
```

::: warning Planned
Shortcuts are not yet listed in the accessibility tree as their host node's keyboard shortcut.
:::

### HotkeyEditor

A field that records a key chord, as a settings page's shortcut editor does. It shows its chord the way the platform writes it (⇧⌘K on Apple systems, Ctrl+Shift+K elsewhere), or None. A press, Enter or Space starts recording; the next key pressed with its modifiers becomes the chord (a modifier alone does not count). While recording, Escape keeps the old chord, and Backspace or Delete clears it. It is 160 × 30 dp.

| Property | Type | Default | Notes |
| --- | --- | --- | --- |
| `chord` | `Option<KeyChord>` | `None` | **two-way**. The chord it holds |
| `label` | `String` | `"Shortcut"` | localizable. Its name to assistive technology |

**Events:** `chord_changed(Option<KeyChord>)`, with the chord recorded or `None` once cleared. **Children:** none. It is a `button` whose value is the chord shown.

```vs
state open_chord: Option<KeyChord> = Some(KeyChord { key: Key::char('k'), primary: true })

HotkeyEditor { label: "Open palette"; bind chord <=> open_chord }
KeyShortcut {
    chord: open_chord ?? KeyChord { key: Key::char('k'), primary: true }
    scope: window
    on triggered { palette = true }
}
```

In a web export it records the key by where it sits, as a US layout types it unshifted.

::: tip
Some widgets are written in Rust, such as a map or a video player. You can use them in your views too. See [Native widgets](/guide/native-widgets).
:::
