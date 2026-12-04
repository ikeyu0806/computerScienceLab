---
title: 'HTTP/3 and QUIC explained: how they differ from TCP+TLS'
description: HTTP/3 runs over QUIC on UDP. Its streams are independent, so one lost packet no longer stalls other requests. We compare it with HTTP/2 using RFC 9000 and RFC 9114.
category: networking
tags: [http, tls]
topics: [hol-blocking, web-request, packet-journey]
publishedAt: 2026-12-04
---

# HTTP/3 and QUIC explained: how they differ from TCP+TLS

**HTTP/3 is HTTP carried over QUIC, a UDP-based transport, instead of TCP.** QUIC treats streams independently, so packet loss on one stream does not stop the others. It removes the head-of-line (HOL) blocking that HTTP/2 over TCP suffers from, at the transport layer.

Based on RFC 9000 (QUIC, May 2021) and RFC 9114 (HTTP/3, June 2022), this article covers how it differs from TCP+TLS, what actually changes about HOL blocking, QPACK, and how clients find HTTP/3. You can follow the connection sequence on [From URL to Rendered Page](/en/learn/web-request) and [A Packet's Journey](/en/learn/packet-journey).

## From TCP+TLS to QUIC

| Aspect | HTTP/2 (TCP + TLS) | HTTP/3 (QUIC) |
| --- | --- | --- |
| Transport | TCP | QUIC, carried in UDP datagrams |
| Encryption | TLS layered on top of TCP | QUIC integrates TLS 1.3 |
| Handshake | TCP first, then TLS | Transport and crypto parameters negotiated together |
| Multiplexing unit | HTTP/2 stream (invisible to TCP) | QUIC stream |
| Connection identity | Source/destination address and port | Connection ID |

Per RFC 9000, the QUIC handshake negotiates cryptographic and transport parameters together and uses TLS 1.3 for key agreement. Packets travel in UDP datagrams, which the RFC says eases deployment across existing networks.

## What changes about head-of-line blocking

RFC 9114 explains that with HTTP/2 over TCP, a lost or reordered packet stalls **all active transactions**, even those it did not affect, because TCP's loss recovery is unaware of HTTP/2's multiplexing.

HTTP/3 uses one QUIC stream per request-response pair. RFC 9000 states that QUIC provides no ordering between bytes on different streams, and RFC 9114 says "one stream that is blocked or suffers packet loss does not prevent progress on other streams."

One caveat: order is still kept inside a stream, so that stream itself waits for loss recovery. What goes away is the **spillover onto other streams**.

## QPACK: header compression, redone

HTTP/2's HPACK assumes data arrives in order. QUIC does not guarantee ordering across streams, so HTTP/3 uses QPACK. It updates its table over separate unidirectional streams and lets the encoder control how much blocking compression can cause, trading compression efficiency against latency.

## Connection IDs and migration

QUIC identifies a connection by connection ID, so a connection can move to a new network path when addresses change (say, from Wi-Fi to cellular). According to RFC 9000, only clients can migrate in this version of QUIC.

## A caution on 0-RTT

When resuming, a client can send application data in its very first flight (0-RTT). RFC 9000 states that 0-RTT offers no protection against replay attacks, so requests with side effects need care.

## How clients find HTTP/3

Clients select `h3` in the TLS ALPN extension. Servers can advertise HTTP/3 availability through the `Alt-Svc` header, among other means (RFC 9114).

## Summary

- HTTP/3 is HTTP over QUIC (UDP-based, with TLS 1.3 built in)
- Streams are independent, so loss does not spill over to other requests
- Header compression is QPACK, migration relies on connection IDs, and 0-RTT carries replay risk

Sources: [RFC 9000](https://www.rfc-editor.org/rfc/rfc9000.html) and [RFC 9114](https://www.rfc-editor.org/rfc/rfc9114.html).
