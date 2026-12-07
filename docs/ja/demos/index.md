---
title: "デモ"
description: "リポジトリにある実際の Viso アプリ：チャット、レシピ、ゲーム、チャート、地図、シェーダー。"
aside: false
outline: false
prev: false
next: false
---

# デモ

ここにあるすべてのデモは、[Viso リポジトリ](https://github.com/visoui/viso/tree/main/examples)にある実際のアプリです。数個の `.vs` ファイルと少しの Rust で構成されています。デモを開くと機能を確認したり、ソースを読んだり、自分のマシンで実行したりできます。**Live** バッジのあるデモは WebGPU でこのブラウザー上でも動作します。

> 一部のデモのラベルと説明は英語のままです。

<DemoGallery />

::: tip 自分でデモを実行する
リポジトリをクローンし、デモのパッケージを実行してください。コマンドは各デモのパネルにあります。

```bash
git clone https://github.com/visoui/viso
cd viso
cargo run --release -p viso-example-01-counter
```

実行中に `.vs` ファイルを編集して、[ホットリロード](/guide/hot-reload)の動作を確認しましょう。
:::
