---
title: What Is WebGPU? Browser Support Today and How It Differs from WebGL
description: WebGPU is the successor to WebGL, a web API for GPU rendering and compute. It now ships in Chrome, Edge, Firefox and Safari. Covers how it works, a compute example, and fallback.
category: web
tags: [graphics]
topics: [threejs-rendering]
publishedAt: 2026-12-04
---

# What Is WebGPU? Browser Support Today and How It Differs from WebGL

**WebGPU is a web API that lets a page use the GPU for both rendering and general-purpose computation, and it succeeds WebGL.** It is modeled on modern native APIs (Direct3D 12, Metal, Vulkan), and as of November 2025 it is supported in Chrome, Edge, Firefox and Safari. Coverage still varies by OS and GPU, though.

This article covers how WebGPU differs from WebGL, why compute shaders matter, a minimal example that doubles an array, feature detection and fallback with `navigator.gpu`, the per-browser status as I verified it on 2026-12-04, and three.js's `WebGPURenderer`. To see the rendering pipeline itself in action, try [How three.js and 3D rendering work](/en/learn/threejs-rendering).

## How it differs from WebGL

MDN describes WebGPU as the successor to WebGL. WebGL is based on OpenGL ES 2.0 and has no planned updates. WebGPU targets modern native GPU APIs (Direct3D 12, Metal, Vulkan), treats general-purpose computation as a first-class feature, and reduces CPU overhead when drawing many objects. WebKit likewise says that in Safari 26, WebGPU supersedes WebGL on macOS, iOS, iPadOS and visionOS and is preferred for new sites and apps.

| Aspect | WebGL | WebGPU |
| --- | --- | --- |
| Basis | OpenGL ES 2.0 family | Direct3D 12 / Metal / Vulkan family |
| General computation | Repurpose the drawing path (workarounds) | Dedicated compute pipelines |
| Shader language | GLSL | WGSL |
| State model | One global state machine | Objects: pipelines, bind groups |
| Issuing work | Executed per call | Record commands, then submit together |

The last two rows are my own summary. The main building blocks (per MDN):

- **Adapter (`GPUAdapter`) and device (`GPUDevice`)**: the adapter represents a physical GPU and its driver; the device is your app's logical handle to it.
- **Pipelines**: render pipelines (vertex and fragment stages) and compute pipelines (a compute stage), created explicitly up front.
- **Bind groups**: bind concrete resources such as buffers to the slots a shader uses.
- **Command encoders**: record commands, call `finish()` to get a command buffer, and hand it to the GPU with `device.queue.submit()`.

My interpretation is that this "decide everything at creation time" design lets validation and optimization happen early, which keeps per-frame CPU cost down.

## Why compute matters

In WebGL, general computation on the GPU required workarounds such as treating textures as inputs and outputs. WebGPU compute shaders process data in parallel across workgroups and write results into buffers. That makes it practical to offload work like the following to the GPU in the browser (these use cases are my own examples):

- neural-network inference (parallel matrix math)
- simulations such as particles or fluids
- image and video processing

## A minimal example: doubling an array

This walks the whole path: adapter, device, buffers, compute pipeline, dispatch, and readback. The structure follows MDN's compute example; the WGSL is mine. Run it in a secure context such as HTTPS.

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

Three things to notice:

1. The CPU cannot read GPU buffers directly. You copy into a `MAP_READ` staging buffer and read it with `mapAsync` (MDN).
2. `dispatchWorkgroups` takes a number of workgroups, so divide the element count by the workgroup size (64 here) and round up. The shader checks `arrayLength` so the extra threads do not write out of range.
3. Rendering follows the same flow: pipeline, bind group, encoder, submit.

## Feature detection and fallback

WebGPU is only available in secure contexts (HTTPS), and MDN notes it is not yet Baseline. Check for `navigator.gpu`, and also handle `requestAdapter()` returning `null`.

```js
async function getDevice() {
  if (!navigator.gpu) return null;           // the API is missing
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) return null;                 // no usable GPU, or disabled
  return adapter.requestDevice();
}

const device = await getDevice();
if (!device) {
  // switch to WebGL 2 or a CPU implementation
}
```

## Support status

The table below reflects what I read on 2026-12-04 in [web.dev's article](https://web.dev/blog/webgpu-supported-major-browsers) (published 2025-11-25) and the [gpuweb Implementation Status wiki](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status). This changes over time, so check the wiki for the latest.

| Browser | Shipped | Not yet / in progress |
| --- | --- | --- |
| Chrome / Edge | Windows (D3D12), macOS, ChromeOS since 113. Android since 121 (Android 12+, Qualcomm / ARM GPUs). Linux on Intel Gen12+ since 144 | Other Linux GPUs and Windows ARM64 need flags (per the wiki) |
| Firefox | Windows 141. macOS on Apple Silicon 145 (macOS 26+), all macOS versions in 147 | Linux is Nightly only; Mozilla expects to ship in 2026 (per the wiki). Android is behind a flag |
| Safari | macOS, iOS, iPadOS, visionOS 26 | Not available on Linux or Android |

Notes:

- The wiki lists NVIDIA on Linux Wayland as shipped in Chromium 147. In the [Chrome 144 post](https://developer.chrome.com/blog/new-in-webgpu-144) (published 2026-01-07), the Chrome team says it is rolling out Linux support carefully, starting with Intel Gen12+, and gives no timeline for AMD and NVIDIA.
- The Firefox 147 release notes (offered on the release channel on 2026-01-13) say WebGPU is enabled for Apple Silicon on all supported macOS versions.
- web.dev's headline says the four major browsers support WebGPU, but the details show gaps such as Linux and Android. **"Supported in all browsers" does not mean "works everywhere."** In production you still need feature detection and a fallback.

## three.js WebGPURenderer

three.js ships a `WebGPURenderer`. According to the [official docs](https://threejs.org/docs/pages/WebGPURenderer.html), by default it uses a WebGPU backend if the browser supports it and otherwise falls back to a WebGL 2 backend. Setting `forceWebGL: true` pins it to WebGL 2. The library takes care of detection and fallback for you. For import and initialization details, check the current three.js examples.

## Summary

- WebGPU is the successor to WebGL, covering both rendering and compute.
- You assemble GPU work explicitly from pipelines, bind groups and command encoders.
- It ships in all four major browsers, but Linux, Android and others lag, so check `navigator.gpu` and `requestAdapter()` and keep a fallback.
- three.js's `WebGPURenderer` falls back to WebGL 2 automatically.

For the GPU rendering pipeline itself, see [How a GPU draws to the screen](/en/blog/gpu-rendering-pipeline).

## References

- [web.dev: WebGPU is now supported in major browsers](https://web.dev/blog/webgpu-supported-major-browsers) (2025-11-25)
- [gpuweb Implementation Status](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status)
- [MDN: WebGPU API](https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API)
- [WebKit: News from WWDC25](https://webkit.org/blog/16993/news-from-wwdc25-web-technology-coming-this-fall-in-safari-26-beta/)
- [Firefox 147 release notes](https://www.firefox.com/en-US/firefox/147.0/releasenotes/)
- [Chrome Developers: What's New in WebGPU (Chrome 144)](https://developer.chrome.com/blog/new-in-webgpu-144)
- [three.js docs: WebGPURenderer](https://threejs.org/docs/pages/WebGPURenderer.html)
