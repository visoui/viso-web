# Menus, Tray & Icons

A desktop app shows up outside its windows too: its icon in the Dock, Start menu or launcher, a menu bar, an icon in the system tray, a count on its Dock tile, shortcuts beside its icon. This page covers each of them, and a title bar the app draws itself.

| What | Where you set it | Platforms |
|---|---|---|
| App icon | `[package.icons]` in `Viso.toml` | macOS, Windows, Linux, iOS, Android |
| Menu bar | `Application::menu` | macOS, Windows, Linux |
| Tray icon and its menu | `viso::shell::set_tray` | macOS, Windows, Linux |
| Badge on the app's icon | `viso::shell::set_badge` | macOS, Windows, Linux, iOS, installed web apps |
| Shortcuts beside the app's icon | `viso::shell::set_app_shortcuts`, `[[package.shortcuts]]` | macOS, Windows, Linux, iOS, Android |
| A title bar of the app's own | `caption: false`, `SystemButtonsRoom`, `WindowDragArea` | macOS |

## The app icon

Give `viso package` one square PNG of at least 1024 px:

```toml [Viso.toml]
[package]
name = "notes"
display_name = "Notes"
bundle_id = "com.example.notes"
version = "1.0.0"

[package.icons]
source = "assets/icon.png"
```

Every size each platform wants is rendered from it: an `.icns` in the macOS `.app`, an asset catalog in the iOS `.ipa`, the executable's icon and the MSIX logos on Windows, a 512 px icon beside the Linux `.desktop` entry, and the launcher icons in the Android APK. Without a source, the package shows the system's default icon and `viso package` warns about it.

To give one platform a different picture — a full-bleed square for iOS, say, and the transparent logo everywhere else — add a table for it. A platform without one uses `[package.icons] source`:

```toml [Viso.toml]
[package.icons]
source = "assets/icon.png"

[package.icons.ios]
source = "assets/icon_ios.png"

[package.icons.android]
source = "assets/icon_android.png"
```

The platforms are `macos`, `windows`, `linux`, `ios` and `android`. Each source is checked only when its platform is packaged.

`viso run` and `viso build` don't make a bundle, so the Dock shows a generic icon for them. To see your icon, package the app and open it:

```bash
viso package
open "dist/macos/Notes.app"
```

::: warning The icon's shape on macOS and iOS
Since macOS 26, every app icon is a rounded square. An icon that doesn't fill that shape — a logo on a transparent background — is shrunk and set on a light plate. To control the background, draw it into the source yourself: a rounded square of about 824 × 824 px, centered on the 1024 px canvas, in the color you want, with the logo inside. iOS takes no transparency at all: `viso package` sets the icon over white. Windows, Linux and Android show transparent icons as they are.
:::

## The menu bar

Return the menu from `Application::menu`. Your own items carry a `MenuCommandId`, which comes back to `on_menu_command` when the user picks one. System items — Quit, Close, Minimize, Hide, Cut, Copy, Paste — do what the system's own items do, with their standard titles and shortcuts.

```rust
use viso::platform::{Accel, Menu, MenuCommandId, SystemAction};
use viso::prelude::*;

const NEW_NOTE: MenuCommandId = MenuCommandId(1);
const SHOW_ALL: MenuCommandId = MenuCommandId(2);

impl Application for Notes {
    // …

    fn menu(&self) -> Option<Menu> {
        Some(Menu::Main {
            items: vec![
                // On macOS the first menu is the app menu, titled with its name.
                Menu::sub(
                    "Notes",
                    [Menu::system(SystemAction::Hide), Menu::Line, Menu::system(SystemAction::Quit)],
                ),
                Menu::sub(
                    "File",
                    [
                        Menu::item("New Note", NEW_NOTE, Accel::primary("n")),
                        Menu::Line,
                        Menu::system(SystemAction::CloseWindow),
                    ],
                ),
                Menu::sub(
                    "Edit",
                    [
                        Menu::system(SystemAction::Cut),
                        Menu::system(SystemAction::Copy),
                        Menu::system(SystemAction::Paste),
                    ],
                ),
                Menu::sub("View", [Menu::item_plain("All Notes", SHOW_ALL)]),
            ],
        })
    }

    fn on_menu_command(&mut self, cx: &mut EventCx<'_>, command: MenuCommandId) {
        match command {
            NEW_NOTE => self.new_note(cx),
            SHOW_ALL => self.nav.reset(cx, Route::All),
            _ => {}
        }
    }
}
```

`cx` belongs to the window that was focused last, the same context a handler at its root gets. You can write state, drive a navigator, spawn a task or open a window from it.

- `Accel::primary("n")` is Command-N on macOS and Ctrl+N elsewhere. Add modifiers with the struct's fields: `Accel { shift: true, ..Accel::primary("h") }` is Shift-Command-H.
- `Menu::Item { enabled: false, .. }` shows an item greyed out.
- Without `menu`, the app gets the standard app menu, with a working Quit.

Where it shows:

- **macOS**: the system menu bar at the top of the screen.
- **Windows**: the window's own menu bar. A window that draws its own caption draws the menu bar under it.
- **Linux**: X11 and Wayland have no global menu bar, so a window with Viso's caption draws the bar under it. Each title gets an access key, which you open with Alt and a letter.

The convention differs: Windows and Linux apps usually open with **File** rather than an app menu, so pick the first menu with `cfg!(target_os = "macos")`. The gallery example does this.

## The tray icon

`viso::shell::set_tray` shows an icon in the macOS menu bar, the Windows notification area or a Linux StatusNotifier tray, with a tooltip and a menu. Call it from anywhere on the app thread: `Application::new`, a handler, a task's continuation or `on_menu_command`. Calling it again replaces the icon, and `None` removes it.

```rust
use viso::shell::{self, Tray, TrayEvent};

const OPEN: MenuCommandId = MenuCommandId(10);

impl Application for Notes {
    fn new(_cx: &mut AppCx) -> Self {
        if let Ok(icon) = shell::icon(&viso::asset!("tray.png")) {
            shell::set_tray(Some(Tray {
                tooltip: "Notes".into(),
                menu: vec![
                    Menu::item_plain("Open Notes", OPEN),
                    Menu::Line,
                    Menu::system(SystemAction::Quit),
                ],
                // macOS opens a menu-bar item's menu on a click.
                menu_on_click: cfg!(target_os = "macos"),
                ..Tray::new(icon)
            }));
        }
        Notes::default()
    }

    fn on_tray(&mut self, cx: &mut EventCx<'_>, event: TrayEvent) {
        if event == TrayEvent::DoubleClick {
            self.show_main_window(cx);
        }
    }
}
```

- Picks from the tray menu go to `on_menu_command`, like those from the menu bar.
- `on_tray` hears `Click` and `DoubleClick`. A click doesn't reach it when `menu_on_click` opens the menu. A secondary click always opens the menu. Linux trays report single clicks only.
- `viso::asset!("tray.png")` embeds the file from `assets/`. The icon is scaled to the tray's size (16 to 22 points), so give it at least 44 px to keep it sharp on high-density displays.
- On macOS, set `template` to a monochrome variant as well: the system uses only its alpha and tints it to match a light or dark menu bar.
- `shell::tray_supported()` tells you whether the platform shows a tray. It is false on phones, on the web, and on a Linux desktop without a StatusNotifier host. Elsewhere, set_tray does nothing.

## A badge on the app's icon

```rust
use viso::shell::{self, AppBadge};

shell::set_badge(Some(AppBadge::Count(unread)));    // zero clears it
shell::set_badge(Some(AppBadge::Label("new".into())));
shell::set_badge(None);
```

| Platform | What shows |
|---|---|
| macOS | the Dock tile's badge |
| Windows | an overlay on each window's taskbar button, capped at `99+` |
| Linux | the launcher count docks read; counts only, so a label shows only when it holds a number |
| iOS | the home-screen count, numbers only, once the user allowed notification badges |
| Web | an installed app's icon badge, where the browser has the Badging API |
| Android | nothing: launchers badge from notifications |

`shell::badge_supported()` tells you which case you're in. A `.vs` view sets the badge with [`viso::shell`](/reference/stdlib#viso-shell)'s `set_badge(n)`, `set_badge_label(s)` and `clear_badge()`.

Sources: [examples/shell](https://github.com/visoui/viso/tree/main/examples/shell) (tray, tray menu, badge), [examples/gallery](https://github.com/visoui/viso/tree/main/examples/gallery) (a menu bar with a Go menu), [examples/hello_world](https://github.com/visoui/viso/tree/main/examples/hello_world) (an app icon).

## Shortcuts beside the app's icon

Actions such as "New Note" or "Inbox" that start the app, or bring it forward, at one place in it: the Dock menu, the taskbar's jump list, the launcher's long-press menu, the home screen's quick actions. They sit behind the facade's `app-shortcuts` feature:

```toml
[dependencies]
viso = { version = "0.1", features = ["app-shortcuts"] }
```

```rust
use viso::shell::{self, AppShortcut};

impl Application for Notes {
    fn new(cx: &mut AppCx) -> Self {
        shell::set_app_shortcuts(vec![
            AppShortcut::new("new-note", "New Note"),
            AppShortcut::new("today", "Today").subtitle("Due now"),
        ]);
        Notes::default()
    }

    fn on_app_shortcut(&mut self, cx: &mut EventCx<'_>, id: &str) {
        match id {
            "new-note" => self.compose(cx),
            "today" => self.show_today(cx),
            _ => {}
        }
    }
}
```

The list you set replaces the one before, and setting an empty list clears it. An id may contain only ASCII letters, digits and `-`, up to 64 characters; a shortcut with any other id is left out. A pick reaches `on_app_shortcut`, in order with the links and files that open the app. A pick that started the app arrives once its window is up.

| Platform | Where they show | Notes |
|---|---|---|
| macOS | the Dock icon's menu | the subtitle is the item's tooltip; the icon is drawn at 16 points |
| Windows | the jump list's tasks (the taskbar button's and the Start entry's menu) | a pick starts the program with `--viso-shortcut=<id>`, and the running instance takes it; an app with [document types](/guide/packaging#files-that-open-the-app) keeps its "Recent" list |
| Linux | the launcher's actions, from `[[package.shortcuts]]` only | the desktop has no API to change them while the app runs |
| iOS | the home screen's quick actions | the icon is not shown, because quick actions take icons only from the asset catalog |
| Android | the launcher's long-press shortcuts | the subtitle is not shown |
| Web | nothing | |

`shell::app_shortcuts_supported()` tells you whether `set_app_shortcuts` shows anything.

A `.vs` view offers them with [`viso::shell`](/reference/stdlib#viso-shell)'s `set_app_shortcuts([AppShortcut::new(id, title)])`, and any of its nodes hears a pick as `on app_shortcut(e)`, after `on_app_shortcut`:

```vs
Column {
    on app_shortcut(e) { if e.id == "new-note" { compose() } }
}
```

The title of a window changes the same way. In Rust, a handler calls `cx.set_window_title("Draft — Notes")`, and so do continuations and effects. In `.vs`, a view calls `set_window_title(..)`. Either way, the title goes to the window the code runs in, at the end of the frame.

The shortcuts an app sets appear only once it has run. To offer some from the first install, also declare them in `Viso.toml` (see [`[[package.shortcuts]]`](/reference/viso-toml#package-shortcuts)). They become the Linux desktop entry's actions and iOS's static quick actions, and they are also the only shortcuts Linux has. iOS lists the declared quick actions first, and leaves out a shortcut the app sets with a declared id, so it is not listed twice:

```toml
[[package.shortcuts]]
id = "new-note"
title = "New Note"
```

Sources: [examples/links](https://github.com/visoui/viso/tree/main/examples/links) (shortcuts set and declared).

## A title bar of your own

A window with self-drawn chrome and `caption: false` draws no caption: the app's content reaches the window's top edge, and the app draws its own title bar there, as a browser with tabs or a map does. Two widgets make the bar: [`SystemButtonsRoom`](/reference/widgets#systembuttonsroom) keeps the room the system's window buttons take, and [`WindowDragArea`](/reference/widgets#windowdragarea) is a band that drags the window.

```rust
fn window_config(&self) -> WindowConfig {
    WindowConfig {
        title: "Atlas".to_owned(),
        // On a Mac the content reaches the top, the traffic lights over it.
        // Elsewhere the window keeps the framework's caption and its buttons.
        caption: !cfg!(target_os = "macos"),
        ..WindowConfig::default()
    }
}
```

On macOS the band under the traffic lights is outside the content's safe area: `env.safe_area.top` is the height of the bar that centres them, so content that keeps clear of it sits below the buttons. Full screen, the system shows the buttons in a bar of its own, and the safe area and `SystemButtonsRoom` take nothing. On Windows and Linux only the framework's caption draws window buttons, so keep it there. Phones and browsers have no title bar; give a phone's content the whole screen with `edge_to_edge: true`.

A map's title bar shows only while the pointer is on it, frosted over the map:

```vs
state over_bar = false

Stack {
    width: fill
    height: fill
    MapView { width: fill; height: fill }
    Row {
        stack.align: top
        width: fill
        backdrop: if over_bar {
            Some({ blur: 20dp, tint: #f7f7f9b8 })
        } else {
            None
        }
        on hover_enter { over_bar = true }
        on hover_leave { over_bar = false }
        SystemButtonsRoom {}
        WindowDragArea { width: fill; height: fill }
    }
    Search {
        stack.align: top_start
        margin: { top: env.safe_area.top + 16dp, start: 16dp }
    }
}
```

The bar is as tall as the buttons' room, so it takes nothing where no buttons sit over the map: on a phone, in a browser, full screen. Its glass comes and goes as the pointer does.

## Next

[Building & Packaging →](/guide/packaging)
