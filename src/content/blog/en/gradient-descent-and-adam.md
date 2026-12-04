---
title: Gradient descent and the Adam optimizer, explained step by step
description: Gradient descent nudges parameters in the direction that lowers the loss. We trace what Momentum and Adam add, using the update rules and the original paper (Kingma & Ba, 2014).
category: ai
tags: [optimization]
topics: [gradient-descent]
publishedAt: 2026-12-04
---

# Gradient descent and the Adam optimizer, explained step by step

**Gradient descent lowers a loss function by repeatedly moving the parameters a small step against the gradient (the slope).** Adam is a refinement that scales each step using a running average of recent gradients and of their magnitudes. Kingma and Ba posted it to [arXiv](https://arxiv.org/abs/1412.6980) in December 2014, and it appeared at ICLR 2015.

This article walks through the update rules of SGD, Momentum and Adam and what each one fixes. The [visualizer](/en/learn/gradient-descent) lets you compare their paths on a 3D loss surface.

## The basics: gradient descent (SGD)

With parameters θ, loss L, learning rate η and gradient g = ∇L(θ), the update is:

```text
θ ← θ − η · g
```

SGD (stochastic gradient descent) computes g from a mini-batch instead of the full dataset. It adds noise but makes each step cheap.

It has two weak spots.

- In a long, narrow valley it zigzags between the walls and makes slow progress
- It uses one learning rate for every parameter, so it cannot adapt to directions with different gradient magnitudes

## Momentum: use past motion

Momentum smooths the gradient with an exponential moving average to build up speed. The zigzag components cancel while the component along the valley accumulates.

```text
m ← β·m + g
θ ← θ − η · m
```

(Implementations differ slightly in how coefficients are placed; this is a common form.)

## Adam: momentum plus per-parameter scaling

The Adam paper describes it as a first-order gradient-based method for stochastic objectives built on adaptive estimates of lower-order moments, and says it is simple to implement, computationally efficient, light on memory and invariant to diagonal rescaling of gradients. The update rules, in the same form as the pseudocode in the [PyTorch documentation](https://docs.pytorch.org/docs/2.15/generated/torch.optim.Adam.html), are:

```text
m_t = β1·m_{t-1} + (1 − β1)·g_t        # moving average of gradients (1st moment)
v_t = β2·v_{t-1} + (1 − β2)·g_t²       # moving average of squared gradients (2nd moment)
m̂_t = m_t / (1 − β1^t)                 # bias correction
v̂_t = v_t / (1 − β2^t)
θ_t = θ_{t-1} − lr · m̂_t / (√v̂_t + ε)
```

How to read it:

- **m (momentum)**: averages the recent gradient direction, the same role as in Momentum
- **v (scale)**: the average gradient magnitude. Dividing by √v makes parameters with large, swinging gradients move less and those with small gradients move more
- **Bias correction**: m and v start at 0, so early on they are biased toward 0. Dividing by (1 − β^t) corrects this, and the correction fades as t grows

PyTorch's defaults are lr = 0.001, betas = (0.9, 0.999) and eps = 1e-8. These are the framework's defaults; this article did not independently check whether they match the paper's recommendations.

## Choosing between them

| Method | Trait | Caveat |
| --- | --- | --- |
| SGD | Simple and light | Learning rate is hard to tune |
| Momentum | Dampens zigzag in valleys | Can overshoot |
| Adam | Auto-scales per parameter; usually needs less tuning | The paper aims for little tuning, yet in practice the learning rate may still need adjusting |

Which one is best depends on the problem, so this article does not rank them. Start on the visualizer and see how the three paths differ on the same surface.

## Practical tips

- The learning rate is the most influential hyperparameter: too large diverges, too small stalls
- If the loss turns NaN, lower the learning rate first
- To see what the trained weights are used for, try the [neural network training page](/en/learn/neural-network) and the [Transformer article](/en/blog/how-transformer-attention-works)

## Summary

- Gradient descent: move against the gradient
- Momentum: build speed by averaging gradients
- Adam: on top of momentum, adjust the step size per parameter by gradient magnitude

Change the learning rate and the method on the [visualizer](/en/learn/gradient-descent) and watch how the paths differ.
