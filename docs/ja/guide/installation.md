# インストール {#installation}

このページでは、コマンドラインツール `viso` と `.vs` 言語サーバーをマシンにインストールする方法と、各ターゲットの要件を説明します。準備ができたら、最初のアプリを作成して実行できます。

## 前提条件 {#prerequisites}

- **Rust** 1.98 以降。[rustup](https://rustup.rs) でインストールします。
- **C リンカー**：macOS では Xcode Command Line Tools、Windows では Visual Studio Build Tools、Linux では `cc` が必要です。
- **GPU ドライバー**：macOS では Metal、Windows では Direct3D 12、Linux では Vulkan を使用します。

デスクトップの要件は以上です。モバイルと Web のターゲットには追加の準備が必要です。[ターゲットごとの要件](#what-each-target-needs)を参照してください。

## CLI のインストール {#install-the-cli}

crates.io から CLI をインストールします。

```bash
cargo install viso-cli
```

`viso` が `~/.cargo/bin` にインストールされます。動作を確認してください。

```bash
viso --version
viso doctor
```

`viso doctor` は Rust ツールチェーン、リンカー、GPU バックエンド、Web ツール、言語サーバーを検査し、不足しているものとその入手方法を表示します。

::: tip リポジトリのチェックアウトを使う
未リリースの変更を試したり、Viso 自体を開発したりする場合は、クローンしたリポジトリから CLI をインストールし、`--framework` で新しいプロジェクトからそのリポジトリを参照します。

```bash
git clone https://github.com/visoui/viso viso
cargo install --path viso/tools/cli
viso new my_app --framework path/to/viso
```
:::

## 言語サーバーのインストール {#install-the-language-server}

エディターは `viso-lsp` から `.vs` ファイルの診断、補完、ホバー情報、名前変更、フォーマットを利用します。CLI と同じバージョンをインストールしてください。

```bash
cargo install viso-lsp
```

リポジトリのチェックアウトからインストールする場合は、代わりに `cargo install --path viso/crates/lsp` を使用します。`viso lsp --stdio` は `viso` と同じ場所か `PATH` からサーバーを探し、`viso doctor` はサーバーが見つからない場合やバージョンが異なる場合に警告します。VSCode や Zed の設定については、[エディターの設定](/guide/editor-setup)を参照してください。

## 更新 {#update}

CLI と言語サーバーを最新のリリースに更新し、プロジェクトのディレクトリ内からそのプロジェクトを新しいバージョンに移行します。

```bash
viso update            # cargo install the newest viso and viso-lsp
viso upgrade           # in a project: its viso crates to the CLI's version
```

`viso update --check` は新しいリリースがあるかどうかだけを通知します。端末で実行されるコマンドも 2 時間に 1 回、自動的に通知します（`VISO_NO_UPDATE_CHECK=1` で無効化できます）。チェックアウトからインストールした CLI は、そのチェックアウトから更新します。[`viso update`](/reference/cli#viso-update) と [`viso upgrade`](/reference/cli#viso-upgrade) を参照してください。

## シェル補完 {#shell-completion}

`viso completion` はシェル用の補完スクリプトを生成します。コマンド、オプション、ターゲット、設定キー、シミュレーターやエミュレーターのプロファイル、テストシナリオの補完に対応します。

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

`viso` をアップグレードしたら、スクリプトを再生成してください。

## ターゲットごとの要件 {#what-each-target-needs}

`viso doctor <target>` はターゲットに不足しているものを表示します。`--fix` を付けると、不足している Rust ターゲットを `rustup` で追加するなど、可能な範囲で小さく元に戻せる修正だけを行います。

```bash
viso doctor web-gpu --fix
viso doctor android
```

| ターゲット | 要件 | 入手方法 |
|---|---|---|
| デスクトップ | Rust、リンカー、GPU ドライバー | [前提条件](#prerequisites)を参照 |
| `headless` | デスクトップの要件以外は不要 | — |
| `ios` | macOS、ライセンスに同意済みの Xcode、iOS Simulator ランタイム | `viso ios use <runtime> --download` |
| `android` | Android SDK、NDK、エミュレーター、システムイメージ、JDK | `viso android use 36` でテスト済みのセットをダウンロード |
| `web-gpu`、`web-dom`、`web-hybrid` | Rust の `wasm32-unknown-unknown` ターゲット、最適化ビルド用の `wasm-opt`。最初の Web ビルドで `Cargo.lock` に固定された `wasm-bindgen` をインストール | `viso doctor web-gpu --fix`、Binaryen の `wasm-opt` |

::: info Viso のダウンロード保存先
Viso がインストールする SDK やツール（Web ビルドに必要な `wasm-bindgen` など）と、作成したシミュレーターやエミュレーターのプロファイルは `~/.viso/` に保存されます。`VISO_HOME` で保存先を変更できます。このディレクトリの内容をプロジェクトやバージョン管理に含める必要はありません。
:::

モバイル環境の詳細は[モバイル](/guide/mobile)、ブラウザーの詳細は [Web](/guide/web) を参照してください。

## 次のステップ {#next}

[最初のアプリを作る →](/guide/first-app)
