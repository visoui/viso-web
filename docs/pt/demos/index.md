---
title: "Demos"
description: "Aplicativos reais do repositório Viso: chat, receitas, jogos, gráficos, mapas e shaders."
aside: false
outline: false
prev: false
next: false
---

# Demos

Cada demo é um aplicativo real do [repositório Viso](https://github.com/visoui/viso/tree/main/examples): alguns arquivos `.vs` e um pouco de Rust. Abra uma para ver o que ela mostra, ler seu código-fonte ou executá-la na sua máquina. As demos com o selo **Live** também rodam aqui no navegador via WebGPU.

> Alguns rótulos e descrições das demos ainda estão em inglês.

<DemoGallery />

::: tip Execute qualquer demo por conta própria
Clone o repositório e execute o pacote da demo; o comando está no painel de cada demo:

```bash
git clone https://github.com/visoui/viso
cd viso
cargo run --release -p viso-example-01-counter
```

Edite seus arquivos `.vs` enquanto ela roda para ver o [hot reload](/guide/hot-reload) em ação.
:::
