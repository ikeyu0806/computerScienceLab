---
title: Python のフリースレッディング（no-GIL）とは？GIL の仕組みと使い分け
description: フリースレッド版 CPython は GIL を外し、スレッドで CPU を並列に使えるビルド。PEP 703 と PEP 779 をもとに、GIL の役割、実現方法、コスト、スレッド・マルチプロセス・asyncio の使い分けを解説します。
category: systems
tags: [languages]
publishedAt: 2026-12-04
---

# Python のフリースレッディング（no-GIL）とは？GIL の仕組みと使い分け

**フリースレッド版 CPython とは、GIL（グローバルインタプリタロック）を無効にして、複数のスレッドが同時に Python コードを実行できるようにしたビルドです。** Python 3.13 で実験的に導入され、3.14 で PEP 779 により「公式にサポートされる（ただし任意の）ビルド」になりました。

この記事では、GIL が何を守っていたのか、なぜ従来のスレッドでは CPU 負荷の高い処理が速くならなかったのか、フリースレッド版がどう動くのか、そのコストと、スレッド・マルチプロセス・asyncio の使い分けを説明します。一次情報は [PEP 703](https://peps.python.org/pep-0703/)、[PEP 779](https://peps.python.org/pep-0779/)、公式の[フリースレッディング HOWTO](https://docs.python.org/3/howto/free-threading-python.html)、[Python 3.14 の What's New](https://docs.python.org/3/whatsnew/3.14.html) です。

## GIL とは何で、なぜあったのか

PEP 703 は、GIL を「複数のスレッドが同時に Python コードを実行するのを防ぐもの」と説明し、マルチコア CPU を効率よく使えない原因だとしています。PEP は、GIL が参照カウントやコンテナ内部の状態を、同時アクセスによる破損から守ってきたとも述べています。

CPython は、オブジェクトごとに参照カウントを持ち、0 になったら即座に解放します。このカウントの増減を複数スレッドが同時に行うと、アトミックでない更新が互いを上書きし、解放漏れや二重解放が起きます。「一度に1スレッドだけがインタプリタ内で動く」と決めれば、カウントも `list` や `dict` の内部も、個別にロックしなくて済みます。C 拡張も、GIL を握っている間は他のスレッドを気にせず書けました。以降の「なぜ単純だったか」は筆者の整理ですが、この単純さが、GIL が長く残った理由です。

## 並行性と並列性、そしてスレッドが速くならなかった理由

- **並行性（concurrency）**: 複数の仕事を、時間的に重ねて進めること。1コアでも成り立つ
- **並列性（parallelism）**: 複数の仕事を、文字どおり同時に実行すること。複数コアが要る

GIL 付きの Python のスレッドは、並行にはなりますが、Python コードの実行は並列になりません。ネットワークやファイルの待ち（I/O 待ち）の間は GIL が手放されるので、I/O 中心の処理ではスレッドが効きます。一方、数値計算のような CPU バウンドな純 Python コードは、スレッドを増やしても同時には1本しか進まず、速くなりません。そのため従来は、`multiprocessing` でプロセスを分けるのが定番でした。PEP 703 の動機も、こうした回避策のオーバーヘッドと複雑さにあります。

## フリースレッド版の仕組み

GIL を外すと、先ほどの「守っていたもの」を別の方法で守る必要があります。PEP 703 が述べる主な設計は次のとおりです。

| 課題 | PEP 703 の対応 |
| --- | --- |
| 参照カウントの更新 | **偏向参照カウント**。各オブジェクトに所有スレッドがあり、所有者はアトミック命令なしでローカルのカウントを更新。他のスレッドは共有カウントをアトミックに更新する |
| 共有されがちなオブジェクト | **不死オブジェクト**（`None`、`True`/`False`、小さい整数、インターン済み文字列など）はカウント操作が何もしない。頻繁に共有される関数やコードオブジェクトなどには**遅延参照カウント**を使う |
| メモリ割り当て | 従来の pymalloc の代わりに、スレッドセーフな **mimalloc** を使う |
| `list` / `dict` / `set` の整合性 | オブジェクトごとの軽量ロック。一部の読み取り（`list[idx]` など）はロックなしで行う |
| 循環ガベージコレクション | GC 中はスレッドを一時停止（ストップ・ザ・ワールド）してカウントを安定させる。非世代別になる |

C API では、ビルドが `Py_GIL_DISABLED` を定義し、ABI タグに `t` が付きます。通常ビルドとは ABI 互換でないため、C 拡張は再ビルドが必要です。

## コスト：単一スレッドの遅さと C 拡張の互換性

フリースレッド版には、代償があります。

- **単一スレッド性能**: PEP 703 の当初の測定では、pyperformance で 5〜8% 程度のオーバーヘッドでした。PEP 703 はそのほとんどを偏向参照カウントが占め、次がオブジェクトごとのロックだと述べています。Python 3.14 の What's New は、特殊化適応インタープリタ（PEP 659）がフリースレッド版でも有効になり、単一スレッドコードの性能低下は**おおむね 5〜10%**（プラットフォームとコンパイラによる）と書いています。HOWTO は、平均で macOS aarch64 の約 1% から x86-64 Linux の約 8% としています。値は測定条件によって違うので、自分のワークロードで測ってください
- **メモリ**: HOWTO によると、非 GC オブジェクトのヘッダーが大きくなります（たとえば `None` は AMD64 で 16 バイトから 32 バイト）。インターン済み文字列はすべて不死になります。また、メモリの解放が遅れる場合があります
- **C 拡張**: フリースレッドに対応していない拡張を import すると、GIL が自動で再び有効になり、警告が出ます。対応状況は HOWTO が挙げる [py-free-threading の追跡ページ](https://py-free-threading.github.io/tracking/)で確認できます
- **スレッド安全性**: 組み込み型には内部ロックがありますが、HOWTO は `threading.Lock` などの同期プリミティブを使うことを勧めています。1つのイテレーターを複数スレッドで共有すると、要素の重複や欠落が起きることがあります

## 動かして確かめる

公式 HOWTO によれば、フリースレッド版かどうかは次のように確かめられます。python.org の macOS・Windows インストーラーには、フリースレッド版を任意でインストールする選択肢があります（3.13 以降）。実行ファイルの名前は環境によって違い、`python3.14t` のように ABI タグの `t` が付く例が一般的ですが、HOWTO にこの名前は書かれていないので、自分の環境で確認してください。

```python
import sys
import sysconfig

# ビルドの種類（フリースレッド版なら True）
print(sysconfig.get_config_var("Py_GIL_DISABLED") == 1)
# このプロセスで GIL が実際に有効か
print(sys._is_gil_enabled())
```

実行時の切り替えには、環境変数 `PYTHON_GIL=1`（GIL を有効化）か `-X gil` オプションを使います。

次は、CPU バウンドな処理を4スレッドで走らせる簡単な比較です。

```python
import sys
import time
from concurrent.futures import ThreadPoolExecutor

def burn(n: int) -> int:
    total = 0
    for i in range(n):
        total += i * i % 7
    return total

def run(workers: int, n: int = 5_000_000) -> float:
    start = time.perf_counter()
    with ThreadPoolExecutor(max_workers=workers) as pool:
        list(pool.map(burn, [n] * 4))  # 同じ仕事を4個
    return time.perf_counter() - start

print("GIL enabled:", sys._is_gil_enabled())
for w in (1, 4):
    print(f"workers={w}: {run(w):.2f}s")
```

期待される傾向（数値は環境によるため載せません）は次のとおりです。GIL が有効なら、`workers=4` は `workers=1` とほぼ同じ時間になります。フリースレッド版で、コア数に余裕があれば、`workers=4` のほうが短くなることが期待できます。ただし、1スレッドの時間はフリースレッド版のほうが少し長くなりえます。

## どう使い分けるか

| 手段 | 向く仕事 | 注意点 |
| --- | --- | --- |
| `asyncio` | 大量の I/O 待ち（ネットワーク、ソケット） | CPU 処理が長いとイベントループを塞ぐ |
| スレッド（GIL あり） | I/O 待ちの並行処理、ブロッキング API の利用 | CPU バウンドは速くならない |
| スレッド（フリースレッド版） | 共有メモリ上の CPU バウンド処理 | 競合状態は自分で防ぐ。拡張の対応を確認 |
| `multiprocessing` | CPU バウンドで、プロセス間の隔離が許容できる | データの受け渡し（シリアライズ）と起動のコスト |

3.14 では、`concurrent.interpreters` による複数インタープリターも使えます。What's New は、コア間の真の並列性を得られる一方、起動が未最適化、オブジェクトの共有手段が少ない、互換性のない拡張が多いといった制限を挙げています。

## 2026年12月時点の状況

- PEP 779 は 2025年6月16日に Steering Council が承認しました。これにより 3.14 でフリースレッド版は「実験的」ではなくなり、フェーズ II（公式サポート、ただし任意）に入りました。3.14 のリリースは 2025年10月7日です
- フェーズ III（フリースレッド版をデフォルトまたは唯一のビルドにする）は未決です。3.14 の What's New は「将来の決定」と述べ、PEP 779 も将来の PEP に委ねるとしています
- Python 3.15 は [python.org のダウンロードページ](https://www.python.org/downloads/)によれば 2026年10月9日にリリースされています。筆者が確認した 3.15 の What's New には、フリースレッド版向けの安定 ABI（`abi3t`、PEP 803）の追加と、macOS の公式バイナリがフリースレッド対応を既定でインストールするようになる、という記載がありました。一方で、フェーズ III への移行は、確認した範囲では見つかりませんでした。なお、What's New は長いため、全文は確認していません

## まとめ

- GIL は参照カウントなどインタープリター内部を単純に守る仕組みだったが、CPU バウンドの並列実行を妨げていた
- フリースレッド版は、偏向参照カウント、不死オブジェクト、mimalloc、オブジェクトごとのロックなどで GIL なしの整合性を保つ
- 3.14 から公式サポートだが任意。単一スレッドの遅さ、メモリ増、C 拡張の互換性というコストがある
- I/O は asyncio かスレッド、CPU は状況に応じて、フリースレッド版かマルチプロセスを選ぶ

## 参考資料

- [PEP 703: Making the Global Interpreter Lock Optional in CPython](https://peps.python.org/pep-0703/)
- [PEP 779: Criteria for supported status for free-threaded Python](https://peps.python.org/pep-0779/)
- [Python support for free threading（HOWTO）](https://docs.python.org/3/howto/free-threading-python.html)
- [What's New In Python 3.14](https://docs.python.org/3/whatsnew/3.14.html)
- [What's New In Python 3.15](https://docs.python.org/3.15/whatsnew/3.15.html)
- [Download Python](https://www.python.org/downloads/)
