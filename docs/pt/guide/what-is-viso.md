# O que é Viso? {#what-is-viso}

Viso é um framework nativo de Rust, centrado na GPU, para criar aplicativos que rodam no desktop, em celulares, no navegador e em placas embarcadas a partir de uma única base de código. Esta página explica o que isso significa, para quem o Viso é feito e como é escrever um aplicativo Viso.

## Em um parágrafo {#in-one-paragraph}

Você descreve a UI de forma declarativa na **linguagem Viso** (arquivos `.vs` ou pequenos blocos `ui!` / `component!` inline em Rust) e escreve o restante do aplicativo em Rust comum. Durante o desenvolvimento, `viso run` mantém o aplicativo rodando e aplica **hot reload** a cada edição `.vs` sem perder o estado. Para produção, os mesmos fontes são compilados antecipadamente em Rust puro: sem interpretador, sem análise do código-fonte na inicialização, sem ganchos de desenvolvimento residuais. Por baixo, uma árvore de UI retida, invalidação precisa e um renderizador GPU com agrupamento mantêm baixo o custo de cada quadro.

## Uma amostra do Viso {#a-taste-of-viso}

Este é o aplicativo que `viso new` cria: uma view em `.vs` e três linhas de Rust para montá-la.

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

`state clicks = 0` é reativo: quando o handler do botão o altera, somente o texto vinculado a ele é medido e desenhado novamente. Não há `redraw()` para chamar nem árvore para comparar.

## Três formas de escrever uma view {#three-ways-to-write-a-view}

A linguagem Viso possui três pontos de entrada. Não são três linguagens: todas passam pelo mesmo compilador, pela mesma verificação de tipos e pelo mesmo runtime.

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

Use arquivos `.vs` para páginas, temas e elementos grandes: eles oferecem o ciclo de edição mais rápido. Use `ui!` para pequenos fragmentos, testes e exemplos, e `component!` para pequenos componentes próximos ao código Rust que os utiliza. Consulte [Componentes](/guide/components) e [Integração com Rust](/guide/rust-integration).

## As ideias por trás do Viso {#the-ideas-behind-it}

**Declarativo por fora, retido por dentro.** Você escreve o que a UI é; Viso constrói uma árvore retida uma vez e atualiza exatamente os nós afetados pelo estado. Uma cor alterada é redesenhada; um texto alterado é medido novamente; uma rolagem apenas move uma transformação. Uma alteração local não reconstrói a árvore inteira.

**Tipado por padrão.** Propriedades, eventos e estado são tipados e verificados antes de qualquer execução. `viso check` detecta em milissegundos uma propriedade escrita incorretamente, uma tradução ausente ou um botão inacessível, com um código de diagnóstico estável e uma sugestão de correção.

**Dinâmico no desenvolvimento, AOT na produção.** Um build de desenvolvimento carrega um pequeno runtime que aceita patches tipados de `viso run`. Um build de produção não carrega nada disso: views e comportamentos são compilados para Rust, e o mecanismo de hot reload não é apenas desativado, mas ausente.

**GPU em primeiro lugar.** Cada alvo desenha por um backend escolhido no momento da compilação: Metal nas plataformas Apple, Direct3D 12 no Windows, Vulkan no Linux e Android, WebGPU no navegador, com agrupamento automático com o qual você não precisa se preocupar.

**Uma ferramenta.** O comando `viso` cria, verifica, formata, executa, testa, inspeciona, analisa o desempenho, empacota e exporta seu aplicativo para cada alvo. Ele também fala JSON, permitindo que tarefas de CI, editores e agentes de IA o controlem sem analisar textos em inglês.

## Onde roda {#where-it-runs}

| Alvo | Como executar |
|---|---|
| macOS, Windows, Linux | `viso run` |
| iOS (simulador) | `viso run ios` |
| Android (emulador) | `viso run android` |
| Navegador, renderizador Viso sobre WebGPU | `viso run web-gpu` |
| Navegador, saída DOM | `viso run web-dom` |
| Navegador, DOM com ilhas GPU | `viso run web-hybrid` |
| Placas Linux embarcadas | `viso run <board>` |

Os detalhes por plataforma estão em [Suporte a plataformas](/reference/platform-support).

## Para quem é {#who-it-is-for}

- **Desenvolvedores Rust** que querem uma UI nativa e rápida sem sair do Rust nem criar uma ponte para outro runtime de linguagem.
- **Equipes de aplicativos** que distribuem o mesmo produto para desktop, dispositivos móveis e web e querem uma base de código, uma suíte de testes e um processo de empacotamento únicos.
- **Criadores de ferramentas e jogos** que precisam de desenho GPU personalizado, shaders e um loop de jogo determinístico de passo fixo ao lado de uma UI comum; consulte [Jogos](/guide/game).
- **Desenvolvedores de sistemas embarcados** que criam painéis e quiosques, onde tamanho do binário, orçamento de memória e rasterização por software como fallback são importantes.

## Como se compara {#how-it-compares}

Se você já usou um toolkit de UI declarativa, muita coisa será familiar: componentes, estado, valores computados e layouts de linhas, colunas e pilhas. O que muda está principalmente por baixo:

- A view é **compilada**, não interpretada em tempo de execução. O compilador sabe de qual estado cada propriedade depende, de modo que as atualizações são direcionadas, sem DOM virtual nem rastreamento de dependências em tempo de execução.
- **O hot reload é transacional.** Uma edição é compilada e validada na sua máquina antes de chegar ao aplicativo. Se não compilar, nunca chega, e o aplicativo continua executando sua última versão válida.
- **Rust puro é uma opção de primeira classe.** Você pode montar toda a UI com builders Rust, usar a linguagem Viso para tudo ou misturar as duas abordagens.
- **Acessibilidade e localização fazem parte do sistema de tipos**, não são um complemento posterior: papéis, rótulos e textos traduzidos são verificados como qualquer outra propriedade.

Para medições e uma tabela de recursos comparativa com Makepad, Rune, NSH e GPUI, consulte [Comparação](/guide/comparison).

## Próximos passos {#next-steps}

- [Instalar a CLI](/pt/guide/installation)
- [Criar seu primeiro aplicativo](/guide/first-app)
- [Aprender como o hot reload funciona](/guide/hot-reload)
