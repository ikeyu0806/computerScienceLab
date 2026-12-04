---
title: How Does a GPU Turn Triangles into Pixels? The Rendering Pipeline
description: A GPU transforms vertices, splits triangles into pixels, and picks each pixel's color and depth. Follow the pipeline from vertex shader to depth test, using the WebGPU spec and three.js.
category: web
tags: [graphics]
topics: [threejs-rendering]
publishedAt: 2026-12-04
---

# How Does a GPU Turn Triangles into Pixels? The Rendering Pipeline

**Real-time 3D rendering is a pipeline that transforms vertex positions, breaks triangles into pixels, and decides a color and depth for each pixel.** You write code for mainly two stages, the vertex shader and the fragment shader. Everything in between (clipping, rasterization, depth testing) is fixed-function: you can configure it, but you cannot rewrite it.

This article follows vertex data until it becomes pixels in the framebuffer. It covers the perspective projection matrix, a small WGSL shader, why GPUs suit massively parallel work, and what three.js does each frame. You can watch one triangle go through every stage in the pipeline stepper on [How three.js Renders 3D](/en/learn/threejs-rendering). The coordinate conventions come from the WebGPU specs ([W3C WebGPU](https://www.w3.org/TR/webgpu/), [WGSL](https://www.w3.org/TR/WGSL/)). Why WebGPU becoming available in every browser matters is covered in [the companion post on WebGPU in all browsers](/en/blog/webgpu-in-all-browsers).

## The pipeline at a glance

The WebGPU spec describes drawing as Vertex Processing, Primitive Assembly, Primitive Clipping, Rasterization, Fragment Processing, and Output Merging (§23.2). Here is the same flow in a table.

| Stage | Who controls it | What happens |
| --- | --- | --- |
| Vertex data | Your app | Vertices (position, color, normal, ...) and indices sit in buffers |
| Vertex shader | You | Runs once per vertex; outputs a clip-space position |
| Primitive assembly | Fixed function | Vertices are grouped into triangles, lines, or points |
| Clipping and perspective divide | Fixed function | Geometry outside the volume is cut; `x/w, y/w, z/w` gives NDC |
| Viewport transform | Fixed function | NDC is mapped to pixel coordinates |
| Rasterization | Fixed function | Finds the pixels a triangle covers (fragments) and interpolates vertex outputs |
| Fragment shader | You | Runs once per fragment; outputs a color |
| Output merging | Fixed function (configurable) | Depth test, blending, write to the framebuffer |

## The vertex shader and coordinate transforms

A vertex shader runs once per vertex and returns a **clip-space position, a four-component homogeneous coordinate `(x, y, z, w)`**. In WGSL that is the `@builtin(position)` output. The WGSL spec says an output `(x, y, z, w)` maps to `(x/w, y/w, z/w)` in WebGPU normalized device coordinates (NDC).

A vertex goes through three transforms:

1. **Model matrix**: local coordinates to world coordinates.
2. **View matrix**: world coordinates to coordinates relative to the camera.
3. **Projection matrix**: camera space to clip space. This is where perspective comes from.

The usual approach multiplies them into `MVP = P · V · M`, passes it as a uniform, and computes `clip = MVP · position`.

### The perspective projection matrix

Let `fovY` be the vertical field of view, `a` the aspect ratio, and `n` and `f` the distances to the near and far planes. The camera looks down -Z in a right-handed system, and `f₁ = 1 / tan(fovY / 2)`. With WebGPU's 0..1 depth range, the matrix (applied to column vectors from the left) is:

```text
        ⎡ f₁/a   0      0            0         ⎤
P_wgpu =⎢ 0      f₁     0            0         ⎥
        ⎢ 0      0   f/(n−f)    n·f/(n−f)      ⎥
        ⎣ 0      0     −1            0         ⎦
```

A quick check: a point at `z = −n` in camera space gives `z_clip = (f·(−n) + n·f)/(n−f) = 0` and `w = n`, so NDC z is 0. At `z = −f`, `z_clip = (−f² + n·f)/(n−f) = f` and `w = f`, so NDC z is 1. The near plane maps to 0 and the far plane to 1.

OpenGL-style APIs (WebGL) use an NDC z range of −1..1, so the third row becomes `[0, 0, −(f+n)/(f−n), −2fn/(f−n)]`. The WebGPU spec defines NDC as `-1.0 ≤ x ≤ 1.0`, `-1.0 ≤ y ≤ 1.0`, and `0.0 ≤ z ≤ 1.0`. It also notes that whether z = 0 or z = 1 is treated as the near plane is application specific, determined by the projection matrix, `depthClearValue`, and `depthCompare` together.

Note that `w = −z_view`, the distance from the camera. The later division by `w` is what makes distant objects smaller, and it is the heart of perspective.

### A minimal WGSL example

```wgsl
struct Uniforms {
  mvp : mat4x4<f32>,
};
@group(0) @binding(0) var<uniform> u : Uniforms;

struct VSOut {
  @builtin(position) clip : vec4<f32>,
  @location(0) color : vec3<f32>,
};

@vertex
fn vs(@location(0) position : vec3<f32>,
      @location(1) color : vec3<f32>) -> VSOut {
  var out : VSOut;
  out.clip = u.mvp * vec4<f32>(position, 1.0);
  out.color = color;
  return out;
}

@fragment
fn fs(in : VSOut) -> @location(0) vec4<f32> {
  return vec4<f32>(in.color, 1.0);
}
```

The vertex shader receives a position and color per vertex, writes the clip-space position to `@builtin(position)`, and passes the color through `@location(0)`. In the fragment shader, `in.color` is **the three vertex colors interpolated** for that pixel's position. The rasterizer does that interpolation.

## From clipping to NDC to pixels

After the vertex shader the work is fixed-function. In §23.2.4 of the WebGPU spec, primitives are clipped to the clip volume given by:

```text
−w ≤ x ≤ w,   −w ≤ y ≤ w,   0 ≤ z ≤ w
```

For `w > 0` this is the same as `−1 ≤ x/w ≤ 1` and so on in NDC. My reading of why clipping happens in clip space: you can discard out-of-view geometry before dividing, and vertices with `w` at or below zero are handled safely. The spec also says that with `unclippedDepth` enabled, no z clipping happens, and WGSL says a `w` of zero is a dynamic error.

After clipping, the **perspective divide** gives NDC, and the **viewport transform** gives framebuffer coordinates. The spec's formulas (`vp` is the viewport) are:

```text
framebuffer.x = vp.x + 0.5 × (ndc.x + 1) × vp.width
framebuffer.y = vp.y + 0.5 × (−ndc.y + 1) × vp.height
depth         = vp.minDepth + ndc.z × (vp.maxDepth − vp.minDepth)
```

Notice the flipped sign on `y`. NDC has +y up, but framebuffer coordinates start at the top-left and grow downward.

## Rasterization and the fragment shader

Rasterization determines which pixels a primitive affects. The vertex outputs (color, UVs, ...) are interpolated by pixel position and handed on as **fragments**. A fragment is a candidate for a pixel; several fragments can land on the same pixel.

The fragment shader computes each fragment's color. Texture lookups and lighting, most of what you think of as "how it looks," happen here. A fragment shader can also read `@builtin(position)` as an input: `xy` is the framebuffer position and `z` is the depth (WGSL spec).

## Depth test and blending

In output merging, each fragment is compared against the depth buffer (z-buffer). If it passes the pipeline's `depthCompare` function, its depth is written to the depth buffer and its color to the framebuffer. Only the nearest surface survives, whatever the draw order.

Transparency is different. Blending mixes a fragment with what is already there, so order matters and transparent objects need to be drawn back to front. That is why three.js keeps opaque and transparent objects in separate lists and sorts them differently.

### Depth precision

Depth after projection is not linear in distance. The three.js manual explains that the GPU's precision for deciding what is in front is spread between near and far, with fine precision near the camera and coarse precision far away. Making near extremely small and far extremely large causes distant surfaces to flicker or swap order (z-fighting).

## Why GPUs are massively parallel

A vertex shader runs per vertex and a fragment shader per fragment, each running the same program independently. Because the invocations do not depend on each other, a GPU can run huge numbers of them at once. Many GPUs do this in a SIMT style (Single Instruction, Multiple Threads), where groups of threads execute the same instruction together. This is general background rather than something from the specs, and group sizes vary by hardware.

When threads in a group take different sides of an `if`, the hardware effectively runs both paths one after another, which costs throughput. That is the origin of the common advice to limit branching and looping in shaders.

## What three.js does each frame

According to the three.js manual, you pass a Scene and a Camera to the renderer, and it draws the part of the scene inside the camera's frustum as a 2D image on the canvas. The basic pattern is calling `renderer.render(scene, camera)` from `requestAnimationFrame`. What follows is my summary based on the docs and source code.

1. **Scene graph traversal**: walk the tree from the `Scene`, passing each parent's transform to its children to get world matrices.
2. **Frustum culling**: if `Object3D.frustumCulled` is true (the default), objects outside the camera's frustum are not added to the render lists.
3. **Sorting the render lists**: objects go into opaque, transmissive, and transparent lists, ordered by `renderOrder`, material, and depth. Opaque is sorted near to far, transparent far to near (from `WebGLRenderer`'s source).
4. **Draw calls**: per object (really per geometry-and-material pair), a draw request is sent to the GPU.

The manual notes that each Mesh in three.js represents one or more requests to draw something, and drawing two things has more overhead than drawing one. That is why merging geometry is a common optimization for large scenes.

Frustum culling is CPU-side work, separate from the GPU's clipping. Culling is a coarse test that avoids submitting a draw at all; clipping is the exact cut the GPU performs. To drag the camera's frustum and see what falls inside, use the "Camera and projection" section of [the visualizer](/en/learn/threejs-rendering).

## Summary

- The vertex shader sends vertices to clip space with `MVP`; fixed-function stages convert to NDC (z is 0..1 in WebGPU) and then pixel coordinates.
- Rasterization breaks triangles into fragments and interpolates vertex values. The fragment shader picks colors, and the depth test keeps only the nearest.
- GPUs run vertices and fragments independently in huge parallel batches. three.js does the scene graph traversal, culling, and sorting before issuing draw calls.
- To see every coordinate change on a real triangle, use [the pipeline stepper](/en/learn/threejs-rendering).

## References

- [WebGPU (W3C)](https://www.w3.org/TR/webgpu/): §3.3 Coordinate Systems, §23.2 Rendering (Primitive Clipping, Rasterization, Output Merging)
- [WebGPU Shading Language (W3C)](https://www.w3.org/TR/WGSL/): the `position` built-in
- [three.js manual: Fundamentals](https://threejs.org/manual/#en/fundamentals), [Cameras](https://threejs.org/manual/#en/cameras), [Optimize Lots of Objects](https://threejs.org/manual/#en/optimize-lots-of-objects)
- [three.js docs: Object3D](https://threejs.org/docs/#Object3D), [WebGLRenderer](https://threejs.org/docs/#WebGLRenderer)
- [three.js source: WebGLRenderLists.js](https://github.com/mrdoob/three.js/blob/dev/src/renderers/webgl/WebGLRenderLists.js)
