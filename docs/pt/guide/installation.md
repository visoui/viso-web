# Instalação {#installation}

Esta página mostra como instalar a ferramenta de linha de comando `viso` e o servidor de linguagem `.vs` na sua máquina e explica o que cada alvo exige. Em seguida, você poderá criar e executar seu primeiro aplicativo.

## Pré-requisitos {#prerequisites}

- **Rust** 1.98 ou mais recente, instalado com [rustup](https://rustup.rs).
- **Um linker C** para o seu sistema: Xcode Command Line Tools no macOS, Visual Studio Build Tools no Windows e `cc` no Linux.
- **Um driver de GPU**: Metal no macOS, Direct3D 12 no Windows e Vulkan no Linux.

Isso é tudo o que o desktop exige. Os alvos móveis e web precisam de um pouco mais; consulte [Requisitos de cada alvo](#what-each-target-needs).

## Instalar a CLI {#install-the-cli}

Instale a CLI a partir do crates.io:

```bash
cargo install viso-cli
```

Isso coloca `viso` em `~/.cargo/bin`. Verifique se funciona:

```bash
viso --version
viso doctor
```

`viso doctor` examina sua máquina — a cadeia de ferramentas Rust, o linker, o backend de GPU, as ferramentas web e o servidor de linguagem — e informa o que está faltando e como obter.

::: tip Trabalhar com uma cópia do repositório
Para experimentar alterações ainda não publicadas ou modificar o próprio Viso, instale a CLI de um clone do repositório e aponte os novos projetos para ele com `--framework`:

```bash
git clone https://github.com/visoui/viso viso
cargo install --path viso/tools/cli
viso new my_app --framework path/to/viso
```
:::

## Instalar o servidor de linguagem {#install-the-language-server}

Os editores obtêm diagnósticos, autocompletar, informações ao passar o mouse, renomeação e formatação de arquivos `.vs` por meio de `viso-lsp`. Instale a mesma versão da CLI:

```bash
cargo install viso-lsp
```

A partir de uma cópia do repositório, use `cargo install --path viso/crates/lsp` em vez disso. `viso lsp --stdio` o encontra ao lado de `viso` ou no seu `PATH`, e `viso doctor` avisa se ele estiver ausente ou em outra versão. Para configurar VSCode ou Zed, consulte [Configuração do editor](/guide/editor-setup).

## Atualizar {#update}

Atualize a CLI e o servidor de linguagem para a versão mais recente publicada; depois, migre um projeto para ela a partir do diretório do projeto:

```bash
viso update            # cargo install the newest viso and viso-lsp
viso upgrade           # in a project: its viso crates to the CLI's version
```

`viso update --check` apenas informa se há uma nova versão. Um comando executado no terminal também faz isso automaticamente a cada duas horas (`VISO_NO_UPDATE_CHECK=1` desativa esse comportamento). Uma CLI instalada de uma cópia do repositório é atualizada a partir dela. Consulte [`viso update`](/reference/cli#viso-update) e [`viso upgrade`](/reference/cli#viso-upgrade).

## Autocompletar do shell {#shell-completion}

`viso completion` gera um script de autocompletar para seu shell. Ele abrange comandos, opções, alvos, chaves de configuração, perfis de simuladores e emuladores e cenários de teste.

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

Gere o script novamente depois de atualizar `viso`.

## Requisitos de cada alvo {#what-each-target-needs}

`viso doctor <target>` informa o que ainda falta para um alvo. Com `--fix`, ele faz apenas pequenas correções reversíveis que consegue realizar, como adicionar um alvo Rust ausente com `rustup`:

```bash
viso doctor web-gpu --fix
viso doctor android
```

| Alvo | Requisitos | Como obter |
|---|---|---|
| desktop | Rust, um linker, um driver de GPU | consulte [Pré-requisitos](#prerequisites) |
| `headless` | nada além dos requisitos de desktop | — |
| `ios` | macOS, Xcode com a licença aceita, um runtime do iOS Simulator | `viso ios use <runtime> --download` |
| `android` | Android SDK, NDK, emulador, uma imagem de sistema e um JDK | `viso android use 36` baixa um conjunto testado |
| `web-gpu`, `web-dom`, `web-hybrid` | o alvo Rust `wasm32-unknown-unknown`, `wasm-opt` para builds otimizados; o primeiro build web instala o `wasm-bindgen` fixado no `Cargo.lock` | `viso doctor web-gpu --fix`, `wasm-opt` do Binaryen |

::: info Onde o Viso mantém seus downloads
Os SDKs e ferramentas instalados pelo Viso (como o `wasm-bindgen` exigido para um build web) e os perfis de simuladores e emuladores criados por você ficam em `~/.viso/`. Defina `VISO_HOME` para mudar esse local. Nada desse diretório deve ficar em um projeto ou no controle de versão.
:::

Para detalhes dos ambientes móveis, consulte [Mobile](/guide/mobile); para o navegador, [Web](/guide/web).

## Próximo passo {#next}

[Crie seu primeiro aplicativo →](/guide/first-app)
