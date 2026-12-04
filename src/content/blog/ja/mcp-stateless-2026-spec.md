---
title: MCP 2026-07-28 版とは？ステートレス化で何が変わったか
description: MCP は LLM アプリと外部ツールをつなぐ共通プロトコル。2026-07-28 版でハンドシェイクとセッションが廃止され、各リクエストが自己完結になった。変更点と移行のポイントを仕様から解説します。
category: ai
tags: [ai-agent, llm]
publishedAt: 2026-12-04
---

# MCP 2026-07-28 版とは？ステートレス化で何が変わったか

**MCP（Model Context Protocol）の 2026-07-28 版は、プロトコルの核をステートレスにした改訂です。** 接続ごとのセッションと `initialize` ハンドシェイクをなくし、すべてのリクエストが自分だけで完結する形になりました。そのため、普通のロードバランサーの後ろに MCP サーバーを何台並べても動かせます。

この記事では、まず MCP の基本（ホスト・クライアント・サーバー、ツール・リソース・プロンプト、JSON-RPC、stdio と Streamable HTTP）を押さえます。そのうえで、ステートレスがスケールにどう効くのか、2026-07-28 版で何が変わり、実装者が何をすべきかを、[公式の変更履歴](https://modelcontextprotocol.io/specification/2026-07-28/changelog)と仕様本文で確認しながら説明します。

## MCP の基本：誰が誰と何を話すのか

仕様の概要によると、MCP は JSON-RPC 2.0 のメッセージで次の三者がやりとりするプロトコルです（[仕様の概要](https://modelcontextprotocol.io/specification/2026-07-28)）。

| 役割 | 説明（仕様の表現） |
| --- | --- |
| ホスト | 接続を始める LLM アプリケーション |
| クライアント | ホストの中にあるコネクタ |
| サーバー | コンテキストと機能を提供するサービス |

サーバーが提供できる機能は 3 種類です。

- **ツール**: AI モデルが実行する関数（天気取得や SQL 実行など）
- **リソース**: ユーザーやモデルが使うコンテキストやデータ
- **プロンプト**: ユーザー向けのテンプレート化されたメッセージやワークフロー

たとえばツールは、クライアントが `tools/list` で一覧を取り、`tools/call` で呼び出します。

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "tools/call",
  "params": {
    "name": "get_weather",
    "arguments": { "location": "New York" }
  }
}
```

トランスポート（メッセージの運び方）は主に 2 つです。

- **stdio**: クライアントがサーバーをサブプロセスとして起動し、標準入出力で、改行区切りの JSON-RPC をやりとりします（[stdio 仕様](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio)）。ローカルのツール向きです。
- **Streamable HTTP**: サーバーが 1 つの HTTP エンドポイント（例: `https://example.com/mcp`）を公開し、クライアントが POST で送ります（[Streamable HTTP 仕様](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)）。リモートのサーバー向きです。

## なぜステートレスが重要なのか

### ステートフルな設計の問題

2025-11-25 版までの Streamable HTTP では、サーバーが `Mcp-Session-Id` ヘッダーでセッションを割り当てられ、クライアントは HTTP GET で常時接続のストリームを開き、サーバーが SSE 上でリクエストを送ることもできました（[Streamable HTTP 仕様の「Earlier Streamable HTTP Revisions」](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)）。

ここからは仕様の記述ではなく、一般的なスケーリングの話です。セッションの状態がサーバーのメモリにあると、2 回目以降のリクエストは「状態を持っている同じインスタンス」に届かなければなりません。そのため、ロードバランサーに**スティッキーセッション**（同じクライアントを同じ台に固定する設定）が必要になります。すると、その台が落ちたときに状態が失われる、負荷が偏る、スケールイン時に接続を追い出せない、といった運用上の問題が出ます。状態を外部ストアに共有する手もありますが、構成が重くなります。

### 2026-07-28 版の答え

ブログ記事（[公式ブログ](https://blog.modelcontextprotocol.io/posts/2026-07-28/)）は、これを「双方向のステートフルなプロトコルから、リクエスト／レスポンス型のステートレスなプロトコルへ」の移行と説明しています。どのリクエストも、ラウンドロビンのロードバランサーの後ろにある任意のサーバーインスタンスに届き、共有ストレージを必要としません。

これを成り立たせるために、各リクエストが必要な情報を自分で運びます。

```http
POST /mcp HTTP/1.1
Content-Type: application/json
Accept: application/json, text/event-stream
MCP-Protocol-Version: 2026-07-28
Mcp-Method: tools/call
Mcp-Name: get_weather

{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "get_weather",
    "arguments": { "location": "Seattle, WA" },
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientInfo": { "name": "ExampleClient", "version": "1.0.0" },
      "io.modelcontextprotocol/clientCapabilities": {}
    }
  }
}
```

（仕様の例を一部省略しています。）プロトコルバージョンとクライアントの能力が、毎回 `_meta` に入っている点に注目してください。

| 観点 | 〜2025-11-25 | 2026-07-28 |
| --- | --- | --- |
| 開始 | `initialize` のハンドシェイク | なし。各リクエストが version・capabilities を持つ |
| セッション | `Mcp-Session-Id` で任意に管理 | プロトコルレベルのセッションを廃止 |
| 常時接続 | HTTP GET のストリーム | GET を廃止。`subscriptions/listen` に置き換え |
| サーバー発のリクエスト | SSE 上で送れた | 禁止。結果に埋め込む（MRTR） |
| ストリームの再開 | `Last-Event-ID` | 廃止 |

## 変更点の詳細

以下は変更履歴の項目に沿った整理です。

### セッションとハンドシェイクの廃止

`Mcp-Session-Id` ヘッダーと `initialize` / `notifications/initialized` が削除され、`tools/list` などの一覧は接続ごとに変わらなくなりました（SEP-2567、SEP-2575）。バージョンが合わなければ `UnsupportedProtocolVersionError` が返り、クライアントは対応バージョンで再試行します。

状態が必要なサーバーはどうするのか。仕様は、作成用ツールが明示的な**ハンドル**（例: `basket_id`）を返し、以降の呼び出しでその引数を受け取る設計を勧めています。ただし、ハンドルは「名前であって権限ではない」ので、認可を毎回確認し、推測されにくい ID にして、有効期限を決めるよう書かれています（[Tools 仕様の Stateful Tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)）。

### `server/discover`

サーバーは `server/discover` を実装しなければなりません（MUST）。対応バージョン・能力・身元を返す RPC です。クライアントは事前に呼んでバージョンを選べますが、必須ではありません。stdio では、古いサーバーかどうかを見分ける探り（プローブ）にも使います。

### 変更通知：`subscriptions/listen`

HTTP GET エンドポイントと `resources/subscribe` は、`subscriptions/listen` に置き換えられました。クライアントが受け取りたい通知の種類（`toolsListChanged` など）を選んで POST すると、そのレスポンスのストリームが開いたままになり、通知が流れます。

### サーバーからの問い合わせ：MRTR

サーバーがユーザー入力などを必要とするとき、以前は SSE 上で自分からリクエスト（`elicitation/create` など）を送れました。新しい **Multi Round-Trip Requests（MRTR）** では、サーバーは `resultType: "input_required"` の結果に `inputRequests` を入れて返します。クライアントは入力を集め、**元のリクエストを `inputResponses` 付きで再送**します（SEP-2322）。サーバーが接続を握って待つ必要がなくなるので、ステートレスと両立します。なお、再送のときは JSON-RPC の `id` を変える必要があります。

### その他の運用に効く変更

- ストリームの再開（`Last-Event-ID`）を廃止。ストリームが切れたら処理中のリクエストは失われ、クライアントが新しい ID で出し直します。
- HTTP では `Mcp-Method` と `Mcp-Name` ヘッダーが必須になり、ゲートウェイや WAF が JSON 本文を読まずにルーティングやレート制限をできます（SEP-2243）。ヘッダーと本文が食い違えば `400` と `HeaderMismatch` で拒否します。
- `tools/list` などに `ttlMs` と `cacheScope` が付き、クライアントがキャッシュしやすくなりました（SEP-2549）。ツール一覧は決定的な順序で返すことが SHOULD になりました。
- `ping`、`logging/setLevel`、`notifications/roots/list_changed` を削除。ログレベルはリクエストごとに `_meta` で指定します。
- エラーコードの割り当て方針を定め、`-32020` から `-32099` を MCP 仕様用に予約しました。

### Tasks は拡張へ、Roots / Sampling / Logging は非推奨へ

実験的だった **Tasks** はコアから出て、公式拡張 `io.modelcontextprotocol/tasks` になりました。ブロックする `tasks/result` をやめ、`tasks/get` のポーリングと、クライアントから入力を渡す `tasks/update` を使います。`tasks/list` は削除されました（SEP-2663）。拡張は `extensions` フィールドで、クライアントが各リクエストで、サーバーが `server/discover` の結果で宣言して合意します。

**Roots、Sampling、Logging は非推奨**です（SEP-2577）。しばらく動きますが、新規実装は採用しないよう求められています。移行先の例として、Roots の代わりにツール引数やリソース URI、Sampling の代わりに LLM プロバイダー API の直接利用、Logging の代わりに stderr（stdio）や OpenTelemetry が挙がっています。

そのほか、HTTP+SSE トランスポートと動的クライアント登録（DCR、RFC 7591）も非推奨として整理され、後者は Client ID Metadata Documents が推奨されています。

## 非推奨ポリシーとリリース周期

変更履歴は、**非推奨の機能が少なくとも 12 か月の猶予期間を持つ**というライフサイクル方針（SEP-2596）を採用したと述べています。つまり、非推奨になった機能がすぐ消えるわけではありません。

リリース周期は、2026-07-28 版の変更履歴ではなく、別の公式ブログ記事（2026 年 11 月 11 日）に書かれています。仕様のリリースは半年ごとの固定スケジュールで、原則として 3 月と 9 月の最終火曜日。次の目標は 2027 年 3 月 30 日です。間に合わない提案は次のリリースに回り、リリース日は動かさないとされています（[MCP release cycle](https://blog.modelcontextprotocol.io/posts/mcp-release-cycle/)）。

## 実装者がやること

仕様の互換性表と変更履歴から、実装者の作業を整理します（ここは筆者の整理です）。

**サーバー側**

1. `initialize` とセッション ID に依存しないようにし、`server/discover` を実装する。
2. バージョンと capabilities を各リクエストの `_meta` から読む。HTTP では `MCP-Protocol-Version`、`Mcp-Method`、`Mcp-Name` ヘッダーと本文の一致を検証する。
3. 状態を持つ処理は、明示的なハンドルに置き換える。
4. サーバー発のリクエストを、`input_required` の結果に置き換える。
5. 古いクライアントも受けるなら、デュアル対応（`initialize` で来たら旧挙動）にできる。新版だけを受けるサーバーが旧版クライアントから `Mcp-Session-Id` を受け取ったら無視し、GET と DELETE には `405` を返します。

**クライアント側**

1. すべてのリクエストに `_meta` の version・capabilities を付ける。
2. 古いサーバーと話すなら、stdio では `server/discover` で探り、HTTP では新しいリクエストを送って `400` の本文を見て、`initialize` へのフォールバックを判断する。
3. 結果の `resultType` を読み、`input_required` なら再送する。
4. Roots / Sampling / Logging を新規に作り込まない。

なお、新しいクライアントが古いサーバーに接続すると、失敗する可能性があります。互換性表は「Modern クライアント × Legacy サーバーは Fails」と明記しています。

SDK について、公式ブログは TypeScript、Python、Go、C# の Tier 1 SDK がリリース時点で 2026-07-28 に対応し、Rust SDK はベータ対応と述べています。また、セッション ID に依存していた開発者には移行コストがあるとも認めています。

## まとめ

- MCP はホスト・クライアント・サーバーが JSON-RPC で話し、サーバーはツール・リソース・プロンプトを提供する。
- 2026-07-28 版は、`initialize` とセッションを廃止し、各リクエストに version・capabilities を持たせてステートレスにした。ロードバランサーの後ろで、スティッキーセッションなしに水平にスケールしやすい。
- 状態は明示的なハンドルで、サーバーからの問い合わせは MRTR で、通知は `subscriptions/listen` で扱う。
- Tasks は拡張に移り、Roots / Sampling / Logging は非推奨。非推奨には最低 12 か月の猶予がある。

## 参考資料

- [Key Changes（2026-07-28 変更履歴）](https://modelcontextprotocol.io/specification/2026-07-28/changelog)
- [MCP 仕様 2026-07-28 概要](https://modelcontextprotocol.io/specification/2026-07-28)
- [Streamable HTTP トランスポート](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)
- [stdio トランスポート](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio)
- [Versioning and Compatibility](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning)
- [Tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)
- [The 2026-07-28 MCP Specification（公式ブログ）](https://blog.modelcontextprotocol.io/posts/2026-07-28/)
- [MCP release cycle（公式ブログ、2026-11-11）](https://blog.modelcontextprotocol.io/posts/mcp-release-cycle/)
