---
title: LinuxカーネルのRustはもう実験ではない：仕組みと現状
description: Linuxカーネルの Rust は「実験」ではなくなりました。2025年の Maintainers Summit で決まり、Linux 7.0 でドキュメントから実験の記述が消えました。所有権による安全性、C との共存、課題を解説します。
category: systems
tags: [languages]
publishedAt: 2026-12-04
---

# LinuxカーネルのRustはもう実験ではない：仕組みと現状

**Linux カーネルでの Rust は、2025年の Kernel Maintainers Summit で「実験は終わった」と判断され、Linux 7.0 でカーネル文書から「実験」の記述が削除されました。** Rust は C の置き換えではなく、C と並んで使う第二の言語として定着しつつあります。

この記事では、カーネルでメモリ安全性が問題になる理由、Rust の所有権と借用がそれをどうコンパイル時に防ぐか、Rust と C がカーネル内でどう共存するか、実際の利用例と残る課題を、一次情報をもとに説明します。

## 何が決まったのか

出来事を時系列で整理します。

| 時期 | 内容 | 出典 |
| --- | --- | --- |
| Linux 6.1 | Rust のサポートがマージされた | [パッチの説明](https://lkml.iu.edu/hypermail/linux/kernel/2512.1/06411.html) |
| 2025年 Maintainers Summit | Rust の実験を「終了」とする結論（LWN は成功と報じた） | [LWN 1050174](https://lwn.net/Articles/1050174/) |
| 2025年12月12日（米東部時間） | Miguel Ojeda 氏が `rust: conclude the Rust experiment` を投稿 | [LKML](https://lkml.iu.edu/hypermail/linux/kernel/2512.1/06411.html) |
| 2026年2月10日 | Linus Torvalds 氏が `rust-6.20-7.0` タグを取り込んだ（Linux 7.0 のマージウィンドウ） | [git.kernel.org のログ](https://git.kernel.org/pub/scm/linux/kernel/git/torvalds/linux.git/log/Documentation/rust/index.rst) |

パッチが行ったのは、`Documentation/rust/index.rst` から「The Rust experiment」の節（18行）を削除することです。コミットメッセージは、すでに一部のディストリビューションが Rust を有効にして本番で使い、Android 経由で「数百万台のデバイス」に載っていることから、「実験」という表現は実態に合わないと述べ、「実験は終わった、つまり Rust は残る」と結んでいます。LWN の報告では、Torvalds 氏が「約5年を経て、そのときが来た」という趣旨の発言をしています。

注意したいのは、これは「すべての構成で Rust が完全に動く」という宣言ではないことです。パッチ自身が、構成・アーキテクチャ・ツールチェインによってはまだ対応が不完全だと明記しています。

## なぜカーネルでメモリ安全性が問題になるのか

カーネルは C で書かれており、ポインタとメモリ確保を手で管理します。そこで典型的に起きる不具合は次のとおりです。

- **解放後使用（use-after-free）**: 解放したメモリを後から読み書きする
- **バッファオーバーフロー**: 確保した範囲の外に書き込む
- **二重解放（double free）**: 同じメモリを2回解放し、メモリを壊す
- **データ競合**: 複数のスレッドが同期なしに同じデータへアクセスし、少なくとも1つが書き込む

カーネルでこれらが起きると、権限昇格や任意コード実行といった深刻な脆弱性になり得ます。ユーザー空間のアプリと違い、守ってくれる下位の層がないからです。

数字としては、Google の Android チームが2025年11月の記事 [Rust in Android: move fast and fix things](https://blog.google/security/rust-in-android-move-fast-fix-things/) で、メモリ安全性の脆弱性が Android の脆弱性全体の2割未満に初めて下がったこと、Rust で書かれたコードではメモリ安全性の脆弱性の密度が C/C++ に比べて1000分の1に減ったと報告しています。これは Android 全体（カーネル専用の統計ではない）の数字であり、同じ記事は Android 6.12 カーネルを「Rust を有効にした最初のカーネルで、最初の本番 Rust ドライバー」を含むものだと述べています。

## Rust はどう防ぐのか：所有権と借用

Rust の安全性の中心は、コンパイラが検査する3つの規則です（[The Rust Programming Language](https://doc.rust-lang.org/book/ch04-01-what-is-ownership.html)）。

1. 各値には所有者が1つだけいる
2. 所有者がスコープを出ると値は破棄（drop）される
3. 参照は、**書き込み可能な参照が1つ**か**読み取り専用の参照が複数**のどちらかでしかなく、常に有効でなければならない（[借用の章](https://doc.rust-lang.org/book/ch04-02-references-and-borrowing.html)）

```rust
fn main() {
    let s1 = String::from("hello");
    let s2 = s1;            // 所有権が s1 から s2 へ「ムーブ」される
    // println!("{s1}");    // コンパイルエラー: s1 はもう使えない（二重解放の防止）

    let mut s = String::from("world");
    let r1 = &mut s;
    // let r2 = &mut s;     // コンパイルエラー: 可変な借用は同時に1つだけ
    r1.push('!');
    println!("{s2} {s}");
}
```

`s1` を `s2` に代入すると所有権が移り、`s1` は無効になります。そのため、スコープ終了時の解放が1回だけになり、**二重解放がコンパイル時に起きなくなります**。「可変な参照は同時に1つ」という規則は、書き込みと他のアクセスが同時に起きる状況を禁じるので、同期のない共有変更、つまりデータ競合を防ぎます。Rust の本は、これを「コンパイルを拒否することで防ぐ」と説明しています。

解放後使用も、参照が必ず有効でなければならないという規則で防がれます。メモリ不正の多くが、実行時ではなくビルド時のエラーになるのが要点です。

## C と Rust はカーネルでどう共存するか

カーネルは既存の膨大な C コードの上に成り立っています。[カーネル文書の General Information](https://docs.kernel.org/rust/general-information.html) によれば、境界は次の層で作られます。

| 層 | 役割 |
| --- | --- |
| バインディング | C の関数や型を Rust から見える宣言にしたもの。`bindgen` が C ヘッダーから自動生成する（`rust/bindings/`） |
| 抽象化（abstractions） | `rust/kernel/` にある Rust コード。バインディングへの unsafe なアクセスを「できるだけ安全な API」に包む。エラーコードを `Result` に直すなど、Rust らしい形にもする |
| ドライバーなどの末端モジュール | 抽象化だけを使い、C のバインディングを直接呼ばない |

文書は、抽象化が健全で、各 `unsafe` ブロックがその安全契約を満たすなら、利用側は未定義動作を持ち込めない、という設計だと説明します。つまり `unsafe` を**少数の抽象化に閉じ込め**、ドライバー作者は安全な Rust だけを書けるようにするという考え方です。これは筆者の言い換えではなく、文書の方針に沿った説明です。ただし、`unsafe` の中身の正しさは人間が保証するため、レビューが重要なことに変わりはありません。

## 実際の利用例

[Rust for Linux のサイト](https://rust-for-linux.com/)は、メインラインに入っているものとして Android Binder ドライバー、Nova GPU ドライバー、Tyr GPU ドライバー、null block ドライバー、DRM Panic の QR コード生成、ASIX PHY ドライバー、AMCC QT2025 PHY ドライバーを挙げています。メインライン外では Android ashmem、Apple AGX GPU ドライバー、NVMe ドライバー、PuzzleFS が載っています（Asahi という名前はこのページには出てきません）。

[LWN の報告](https://lwn.net/Articles/1050174/)によると、Ojeda 氏は、Rust のコード量が過去1年でおよそ5倍に増えたこと、Binder が 6.18 でマージされたこと、Nova が NVIDIA GPU 向けに進んでいること、6.12 カーネルの Android 16 が Rust 製の ashmem モジュールを搭載していること、Debian が次期リリース「forky」のカーネルで Rust を有効にする予定であることを述べています。

## 残る課題

- **アーキテクチャ**: Arnd Bergmann 氏は、Rust が「誰も使わないアーキテクチャでは動かない」ことを懸念しました。Ojeda 氏によれば x86、Arm、LoongArch、RISC-V、UML は良好です。s390 は状況が不明確と議論されました（LWN）
- **ツールチェイン**: [クイックスタート](https://docs.kernel.org/rust/quick-start.html)は、完全な LLVM ツールチェインでのビルドが最もよくサポートされ、GCC は一部の構成で動くが実験的だと書いています。GCC 系の Rust（gccrs）は、LWN によればカーネルの Rust コードをコンパイルできる段階に来ましたが、正しく動く出力はまだ作業中です。パッチも、GCC と LLVM の混在ビルドと GCC 対応は実験的としています
- **Rust のバージョン**: LWN は、最小 Rust バージョンを 1.78 から Debian stable と同じ 1.85 へ上げる案が出ていると伝えています。Dave Airlie 氏は、ディストリビューターが古い版に固定することを懸念しました
- **コア部分への依存**: Airlie 氏は、DRM サブシステムが新規ドライバーに Rust を必須にするのは「約1年先」で、コアカーネルが Rust に依存するのはさらに先だと述べました
- **ビッグエンディアン**: Greg Kroah-Hartman 氏は、一部のドライバーはビッグエンディアン環境でうまく動かないだろうと述べました

## まとめ

- Rust のカーネル内での「実験」は終了し、Linux 7.0 で文書から記述が消えた。ただし全構成で完成したわけではない
- 所有権・借用により、二重解放・解放後使用・データ競合の多くがコンパイル時に弾かれる
- C との境界は、`bindgen` によるバインディングと、`unsafe` を閉じ込める抽象化層で作る
- 課題は、アーキテクチャ対応、GCC、Rust の最小バージョン、人材の育成

## 参考資料

- [[PATCH] rust: conclude the Rust experiment（LKML）](https://lkml.iu.edu/hypermail/linux/kernel/2512.1/06411.html)
- [LWN: The state of the kernel Rust experiment](https://lwn.net/Articles/1050174/)、[LWN: パッチの掲載](https://lwn.net/Articles/1050308/)
- [Documentation/rust（docs.kernel.org）](https://docs.kernel.org/rust/index.html)、[General Information](https://docs.kernel.org/rust/general-information.html)、[Quick Start](https://docs.kernel.org/rust/quick-start.html)
- [Rust for Linux](https://rust-for-linux.com/)
- [git.kernel.org: Documentation/rust/index.rst のログ](https://git.kernel.org/pub/scm/linux/kernel/git/torvalds/linux.git/log/Documentation/rust/index.rst)
- [Google: Rust in Android: move fast and fix things](https://blog.google/security/rust-in-android-move-fast-fix-things/)
- [The Rust Programming Language: 所有権、参照と借用](https://doc.rust-lang.org/book/ch04-01-what-is-ownership.html)
