# Accessibility

Every Viso app has an accessibility tree that screen readers, switch control and voice
access read — VoiceOver, TalkBack, Narrator and Orca through AccessKit, and ARIA on the
web. Built-in widgets fill it in for you. This page shows what you get for free, how to
describe your own controls with `semantics`, how keyboard focus works, and how
`viso check --a11y strict` keeps it all honest.

## What you get for free

- **Roles.** A `Button` is a button, a `Toggle` a check box, a `Slider` a slider, a
  `TextInput` a text field, a `VirtualList` a list with each row's position in the set.
- **Names.** A `Text` or `Button` is named by its text; a `Toggle` or `CheckBox` by its
  label.
- **State.** Checked, value and range, expanded and selected are projected from the
  widget's own properties — you never repeat them.
- **Keyboard.** Interactive widgets are focusable, answer Enter and Space like a click,
  and composite widgets (`Tabs`, `RadioGroup`, `SegmentedControl`, lists) are one Tab
  stop with arrow keys inside.
- **Disabled.** `enabled: false` makes a node and its subtree inert, skipped by Tab and
  announced as disabled.

So a view built from standard widgets with real text is accessible as written.

## The `semantics` properties

| Property | Type | Use it to |
| --- | --- | --- |
| `semantics.role` | `Role` | Say what a custom control is |
| `semantics.label` | `String` | Name something with no text — an icon button, an image |
| `semantics.hint` | `String` | Describe what activating it does |
| `semantics.value` | `String` | Read out a custom control's value |
| `semantics.heading_level` | `U8` | Mark a heading's level (with `Role::heading`) |
| `semantics.live` | `LiveRegion` | Announce changes: `polite` or `assertive` |
| `semantics.hidden` | `Bool` | Remove decoration from the tree (it still draws) |
| `semantics.merge` | `Bool` | Read a group as one item |

Changing these only updates the accessibility tree — never layout or painting.

### Labels for icons and images

An icon-only button has no text to read, so give it a label:

```vs
Button("✕") { semantics.label: "Close"; on click { open = false } }

Svg(asset("icons/bell.svg")) {
    width: 22dp
    height: 22dp
    tint: Option::Some(theme.colors.foreground)
    semantics.label: "Notifications"
}
```

An `Image` or `Svg` with a `semantics.label` reads as an image with that description;
**without** one it is treated as decoration and skipped. That's the right default for
ornaments — but label every picture that carries meaning.

### Headings

Headings let screen-reader users jump between sections:

```vs
Text("Settings") {
    font_size: 28sp
    font_weight: FontWeight::bold
    semantics.role: Role::heading
    semantics.heading_level: 1
}
```

Give each page one level-1 heading and its sections level 2.

### Merging and hiding

A list row with an icon, a title and a subtitle is three nodes to a screen reader.
`semantics.merge: true` makes it one item, its name the children's labels joined in
order; `semantics.hidden: true` drops pure decoration:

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

Children that act on their own — focusable, with a handler or a link — stay separate
items inside a merged node.

### Live regions

Text with `semantics.live` is announced when it changes. Use `polite` for status and
form errors (it waits its turn) and `assertive` only for urgent interruptions:

```vs
Text(status) { semantics.live: LiveRegion::polite; color: theme.colors.muted }

if issue != "" {
    Text(issue) { color: theme.colors.error; semantics.live: LiveRegion::polite }
}
```

A `Toast` is a polite live region by itself.

## Custom controls

When you make a control out of containers — a `Row` you can click, a star rating, a
color swatch — you must give assistive technology what a built-in widget would. Viso
requires three things of any non-interactive node (including your component's root)
that handles `click`, `tap`, `double_tap`, `long_press`, `drag_*`, `swipe`, `pinch_*` or
`key_down`:

1. **A role** other than `group`: `semantics.role: Role::button`.
2. **A name**: `semantics.label`, or text inside it.
3. **A keyboard path**: `focusable: true` and a `click` handler (handling only `tap` or
   pointer events doesn't count).

Missing (1) or (2) is `E3704`; missing (3) is `E3708`.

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

To a screen reader this is one slider named "Rating" reading "3 of 5 stars", and the
arrow keys adjust it.

Common roles: `button`, `link`, `check_box`, `radio`, `slider`, `tab`, `tab_list`,
`text_field`, `search_field`, `heading`, `image`, `list`, `list_item`, `navigation`,
`dialog`, `status`, `menu`, `menu_item`, `progress_indicator`. The [widgets reference](/reference/widgets) lists
them all.

## Checking with `viso check`

Accessibility findings are warnings by default. Make them errors — locally and in CI —
with:

```bash
viso check --a11y strict
```

New projects from `viso new` pass `--a11y strict` out of the box. See
[Checking](/guide/checking) and [Diagnostics](/reference/diagnostics).

`viso check` reads the source. To check what the app actually shows — after data loads,
in every state a scenario reaches — run `viso inspect lint` against it. It finds
controls with no name, text cut off, text below WCAG contrast and overlapping controls:

```bash
viso inspect lint --target headless --scenario clicks
```

See [Debugging](/guide/debugging#what-would-trip-a-user-up).

## Keyboard and focus

- **Order.** Tab and Shift+Tab follow source order within the current scope — never
  layout, layers or direction. To change the order, change the source; there's no
  positive tab index.
- **`focusable: true`** puts any node in the Tab order. Interactive widgets already are.
- **Focus ring.** When the keyboard moves focus, Viso draws the platform's focus ring
  around the node. Set `focus_ring: false` only if you draw your own with a
  `when focus_visible` style.
- **`autofocus: true`** focuses a node when it first mounts.
- **From code.** A [named node](/guide/views#named-nodes) can be focused from a handler:

```vs
TextInput { placeholder: "Email"; semantics.label: "Email"; bind value <=> email; on submitted { password.focus() } }
node password: TextInput { placeholder: "Password"; secure: true; semantics.label: "Password"; bind value <=> secret }
```

- **Traps.** `FocusScope { trap: true }` keeps Tab inside it, as a dialog does, and hands
  focus back when it goes away. `Modal` and `Sheet` trap focus for you.
- **Shortcuts.** `KeyShortcut` adds a key chord; `primary` is Command on Apple systems
  and Control elsewhere:

```vs
KeyShortcut {
    chord: KeyChord { key: Key::char('s'), primary: true }
    scope: ShortcutScope::window
    on triggered { save() }
}
```

- **Access keys.** `access_key: "s"` on a `Button` presses it with Alt+S (off Apple
  systems) and underlines the letter while Alt is held.

::: warning Planned
`on focus` and `on blur` handlers aren't delivered yet. Use `when focused` /
`when focus_visible` in a style to show focus.
:::

## Respecting the user's settings

Read the reader's settings from `env`; each re-evaluates only what reads it:

| Setting | How to honor it |
| --- | --- |
| Larger text (`env.text_scale`) | Size text in `sp` and let containers grow; wrap paragraphs with `soft_wrap` |
| Reduced motion (`env.reduced_motion`) | Built-in transitions and animations already respect it; check it before your own large movements |
| Reduced transparency (`env.reduced_transparency`) | Glass backdrops adapt by themselves |
| High contrast (`env.high_contrast`) | Strengthen borders and muted text when it's on |
| Dark mode (`env.color_scheme`) | Use `theme.colors.*` so text keeps its contrast |

```vs
Text(caption) {
    color: if env.high_contrast { theme.colors.foreground } else { theme.colors.muted }
}
```

Don't rely on hover alone for anything important — touch screens have no hover, and
`hover_*` events never fire there.

## A quick checklist

- Every icon-only control and meaningful image has a `semantics.label`.
- Every clickable container has a role, a name, `focusable: true` and a `click` handler.
- Pages have headings; status and errors are live regions.
- Font sizes are in `sp`; paragraphs wrap.
- `viso check --a11y strict` passes, and `viso inspect lint` finds nothing.
- You've tried the app with only the keyboard, and with the platform's screen reader.

## Next

- [Checking](/guide/checking) — `viso check` and its options
- [Testing](/guide/testing) — automated UI tests
- [Text](/guide/text) — text scale and wrapping
