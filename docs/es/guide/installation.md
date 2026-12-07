# Instalación {#installation}

Esta página te ayuda a instalar la herramienta de línea de comandos `viso` y el servidor de lenguaje `.vs`, y explica los requisitos de cada destino. Después podrás crear y ejecutar tu primera aplicación.

## Requisitos previos {#prerequisites}

- **Rust** 1.98 o posterior, instalado mediante [rustup](https://rustup.rs).
- **Un enlazador de C** para tu sistema: Xcode Command Line Tools en macOS, Visual Studio Build Tools en Windows y `cc` en Linux.
- **Un controlador de GPU**: Metal en macOS, Direct3D 12 en Windows y Vulkan en Linux.

Eso es todo lo que necesita el escritorio. Los destinos móviles y web requieren algo más; consulta [Requisitos de cada destino](#what-each-target-needs).

## Instalar la CLI {#install-the-cli}

Instala la CLI desde crates.io:

```bash
cargo install viso-cli
```

Esto coloca `viso` en `~/.cargo/bin`. Comprueba que funciona:

```bash
viso --version
viso doctor
```

`viso doctor` examina tu equipo —la cadena de herramientas de Rust, el enlazador, el backend de GPU, las herramientas web y el servidor de lenguaje— e indica qué falta y cómo conseguirlo.

::: tip Trabajar con una copia del repositorio
Para probar cambios aún no publicados o modificar Viso, instala la CLI desde un clon y dirige los nuevos proyectos a él con `--framework`:

```bash
git clone https://github.com/visoui/viso viso
cargo install --path viso/tools/cli
viso new my_app --framework path/to/viso
```
:::

## Instalar el servidor de lenguaje {#install-the-language-server}

Los editores obtienen de `viso-lsp` diagnósticos, autocompletado, información al pasar el puntero, cambio de nombre y formateo para archivos `.vs`. Instala la misma versión que la CLI:

```bash
cargo install viso-lsp
```

Desde una copia del repositorio, usa `cargo install --path viso/crates/lsp` en su lugar. `viso lsp --stdio` lo encuentra junto a `viso` o en tu `PATH`, y `viso doctor` avisa si falta o tiene otra versión. Para configurar VSCode o Zed, consulta [Configuración del editor](/guide/editor-setup).

## Actualizar {#update}

Actualiza la CLI y el servidor de lenguaje a la última versión publicada; después, desde el directorio de un proyecto, migra dicho proyecto a esa versión:

```bash
viso update            # cargo install the newest viso and viso-lsp
viso upgrade           # in a project: its viso crates to the CLI's version
```

`viso update --check` solo informa si hay una versión nueva. Un comando ejecutado en una terminal también lo indica automáticamente cada dos horas (`VISO_NO_UPDATE_CHECK=1` desactiva esta función). Una CLI instalada desde una copia del repositorio se actualiza desde esa copia. Consulta [`viso update`](/reference/cli#viso-update) y [`viso upgrade`](/reference/cli#viso-upgrade).

## Autocompletado del shell {#shell-completion}

`viso completion` genera un script de autocompletado para tu shell. Incluye comandos, opciones, destinos, claves de configuración, perfiles de simuladores y emuladores y escenarios de prueba.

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

Vuelve a generar el script después de actualizar `viso`.

## Requisitos de cada destino {#what-each-target-needs}

`viso doctor <target>` indica qué necesita todavía un destino. Con `--fix` realiza únicamente las pequeñas correcciones reversibles que puede hacer, como añadir un destino de Rust que falta mediante `rustup`:

```bash
viso doctor web-gpu --fix
viso doctor android
```

| Destino | Requisitos | Cómo obtenerlos |
|---|---|---|
| escritorio | Rust, un enlazador, un controlador de GPU | consulta [Requisitos previos](#prerequisites) |
| `headless` | nada adicional a los requisitos de escritorio | — |
| `ios` | macOS, Xcode con la licencia aceptada y un runtime de iOS Simulator | `viso ios use <runtime> --download` |
| `android` | Android SDK, NDK, emulador, una imagen del sistema y un JDK | `viso android use 36` descarga un conjunto probado |
| `web-gpu`, `web-dom`, `web-hybrid` | el destino Rust `wasm32-unknown-unknown`, `wasm-opt` para compilaciones optimizadas; la primera compilación web instala el `wasm-bindgen` fijado en `Cargo.lock` | `viso doctor web-gpu --fix`, `wasm-opt` de Binaryen |

::: info Dónde guarda Viso sus descargas
Los SDK y las herramientas que instala Viso (como `wasm-bindgen`, necesario para una compilación web) y los perfiles de simuladores y emuladores que creas se guardan en `~/.viso/`. Define `VISO_HOME` para cambiar su ubicación. Nada de ese directorio pertenece a un proyecto ni debe entrar en el control de versiones.
:::

Para conocer en detalle los entornos móviles, consulta [Móviles](/guide/mobile); para el navegador, [Web](/guide/web).

## Siguiente paso {#next}

[Crea tu primera aplicación →](/guide/first-app)
