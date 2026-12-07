---
title: "Démos"
description: "De vraies applications Viso du dépôt : messagerie, recettes, jeux, graphiques, cartes et shaders."
aside: false
outline: false
prev: false
next: false
---

# Démos

Chaque démo est une vraie application du [dépôt Viso](https://github.com/visoui/viso/tree/main/examples) : quelques fichiers `.vs` et un peu de Rust. Ouvrez-en une pour découvrir ses fonctionnalités, lire son code source ou l’exécuter sur votre machine. Les démos portant le badge **Live** s’exécutent aussi directement dans le navigateur via WebGPU.

> Certains libellés et descriptions de démos restent en anglais.

<DemoGallery />

::: tip Exécuter une démo vous-même
Clonez le dépôt et exécutez le paquet de la démo ; la commande figure dans le panneau de chaque démo :

```bash
git clone https://github.com/visoui/viso
cd viso
cargo run --release -p viso-example-01-counter
```

Modifiez ses fichiers `.vs` pendant l’exécution pour voir le [rechargement à chaud](/guide/hot-reload) en action.
:::
