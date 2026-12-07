---
title: "Demos"
description: "Echte Viso-Apps aus dem Repository: Chat, Rezepte, Spiele, Diagramme, Karten und Shader."
aside: false
outline: false
prev: false
next: false
---

# Demos

Jede Demo hier ist eine echte App aus dem [Viso-Repository](https://github.com/visoui/viso/tree/main/examples) – ein paar `.vs`-Dateien und etwas Rust. Öffne eine Demo, um ihre Funktionen zu sehen, den Quellcode zu lesen oder sie auf deinem Rechner auszuführen. Demos mit dem **Live**-Badge laufen über WebGPU auch direkt hier im Browser.

> Einige Demo-Beschriftungen und Beschreibungen sind noch auf Englisch.

<DemoGallery />

::: tip Jede Demo selbst ausführen
Klone das Repository und starte das Paket der Demo – der Befehl steht im jeweiligen Demo-Panel:

```bash
git clone https://github.com/visoui/viso
cd viso
cargo run --release -p viso-example-01-counter
```

Bearbeite während der Ausführung die `.vs`-Dateien, um [Hot Reload](/guide/hot-reload) in Aktion zu sehen.
:::
