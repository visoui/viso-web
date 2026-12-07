# Installation {#installation}

Auf dieser Seite installierst du das Kommandozeilenwerkzeug `viso` und den `.vs`-Sprachserver auf deinem Rechner und erfährst, welche Voraussetzungen die einzelnen Ziele haben. Anschließend kannst du deine erste Anwendung erstellen und starten.

## Voraussetzungen {#prerequisites}

- **Rust** 1.98 oder neuer, installiert mit [rustup](https://rustup.rs).
- **Ein C-Linker** für dein System: Xcode Command Line Tools unter macOS, Visual Studio Build Tools unter Windows und `cc` unter Linux.
- **Ein GPU-Treiber**: Metal unter macOS, Direct3D 12 unter Windows und Vulkan unter Linux.

Mehr benötigt der Desktop nicht. Mobil- und Web-Ziele benötigen zusätzliche Komponenten; siehe [Voraussetzungen je Ziel](#what-each-target-needs).

## CLI installieren {#install-the-cli}

Installiere die CLI von crates.io:

```bash
cargo install viso-cli
```

Dadurch wird `viso` in `~/.cargo/bin` installiert. Prüfe, ob es funktioniert:

```bash
viso --version
viso doctor
```

`viso doctor` untersucht deinen Rechner – die Rust-Toolchain, den Linker, das GPU-Backend, die Web-Werkzeuge und den Sprachserver – und zeigt an, was fehlt und wie du es bekommst.

::: tip Mit einer lokalen Kopie des Repositorys arbeiten
Um unveröffentlichte Änderungen auszuprobieren oder Viso selbst zu bearbeiten, installiere die CLI aus einem Klon des Repositorys und verweise neue Projekte mit `--framework` darauf:

```bash
git clone https://github.com/visoui/viso viso
cargo install --path viso/tools/cli
viso new my_app --framework path/to/viso
```
:::

## Sprachserver installieren {#install-the-language-server}

Editoren erhalten von `viso-lsp` Diagnosen, Vervollständigung, Informationen beim Darüberfahren, Umbenennung und Formatierung für `.vs`-Dateien. Installiere dieselbe Version wie die CLI:

```bash
cargo install viso-lsp
```

Aus einer lokalen Kopie des Repositorys verwendest du stattdessen `cargo install --path viso/crates/lsp`. `viso lsp --stdio` findet den Server neben `viso` oder in deinem `PATH`; `viso doctor` warnt, wenn er fehlt oder eine andere Version hat. Zur Einrichtung von VSCode oder Zed siehe [Editor einrichten](/guide/editor-setup).

## Aktualisieren {#update}

Aktualisiere die CLI und den Sprachserver auf die neueste veröffentlichte Version und migriere anschließend ein Projekt aus seinem Projektverzeichnis auf diese Version:

```bash
viso update            # cargo install the newest viso and viso-lsp
viso upgrade           # in a project: its viso crates to the CLI's version
```

`viso update --check` meldet nur, ob eine neue Version verfügbar ist. Ein im Terminal ausgeführter Befehl meldet dies auch selbstständig alle zwei Stunden (`VISO_NO_UPDATE_CHECK=1` schaltet das ab). Eine aus einer lokalen Repository-Kopie installierte CLI wird stattdessen aus dieser Kopie aktualisiert. Siehe [`viso update`](/reference/cli#viso-update) und [`viso upgrade`](/reference/cli#viso-upgrade).

## Shell-Vervollständigung {#shell-completion}

`viso completion` erstellt ein Vervollständigungsskript für deine Shell. Die Vervollständigung umfasst Befehle, Optionen, Ziele, Konfigurationsschlüssel, Simulator- und Emulatorprofile sowie Testszenarien.

::: code-group

```bash [zsh]
viso completion zsh > ~/.zfunc/_viso    # with ~/.zfunc on your fpath
```

```bash [bash]
viso completion bash > ~/.local/share/bash-completion/completions/viso
```

```bash [fish]
viso completion fish > ~/.config/fish/completions/viso.fish
```

```powershell [PowerShell]
viso completion powershell >> $PROFILE
```

:::

Erzeuge das Skript nach einer Aktualisierung von `viso` erneut.

## Voraussetzungen je Ziel {#what-each-target-needs}

`viso doctor <target>` meldet, was einem Ziel noch fehlt. Mit `--fix` nimmt es ausschließlich kleine, reversible Korrekturen vor, soweit möglich, etwa das Hinzufügen eines fehlenden Rust-Ziels mit `rustup`:

```bash
viso doctor web-gpu --fix
viso doctor android
```

| Ziel | Voraussetzungen | So erhältst du sie |
|---|---|---|
| Desktop | Rust, ein Linker, ein GPU-Treiber | siehe [Voraussetzungen](#prerequisites) |
| `headless` | nichts über die Desktop-Voraussetzungen hinaus | — |
| `ios` | macOS, Xcode mit akzeptierter Lizenz, eine iOS-Simulator-Laufzeit | `viso ios use <runtime> --download` |
| `android` | Android SDK, NDK, Emulator, ein Systemabbild und ein JDK | `viso android use 36` lädt ein getestetes Paket herunter |
| `web-gpu`, `web-dom`, `web-hybrid` | Rust-Ziel `wasm32-unknown-unknown`, `wasm-opt` für optimierte Builds; der erste Web-Build installiert das in `Cargo.lock` festgelegte `wasm-bindgen` | `viso doctor web-gpu --fix`, `wasm-opt` von Binaryen |

::: info Wo Viso Downloads speichert
Von Viso installierte SDKs und Werkzeuge (z. B. das für Web-Builds benötigte `wasm-bindgen`) sowie selbst erstellte Simulator- und Emulatorprofile liegen in `~/.viso/`. Mit `VISO_HOME` änderst du den Speicherort. Nichts daraus gehört in ein Projekt oder in die Versionsverwaltung.
:::

Details zu den mobilen Umgebungen findest du unter [Mobil](/guide/mobile), zum Browser unter [Web](/guide/web).

## Weiter {#next}

[Erstelle deine erste Anwendung →](/guide/first-app)
