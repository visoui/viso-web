---
title: "Hola, soy VISO"
description: "Presentamos Viso, un framework nativo de Rust y centrado en la GPU para crear aplicaciones hermosas en cualquier pantalla, y su primera versión preliminar pública."
date: 2026-11-16
author: El equipo de Viso
tag: Lanzamiento
prev: false
next: false
---

# Hola, soy VISO

<p style="color: var(--vp-c-text-3); margin-top: -8px">16 de noviembre de 2026 · El equipo de Viso</p>

Hoy presentamos **Viso**: un framework de aplicaciones nativo de Rust y centrado en la GPU para escritorio, móviles y web. Es una versión preliminar, con aspectos por pulir incluidos, y nos encantaría que la probaras, la pusieras a prueba y nos contaras qué opinas.

## ¿Por qué otro framework de UI? {#why-another-ui-framework}

Queríamos tres cosas a la vez, sin renunciar a ninguna:

1. **Rendimiento que se siente nativo**: un renderizador GPU retenido, datos planos en la ruta crítica y actualizaciones que solo afectan a lo que cambió.
2. **Límites de ingeniería claros**: un núcleo de UI que se mantiene centrado en la UI, con todo lo demás en paquetes opcionales.
3. **Un modelo mental muy pequeño**: un lenguaje declarativo, un punto de entrada y una CLI.

Toda la superficie pública comienza aquí:

```rust
use viso::prelude::*;

fn main() {
    viso::run::<App>();
}
```

## Un pequeño lenguaje {#one-small-language}

Las vistas, el estado y los estilos se escriben en el lenguaje declarativo propio de Viso, en archivos `.vs`:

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

El mismo lenguaje funciona integrado en Rust mediante `ui!` y `component!`, y las tres formas pasan por la misma comprobación de tipos y el mismo proceso de compilación. En desarrollo, las vistas se cargan dinámicamente para que guardar un archivo aplique [recarga en caliente](/guide/hot-reload) a la aplicación en ejecución sin perder su estado; en producción se compilan previamente a Rust, de modo que no se distribuye ningún intérprete con la aplicación.

## Qué incluye la versión preliminar {#whats-in-the-preview}

- **El framework**: layout, texto con composición real para escrituras complejas y emojis, imágenes, SVG, shaders personalizados, semántica de accesibilidad, i18n con plurales ICU y persistencia.
- **La CLI `viso`**: `new`, `run`, `check`, `fmt`, `test`, `snapshot`, `inspect`, `profile`, `build`, `package` y `export`, todos con un modo JSON para herramientas.
- **Soporte de editores**: un servidor de lenguaje y extensiones para VSCode y Zed.
- **Extras**: gráficos, editor de código, mapas y motor de juegos con perfil 2D/3D.
- **Plugins de plataforma**: redes, cámara, geolocalización, BLE, push, almacenamiento seguro, compartir, vistas web y más, cada uno con una API Rust para todas las plataformas.

En la web hay tres destinos: `web-gpu` ejecuta el renderizador completo con WebAssembly y WebGPU; `web-dom` convierte las vistas en elementos DOM reales para semántica del navegador, accesibilidad y buscadores; `web-hybrid` combina una página DOM con islas WebGPU.

macOS es hoy la plataforma más completa. El simulador de iOS, el emulador de Android y el navegador ejecutan las demos, y Linux y Windows van poniéndose al día. Consulta [Compatibilidad de plataformas](/reference/platform-support) para conocer los detalles reales.

## Pruébalo {#try-it}

Instala la CLI desde crates.io y crea una aplicación:

```bash
cargo install viso-cli
viso new hello
cd hello && viso run
```

Luego abre `src/app.vs`, cambia algo y guarda.

Empieza con la [guía](/es/guide/what-is-viso), construye la [aplicación de tareas del tutorial](/tutorials/todo) o explora las [demos](/es/demos/).

## Qué viene después {#whats-next}

- Reforzar Linux y Windows hasta el nivel de macOS y ampliar la cobertura de dispositivos.
- Muchos detalles por pulir, guiados por vuestros comentarios.

Las incidencias, ideas y pull requests son bienvenidas en [GitHub](https://github.com/visoui/viso). ¡Hola, encantados de conocerte!
