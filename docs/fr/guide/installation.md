# Installation {#installation}

Cette page vous guide dans l’installation de l’outil en ligne de commande `viso` et du serveur de langage `.vs` sur votre machine, et explique les prérequis de chaque cible. Vous pourrez ensuite créer et exécuter votre première application.

## Prérequis {#prerequisites}

- **Rust** 1.98 ou ultérieur, installé avec [rustup](https://rustup.rs).
- **Un éditeur de liens C** adapté à votre système : Xcode Command Line Tools sous macOS, Visual Studio Build Tools sous Windows et `cc` sous Linux.
- **Un pilote GPU** : Metal sous macOS, Direct3D 12 sous Windows et Vulkan sous Linux.

Cela suffit pour le bureau. Les cibles mobile et web nécessitent quelques éléments supplémentaires ; consultez [Prérequis de chaque cible](#what-each-target-needs).

## Installer la CLI {#install-the-cli}

Installez la CLI depuis crates.io :

```bash
cargo install viso-cli
```

Cela place `viso` dans `~/.cargo/bin`. Vérifiez son fonctionnement :

```bash
viso --version
viso doctor
```

`viso doctor` examine votre machine — chaîne d’outils Rust, éditeur de liens, backend GPU, outils web et serveur de langage — puis indique les éléments manquants et comment les obtenir.

::: tip Travailler depuis une copie du dépôt
Pour tester des changements non publiés ou contribuer à Viso, installez la CLI depuis un clone du dépôt et faites pointer les nouveaux projets vers celui-ci avec `--framework` :

```bash
git clone https://github.com/visoui/viso viso
cargo install --path viso/tools/cli
viso new my_app --framework path/to/viso
```
:::

## Installer le serveur de langage {#install-the-language-server}

Les éditeurs obtiennent de `viso-lsp` les diagnostics, la complétion, les informations au survol, le renommage et le formatage des fichiers `.vs`. Installez la même version que la CLI :

```bash
cargo install viso-lsp
```

Depuis une copie du dépôt, utilisez plutôt `cargo install --path viso/crates/lsp`. `viso lsp --stdio` le trouve à côté de `viso` ou dans votre `PATH`, et `viso doctor` vous avertit s’il manque ou si sa version diffère. Pour configurer VSCode ou Zed, consultez [Configuration de l’éditeur](/guide/editor-setup).

## Mettre à jour {#update}

Mettez la CLI et le serveur de langage à jour vers la dernière version publiée, puis migrez un projet vers cette version depuis son répertoire :

```bash
viso update            # cargo install the newest viso and viso-lsp
viso upgrade           # in a project: its viso crates to the CLI's version
```

`viso update --check` indique seulement si une nouvelle version est disponible. Une commande lancée dans un terminal le signale également toutes les deux heures (`VISO_NO_UPDATE_CHECK=1` désactive cette fonction). Une CLI installée depuis une copie du dépôt se met à jour depuis celle-ci. Consultez [`viso update`](/reference/cli#viso-update) et [`viso upgrade`](/reference/cli#viso-upgrade).

## Complétion du shell {#shell-completion}

`viso completion` génère un script de complétion pour votre shell. Il couvre les commandes, les options, les cibles, les clés de configuration, les profils de simulateurs et d’émulateurs ainsi que les scénarios de test.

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

Régénérez le script après chaque mise à niveau de `viso`.

## Prérequis de chaque cible {#what-each-target-needs}

`viso doctor <target>` vous indique ce qui manque encore pour une cible. Avec `--fix`, il n’effectue que les petites corrections réversibles possibles, par exemple ajouter une cible Rust manquante avec `rustup` :

```bash
viso doctor web-gpu --fix
viso doctor android
```

| Cible | Prérequis | Comment les obtenir |
|---|---|---|
| bureau | Rust, un éditeur de liens, un pilote GPU | voir [Prérequis](#prerequisites) |
| `headless` | rien de plus que pour le bureau | — |
| `ios` | macOS, Xcode avec sa licence acceptée, un environnement d’exécution iOS Simulator | `viso ios use <runtime> --download` |
| `android` | Android SDK, NDK, émulateur, image système et JDK | `viso android use 36` télécharge un ensemble testé |
| `web-gpu`, `web-dom`, `web-hybrid` | la cible Rust `wasm32-unknown-unknown`, `wasm-opt` pour les builds optimisés ; le premier build web installe le `wasm-bindgen` fixé dans `Cargo.lock` | `viso doctor web-gpu --fix`, `wasm-opt` de Binaryen |

::: info Où Viso conserve ses téléchargements
Les SDK et outils installés par Viso (comme `wasm-bindgen` requis pour un build web) ainsi que les profils de simulateurs et d’émulateurs que vous créez résident dans `~/.viso/`. Définissez `VISO_HOME` pour déplacer ce répertoire. Rien de ce dossier ne doit figurer dans un projet ni dans le contrôle de version.
:::

Pour les environnements mobiles en détail, consultez [Mobile](/guide/mobile) ; pour le navigateur, [Web](/guide/web).

## Étape suivante {#next}

[Créez votre première application →](/guide/first-app)
