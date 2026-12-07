---
title: "Bonjour, je suis VISO"
description: "Découvrez Viso, un framework natif Rust axé sur le GPU pour créer de belles applications sur tous les écrans, et sa première préversion publique."
date: 2026-11-16
author: L’équipe Viso
tag: Publication
prev: false
next: false
---

# Bonjour, je suis VISO

<p style="color: var(--vp-c-text-3); margin-top: -8px">16 novembre 2026 · L’équipe Viso</p>

Aujourd’hui, nous ouvrons **Viso** : un framework applicatif natif Rust, axé sur le GPU, pour ordinateur, mobile et web. Il s’agit d’une préversion, avec ses imperfections, et nous aimerions que vous l’essayiez, le poussiez dans ses retranchements et nous disiez ce que vous en pensez.

## Pourquoi un autre framework UI ? {#why-another-ui-framework}

Nous voulions trois choses à la fois, sans sacrifier aucune d’entre elles :

1. **Des performances qui semblent natives** : un moteur GPU retenu, des données plates sur le chemin critique et des mises à jour qui ne touchent que ce qui a changé.
2. **Des frontières d’ingénierie claires** : un cœur UI qui reste consacré à l’UI, le reste étant proposé en paquets facultatifs.
3. **Un modèle mental très simple** : un langage déclaratif, un point d’entrée et une CLI.

Toute la surface publique commence ici :

```rust
use viso::prelude::*;

fn main() {
    viso::run::<App>();
}
```

## Un petit langage {#one-small-language}

Les vues, l’état et les styles sont écrits dans le langage déclaratif propre à Viso, dans des fichiers `.vs` :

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

Le même langage fonctionne directement en Rust grâce à `ui!` et `component!`. Les trois formes passent par la même vérification de types et la même chaîne de compilation. En développement, les vues sont chargées dynamiquement : enregistrer un fichier [recharge à chaud](/guide/hot-reload) l’application en cours sans perdre son état. En production, elles sont compilées à l’avance en Rust, sans interpréteur livré avec votre application.

## Le contenu de la préversion {#whats-in-the-preview}

- **Le framework** : layout, texte avec composition réelle pour les écritures complexes et emoji, images, SVG, shaders personnalisés, sémantique d’accessibilité, i18n avec pluriels ICU, persistance.
- **La CLI `viso`** : `new`, `run`, `check`, `fmt`, `test`, `snapshot`, `inspect`, `profile`, `build`, `package` et `export`, tous avec un mode JSON pour les outils.
- **Prise en charge des éditeurs** : un serveur de langage et des extensions VSCode et Zed.
- **Extras** : graphiques, éditeur de code, cartes et moteur de jeu avec profil 2D/3D.
- **Plugins de plateforme** : réseau, caméra, géolocalisation, BLE, push, stockage sécurisé, partage, vues web et plus encore, chacun avec une API Rust pour toutes les plateformes.

Sur le web, trois cibles existent : `web-gpu` exécute le moteur complet via WebAssembly et WebGPU ; `web-dom` transforme vos vues en véritables éléments DOM pour la sémantique du navigateur, l’accessibilité et les moteurs de recherche ; `web-hybrid` mêle une page DOM à des îlots WebGPU.

macOS est aujourd’hui la plateforme la plus complète. Le simulateur iOS, l’émulateur Android et le navigateur exécutent les démos, et Linux et Windows rattrapent leur retard. Consultez [Plateformes prises en charge](/reference/platform-support) pour des détails transparents.

## Essayez-le {#try-it}

Installez la CLI depuis crates.io et créez une application :

```bash
cargo install viso-cli
viso new hello
cd hello && viso run
```

Ouvrez ensuite `src/app.vs`, modifiez quelque chose et enregistrez.

Commencez par le [guide](/fr/guide/what-is-viso), construisez l’[application de tâches du tutoriel](/tutorials/todo) ou parcourez les [démos](/fr/demos/).

## La suite {#whats-next}

- Renforcer Linux et Windows jusqu’au niveau de macOS et couvrir davantage d’appareils.
- Beaucoup de finitions, guidées par vos retours.

Issues, idées et pull requests sont bienvenues sur [GitHub](https://github.com/visoui/viso). Bonjour, ravis de vous rencontrer !
