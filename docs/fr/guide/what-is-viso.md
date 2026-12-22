# Qu’est-ce que Viso ? {#what-is-viso}

Viso est un framework natif Rust, axé sur le GPU, pour créer des applications qui fonctionnent sur ordinateur, téléphone, navigateur et cartes embarquées à partir d’une seule base de code. Cette page explique ce que cela signifie, à qui s’adresse Viso et à quoi ressemble l’écriture d’une application Viso.

## En un paragraphe {#in-one-paragraph}

Vous décrivez votre interface de manière déclarative dans le **langage Viso** (fichiers `.vs` ou petits blocs `ui!` / `component!` intégrés à Rust), et écrivez le reste de votre application en Rust ordinaire. Pendant le développement, `viso run` maintient l’application en cours et applique le **rechargement à chaud** à chaque modification `.vs` sans perdre son état. Pour la production, les mêmes sources sont compilées à l’avance en Rust pur : aucun interpréteur, aucune analyse du code source au démarrage, aucun mécanisme de développement résiduel. En interne, un arbre UI retenu, une invalidation précise et un moteur de rendu GPU par lots limitent le coût de chaque image.

## Un aperçu de Viso {#a-taste-of-viso}

Voici l’application créée par `viso new` : une vue en `.vs` et trois lignes de Rust pour la monter.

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

`state clicks = 0` est réactif : lorsque le gestionnaire du bouton le modifie, seul le texte lié est remesuré et redessiné. Aucun `redraw()` à appeler, aucun arbre à comparer.

## Trois façons d’écrire une vue {#three-ways-to-write-a-view}

Le langage Viso dispose de trois points d’entrée. Ce ne sont pas trois langages : tous passent par le même compilateur, les mêmes vérifications de types et le même environnement d’exécution.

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

Utilisez les fichiers `.vs` pour les pages, les thèmes et tout élément important : ils offrent le cycle d’édition le plus rapide. Utilisez `ui!` pour les petits fragments, tests et exemples, et `component!` pour les petits composants proches du code Rust. Voir [Composants](/guide/components) et [Intégration Rust](/guide/rust-integration).

## Les idées sous-jacentes {#the-ideas-behind-it}

**Déclaratif à l’extérieur, retenu à l’intérieur.** Vous décrivez ce qu’est l’interface ; Viso construit une fois un arbre retenu et met à jour exactement les nœuds affectés par votre état. Un changement de couleur redessine ; un changement de texte remesure ; un défilement ne modifie qu’une transformation. Un changement local ne reconstruit jamais l’arbre entier.

**Typé par défaut.** Propriétés, événements et état sont typés et vérifiés avant toute exécution. `viso check` détecte en quelques millisecondes une propriété mal orthographiée, une traduction manquante ou un bouton inaccessible, avec un code de diagnostic stable et une correction suggérée.

**Dynamique en développement, AOT en production.** Un build de développement contient un petit runtime qui accepte les correctifs typés de `viso run`. Un build de production n’en contient rien : les vues et leur comportement sont compilés en Rust, et le mécanisme de rechargement à chaud n’est pas seulement désactivé, il est absent.

**GPU en priorité.** Chaque cible dessine via un backend choisi à la compilation : Metal sur les plateformes Apple, Direct3D 12 sous Windows, Vulkan sous Linux et Android, WebGPU dans le navigateur, avec un regroupement automatique des opérations dont vous n’avez pas à vous soucier.

**Un outil.** La commande `viso` crée, vérifie, formate, exécute, teste, inspecte, profile, empaquette et exporte votre application pour chaque cible. Elle parle aussi JSON afin que les tâches CI, éditeurs et agents IA puissent la piloter sans analyser du texte anglais.

## Où il s’exécute {#where-it-runs}

| Cible | Comment l’exécuter |
|---|---|
| macOS, Windows, Linux | `viso run` |
| iOS (simulateur) | `viso run ios` |
| Android (émulateur) | `viso run android` |
| Navigateur, rendu Viso sur WebGPU | `viso run web-gpu` |
| Navigateur, sortie DOM | `viso run web-dom` |
| Navigateur, DOM avec îlots GPU | `viso run web-hybrid` |
| Cartes Linux embarquées | `viso run <board>` |

Les détails par plateforme figurent dans [Plateformes prises en charge](/reference/platform-support).

## À qui s’adresse Viso ? {#who-it-is-for}

- **Développeurs Rust** qui souhaitent une UI native et rapide sans quitter Rust ni faire le pont vers un autre runtime de langage.
- **Équipes applicatives** qui distribuent le même produit sur ordinateur, mobile et web, et souhaitent une base de code, une suite de tests et une stratégie de packaging uniques.
- **Créateurs d’outils et de jeux** qui ont besoin de dessin GPU personnalisé, de shaders et d’une boucle de jeu déterministe à pas fixe à côté d’une UI ordinaire ; voir [Jeux](/guide/game).
- **Développeurs embarqués** qui construisent des panneaux et des bornes, où la taille du binaire, les budgets mémoire et une solution de rasterisation logicielle de secours comptent.

## Comparaison {#how-it-compares}

Si vous avez déjà utilisé une boîte à outils UI déclarative, beaucoup de concepts vous seront familiers : composants, état, valeurs calculées, disposition en lignes, colonnes et piles. Les différences se trouvent surtout sous la surface :

- La vue est **compilée**, non interprétée à l’exécution. Le compilateur sait de quel état dépend chaque propriété : les mises à jour sont ciblées, sans DOM virtuel ni suivi de dépendances à l’exécution.
- **Le rechargement à chaud est transactionnel.** Une modification est compilée et validée sur votre machine avant d’atteindre l’application ; si elle ne compile pas, elle n’y arrive jamais, et l’application continue d’exécuter sa dernière version valide.
- **Rust pur est un choix de premier plan.** Vous pouvez construire toute l’UI avec des builders Rust, tout écrire en langage Viso ou mélanger les deux.
- **L’accessibilité et la localisation font partie du système de types**, et ne sont pas des ajouts tardifs : rôles, libellés et textes traduits sont vérifiés comme toute autre propriété.

Pour les mesures et un tableau comparatif de fonctionnalités face à Makepad, Rune, NSH et GPUI, voir [Comparaison](/guide/comparison).

## Étapes suivantes {#next-steps}

- [Installer la CLI](/fr/guide/installation)
- [Créer votre première application](/guide/first-app)
- [Comprendre le rechargement à chaud](/guide/hot-reload)
