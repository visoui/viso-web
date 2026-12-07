---
title: "Olá, eu sou VISO"
description: "Apresentamos o Viso, um framework nativo de Rust centrado na GPU para criar aplicativos bonitos em qualquer tela, e sua primeira prévia pública."
date: 2026-11-16
author: A equipe Viso
tag: Lançamento
prev: false
next: false
---

# Olá, eu sou VISO

<p style="color: var(--vp-c-text-3); margin-top: -8px">16 de novembro de 2026 · A equipe Viso</p>

Hoje estamos abrindo o **Viso**: um framework de aplicativos nativo de Rust, centrado na GPU, para desktop, dispositivos móveis e web. Esta é uma prévia, com imperfeições incluídas, e gostaríamos muito que você a experimentasse, testasse seus limites e nos contasse o que achou.

## Por que mais um framework de UI? {#why-another-ui-framework}

Queríamos três coisas ao mesmo tempo, sem abrir mão de nenhuma:

1. **Desempenho em tempo de execução com sensação nativa**: um renderizador GPU retido, dados planos no caminho crítico e atualizações que afetam apenas o que mudou.
2. **Limites claros de engenharia**: um núcleo de UI que permanece focado na UI, com o restante em pacotes opcionais.
3. **Um modelo mental muito pequeno**: uma linguagem declarativa, um ponto de entrada e uma CLI.

Toda a superfície pública começa aqui:

```rust
use viso::prelude::*;

fn main() {
    viso::run::<App>();
}
```

## Uma pequena linguagem {#one-small-language}

Views, estado e estilos são escritos na linguagem declarativa do próprio Viso, em arquivos `.vs`:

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

A mesma linguagem funciona inline em Rust por meio de `ui!` e `component!`, e as três formas passam pela mesma verificação de tipos e pelo mesmo pipeline de compilação. No desenvolvimento, as views são carregadas dinamicamente para que salvar um arquivo aplique [hot reload](/guide/hot-reload) ao aplicativo em execução mantendo seu estado; nos builds de produção, elas são compiladas antecipadamente para Rust, sem distribuir um interpretador com o aplicativo.

## O que está na prévia {#whats-in-the-preview}

- **O framework**: layout, texto com composição real para escritas complexas e emojis, imagens, SVG, shaders personalizados, semântica de acessibilidade, i18n com plurais ICU e persistência.
- **A CLI `viso`**: `new`, `run`, `check`, `fmt`, `test`, `snapshot`, `inspect`, `profile`, `build`, `package` e `export`, todos com modo JSON para ferramentas.
- **Suporte a editores**: um servidor de linguagem e extensões para VSCode e Zed.
- **Extras**: gráficos, editor de código, mapas e uma engine de jogos com perfil 2D/3D.
- **Plugins de plataforma**: rede, câmera, geolocalização, BLE, push, armazenamento seguro, compartilhamento, webviews e outros, cada um com uma API Rust para todas as plataformas.

Na web há três alvos: `web-gpu` executa o renderizador completo via WebAssembly e WebGPU; `web-dom` transforma views em elementos DOM reais para semântica do navegador, acessibilidade e mecanismos de busca; `web-hybrid` combina uma página DOM com ilhas WebGPU.

O macOS é a plataforma mais completa hoje. O iOS Simulator, o emulador Android e o navegador executam as demos, enquanto Linux e Windows avançam. Consulte [Suporte a plataformas](/reference/platform-support) para ver os detalhes reais.

## Experimente {#try-it}

Instale a CLI do crates.io e crie um aplicativo:

```bash
cargo install viso-cli
viso new hello
cd hello && viso run
```

Depois abra `src/app.vs`, altere algo e salve.

Comece pelo [guia](/pt/guide/what-is-viso), construa o [aplicativo de tarefas do tutorial](/tutorials/todo) ou explore as [demos](/pt/demos/).

## O que vem a seguir {#whats-next}

- Aprimorar Linux e Windows até o nível do macOS e ampliar a cobertura de dispositivos.
- Muito refinamento, guiado pelo seu feedback.

Issues, ideias e pull requests são bem-vindas no [GitHub](https://github.com/visoui/viso). Olá, é um prazer conhecer você!
