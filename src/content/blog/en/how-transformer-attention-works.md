---
title: 'How Transformer attention works: reading "Attention Is All You Need"'
description: Attention lets every position in a sequence weigh every other position through a weighted average. We check the Transformer paper's formula, architecture and cost, and relate them to today's LLMs.
category: ai
tags: [transformer, llm]
topics: [attention, neural-network]
publishedAt: 2026-12-04
---

# How Transformer attention works: reading "Attention Is All You Need"

**Attention computes, for each element of a sequence, a weighted average over all the other elements, with the weights saying how much each one matters.** The paper [Attention Is All You Need](https://arxiv.org/abs/1706.03762) (Vaswani et al., first submitted to arXiv in June 2017) showed that a sequence-transduction model, the Transformer, can be built from attention alone, with no recurrence (RNNs) and no convolutions.

This article walks through the paper's formula and architecture using the primary source: the roles of Query, Key and Value, multi-head attention, positional encoding, and the cost profile. You can try training a network yourself on the [neural network visualizer](/en/learn/neural-network).

## What the paper showed

- The abstract describes a model "based solely on attention mechanisms, dispensing with recurrence and convolutions entirely"
- On WMT 2014 translation it reports 28.4 BLEU for English-to-German (more than 2 BLEU above the previous best, including ensembles) and 41.8 BLEU for English-to-French with a single model, trained for 3.5 days on eight GPUs
- It also reports that the model generalizes to English constituency parsing

## Scaled dot-product attention

The paper's central formula is:

```text
Attention(Q, K, V) = softmax(Q Kᵀ / √d_k) V
```

- **Q (Query)**: a vector for "what am I looking for?"
- **K (Key)**: a vector with which each position says "this is what I contain"
- **V (Value)**: what each position actually hands over

The larger the dot product of Q and K, the more of that position's V is mixed in. Softmax makes the weights sum to one, and V is then averaged with those weights.

### Why divide by √d_k?

According to the paper's footnote, for large d_k the dot products grow large in magnitude and push softmax into regions with extremely small gradients, so the scores are scaled by 1/√d_k.

## Multi-head attention and the overall shape

The paper's base model uses these settings.

| Item | Value |
| --- | --- |
| Layers N (each in encoder and decoder) | 6 |
| d_model | 512 |
| Heads h | 8 |
| d_k = d_v | 64 |
| Feed-forward d_ff | 2048 |

Multi-head attention runs h attentions in parallel with different learned projections. The usual explanation is that each head can look at a different kind of relationship (say, nearby words vs. semantically related words). That interpretation is general understanding from later work, not a claim of the paper itself.

## Positional encoding

Attention is indifferent to the order of its inputs, so order has to be added separately. The paper adds sine and cosine functions to the input embeddings.

```text
PE(pos, 2i)   = sin(pos / 10000^(2i / d_model))
PE(pos, 2i+1) = cos(pos / 10000^(2i / d_model))
```

The authors chose the sinusoidal version because "it may allow the model to extrapolate to sequence lengths longer than the ones encountered during training."

## Masking in the decoder

A model that generates text left to right must not peek at future words. The paper masks the decoder's attention so that the prediction for position i depends only on known outputs at positions before i.

## How it differs from RNNs: cost

Table 1 of the paper compares the layer types (per layer).

| Layer type | Complexity | Sequential operations | Max path length |
| --- | --- | --- | --- |
| Self-attention | O(n²·d) | O(1) | O(1) |
| Recurrent | O(n·d²) | O(n) | O(n) |

Self-attention processes all positions at once, so it parallelizes well, and two distant words are connected in one step. The price is cost that grows with the square of the sequence length n. That property is at the root of why longer contexts get heavier.

## Relation to today's LLMs

It is common understanding that many of today's large language models build on the Transformer. The specifics of any given model (decoder-only or not, which refinements it adds) need to be checked in each vendor's technical report, and this article does not cover them. Two properties from the paper, parallel computation and the n² cost, still show up as design concerns when LLMs handle long contexts.

## Summary

- Attention is the weighted average softmax(QKᵀ/√d_k)V
- Without recurrence it parallelizes well, but costs grow with the square of the sequence length
- Position information and the decoder mask are added separately

Next, watch weights being updated on the [neural network visualizer](/en/learn/neural-network), then read the [gradient descent article](/en/blog/gradient-descent-and-adam) for the update rules. Together they connect the whole picture.
