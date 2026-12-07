---
title: "こんにちは、VISO です"
description: "あらゆる画面で美しいアプリを作る、Rust ネイティブで GPU ファーストのフレームワーク Viso と、最初の公開プレビューをご紹介します。"
date: 2026-11-16
author: Viso チーム
tag: リリース
prev: false
next: false
---

# こんにちは、VISO です

<p style="color: var(--vp-c-text-3); margin-top: -8px">2026年11月16日 · Viso チーム</p>

本日、デスクトップ、モバイル、Web 向けの Rust ネイティブで GPU ファーストのアプリケーションフレームワーク **Viso** を公開します。まだ未完成の部分もあるプレビュー版ですが、ぜひ試し、限界まで使ってみて、ご意見をお聞かせください。

## なぜ新しい UI フレームワークが必要なのか？ {#why-another-ui-framework}

私たちは、次の 3 つをひとつも諦めずに実現したいと考えました。

1. **ネイティブらしい実行時性能**：保持型 GPU レンダラー、ホットパス上のフラットなデータ、変更部分だけを更新する仕組み。
2. **明確な技術的境界**：UI に集中するコアと、その他の機能を提供するオプションパッケージ。
3. **非常に小さなメンタルモデル**：ひとつの宣言型言語、ひとつのエントリーポイント、ひとつの CLI。

公開 API のすべてはここから始まります。

```rust
use viso::prelude::*;

fn main() {
    viso::run::<App>();
}
```

## 小さな言語ひとつ {#one-small-language}

ビュー、状態、スタイルは Viso 独自の宣言型言語で `.vs` ファイルに記述します。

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

同じ言語は `ui!` と `component!` を通して Rust 内でもインラインで使えます。3 つの形式はすべて同じ型チェックとコンパイラーパイプラインを経由します。開発時はビューが動的に読み込まれ、ファイルを保存すると実行中のアプリが状態を維持したまま[ホットリロード](/guide/hot-reload)されます。リリースビルドでは事前に Rust に変換されるため、アプリにインタープリターを同梱しません。

## プレビュー版の内容 {#whats-in-the-preview}

- **フレームワーク**：レイアウト、複雑な文字体系と絵文字の適切な字形処理、画像、SVG、カスタムシェーダー、アクセシビリティのセマンティクス、ICU 複数形対応の i18n、永続化。
- **`viso` CLI**：`new`、`run`、`check`、`fmt`、`test`、`snapshot`、`inspect`、`profile`、`build`、`package`、`export`。すべてツール向けの JSON モードに対応します。
- **エディターサポート**：言語サーバー、VSCode および Zed の拡張機能。
- **拡張ライブラリ**：チャート、コードエディター、地図、2D/3D ゲームプロファイルを備えたゲームエンジン。
- **プラットフォームプラグイン**：ネットワーク、カメラ、位置情報、BLE、プッシュ通知、セキュアストレージ、共有、Web ビューなど。いずれも全プラットフォームに共通の Rust API を提供します。

Web には 3 つのターゲットがあります。`web-gpu` は WebAssembly と WebGPU で完全なレンダラーを実行し、`web-dom` はブラウザーのセマンティクス、アクセシビリティ、検索エンジンのためにビューを実際の DOM 要素へ変換し、`web-hybrid` は DOM ページと WebGPU アイランドを組み合わせます。

現時点で最も完成度の高いプラットフォームは macOS です。iOS Simulator、Android エミュレーター、ブラウザーではデモが動作し、Linux と Windows も追いつきつつあります。詳しい状況は[対応プラットフォーム](/reference/platform-support)を参照してください。

## 試してみる {#try-it}

crates.io から CLI をインストールしてアプリを作成します。

```bash
cargo install viso-cli
viso new hello
cd hello && viso run
```

次に `src/app.vs` を開いて何かを変更し、保存します。

[ガイド](/ja/guide/what-is-viso)から始めるか、[Todo アプリのチュートリアル](/tutorials/todo)を試すか、[デモ](/ja/demos/)を見てみましょう。

## 今後の予定 {#whats-next}

- Linux と Windows の完成度を macOS と同等に高め、対応デバイスを増やす。
- 皆さんのフィードバックを基に、細部をさらに改善する。

[GitHub](https://github.com/visoui/viso) で Issue、アイデア、プルリクエストを歓迎します。はじめまして、どうぞよろしくお願いします。
