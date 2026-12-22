# Viso とは？ {#what-is-viso}

Viso は、単一のコードベースからデスクトップ、スマートフォン、ブラウザー、組み込みボードで動作するアプリを構築する、Rust ネイティブで GPU ファーストのフレームワークです。このページではその意味、Viso の対象ユーザー、そして Viso アプリを書く体験について説明します。

## 一言で説明すると {#in-one-paragraph}

UI は **Viso 言語**（`.vs` ファイル、または Rust 内の小さな `ui!` / `component!` ブロック）で宣言的に記述し、アプリの残りの部分は通常の Rust で書きます。開発中は `viso run` がアプリを実行し続け、すべての `.vs` の変更を状態を保持したまま **ホットリロード** します。リリースでは、同じソースを事前に純粋な Rust にコンパイルします。インタープリターも、起動時のソース解析も、残存する開発用フックもありません。内部では保持型 UI ツリー、正確な無効化処理、バッチ処理を行う GPU レンダラーがフレームの処理コストを抑えます。

## Viso を少し体験する {#a-taste-of-viso}

これは `viso new` が作成するアプリです。`.vs` のビューと、それをマウントする 3 行の Rust です。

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

`state clicks = 0` はリアクティブです。ボタンのハンドラーが値を変更すると、バインドされたテキストだけが再計測され、再描画されます。`redraw()` の呼び出しも、ツリーの差分計算も不要です。

## ビューを書く 3 つの方法 {#three-ways-to-write-a-view}

Viso 言語には 3 つの入口があります。別々の言語ではなく、すべて同じコンパイラー、型チェック、ランタイムを経由します。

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

ページ、テーマ、大きな要素には `.vs` ファイルを使いましょう。最も高速な編集サイクルが得られます。小さな断片、テスト、サンプルには `ui!` を、Rust コードの近くに置く小さなコンポーネントには `component!` を使います。[コンポーネント](/guide/components)と[Rust との統合](/guide/rust-integration)を参照してください。

## 設計思想 {#the-ideas-behind-it}

**外側は宣言的に、内側は保持型に。** UI が何であるかを記述すると、Viso は一度だけ保持型ツリーを構築し、状態の影響を受けるノードだけを更新します。色の変更は再描画、テキストの変更は再計測、スクロールは変換の移動のみです。局所的な変更でツリー全体が再構築されることはありません。

**デフォルトで型付き。** プロパティ、イベント、状態は型付けされ、実行前に検査されます。`viso check` はプロパティ名の誤り、翻訳の欠落、アクセシブルでないボタンを数ミリ秒で検出し、安定した診断コードと修正案を提示します。

**開発時は動的に、リリース時は AOT。** 開発ビルドには `viso run` から型付きパッチを受け取る小さな開発用ランタイムが含まれます。リリースビルドには含まれません。ビューと動作は Rust にコンパイルされ、ホットリロードの仕組みは単に無効化されるのではなく、完全に除かれます。

**GPU ファースト。** 各ターゲットはビルド時に選ばれたバックエンドで描画します。Apple プラットフォームでは Metal、Windows では Direct3D 12、Linux と Android では Vulkan、ブラウザーでは WebGPU を使用します。バッチ処理は自動なので、意識する必要はありません。

**ツールはひとつ。** `viso` コマンドは各ターゲットでアプリの作成、検査、整形、実行、テスト、調査、プロファイリング、パッケージ化、エクスポートを行います。JSON にも対応するため、CI ジョブ、エディター、AI エージェントは英語のテキストを解析せずに操作できます。

## 動作環境 {#where-it-runs}

| ターゲット | 実行方法 |
|---|---|
| macOS、Windows、Linux | `viso run` |
| iOS（シミュレーター） | `viso run ios` |
| Android（エミュレーター） | `viso run android` |
| ブラウザー、WebGPU 上の Viso レンダラー | `viso run web-gpu` |
| ブラウザー、DOM 出力 | `viso run web-dom` |
| ブラウザー、GPU アイランドを含む DOM | `viso run web-hybrid` |
| 組み込み Linux ボード | `viso run <board>` |

プラットフォームごとの詳細は[対応プラットフォーム](/reference/platform-support)にあります。

## 対象ユーザー {#who-it-is-for}

- **Rust 開発者**：Rust を離れたり、別の言語のランタイムと連携したりせず、ネイティブで高速な UI を作りたい方。
- **アプリ開発チーム**：同じ製品をデスクトップ、モバイル、Web に配布し、コードベース、テストスイート、パッケージ化の手順を統一したいチーム。
- **ツール・ゲーム開発者**：通常の UI と並行して、独自の GPU 描画、シェーダー、決定論的な固定刻みのゲームループを必要とする方。[ゲーム](/guide/game)を参照してください。
- **組み込み開発者**：バイナリサイズ、メモリ予算、ソフトウェアラスタライズへのフォールバックが重要なパネルやキオスク端末を構築する方。

## 他のツールとの違い {#how-it-compares}

宣言型 UI ツールキットを使ったことがあれば、コンポーネント、状態、計算値、行・列・スタックのレイアウトはなじみ深いでしょう。違いは主に内部にあります。

- ビューは実行時に解釈されるのではなく、**コンパイル** されます。コンパイラーは各プロパティが依存する状態を把握しているため、仮想 DOM や実行時の依存関係追跡なしに対象を絞って更新できます。
- **ホットリロードはトランザクション型です。** 変更はアプリに届く前にマシン上でコンパイルされ、検証されます。コンパイルできない変更は適用されず、アプリは最後の正常なバージョンで動き続けます。
- **純粋な Rust を第一級の選択肢として扱います。** UI 全体を Rust のビルダーで構築することも、すべてを Viso 言語で書くことも、両方を混ぜることもできます。
- **アクセシビリティとローカライズは型システムの一部です。** 後付けではなく、ロール、ラベル、翻訳テキストも他のプロパティと同じように検査されます。

Makepad、Rune、NSH、GPUI との計測結果や機能比較表は[比較](/guide/comparison)を参照してください。

## 次のステップ {#next-steps}

- [CLI をインストールする](/ja/guide/installation)
- [最初のアプリを作る](/guide/first-app)
- [ホットリロードの仕組みを学ぶ](/guide/hot-reload)
