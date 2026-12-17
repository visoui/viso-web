# Navigation

Viso has no global router to configure. Small apps switch pages with a state and a `match`; `Tabs`, `NavigationStack`, `Modal` and `Sheet` cover the common shapes; and when you need a back stack, deep links and typed parameters, routes are a Rust enum shown by a `RouterView`.

## Pick a pattern

| You need | Use |
|---|---|
| A few sections the user switches between | a state + `match`, with `Tabs` or your own tab bar |
| Pages that slide over each other, chosen by index | `NavigationStack` |
| A back stack of typed routes, system back, deep links | a Rust route enum + `RouterView` |
| An alert, a confirmation or an action sheet | [`viso::dialog`](/reference/stdlib#viso-dialog) |
| A dialog of your own over the page | `Modal` |
| A panel sliding in from an edge | `Sheet` |

## Tabs

A `Tabs` row's children are its tabs; `selected` is the index of the chosen one. Show the page with a `match` below it:

```vs
export component Account {
    state tab: U32 = 0

    view {
        Column {
            gap: 12dp
            Tabs {
                semantics.label: "Account"
                bind selected <=> tab
                Text("Profile")
                Text("Security")
                Text("Billing")
            }
            match tab {
                0 => { Text("Your name, photo and the address people see.") }
                1 => { Text("Your password, two-factor sign-in and sessions.") }
                _ => { Text("Your plan, the card on file and past invoices.") }
            }
        }
    }
}
```

The tabs are one Tab stop; the arrow keys move between them. For a phone-style bottom bar, any row works: the vcall example builds its own with a `Row` of items marked `semantics.role: tab` inside a `Role::tab_list`, and an enum state for the current section.

## Stacks of pages

A `NavigationStack` shows one of its children, `current`, and slides between them: a smaller index slides back. Escape, Backspace and a mouse's back button go back too.

```vs
export component Mail {
    state step: U32 = 0

    view {
        NavigationStack {
            width: fill
            height: fill
            bind current <=> step
            Column {
                padding: 16dp
                gap: 10dp
                Text("Inbox") { font_size: 18sp; font_weight: bold }
                Button("Open the first") { on click { step = 1 } }
            }
            Column {
                padding: 16dp
                gap: 10dp
                Text("Lunch on Friday?") { font_size: 18sp; font_weight: bold }
                Button("Back") { on click { step = 0 } }
            }
        }
    }
}
```

The pages are ordinary children, so a page can be a `match` or an `if` that shows the item the user opened, as the vcall example does on narrow windows.

## Typed routes with `RouterView`

For an app with a real back stack, define the routes in Rust and let `.vs` read and drive them. The `04-navigation` example is a mail app with an inbox, a message page and settings.

**1. The route enum.** Derive `NativeData` and give it a path. In `.vs` the variants are the snake case of the Rust names: `Route::inbox`, `Route::message { id }`.

```rust [src/lib.rs]
use viso::native::{NativeData, NativeLibrary};
use viso::prelude::*;

/// A page of the app.
#[derive(Debug, Clone, PartialEq, NativeData)]
#[native(path = "mail::Route")]
pub enum Route {
    Inbox,
    Message { id: i64 },
    Settings,
}

/// The app's native libraries: the route enum its views import.
pub static NATIVES: &[&NativeLibrary] = &[&MAIL];

static MAIL: NativeLibrary = NativeLibrary {
    path: "mail",
    version: 1,
    functions: &[],
    types: &[Route::TYPE],
    traits: &[],
    derives: &[],
    widgets: &[],
    session: None,
};
```

**2. Declare the library** in `Cargo.toml`, with a schema file the tools read, kept in step by a test (see [Rust integration](/guide/rust-integration)):

```toml [Cargo.toml]
[package.metadata.viso.natives]
schema = "natives.json"
library = "NATIVES"
```

**3. Mount the router.** In `build`, give each route its page (any `view!` works, with the route's fields as inputs) and hand the router to the shell view:

```rust [src/lib.rs]
pub struct Mail {
    nav: Option<Navigator<Route>>,
}

impl Application for Mail {
    fn new(cx: &mut AppCx) -> Self {
        cx.use_packaged_fonts(viso::packaged_fonts!());
        Mail { nav: None }
    }

    fn build(&mut self, cx: &mut BuildCx<'_>) {
        let nav = cx.handle();
        self.nav = Some(nav);
        let router = router_view(
            Route::Inbox,
            routes! {
                Route::Inbox => viso::view!("inbox.vs"),
                Route::Message { id } => viso::view!("message.vs", id: *id),
                Route::Settings => viso::view!("settings.vs"),
            },
        )
        .navigator(nav);
        viso::view!("shell.vs", nav: router)(cx);
    }
}
```

**4. Drive it from `.vs`.** The shell takes a `Navigator<Route>` input and places a `RouterView` where the pages go:

```vs [src/shell.vs]
import mail::Route

component Shell {
    input nav: Navigator<Route>
    state editing = false

    computed title: String = match nav.current() {
        Route::inbox => "Inbox"
        Route::message { id } => "Message {id}"
        Route::settings => "Settings"
    }

    view {
        Column {
            Row {
                width: fill
                padding: 8dp
                gap: 8dp
                align: center
                Button("Back") {
                    visible: nav.can_pop()
                    on click { let _ = nav.pop() }
                }
                Text(title)
                Button("Message 5") { on click { nav.push(Route::message { id: 5 }) } }
                Button("Settings") { on click { nav.replace(Route::settings) } }
                Toggle("Editing") { bind checked <=> editing }
            }
            RouterView {
                navigator: nav
                on back_requested(e) {
                    if editing { e.prevent_default() }
                }
            }
        }
    }
}
```

`Navigator` needs no import. Its methods:

| Method | Kind | Does |
|---|---|---|
| `current() -> R` | read | the route on top |
| `can_pop() -> Bool` | read | whether there is a page to go back to |
| `depth() -> I64` | read | how many pages are on the stack |
| `push(route)` | command | open `route` on top |
| `replace(route)` | command | swap the top page for `route` |
| `pop() -> Bool` | command | go back one page |
| `reset(route)` | command | make `route` the only page |

Reads work in views and computed values and update when the stack changes, whoever changed it. Commands go in actions and handlers; several in one handler apply together.

How it behaves:

- Pages are keyed by their route value. A page that stays on the stack keeps its state: the inbox above keeps its draft count while a message is open over it.
- The system back action (Android Back, Escape, a mouse's back button) first sends `back_requested` to the innermost `RouterView` showing more than one page. Unless the handler calls `e.prevent_default()`, it pops. With only the root page left, the event goes to the platform.
- After a page change, focus moves to the new page's first heading, or its root.

### State the pages share

Each page, and the shell, is a view of its own, so none of them can pass state to another as an input. A state they all need is `@shared` instead: the example's settings page chooses a signature and a density, the message pages show the signature, and the shell's toolbar shows the density as the toggle moves.

```vs [src/settings.vs]
component Settings {
    @shared("mail.compact")
    state compact = false
    @shared("mail.signature")
    state signature = "Sent from Viso"

    view {
        Column {
            padding: 16dp
            gap: 8dp
            Text("Settings")
            Toggle("Compact") { bind checked <=> compact }
            Button("Sign as Ann") { on click { signature = "Ann" } }
        }
    }
}
```

```vs [src/shell.vs]
// In the shell, beside the other states and in its toolbar:
@shared("mail.compact")
state compact = false

Text(if compact { "Compact" } else { "Roomy" })
```

A message page declaring `@shared("mail.signature")` shows `Ann` whenever it is pushed after the change. See [Sharing state](/guide/state#sharing-state) for the rules.

## Deep links {#deep-links}

Declare the schemes the app opens in `Viso.toml`:

```toml [Viso.toml]
[package.links]
schemes = ["mail"]
```

Each link, the one that started the app and every one after, reaches every node with an `on open_url` handler. The shell reads it with [`viso::url`](/reference/stdlib#viso-url) and drives the navigator:

```vs
import mail::Route
import viso::text::parse_int
import viso::url::{host, path}

component Shell {
    input nav: Navigator<Route>
    view {
        Column {
            // `mail://message/9` and `mail://settings` open their page over
            // the inbox, whatever showed before.
            on open_url(e) {
                let page = host(e.url)
                if page == "message" {
                    match parse_int(path(e.url).first() ?? "") {
                        Some(id) => {
                            nav.reset(Route::inbox)
                            nav.push(Route::message { id: id })
                        }
                        None => {}
                    }
                } else if page == "settings" {
                    nav.reset(Route::inbox)
                    nav.push(Route::settings)
                }
            }
            RouterView { navigator: nav }
        }
    }
}
```

The same links arrive first in `Application::on_open_url`, for an app that parses them in Rust. Keep the navigator from `build` and drive it there instead:

```rust
// `Route::parse` is the app's own: `mail://message/9` → `Route::Message { id: 9 }`.
fn on_open_url(&mut self, cx: &mut EventCx<'_>, url: &str) {
    let (Some(nav), Some(route)) = (self.nav, Route::parse(url)) else {
        return;
    };
    // A link opens its page over the inbox, whatever showed before.
    nav.reset(cx, Route::Inbox);
    if route != Route::Inbox {
        nav.push(cx, route);
    }
}
```

The shell's title and back button follow, since they read `nav`. See [Packaging](/guide/packaging) for universal links on iOS and Android.

## Dialogs and sheets

For an alert, a confirmation or an action sheet, one line is enough. The platform draws the dialog, and the task gets the answer:

```vs
import viso::dialog::confirm

task remove() -> Bool {
    await confirm({ title: "Delete the album?", action: "Delete", destructive: true })
}
```

See [`viso::dialog`](/reference/stdlib#viso-dialog). A dialog with content of your own, or a sheet, is an overlay written where it belongs in the view and bound to a `Bool`:

```vs
Modal {
    bind open <=> confirm
    Column {
        width: 360dp
        max_width: 90%
        gap: 12dp
        padding: 22dp
        corner_radius: 16dp
        background: theme.colors.surface
        semantics.role: dialog
        semantics.label: "Delete the album?"
        Text("Delete the album?") { font_size: 18sp; font_weight: bold }
        Row {
            gap: 8dp
            Button("Cancel") { on click { confirm = false } }
            Button("Delete") { on click { confirm = false } }
        }
    }
}

Sheet {
    bind open <=> sheet
    bind detent <=> detent
    detents: [40%, 90%]
    Column {
        width: fill
        height: fill
        padding: 20dp
        background: theme.colors.surface
        semantics.role: dialog
        semantics.label: "Share"
        Text("Share") { font_size: 18sp; font_weight: bold }
        Button("Close") { on click { sheet = false } }
    }
}
```

A `Sheet` slides up to one of its `detents` by default; `edge: trailing` makes a side panel and `edge: top` a banner. Write overlays outside any `Scroll`. See [Widgets](/reference/widgets).

## Adapting to the window

Navigation often changes shape with the window: a list beside its detail on a wide window, a stack on a phone. Read `env.size_class` and choose:

```vs
computed wide: Bool = env.size_class == Expanded

view {
    if wide {
        Row {
            width: fill
            height: fill
            ChatList { /* ... */ }
            ChatPane { /* ... */ }
        }
    } else {
        NavigationStack {
            width: fill
            height: fill
            bind current <=> chat_page
            ChatList { /* ... */ }
            ChatPane { /* ... */ }
        }
    }
}
```

See [Layout](/guide/layout) for size classes.

Sources: [examples/04-navigation](https://github.com/visoui/viso/tree/main/examples/04-navigation), [examples/vcall](https://github.com/visoui/viso/tree/main/examples/vcall), [examples/gallery](https://github.com/visoui/viso/tree/main/examples/gallery).
