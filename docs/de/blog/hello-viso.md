---
title: "Hallo, ich bin VISO"
description: "Wir stellen Viso vor, ein Rust-natives, GPU-orientiertes Framework für schöne Anwendungen auf jedem Bildschirm, und seine erste öffentliche Vorschau."
date: 2026-11-16
author: Das Viso-Team
tag: Release
prev: false
next: false
---

# Hallo, ich bin VISO

<p style="color: var(--vp-c-text-3); margin-top: -8px">16. November 2026 · Das Viso-Team</p>

Heute öffnen wir **Viso**: ein Rust-natives, GPU-orientiertes Anwendungsframework für Desktop, Mobilgeräte und Web. Es ist eine Vorschau mit allen Ecken und Kanten. Wir würden uns freuen, wenn du es ausprobierst, an seine Grenzen bringst und uns sagst, was du denkst.

## Warum noch ein UI-Framework? {#why-another-ui-framework}

Wir wollten drei Dinge zugleich, ohne auf eines davon zu verzichten:

1. **Laufzeitleistung, die sich nativ anfühlt**: ein retained GPU-Renderer, flache Daten auf dem kritischen Pfad und Aktualisierungen, die nur Änderungen betreffen.
2. **Klare technische Grenzen**: ein UI-Kern, der bei UI bleibt, mit allem anderen in optionalen Paketen.
3. **Ein sehr kleines mentales Modell**: eine deklarative Sprache, ein Einstiegspunkt, eine CLI.

Die gesamte öffentliche Oberfläche beginnt hier:

```rust
use viso::prelude::*;

fn main() {
    viso::run::<App>();
}
```

## Eine kleine Sprache {#one-small-language}

Ansichten, Zustand und Stile werden in Visos eigener deklarativer Sprache in `.vs`-Dateien geschrieben:

```vs
export component Tally {
    @persist("tally.count")
    state count = 0
    state taps = 0

    view {
        Column {
            padding: 16dp
            gap: 8dp
            Text("{count} in all, {taps} this run")
            Button("Count") {
                min_width: 96dp; min_height: 32dp
                on click { count += 1; taps += 1 }
            }
        }
    }
}
```

Dieselbe Sprache funktioniert inline in Rust über `ui!` und `component!`, und alle drei Formen durchlaufen dieselbe Typprüfung und Compiler-Pipeline. Bei der Entwicklung werden Ansichten dynamisch geladen, sodass das Speichern einer Datei die laufende App per [Hot Reload](/guide/hot-reload) aktualisiert und ihren Zustand bewahrt. Im Release werden sie vorab nach Rust kompiliert, sodass kein Interpreter mit deiner App ausgeliefert wird.

## Was die Vorschau enthält {#whats-in-the-preview}

- **Das Framework**: Layout, Text mit echtem Shaping für komplexe Schriften und Emoji, Bilder, SVG, eigene Shader, Barrierefreiheitssemantik, i18n mit ICU-Pluralregeln und Persistenz.
- **Die `viso`-CLI**: `new`, `run`, `check`, `fmt`, `test`, `snapshot`, `inspect`, `profile`, `build`, `package` und `export`, alle mit einem JSON-Modus für Werkzeuge.
- **Editor-Unterstützung**: Sprachserver sowie Erweiterungen für VSCode und Zed.
- **Extras**: Diagramme, Code-Editor, Karten und eine Game-Engine mit 2D/3D-Spielprofil.
- **Plattform-Plugins**: Netzwerk, Kamera, Geolokalisierung, BLE, Push, sicherer Speicher, Teilen, Webviews und mehr, jeweils eine Rust-API für alle Plattformen.

Im Web gibt es drei Ziele: `web-gpu` betreibt den vollständigen Renderer über WebAssembly und WebGPU; `web-dom` übersetzt Ansichten in echte DOM-Elemente für Browsersemantik, Barrierefreiheit und Suchmaschinen; `web-hybrid` mischt eine DOM-Seite mit WebGPU-Inseln.

macOS ist heute die vollständigste Plattform. Der iOS-Simulator, der Android-Emulator und der Browser führen die Demos aus, Linux und Windows holen auf. Siehe [Plattformunterstützung](/reference/platform-support) für die tatsächlichen Details.

## Probiere es aus {#try-it}

Installiere die CLI von crates.io und erstelle eine App:

```bash
cargo install viso-cli
viso new hello
cd hello && viso run
```

Öffne dann `src/app.vs`, ändere etwas und speichere.

Beginne mit der [Anleitung](/de/guide/what-is-viso), baue die [Todo-App aus dem Tutorial](/tutorials/todo) oder sieh dir die [Demos](/de/demos/) an.

## Wie es weitergeht {#whats-next}

- Linux und Windows auf das Niveau von macOS bringen und mehr Geräte unterstützen.
- Viele Verbesserungen, geleitet von eurem Feedback.

Issues, Ideen und Pull Requests sind auf [GitHub](https://github.com/visoui/viso) willkommen. Hallo, schön, dich kennenzulernen!
