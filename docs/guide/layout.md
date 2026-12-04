# Layout

Layout is how nodes are sized and placed. Viso gives you a small set of containers —
`Row`, `Column`, `Flex`, `Wrap`, `Grid`, `Stack`, `Absolute`, `Scroll` — plus sizing,
spacing and alignment properties that work the same on all of them. This page walks
through each, then shows how to adapt a layout to the room it has.

## How layout works

Layout is one pass down and up the tree: a parent tells each child how much room it may
take, the child answers with its size, and the parent places it. Only subtrees whose
size-affecting properties changed are laid out again; scrolling, transforms and
animations of `translate`/`scale` never trigger layout.

All directions are **logical**: `start` and `end` follow the reading direction and flip
in right-to-left languages; `top` and `bottom` are the block direction.

## Containers at a glance

| Container | Lays out its children | Default `width` / `height` |
| --- | --- | --- |
| `Row` | In a line along the reading direction | `fit` / `fit` |
| `Column` | Top to bottom | `fit` / `fit` |
| `Flex` | Along the `axis` you give it | `fit` / `fit` |
| `Wrap` | In lines, starting a new line when one is full | `fill` / `fit` |
| `Grid` | In rows and columns of tracks | `fill` / `fill` |
| `Stack` | On top of each other in one box | `fit` / `fit` |
| `Absolute` | At insets from its edges | `fill` / `fill` |
| `Scroll` | One child in a scrollable viewport | `fill` / `fill` |
| `Fragment` | Not at all — its children join the parent | — |

From Rust, the builder API also has a masonry container, `cx.masonry(MasonryStyle { .. }, |cx| ..)`,
which packs children into equal columns, each under the column that ends soonest (see
[Rust integration](/guide/rust-integration#the-builder-api)).

Leaf widgets (`Text`, `Button`, `Image`, `Toggle`, …) size to their content unless you
size them. The root node of a window fills the window. So you mostly write sizes only
where the design fixes one, or where a child should fill its parent.

## Sizing

`width` and `height` take a `Sizing`:

| Value | Meaning |
| --- | --- |
| `120dp` (any length) | Exactly this size |
| `fill` | Take the room left over in the parent (on the cross axis: all of it) |
| `Sizing::fill { weight: 2.0 }` | Take a weighted share of the room left over |
| `fit` | As big as the content, no bigger than the room available |
| `Sizing::min_content` | The narrowest the content can be (text: its longest word) |
| `Sizing::max_content` | The content's natural size without wrapping |
| `50%` | A share of the parent's content box |
| `100% - 32dp` | A mix of units, resolved at layout time |

```vs
Row {
    width: fill
    gap: 8dp
    Stack { width: 80dp; height: 40dp; background: #868e96 }          // fixed
    Stack { width: fill; height: 40dp; background: #3b6cf0 }          // one share
    Stack { width: Sizing::fill { weight: 2.0 }; height: 40dp; background: #7048e8 }  // two shares
    Stack { width: 25%; height: 40dp; background: #0ca678 }           // a quarter of the row
}
```

Fixed and fit children take their size first; `fill` children then split what's left by
weight.

::: tip `100%` is not `fill`
A percentage is of the parent's content box, ignoring siblings. Use `fill` to take
"whatever is left".
:::

Bound a size with `min_width`, `max_width`, `min_height` and `max_height`:

```vs
Column {
    width: fill
    max_width: 960dp
    min_height: 200dp
}
```

`max_width: 100%` is a handy guard that keeps a fixed-width control from overflowing a
narrow window.

## Padding and margin

`padding` is space inside a container's border; `margin` is space outside any node. Both
take an `EdgeInsets`, and a single length means all four sides:

```vs
Column { padding: 16dp }
Column { padding: EdgeInsets::axes(inline: 24dp, block: 12dp) }
Column { padding: EdgeInsets { start: 24dp, end: 24dp, top: 12dp, bottom: 40dp } }
Text("Tonight") { margin: 12dp }
```

| Constructor | Sides |
| --- | --- |
| `16dp` or `EdgeInsets::all(16dp)` | All four |
| `EdgeInsets::axes(inline: a, block: b)` | `a` for start/end, `b` for top/bottom |
| `EdgeInsets { top: .., end: .., bottom: .., start: .. }` | Each side; omitted sides are `0dp` |
| `EdgeInsets::zero()` | None |

`padding` applies to containers and to `Button` and `TextInput`. On other leaves, like
`Text` or `Image`, it is an error — use `margin`, or wrap the node in a container.
Margins can be negative.

## Row and Column

The workhorses. Space children with `gap`, place them along the main axis with
`justify`, and across it with `align`:

```vs
Row {
    width: fill
    height: 64dp
    gap: 12dp
    padding: 12dp
    justify: Justify::start
    align: Align::center
    Avatar { name: "Grace Hopper" }
    Column {
        width: fill
        gap: 2dp
        Text("Grace Hopper") { font_weight: FontWeight::semibold }
        Text("Online") { font_size: 12sp; color: theme.colors.muted }
    }
    Button("Call")
}
```

| Property | Values | Default |
| --- | --- | --- |
| `gap` | length between neighbours | `0dp` |
| `justify` | `start`, `center`, `end` — the group along the main axis | `start` |
| `align` | `start`, `center`, `end`, `stretch` — each child across | `start` |

`stretch` pulls children whose cross size is `fit` to the line's size. To push one child
to the far end, put a `fill` spacer before it: `Row { width: fill }`.

### Flex: an axis you choose

`Flex` is a `Row` or `Column` whose axis is a value — handy when the direction depends on
the window:

```vs
Flex {
    axis: if wide { Axis::row } else { Axis::column }
    width: fill
    gap: 16dp
    Sidebar {}
    Content {}
}
```

## Wrap

`Wrap` flows children along a line and starts another when the next one doesn't fit —
tags, chips, toolbars:

```vs
Wrap {
    width: fill
    gap: 8dp
    row_gap: 8dp
    justify: Justify::start
    for tag in tags key tag {
        Row {
            padding: EdgeInsets::axes(inline: 12dp, block: 6dp)
            corner_radius: 16dp
            background: theme.colors.surface
            Text(tag) { font_size: 13sp }
        }
    }
}
```

`gap` spaces neighbours in a line, `row_gap` spaces the lines.

## Grid

`Grid` places children in tracks. `columns` and `rows` list them; `Track::fr(n)` takes
`n` shares of the free space:

```vs
Grid {
    width: fill
    height: Sizing::fit
    columns: [Track::fixed(120dp), Track::fr(1.0), Track::fr(2.0)]
    auto_rows: Track::fixed(52dp)
    column_gap: 8dp
    row_gap: 8dp
    Cell { label: "120dp" }
    Cell { label: "1fr" }
    Cell { label: "2fr" }
    Cell { label: "two rows"; grid.row_span: 2 }
    Cell { label: "two columns"; grid.column_span: 2 }
}
```

| Track | Size |
| --- | --- |
| `Track::fixed(len)` | Exactly `len` (lengths and percentages) |
| `Track::fr(n)` | `n` shares of what's left |
| `Track::auto` | Its content |
| `Track::minmax(min, max)` | Between a length and a length or share |
| `Track::fit_content(len)` | Its content, at most `len` |

`tracks(4, Track::fr(1.0))` repeats a track. Children flow into the next free cell, row
by row; place one explicitly with `grid.column` and `grid.row` (counted from 0), and span
with `grid.column_span` and `grid.row_span`.

**Named areas** draw the layout as text:

```vs
Grid {
    width: fill
    height: 220dp
    columns: [Track::fixed(140dp), Track::fr(1.0)]
    rows: [Track::fixed(48dp), Track::fr(1.0), Track::fixed(40dp)]
    areas: ["header header", "sidebar main", "footer footer"]
    column_gap: 8dp
    row_gap: 8dp
    Header { grid.area: "header" }
    Sidebar { grid.area: "sidebar" }
    Main { grid.area: "main" }
    Footer { grid.area: "footer" }
}
```

Areas must be constants and each name must cover a rectangle; mistakes are compile
errors.

**As many columns as fit** — four on a desktop, one on a phone:

```vs
Grid {
    width: fill
    height: Sizing::fit
    adaptive_columns: AdaptiveColumns { min: 150dp }
    auto_rows: Track::fixed(64dp)
    column_gap: 8dp
    row_gap: 8dp
    for i in [1, 2, 3, 4, 5, 6, 7, 8] key i {
        Cell { label: "Item {i}" }
    }
}
```

## Stack

`Stack` layers its children in one box as big as the biggest. `content_align` places them
all; `stack.align` places one child on its own:

```vs
Stack {
    Avatar { name: "Alan Turing"; width: 56dp; height: 56dp }
    Badge { count: Option::Some(7); stack.align: Option::Some(Alignment2D::top_end) }
}

Stack {
    width: 240dp
    height: 150dp
    content_align: Alignment2D::center
    Text("Centered")
}
```

`Alignment2D` has nine values: `top_start`, `top`, `top_end`, `start`, `center`, `end`,
`bottom_start`, `bottom`, `bottom_end`.

`stack.layer` (an integer) changes painting order without changing reading or focus
order — later and higher layers paint on top.

## Absolute

`Absolute` places each child by insets from its content box. Its children don't affect
its size. Give both sides of an axis to stretch a child between them:

```vs
Absolute {
    width: fill
    height: 180dp
    Block { label: "top start"; absolute.top: Option::Some(12dp); absolute.start: Option::Some(12dp) }
    Block { label: "bottom end"; absolute.bottom: Option::Some(12dp); absolute.end: Option::Some(12dp) }
    Stack {
        height: 32dp
        background: #f08c0040
        absolute.start: Option::Some(25%)
        absolute.end: Option::Some(25%)
        absolute.top: Option::Some(74dp)
    }
}
```

For anything that moves every frame, animate `translate` instead of insets — it skips
layout entirely.

## Scrolling {#scrolling}

`Scroll` is a viewport over one child. It scrolls vertically by default; `axis:
Axis::row` scrolls across:

```vs
Scroll {
    width: fill
    height: fill
    Column {
        width: fill
        gap: 8dp
        padding: 16dp
        for item in items key item.id { ItemRow { item: item } }
    }
}
```

| Property | What it does |
| --- | --- |
| `axis` | `Axis::column` (default) or `Axis::row` |
| `across: true` | Scroll on both axes |
| `scroll_bars` | Show scroll bars (default `true`) |
| `tail: true` | Start at the end and follow new content (logs, chat) |
| `snap` | Rest on items: `Snap::start`, `center`, `end`, `pages` |
| `on refresh` / `refreshing` | Pull to refresh |
| `on scroll_changed(e)` | The offset, viewport and content size after layout |

A child with `sticky: true` holds at the top of the viewport while its group scrolls
under it — section headers. Scroll from code through a [named node](/guide/views#named-nodes):
`list.scroll_to(..)`, `list.scroll_by(..)`, `node.scroll_into_view()`.

Inside a scroll viewport the scrolling axis is unbounded, so `fill` on that axis acts
like `fit`.

### Long lists

`VirtualList` is a scroll viewport that only mounts the rows in view (plus a few either
side) and reuses rows as you scroll — use it for anything that can grow large. Its body
is exactly one keyed `for`:

```vs
node list: VirtualList {
    width: fill
    height: fill
    estimated_extent: 52dp
    on visible_range_changed(e) { first = e.first; last = e.last }
    for i in rows key i {
        Row {
            width: fill
            padding: EdgeInsets::axes(inline: 16dp, block: 8dp)
            Text("Row {i}")
        }
    }
}
```

It can lay rows out in a grid (`columns: 3` or `min_column: 160dp`), as a masonry wall
(`masonry: true`), or as swipeable pages (`pages: true`), and `list.scroll_to_index(i)`
jumps to a row that was never mounted.

## Units

| Unit | Meaning | Use for |
| --- | --- | --- |
| `dp` | Density-independent pixel, the layout unit | Sizes, spacing, radii |
| `sp` | Like `dp`, scaled by the user's text size setting | Font sizes |
| `em` | The node's current font size | Spacing that follows text |
| `px` | A physical device pixel | Hairlines |
| `%` | A share of a basis (usually the parent's content box) | Proportional sizes |

Mix them freely in arithmetic: `100% - 2 * 16dp`, `1.5em + 4dp`. The mixed value is
resolved at layout time, so `50%` animates smoothly to `200dp` even while the window
resizes. Multiply a number into a length with a unit: `size * 1dp`.

## Visibility, transforms and clipping

| Property | Effect | Lays out again? |
| --- | --- | --- |
| `visible: false` | Not drawn, not hit, out of the accessibility tree — keeps its space | no |
| `opacity` | Fades the node and its subtree | no |
| `translate`, `scale`, `rotation` | Moves the node after layout | no |
| `clip: true` | Clips children to the node's box and corner radius | no |
| `if` | Adds or removes the node | yes |

## Adaptive layout

Design for the room a view has, not the device it runs on.

### Size classes

`env.size_class` is `Compact`, `Medium` or `Expanded` by the width available. A `match`
on it switches structure, and the structure stays put while the width moves within one
class:

```vs
export component Shell {
    computed wide: Bool = env.size_class == SizeClass::Expanded

    view {
        Flex {
            axis: if wide { Axis::row } else { Axis::column }
            width: fill
            height: fill
            Column {
                visible: wide
                width: 232dp
                height: fill
                semantics.role: Role::navigation
                NavList {}
            }
            Page { width: fill; height: fill }
            Row {
                visible: !wide
                width: fill
                semantics.role: Role::tab_list
                TabBar {}
            }
        }
    }
}
```

When the two layouts differ a lot, `match` on the class instead, and add `preserve` to a
branch whose local state should survive a resize (see
[Views](/guide/views#preserve)).

### A scope of its own

`AdaptiveScope` classifies by its *own* width instead of the window's, so a panel adapts
to the space it is given — a sidebar, a split pane, a card:

```vs
AdaptiveScope {
    width: fill
    Shelf {}      // reads env.size_class of this scope
}
```

For exact thresholds, read the constraints the parent passed in:

```vs
match env.constraints.max_width {
    Option::Some(w) if w < 520dp => { CompactToolbar {} }
    _ => { FullToolbar {} }
}
```

### Safe areas and the keyboard

`SafeArea` pads its content by the notch, rounded corners and system bars;
`KeyboardAvoiding` pads by the on-screen keyboard. Both are columns, and they pad only as
much as is still covered, so nesting doesn't double up:

```vs
SafeArea {
    width: fill
    height: fill
    KeyboardAvoiding {
        width: fill
        height: fill
        ChatScreen {}
    }
}
```

Don't give them `padding` yourself (`E3711`) — pad their content instead.

When the keyboard comes up, the text field being typed into scrolls into view above it
once the layout has made room, so a form in a `Scroll` needs nothing extra.

### Other signals

| `env.` field | Use it for |
| --- | --- |
| `size_class` | Choosing a shell or a layout |
| `constraints` | Exact widths a component receives |
| `safe_area`, `keyboard_inset` | Custom inset handling; on macOS, `safe_area.top` is also the title bar under the traffic lights when the app draws its own |
| `input.touch_available`, `input.hover_available` | Bigger targets, hover hints |
| `orientation` | Only when the orientation itself matters |
| `layout_direction` | Rarely needed: `start`/`end` already flip |
| `display_features` | Hinges and folds on foldables |

::: tip
Prefer `size_class` and `constraints` over checking the platform. Keep breakpoint
numbers in one place — a `fn` or `const` in your kit — rather than scattered.
:::

Sources: [examples/02-layout](https://github.com/visoui/viso/tree/main/examples/02-layout).

## Next

- [Styling](/guide/styling) — backgrounds, borders, shadows, themes
- [Text](/guide/text) — fonts, wrapping and rich text
- [Reference: widgets](/reference/widgets)
