---
title: 'Speculative decoding explained: faster LLM inference'
description: A small model drafts tokens and the large model verifies them in one pass, speeding up LLM inference without changing the output distribution. Covers the acceptance rule and tokens per step.
category: ai
tags: [llm, transformer]
topics: [attention]
publishedAt: 2026-12-04
---

# Speculative decoding explained: faster LLM inference

**Speculative decoding has a cheap "draft" propose several tokens ahead, then has the big target model verify them all in a single forward pass. The output distribution stays exactly that of the target model.** A modified rejection-sampling rule accepts or rejects each drafted token so that the result is statistically the same as sampling from the target directly.

This article covers why LLM decoding is slow (it is memory-bandwidth bound), the draft-then-verify loop, why the distribution is preserved, the formula for expected tokens per step, variants (prompt lookup, Medusa, EAGLE), and when the technique does not help. For the Transformer background, see the [attention visualizer](/en/learn/attention) and [How Transformer attention works](/en/blog/how-transformer-attention-works).

## Why decoding is slow

An autoregressive model's next token depends on the previous ones, so K tokens need K serial forward passes. The opening of Leviathan et al. says exactly this: decoding K tokens takes K serial runs of the model ([arXiv:2211.17192](https://arxiv.org/abs/2211.17192)).

Each of those passes is often limited by **memory bandwidth**, not arithmetic. Chen et al. state that Transformer sampling is typically memory-bandwidth bound (citing Shazeer, 2019), so the time per token is, to first order, proportional to the size of the parameters and the memory ([arXiv:2302.01318](https://arxiv.org/abs/2302.01318)). The reasons:

- With small batches, each linear layer handles few vectors, so reading the weight matrices dominates (the matmuls become memory bound).
- The KV cache, which holds keys and values of past tokens, also has to be read from memory every step.
- One pass advances one token, so the whole cost of streaming the parameters is paid for a single token.

Leviathan et al. make the same observation: large-model inference is often bottlenecked on memory bandwidth and communication rather than arithmetic, so spare compute may be available. Speculative decoding spends that spare compute to advance several tokens per weight read.

## Draft, then verify

Two models take part. Following the papers' notation, p is the target model's distribution (the big one) and q is the draft model's distribution (the small one).

1. The draft model generates γ tokens autoregressively. It is small, so this is fast.
2. The target model computes the distributions at all positions of prompt plus draft in **one parallel forward pass**, giving γ+1 distributions.
3. Going left to right, each drafted token is accepted or rejected.
4. At the first rejection, the target emits one corrected token and the step ends. If every token was accepted, the target emits one bonus token from its last distribution.

So each target run advances **at least 1 and at most γ+1 tokens**. The premise (Leviathan et al.) is that verifying γ+1 positions in parallel costs about the same wall time as one position, because the pass is memory bound and compute is available. Chen et al. likewise say that scoring a short continuation has latency comparable to sampling one token from the large model.

## Why the output distribution does not change

The acceptance rule is the heart of it. In Algorithm 1 of Leviathan et al., when the draft samples x ~ q(x):

- If q(x) ≤ p(x), **always accept**.
- If q(x) > p(x), **reject** with probability 1 − p(x)/q(x), i.e. accept with probability p(x)/q(x).
- On rejection, resample from the **adjusted distribution** p'(x) = norm(max(0, p(x) − q(x))).

Equivalently, the acceptance probability is min(1, p(x)/q(x)). Chen et al. present the same idea as a modified rejection sampling scheme.

Why does x end up distributed as p? The proof sketch in Leviathan et al.'s appendix: the probability that token x' is emitted is "accepted as x'" plus "rejected, then x' chosen by the correction".

- Accepted as x': q(x') · min(1, p(x')/q(x')) = min(q(x'), p(x'))
- Rejected, then x': (1 − β) · p'(x') = p(x') − min(q(x'), p(x')), where β is the expected acceptance probability and also the normalizer's complement (the normalizer is 1 − β)

The sum is p(x'). **No matter how good or bad the draft is, the output distribution is p**; a bad draft only makes you slower (the paper says any choice of draft model works). Chen et al. phrase the guarantee as holding "within hardware numerics": different computation graphs give different floating-point results, so even greedy decoding need not be bit-identical.

## How many tokens per step

Let α be the expected probability that a drafted token is accepted. Under the simplifying assumption that acceptances are i.i.d., Leviathan et al. show the number of tokens per target run is a capped geometric variable, with expectation (their Equation 1):

```text
E[tokens per step] = (1 − α^(γ+1)) / (1 − α)
```

α equals 1 − D_LK(p, q) = E[min(p, q)], i.e. how much p and q overlap. The paper reports α between 0.5 and 0.9 for draft models a couple of orders of magnitude smaller than the target.

Including the draft's cost, with c the ratio of one draft run's time to one target run's time, the expected wall-time improvement is (Theorem 3.8):

```text
speedup = (1 − α^(γ+1)) / ((1 − α)(γc + 1))
```

The table below is computed from the first formula (my calculation, assuming i.i.d. α).

| α \ γ | γ = 4 | γ = 8 |
| --- | --- | --- |
| 0.5 | 1.94 | 2.00 |
| 0.7 | 2.77 | 3.20 |
| 0.9 | 4.10 | 6.13 |

Two takeaways. With low α, a longer draft barely helps; with high α, looking further ahead pays off. And a large c hurts through the γc term, so the draft must be cheap. The paper shows an improvement exists for some γ when α > c (Corollary 3.9).

Arithmetic work goes up, because rejected drafts are wasted. In the paper's Table 1 (assuming c = 0), α = 0.8 with γ = 5 gives a 3.69x speedup at 1.63x the arithmetic operations. This is a way to **trade spare compute for time**.

## The verify loop in Python

`ps` and `qs` hold one probability distribution (a vocabulary-sized array) per position.

```python
import random

def speculative_step(target, draft, prefix, gamma):
    # 1. Draft proposes gamma tokens autoregressively (keep q for each)
    xs, qs = [], []
    ctx = list(prefix)
    for _ in range(gamma):
        q = draft(ctx)               # q(.|ctx)
        x = sample(q)
        xs.append(x); qs.append(q)
        ctx.append(x)

    # 2. One target pass yields distributions at gamma+1 positions
    ps = target(prefix, xs)          # len(ps) == gamma + 1

    # 3. Accept / reject from left to right
    out = []
    for i, x in enumerate(xs):
        p, q = ps[i], qs[i]
        if random.random() < min(1.0, p[x] / q[x]):
            out.append(x)            # accepted
        else:
            # 4. Rejected: draw one token from norm(max(0, p - q)) and stop
            resid = [max(0.0, pi - qi) for pi, qi in zip(p, q)]
            out.append(sample(normalize(resid)))
            return out
    # All accepted: bonus token from the target's last distribution
    out.append(sample(ps[gamma]))
    return out
```

A real implementation reuses the target's KV cache and discards the cache entries of rejected draft tokens.

## Variants: where the draft comes from

The classic setup needs a separate small model, which you must find, train and serve. Other approaches build the draft differently. The following is based on each paper's or page's own statements.

| Method | How the draft is made | Claim from the source |
| --- | --- | --- |
| Small draft model (Leviathan / Chen) | A smaller autoregressive model | 2-3x with identical outputs on T5-XXL (Leviathan); 2-2.5x on Chinchilla 70B in a distributed setup (Chen) |
| Prompt lookup | Find the latest n-gram in the prompt and propose the tokens that followed it; no extra model | Aimed at input-grounded tasks. In the author's experiments (Mistral-7B-Instruct, one A100 40GB, greedy) summarization and document QA averaged about 2.4x |
| Medusa | Extra decoding heads on the target itself, candidates verified with tree attention | Medusa-1 (frozen backbone) over 2.2x and lossless; Medusa-2 (joint training) 2.3-3.6x, as claimed |
| EAGLE | Autoregression at the feature level (second-to-top layer), fed a token sequence advanced one step to resolve uncertainty | 2.7-3.5x latency speedup on LLaMA2-Chat 70B, while maintaining the output distribution, as claimed |

Prompt lookup exploits tasks like summarization and code editing, where the output reuses phrases from the input, so n-gram matches are often right. Medusa avoids a second model by adding heads to the target. The paper also proposes a "typical acceptance" scheme to raise acceptance; that is a different rule from the strict rejection sampling above (check the paper's body for what it guarantees about the distribution). EAGLE starts from the observation that predicting features is easier than predicting tokens.

These multipliers are self-reported with different models, hardware, tasks and baselines, so do not rank the methods by them.

## When it does not help

- **Low acceptance**: if the draft's distribution is far from the target's (left side of the table), verification effort is wasted. Domain or language mismatch and high temperature make this more likely.
- **No spare compute**: the premise is that verifying γ+1 positions is nearly free. With large batches the pass is already closer to compute bound, and wasted work on rejected tokens directly lowers throughput. Chen et al. also note the KV cache can become a bandwidth bottleneck as batch size grows.
- **A heavy draft**: a large c makes the γc term bite, and the draft costs extra memory and placement effort.
- **Short outputs**: the target still runs at least once, so the gain is capped by the number of tokens.

In short, it is a **latency** technique, not a way to raise throughput on a busy large-batch server. That last sentence is my interpretation of the papers' assumptions (memory bound, compute available), not a quote.

## Summary

- Decoding advances one token per forward pass and is memory-bandwidth bound; spare compute can verify several tokens at once.
- Accepting with min(1, p/q) and resampling from norm(max(0, p − q)) keeps the output distribution identical to the target's.
- Expected tokens per step are (1 − α^(γ+1)) / (1 − α). It stops paying off with low α, a large c, or no spare compute.
- Variants differ in how the draft is made: separate model, n-gram lookup, Medusa heads, EAGLE.

## References

- Leviathan, Kalman, Matias. [Fast Inference from Transformers via Speculative Decoding](https://arxiv.org/abs/2211.17192) (arXiv:2211.17192; body read via the [HTML version](https://arxiv.org/html/2211.17192v2))
- Chen et al. [Accelerating Large Language Model Decoding with Speculative Sampling](https://arxiv.org/abs/2302.01318) (arXiv:2302.01318)
- Cai et al. [Medusa](https://arxiv.org/abs/2401.10774) (arXiv:2401.10774, abstract read)
- Li et al. [EAGLE](https://arxiv.org/abs/2401.15077) (arXiv:2401.15077, abstract read)
- [Prompt Lookup Decoding](https://github.com/apoorvumang/prompt-lookup-decoding) (GitHub)
