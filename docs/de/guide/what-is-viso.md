# Was ist Viso? {#what-is-viso}

Viso ist ein Rust-natives, GPU-orientiertes Framework für Anwendungen, die aus einer Codebasis auf Desktop-Rechnern, Smartphones, im Browser und auf Embedded-Boards laufen. Diese Seite erklärt, was das bedeutet, für wen Viso gedacht ist und wie sich das Schreiben einer Viso-Anwendung anfühlt.

## In einem Absatz {#in-one-paragraph}

Du beschreibst deine UI deklarativ in der **Viso-Sprache** (`.vs`-Dateien oder kleine Inline-Blöcke `ui!` / `component!` in Rust) und schreibst den Rest deiner Anwendung in gewöhnlichem Rust. Während der Entwicklung hält `viso run` deine App am Laufen und übernimmt jede `.vs`-Änderung per **Hot Reload**, ohne den Zustand zu verlieren. Für den Release werden dieselben Quellen vorab in reines Rust kompiliert: kein Interpreter, kein Parsen der Quellen beim Start, keine verbliebenen Dev-Hooks. Intern halten ein retained UI-Baum, präzise Invalidierung und ein GPU-Renderer mit Batching die Kosten pro Frame gering.

## Ein erster Eindruck von Viso {#a-taste-of-viso}

Dies ist die Anwendung, die `viso new` erzeugt: eine Ansicht in `.vs` und drei Zeilen Rust zum Einbinden.

::: code-group

```vs [src/app.vs]
import viso::i18n::tr

export component App {
    state clicks = 0

    view {
        Column {
            width: fill
            height: fill
            align: center
            justify: center
            gap: 20dp
            background: theme.colors.background
            Text(tr("app.clicks", count: clicks)) {
                font_size: 28sp
                color: theme.colors.foreground
            }
            Button(tr("app.click")) {
                styles: [Primary]
                on click { clicks += 1 }
            }
        }
    }
}

// The main action: filled with the theme's primary color.
style Primary for Button {
    background: theme.colors.primary
    color: theme.colors.on_primary
    corner_radius: 10dp
    padding: { start: 20dp, end: 20dp, top: 10dp, bottom: 10dp }
    font_weight: semibold

    when hover {
        background: theme.colors.primary_hover
    }
    when pressed {
        background: theme.colors.primary_hover
    }
}
```

```rust [src/app.rs]
use viso::prelude::*;

pub struct App;

impl Application for App {
    fn new(cx: &mut AppCx) -> Self {
        cx.use_packaged_fonts(viso::packaged_fonts!());
        App
    }

    fn build(&mut self, cx: &mut BuildCx<'_>) {
        viso::view!("app.vs")(cx);
    }
}
```

```rust [src/main.rs]
mod app;

use app::App;

fn main() {
    viso::run::<App>();
}
```

:::

`state clicks = 0` ist reaktiv: Ändert der Button-Handler den Wert, wird nur der daran gebundene Text neu vermessen und gezeichnet. Du musst kein `redraw()` aufrufen und keinen Baum vergleichen.

## Drei Wege, eine Ansicht zu schreiben {#three-ways-to-write-a-view}

Die Viso-Sprache hat drei Einstiegspunkte. Es sind keine drei Sprachen – alle durchlaufen denselben Compiler, dieselbe Typprüfung und dieselbe Laufzeit.

::: code-group

```rust [view! — a .vs file]
// The page lives in src/home.vs and hot reloads on its own.
fn build(&mut self, cx: &mut BuildCx<'_>) {
    viso::view!("home.vs")(cx);
}
```

```rust [ui! — an inline fragment]
// A small, stateless piece of UI right in Rust.
fn build(&mut self, cx: &mut BuildCx<'_>) {
    ui! { Column { Text("Hello") } }(cx);
}
```

```rust [component! — an inline component]
// A complete component with its own state, next to the Rust that uses it.
viso::component! {
    Tally {
        state count = 0
        view {
            Column {
                padding: 16dp
                gap: 8dp
                Text("{count} so far")
                Button("Count") {
                    on click { count += 1 }
                }
            }
        }
    }
}
```

:::

Verwende `.vs`-Dateien für Seiten, Themes und größere Einheiten; sie bieten den schnellsten Bearbeitungszyklus. Verwende `ui!` für kleine Fragmente, Tests und Beispiele und `component!` für kleine Komponenten in unmittelbarer Nähe des Rust-Codes. Siehe [Komponenten](/guide/components) und [Rust-Integration](/guide/rust-integration).

## Die Ideen dahinter {#the-ideas-behind-it}

**Außen deklarativ, innen retained.** Du beschreibst, was die UI ist; Viso baut einmal einen retained Baum auf und aktualisiert genau die Knoten, die dein Zustand betrifft. Eine geänderte Farbe löst Neuzeichnen aus; geänderter Text wird neu vermessen; Scrollen verschiebt nur eine Transformation. Eine lokale Änderung baut nie den ganzen Baum neu auf.

**Standardmäßig typisiert.** Eigenschaften, Ereignisse und Zustand sind typisiert und werden vor der Ausführung geprüft. `viso check` erkennt in Millisekunden falsch geschriebene Eigenschaften, fehlende Übersetzungen und nicht barrierefreie Buttons, mit einem stabilen Diagnosecode und einem Korrekturvorschlag.

**Dynamisch bei der Entwicklung, AOT im Release.** Ein Entwicklungsbuild enthält eine kleine Dev-Laufzeit, die typisierte Patches von `viso run` akzeptiert. Ein Release-Build enthält nichts davon: Ansichten und Verhalten werden nach Rust kompiliert, und die Hot-Reload-Mechanismen sind nicht nur deaktiviert, sondern fehlen vollständig.

**GPU zuerst.** Jedes Ziel zeichnet über ein beim Build gewähltes Backend – Metal auf Apple-Plattformen, Direct3D 12 unter Windows, Vulkan unter Linux und Android, WebGPU im Browser – mit automatischem Batching, um das du dich nicht kümmern musst.

**Ein Werkzeug.** Der Befehl `viso` erstellt, prüft, formatiert, startet, testet, untersucht, profiliert, paketiert und exportiert deine App für jedes Ziel. Er spricht auch JSON, sodass CI-Jobs, Editoren und KI-Agenten ihn steuern können, ohne englischen Text zu parsen.

## Wo es läuft {#where-it-runs}

| Ziel | So startest du es |
|---|---|
| macOS, Windows, Linux | `viso run` |
| iOS (Simulator) | `viso run ios` |
| Android (Emulator) | `viso run android` |
| Browser, Viso-Renderer auf WebGPU | `viso run web-gpu` |
| Browser, DOM-Ausgabe | `viso run web-dom` |
| Browser, DOM mit GPU-Inseln | `viso run web-hybrid` |
| Embedded-Linux-Boards | `viso run <board>` |

Details je Plattform stehen unter [Plattformunterstützung](/reference/platform-support).

## Für wen es gedacht ist {#who-it-is-for}

- **Rust-Entwickler**, die eine native, schnelle UI möchten, ohne Rust zu verlassen oder eine andere Sprachlaufzeit anbinden zu müssen.
- **App-Teams**, die dasselbe Produkt auf Desktop, Mobilgeräten und im Web ausliefern und eine Codebasis, eine Testsuite und einen gemeinsamen Paketierungsprozess wollen.
- **Tool- und Spieleentwickler**, die eigene GPU-Zeichnung, Shader und eine deterministische Spielschleife mit festem Zeitschritt neben gewöhnlicher UI benötigen; siehe [Spiele](/guide/game).
- **Embedded-Entwickler**, die Panels und Kiosksysteme bauen, bei denen Binärgröße, Speicherbudget und eine Software-Rasterisierung als Fallback wichtig sind.

## Der Vergleich {#how-it-compares}

Wenn du schon ein deklaratives UI-Toolkit verwendet hast, wird dir vieles bekannt vorkommen: Komponenten, Zustand, berechnete Werte und Layouts aus Zeilen, Spalten und Stapeln. Der Unterschied liegt vor allem darunter:

- Die Ansicht wird **kompiliert**, nicht zur Laufzeit interpretiert. Der Compiler weiß, von welchem Zustand jede Eigenschaft abhängt, sodass Aktualisierungen gezielt erfolgen, ohne virtuellen DOM oder Laufzeit-Abhängigkeitsverfolgung.
- **Hot Reload ist transaktional.** Eine Änderung wird auf deinem Rechner kompiliert und validiert, bevor sie die App erreicht. Was nicht kompiliert, erreicht sie nie, und die App läuft mit ihrer letzten gültigen Version weiter.
- **Reines Rust ist gleichberechtigt.** Du kannst die UI vollständig aus Rust-Buildern aufbauen, alles in der Viso-Sprache schreiben oder beides kombinieren.
- **Barrierefreiheit und Lokalisierung sind Teil des Typsystems**, keine nachträgliche Ergänzung: Rollen, Beschriftungen und übersetzte Texte werden wie jede andere Eigenschaft geprüft.

Messungen und eine Feature-Tabelle gegenüber Makepad, Rune, NSH und GPUI findest du unter [Vergleich](/guide/comparison).

## Nächste Schritte {#next-steps}

- [CLI installieren](/de/guide/installation)
- [Deine erste App erstellen](/guide/first-app)
- [Erfahren, wie Hot Reload funktioniert](/guide/hot-reload)
