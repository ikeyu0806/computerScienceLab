---
title: WebGPUとは？全主要ブラウザ対応の現状とWebGLとの違い
description: WebGPU は GPU を描画と汎用計算の両方で使える Web API で、WebGL の後継です。Chrome・Edge・Firefox・Safari に搭載済み。仕組み、最小の compute コード、対応状況と fallback を解説します。
category: web
tags: [graphics]
topics: [threejs-rendering]
publishedAt: 2026-12-04
---

# WebGPUとは？全主要ブラウザ対応の現状とWebGLとの違い

**WebGPU は、ブラウザから GPU を「描画」と「汎用計算」の両方に使うための Web API で、WebGL の後継にあたります。** Direct3D 12・Metal・Vulkan のような現代的なネイティブ API を土台に設計されており、2025年11月の時点で Chrome・Edge・Firefox・Safari の4つが搭載しました。ただし OS・GPU ごとの差は残っています。

この記事では、WebGL との設計の違い、compute シェーダーが重要な理由、配列を2倍にする最小コード、`navigator.gpu` による機能検出と fallback、ブラウザごとの対応状況（2026年12月4日時点で確認した範囲）、three.js の `WebGPURenderer` を説明します。描画パイプライン自体は[「three.js と 3D レンダリングのしくみ」](/learn/threejs-rendering)で動かして確認できます。

## WebGL との違い

MDN は、WebGPU を WebGL の後継と位置づけています。WebGL は OpenGL ES 2.0 をもとにしていて更新の予定がなく、WebGPU は現代のネイティブ GPU API（Direct3D 12、Metal、Vulkan）に対応し、汎用計算を第一級の機能として扱い、多数のオブジェクトを描くときの CPU の負荷を減らす、と説明されています。WebKit も、Safari 26 では WebGPU が macOS・iOS・iPadOS・visionOS で WebGL に取って代わり、新しいサイトやアプリに推奨される、と述べています。

| 観点 | WebGL | WebGPU |
| --- | --- | --- |
| 土台 | OpenGL ES 2.0 系 | Direct3D 12 / Metal / Vulkan 系 |
| 汎用計算 | 描画の仕組みを流用する（工夫が必要） | compute パイプラインがある |
| シェーダー言語 | GLSL | WGSL |
| 状態の扱い | グローバルな状態機械 | パイプライン・バインドグループなどのオブジェクト |
| 命令の発行 | 呼び出しごとに実行される | コマンドをエンコードして一括で submit |

下から2行は筆者の整理です。WebGPU の主な部品は次のとおりです（MDN）。

- **アダプター（`GPUAdapter`）とデバイス（`GPUDevice`）**: アダプターは物理 GPU とドライバー、デバイスはアプリごとの論理的な窓口です。
- **パイプライン**: 描画用（頂点ステージとフラグメントステージ）と compute 用（compute ステージ）があり、あらかじめ明示的に作ります。
- **バインドグループ**: シェーダーが使うバッファなどのリソースを、スロット番号に結びつけます。
- **コマンドエンコーダー**: 命令を記録して `finish()` でコマンドバッファにし、`device.queue.submit()` で GPU に渡します。

「作る時にすべて決める」設計なので、検証や最適化を事前に済ませられ、描画中の CPU 負荷を減らしやすい、というのがこの設計の狙いです（筆者の解釈）。

## compute が重要な理由

WebGL では、GPU による汎用計算をするには、テクスチャを入出力に見立てるなどの回避策が必要でした。WebGPU の compute シェーダーは、ワークグループ単位で並列にデータを処理し、結果をバッファに書き込みます。これにより、ブラウザの中で次のような処理を GPU に任せやすくなります（用途の例は筆者の整理です）。

- ニューラルネットワークの推論（行列演算の並列実行）
- 粒子・流体などのシミュレーション
- 画像・動画の処理

## 最小のコード：配列を2倍にする

アダプター取得、デバイス取得、バッファ作成、compute パイプライン、dispatch、結果の読み戻しまでの最小の流れです。MDN の compute の例と同じ構成で、WGSL は筆者が書きました（HTTPS などのセキュアコンテキストで動かしてください）。

```js
const adapter = await navigator.gpu.requestAdapter();
const device = await adapter.requestDevice();

const input = new Float32Array([1, 2, 3, 4, 5, 6, 7, 8]);
const size = input.byteLength;

const module = device.createShaderModule({
  code: /* wgsl */ `
    @group(0) @binding(0) var<storage, read_write> data: array<f32>;

    @compute @workgroup_size(64)
    fn main(@builtin(global_invocation_id) id: vec3<u32>) {
      if (id.x < arrayLength(&data)) {
        data[id.x] = data[id.x] * 2.0;
      }
    }
  `,
});

const storage = device.createBuffer({
  size,
  usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST,
});
const staging = device.createBuffer({
  size,
  usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST,
});
device.queue.writeBuffer(storage, 0, input);

const pipeline = device.createComputePipeline({
  layout: 'auto',
  compute: { module, entryPoint: 'main' },
});
const bindGroup = device.createBindGroup({
  layout: pipeline.getBindGroupLayout(0),
  entries: [{ binding: 0, resource: { buffer: storage } }],
});

const encoder = device.createCommandEncoder();
const pass = encoder.beginComputePass();
pass.setPipeline(pipeline);
pass.setBindGroup(0, bindGroup);
pass.dispatchWorkgroups(Math.ceil(input.length / 64));
pass.end();
encoder.copyBufferToBuffer(storage, 0, staging, 0, size);
device.queue.submit([encoder.finish()]);

await staging.mapAsync(GPUMapMode.READ);
console.log(new Float32Array(staging.getMappedRange().slice())); // 2, 4, 6, ... 16
staging.unmap();
```

ポイントは3つです。

1. CPU は GPU のバッファを直接読めないので、`MAP_READ` 付きの staging バッファへコピーしてから `mapAsync` で読みます（MDN）。
2. `dispatchWorkgroups` の引数はワークグループ数です。要素数をワークグループのサイズ（ここでは 64）で割って切り上げます。端数のスレッドは範囲外に書かないよう、シェーダー側で `arrayLength` と比べています。
3. 描画パイプラインも、パイプライン・バインドグループ・エンコーダー・submit という同じ流れで書きます。

## 機能検出と fallback

WebGPU は HTTPS などのセキュアコンテキストでのみ使えます。また MDN の時点で Baseline には入っていません。`navigator.gpu` の有無を調べ、`requestAdapter()` が `null` を返す場合もあるので、両方を確認します。

```js
async function getDevice() {
  if (!navigator.gpu) return null;           // API 自体が無い
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) return null;                 // 使える GPU が無い、または無効化されている
  return adapter.requestDevice();
}

const device = await getDevice();
if (!device) {
  // WebGL 2 や CPU 実装に切り替える
}
```

## 対応状況

次の表は、[web.dev の記事](https://web.dev/blog/webgpu-supported-major-browsers)（2025年11月25日公開）と、[gpuweb の Implementation Status](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status)を、2026年12月4日に確認した内容です。ステータスは変わるので、最新は Wiki を見てください。

| ブラウザ | 出荷済み | 未対応・進行中 |
| --- | --- | --- |
| Chrome / Edge | Windows（D3D12）・macOS・ChromeOS は 113 から。Android は 121 から（Android 12 以上、Qualcomm / ARM GPU）。Linux は Intel Gen12 以上で 144 から | Linux の他の GPU、Windows ARM64 などはフラグが必要（Wiki による） |
| Firefox | Windows は 141。macOS の Apple Silicon は 145（macOS 26 以上）、147 で全バージョンの macOS | Linux は Nightly のみで、Mozilla は 2026 年の出荷を見込む（Wiki による）。Android はフラグ付き |
| Safari | macOS・iOS・iPadOS・visionOS の 26 | Linux・Android は対象外 |

補足です。

- Wiki には、Chromium で NVIDIA の Wayland 上の Linux を 147 から出荷とあります。Chrome チームは [Chrome 144 の解説](https://developer.chrome.com/blog/new-in-webgpu-144)で、Linux はまず Intel Gen12 以上から段階的に展開し、AMD・NVIDIA などへの拡大に期限は示していない、と述べています（2026年1月7日公開）。
- Firefox 147 のリリースノート（2026年1月13日にリリースチャンネルへ提供）に、Apple Silicon のすべての対応 macOS バージョンで WebGPU を有効にしたとあります。
- web.dev の見出しは「4つの主要ブラウザで対応」ですが、本文を読むと Linux・Android などに差があります。**「全ブラウザ対応」は、「全環境で使える」という意味ではありません。** 本番では機能検出と fallback が必要です。

## three.js の WebGPURenderer

three.js には `WebGPURenderer` があります。[公式ドキュメント](https://threejs.org/docs/pages/WebGPURenderer.html)によると、既定ではブラウザが WebGPU に対応していれば WebGPU バックエンドを使い、対応していなければ WebGL 2 バックエンドに fallback します。`forceWebGL: true` で WebGL 2 に固定することもできます。機能検出と fallback をライブラリ側が引き受けてくれる形です。使い方の詳細（import や初期化）は three.js の最新の例を確認してください。

## まとめ

- WebGPU は描画と compute の両方を扱う、WebGL の後継 API
- パイプライン・バインドグループ・コマンドエンコーダーで、GPU への命令を明示的に組み立てる
- 4大ブラウザに載ったが、Linux や Android などに差があるため、`navigator.gpu` と `requestAdapter()` の確認と fallback が必要
- three.js の `WebGPURenderer` は WebGL 2 へ自動で fallback する

GPU の描画パイプライン自体は、[GPUはどうやって画面を描くのか](/blog/gpu-rendering-pipeline)で解説しています。

## 参考資料

- [web.dev: WebGPU is now supported in major browsers](https://web.dev/blog/webgpu-supported-major-browsers)（2025年11月25日）
- [gpuweb Implementation Status](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status)
- [MDN: WebGPU API](https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API)
- [WebKit: News from WWDC25](https://webkit.org/blog/16993/news-from-wwdc25-web-technology-coming-this-fall-in-safari-26-beta/)
- [Firefox 147 リリースノート](https://www.firefox.com/en-US/firefox/147.0/releasenotes/)
- [Chrome Developers: What's New in WebGPU (Chrome 144)](https://developer.chrome.com/blog/new-in-webgpu-144)
- [three.js docs: WebGPURenderer](https://threejs.org/docs/pages/WebGPURenderer.html)
