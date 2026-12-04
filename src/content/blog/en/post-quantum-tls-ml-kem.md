---
title: 'Post-quantum TLS: ML-KEM and the hybrid X25519MLKEM768 key exchange'
description: 'ML-KEM (FIPS 203) is a key-encapsulation mechanism built to resist quantum computers. TLS 1.3 uses it as X25519MLKEM768, standardized in RFC 10024. How it works and where it is deployed.'
category: security
tags: [post-quantum, tls, cryptography]
topics: [web-request]
publishedAt: 2026-12-04
---

# Post-quantum TLS: ML-KEM and the hybrid X25519MLKEM768 key exchange

**ML-KEM is a key-encapsulation mechanism (KEM), standardized by NIST as FIPS 203, that aims to stay secure against quantum computers.** In TLS 1.3 it is used in a hybrid key exchange called `X25519MLKEM768`, which combines classic X25519 with ML-KEM-768 and became IETF [RFC 10024](https://www.rfc-editor.org/rfc/rfc10024.html) (Proposed Standard) in August 2026.

This article explains what ML-KEM is, why TLS uses a hybrid instead of a replacement, what `X25519MLKEM768` actually sends on the wire, and where it is deployed. You can follow the whole TLS handshake on the [From URL to Rendered Page visualizer](/en/learn/web-request).

## What is ML-KEM?

- NIST published the final [FIPS 203](https://csrc.nist.gov/pubs/fips/203/final) on August 13, 2024. It is a KEM for establishing a shared key using public-key techniques
- Its security is related to the difficulty of the lattice-based Module Learning with Errors problem
- It has three parameter sets, ML-KEM-512, ML-KEM-768 and ML-KEM-1024, in order of increasing security strength and decreasing performance

A KEM works like this: the sender encapsulates a fresh shared key under the recipient's public key, and the recipient decapsulates it with the private key. That is not symmetric like Diffie-Hellman, but it fits neatly into TLS 1.3's key-exchange slot.

This article covers **key exchange** only. Making the authentication side (certificate signatures) quantum-resistant is a separate topic.

## Why a hybrid?

RFC 10024 follows the idea that a hybrid combines several key-exchange algorithms so that security holds "as long as at least one of the component algorithms remains secure." ML-KEM is relatively new, so if a flaw is found, the widely deployed X25519 is still there. Conversely, if a quantum computer breaks X25519 someday, ML-KEM still protects the session.

## What X25519MLKEM768 sends

RFC 10024 defines three hybrid groups.

| Group | Codepoint | Recommended |
| --- | --- | --- |
| X25519MLKEM768 | 4588 (0x11EC) | Y |
| SecP256r1MLKEM768 | 4587 (0x11EB) | N |
| SecP384r1MLKEM1024 | 4589 (0x11ED) | N |

For `X25519MLKEM768`, the key shares are:

- Client: the ML-KEM-768 encapsulation key (1184 bytes) plus the X25519 public value (32 bytes), 1216 bytes in total
- Server: the ML-KEM ciphertext (1088 bytes) plus the X25519 public value (32 bytes), 1120 bytes in total
- Shared secret: the ML-KEM secret followed by the X25519 secret, 64 bytes, fed into the TLS 1.3 key schedule

An X25519-only share is 32 bytes, so the ClientHello grows noticeably. The RFC notes that the share order is reversed relative to the RFC 9954 naming convention for historical reasons.

## Browser and CDN adoption

- In its [September 2024 post](https://security.googleblog.com/2024/09/a-new-path-for-kyber-on-web.html), Google explained that Chrome would move from the draft Kyber to the final ML-KEM. The final version is incompatible with the earlier Kyber, and Chrome does not support both at once. The codepoint stays 0x11EC, and the switch was planned for Chrome 131
- Cloudflare's [2025 Year in Review](https://blog.cloudflare.com/radar-2025-year-in-review/) reports that the share of human web traffic that is post-quantum encrypted nearly doubled during 2025, from 29% at the start of the year to 52% in early December. It ties part of the growth to iOS 26 (mid-September): iOS requests with post-quantum support rose from just under 2% to 11% within four days, and exceeded 25% by early December

These figures measure traffic reaching Cloudflare, not the whole internet.

## What developers should keep in mind

- **Do not implement it yourself.** The normal path is updating your TLS library, CDN or load balancer. The RFC also recommends side-channel-resistant implementations
- **Do not mix up draft Kyber and final ML-KEM.** They are incompatible, so stale configuration or middleboxes can be a suspect when connections fail
- **The ClientHello gets bigger.** A key share of about 1.2 KB may occasionally collide with old middleboxes (this is the author's inference; no source is cited)

## Summary

- ML-KEM (FIPS 203) is a lattice-based KEM
- In TLS 1.3 it is standardized as `X25519MLKEM768` in RFC 10024, combined with X25519
- Deployment has largely progressed through browser and CDN updates

Open the [visualizer](/en/learn/web-request) first to see where the key exchange sits in the TLS 1.3 handshake. That makes it clear where ML-KEM plugs in.
