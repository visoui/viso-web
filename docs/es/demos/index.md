---
title: "Demos"
description: "Aplicaciones reales de Viso del repositorio: chat, recetas, juegos, gráficos, mapas y shaders."
aside: false
outline: false
prev: false
next: false
---

# Demos

Cada demo es una aplicación real del [repositorio de Viso](https://github.com/visoui/viso/tree/main/examples): unos pocos archivos `.vs` y algo de Rust. Abre una para ver qué muestra, leer su código fuente o ejecutarla en tu equipo. Las demos con la etiqueta **Live** también se ejecutan aquí en el navegador mediante WebGPU.

> Algunas etiquetas y descripciones de las demos siguen en inglés.

<DemoGallery />

::: tip Ejecuta cualquier demo por tu cuenta
Clona el repositorio y ejecuta el paquete de la demo; el comando está en el panel de cada demo:

```bash
git clone https://github.com/visoui/viso
cd viso
cargo run --release -p viso-example-01-counter
```

Edita sus archivos `.vs` mientras se ejecuta para ver la [recarga en caliente](/guide/hot-reload) en acción.
:::
