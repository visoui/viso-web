# Views

A component's `view { }` block describes its UI as a tree of nodes. This page covers
everything that goes inside it: nodes and their properties, text interpolation, event
handlers, conditions, keyed lists, `match`, and filling slots.

## The view block

```vs
export component Welcome {
    input name: String

    view {
        Column {
            padding: 24dp
            gap: 8dp
            Text("Welcome back, {name}") { font_size: 22sp; font_weight: bold }
            Text("You have 3 new messages.") { color: theme.colors.muted }
            Button("Open inbox") { on click { open_inbox() } }
        }
    }
}
```

- A view has **exactly one root node**. To return several nodes from a branch or a slot
  without a wrapper, group them in a `Fragment`, which adds no node of its own.
- The view is **pure**: it reads inputs, state, computeds, `env` and `theme`, and calls
  pure functions. Writes happen only inside handlers.
- The root of a window's view fills the window unless you size it.

## Nodes

A node is a type name, an optional primary argument in parentheses, and an optional
body in braces:

```vs
Spinner                                  // no argument, no body
Text("Hello")                            // primary argument only
Text("Hello") { color: theme.colors.primary }
Column { gap: 8dp; Text("A"); Text("B") }   // body with children
```

The **primary argument** is the widget's main property: the text of `Text`, `Button`
and `LinkLabel`, the label of `Toggle` and `CheckBox`, the source of `Image`, `Svg` and
`Video`. It must sit on the same line as the type.

Inside a body, members are separated by newlines or `;`:

```vs
Button("Save") {
    width: 120dp
    styles: [Filled]
    on click { save() }
}

Button("Save") { width: 120dp; styles: [Filled]; on click { save() } }
```

### Named nodes {#named-nodes}

`node name: Type` gives a node a name your handlers and actions can reach. Use it to
focus, scroll or animate a node from code:

```vs
export component Feed {
    view {
        Column {
            Button("Back to top") { on click { list.scroll_to({ x: 0dp, y: 0dp }, true) } }
            node list: Scroll {
                width: fill
                height: fill
                Column {
                    for i in [1, 2, 3, 4, 5, 6, 7, 8] key i { Text("Post {i}") { margin: 12dp } }
                }
            }
        }
    }
}
```

Names are private to the component and only visible in handlers, actions and tasks,
not in the view itself. A name also gives the node a stable identity, so hot reload
keeps its focus, scroll offset and animation even if you insert siblings around it.

## Property bindings

`name: expression` binds a property. It is not a one-time assignment: the property
follows the expression whenever what it reads changes.

```vs
Text(title) {
    font_size: if large { 22sp } else { 15sp }
    color: if urgent { theme.colors.error } else { theme.colors.foreground }
    max_lines: 2
}
```

A few conveniences make bindings short:

| You write | It means |
| --- | --- |
| `align: center` | `align: Align::center` — a variant name alone, wherever the type is an enum |
| `columns: [fixed(160dp), fr(1.0)]` | `columns: [Track::fixed(160dp), Track::fr(1.0)]` |
| `border: { width: 1dp, color: c }` | `border: Border { width: 1dp, color: c }` — a record without its name, where a record is expected |
| `corner_radius: top(16dp)` | `corner_radius: CornerRadius::top(16dp)` — a function of the expected type |
| `width: fill` | `width: Sizing::fill {}` |
| `width: 240dp` | `width: Sizing::fixed(240dp)` |
| `padding: 16dp` | `padding: EdgeInsets::all(16dp)` |
| `background: #fff` | `background: [Fill::color(#fff)]` |
| `max_width: 640dp` | `max_width: Option::Some(640dp)` |
| `semantics.label: "Close"` | `semantics.label: Option::Some("Close")` |

Grouped properties use a dotted path: `semantics.label`, `transition.background`, and
the child properties a parent provides such as `grid.column_span` or `stack.align`.

Binding the same property twice in one body is an error; so is a property the widget
doesn't have (`viso schema <Widget>` lists them).

## Text and interpolation

Strings interpolate any expression in braces:

```vs
Text("{count} items")
Text("Hello, {user.name}!")
Text("Saved {saved} time" + if saved == 1 { "" } else { "s" })
Text("Total: ${price * qty}")
```

- Numbers, `Bool`, `String`, `Char`, lengths, durations and angles display directly.
  Records, enums, lists and `Option` don't — map them to text yourself, for example
  with a `match`.
- To show a literal brace, double it (two opening or two closing braces).
- There are no format specifiers; for localized numbers, dates and plurals use `tr`
  (see [Internationalization](/guide/i18n)).
- A text property takes a `String` only: `Text(count)` with an `I64` is an error, with a
  one-click fix to `Text("{count}")`.

## Event handlers

`on event { .. }` runs a block when the event fires. The block is always braces, even
for one statement:

```vs
Button("Save") { on click { save() } }
```

Name a pattern in parentheses to receive the payload:

```vs
Row {
    focusable: true
    semantics.role: slider
    semantics.label: "Rating"
    on click {}
    on key_down(e) {
        match e.key {
            Key::arrow_right => { if value < 5 { value += 1 } }
            Key::arrow_left => { if value > 1 { value -= 1 } }
            _ => {}
        }
    }
}
```

Record patterns destructure: `on changed({ value }) { volume = value }`.

What a handler can do: assign state, call actions and pure functions, `emit` the
component's events, `start` a task, and call node actions like `list.scroll_to(..)`. It
cannot `await`. A handler's writes commit together when it ends.

### Standard events

Every layout node accepts these; declaring the handler is what makes the node respond:

| Event | Payload | When |
| --- | --- | --- |
| `click` | `ClickEvent` | A tap or click, Enter/Space on the focused node, or an assistive-technology activate |
| `tap`, `double_tap` | `TapEvent` | Pointer taps |
| `long_press` | `LongPressEvent` | A held press (500 ms) |
| `drag_start`, `drag_move`, `drag_end` | `DragEvent` | A pointer drag past a small threshold |
| `swipe` | `SwipeEvent` | A fast drag released |
| `pinch_start`, `pinch_move`, `pinch_end` | `PinchEvent` | Two-finger pinch and rotate, trackpad pinch |
| `pointer_down`, `pointer_move`, `pointer_up` | `PointerEvent` | Raw pointer input |
| `hover_enter`, `hover_leave` | `HoverEvent` | Pointer hover (never on touch) |
| `key_down`, `key_up` | `KeyEvent` | Keys while the node or a descendant has focus |
| `link` | `LinkEvent` | A link in a `Text` is activated |
| `open_url`, `open_files` | `OpenUrlEvent`, `OpenFilesEvent` | The app is opened with a link or files; every node with the handler hears it |

Widgets add their own: `changed` on controls, `submitted` on `TextInput`,
`selected_changed` on `Tabs`, `scroll_changed` on `Scroll`, and so on.

Events bubble from the node to its ancestors. Stop or override them with the payload's
methods: `e.stop_propagation()`, `e.prevent_default()`. Add `capture` to run an
ancestor's handler before the target's: `on capture key_down(e) { .. }`.

::: warning Planned
`focus`, `blur`, `pointer_cancel` and `scroll` handlers type-check but are not
delivered yet; a view using them reports `E3711`.
:::

::: tip
A `click` handler on something that isn't a button — a `Row`, a `Stack` — needs a role,
a label and `focusable: true` so keyboard and screen-reader users can use it too. See
[Accessibility](/guide/accessibility).
:::

## Conditional views

`if` adds or removes nodes:

```vs
Column {
    if items.is_empty() {
        Text("Nothing here yet.") { color: theme.colors.muted }
    } else if items.len() == 1 {
        Text("One item")
    } else {
        Text("{items.len()} items")
    }
}
```

The condition must be a `Bool`. Without `else` the branch simply produces nothing.

To keep a node's space but hide it, use `visible: false` instead; to fade it, use
`opacity`. `if` is for when the structure really changes.

### Keeping a branch alive with `preserve` {#preserve}

Leaving a branch normally destroys its nodes and their state. Add `preserve "name"` to
cache the branch instead, so coming back restores it — scroll position, typed text,
child state and all:

```vs
if show_editor preserve "editor" {
    Editor { draft: draft }
} else {
    Preview { text: draft }
}
```

The name must be a string literal, unique within the component. Use `preserve` for a
few known branches (tabs, compact vs. wide layouts), not for collections — those are
keyed lists.

## Keyed lists

`for` repeats a block for each item. A `key` is required: it tells Viso which row is
which, so rows keep their state, focus and animations when the list is reordered.

```vs
Column {
    gap: 6dp
    for item in items key item.id {
        Row {
            gap: 10dp
            Text(item.name) { width: fill }
            Text("{item.count}")
            Button("−") { on click { bump(item.id, -1) } }
        }
    }
}
```

- Keys must be unique in the list; a duplicate is reported and the list keeps its last
  good state. Floats can't be keys.
- Destructure items: `for (i, step) in steps.enumerate() key step.key { .. }`.
- Literal lists work too: `for n in [1, 2, 3, 4, 5] key n { .. }`.
- A move is a move: reordering never destroys and rebuilds rows.

`for` mounts every item, which is right for dozens of rows. For long or unbounded lists,
wrap the same `for` in a `VirtualList`, which only mounts the rows in view:

```vs
VirtualList {
    width: fill
    height: fill
    estimated_extent: 52dp
    for person in people key person.id {
        PersonRow { person: person }
    }
}
```

See [Layout](/guide/layout#scrolling) for scrolling and virtual lists.

## Matching in a view

`match` picks a block by pattern — ideal for enums and loading states:

```vs
match profile.state {
    ResourceState::idle => { Text("Nothing asked for yet.") }
    ResourceState::loading => { Spinner { label: "Loading" } }
    ResourceState::ready(p) => {
        Column {
            Text(p.name) { font_weight: bold }
            Text(p.city) { color: theme.colors.muted }
        }
    }
    ResourceState::error(why) => {
        Text(why) { color: theme.colors.error }
    }
    ResourceState::reloading(p) => { Text(p.name) { opacity: 0.5 } }
}
```

- Arms are checked for exhaustiveness, like any `match`; `_` catches the rest.
- An arm can have a guard: `Some(w) if w < 520dp => { .. }`.
- Bindings from a pattern are visible only in their arm.

A common use is adapting to the window:

```vs
match env.size_class {
    SizeClass::Compact => { PhoneShell {} }
    SizeClass::Medium => { TabletShell {} }
    SizeClass::Expanded => { DesktopShell {} }
}
```

## Filling slots

When you use a component that has [slots](/guide/components#slots), bare children go to
its default slot and `name { .. }` fills a named one:

```vs
PageHeader {
    title: "Shopping"
    tools {
        Button("Clear bought") { enabled: bought > 0; on click { clear() } }
    }
}
```

A slot name is lowercase (`tools`), a node type is capitalized (`Tools`), so the two
never clash. The fill runs in your component: it reads your state, and its handlers
change your state.

## Rules of thumb

- Keep logic out of the view: compute values in `computed`, change them in `action`s.
- Prefer `if` for structure, `visible`/`opacity` for appearance.
- Give list items stable keys from your data, not positions.
- Name the few nodes you need to reach from code; leave the rest anonymous.

Sources: [examples/06-list](https://github.com/visoui/viso/tree/main/examples/06-list).

## Next

- [Layout](/guide/layout) — arrange nodes with Row, Column, Grid and friends
- [Styling](/guide/styling) — colors, borders, shadows and reusable styles
- [Reference: view syntax](/reference/dsl/views)
