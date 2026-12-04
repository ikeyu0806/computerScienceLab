---
title: 'MCP 2026-07-28 explained: what the stateless core changes'
description: MCP is the shared protocol connecting LLM apps to external tools. Its 2026-07-28 revision drops the handshake and sessions so every request is self-contained. Here is what changed and what to do.
category: ai
tags: [ai-agent, llm]
publishedAt: 2026-12-04
---

# MCP 2026-07-28 explained: what the stateless core changes

**The 2026-07-28 revision of the Model Context Protocol (MCP) makes the protocol core stateless.** It removes per-connection sessions and the `initialize` handshake, so every request carries everything the server needs. As a result, you can run MCP servers behind a plain load balancer, on as many instances as you like.

This article first covers MCP basics (host, client and server; tools, resources and prompts; JSON-RPC; the stdio and Streamable HTTP transports). Then it explains why statelessness matters for scaling, and what changed in 2026-07-28 and what implementers should do, checking each point against the [official changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog) and the spec text.

## MCP basics: who talks to whom

According to the [specification overview](https://modelcontextprotocol.io/specification/2026-07-28), MCP uses JSON-RPC 2.0 messages between three roles.

| Role | Description (from the spec) |
| --- | --- |
| Host | The LLM application that initiates connections |
| Client | A connector inside the host application |
| Server | A service that provides context and capabilities |

A server can offer three kinds of features.

- **Tools**: functions the AI model can execute (fetch weather, run SQL, and so on)
- **Resources**: context and data for the user or the model to use
- **Prompts**: templated messages and workflows for users

For tools, a client lists them with `tools/list` and invokes one with `tools/call`.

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

There are two main transports (ways of carrying messages).

- **stdio**: the client launches the server as a subprocess and exchanges newline-delimited JSON-RPC over stdin and stdout ([stdio spec](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio)). It suits local tools.
- **Streamable HTTP**: the server exposes one HTTP endpoint (for example `https://example.com/mcp`) and the client sends each message as a POST ([Streamable HTTP spec](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)). It suits remote servers.

## Why statelessness matters

### The problem with stateful designs

In revisions up to 2025-11-25, a Streamable HTTP server could assign a session via the `Mcp-Session-Id` header, clients could open a standing stream with HTTP GET, and servers could send requests to the client over SSE (see "Earlier Streamable HTTP Revisions" in the [Streamable HTTP spec](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)).

What follows is general scaling background, not spec text. If session state lives in one server's memory, later requests must reach that same instance. The load balancer then needs **sticky sessions** (pinning a client to one backend). That brings familiar operational costs: state is lost when the instance dies, load becomes uneven, and scaling in means evicting live connections. Sharing state through an external store avoids this but makes the deployment heavier.

### What 2026-07-28 does instead

The [official release post](https://blog.modelcontextprotocol.io/posts/2026-07-28/) describes the change as moving from a bidirectional stateful protocol to a request/response stateless one. Any request can reach any server instance behind a plain round-robin load balancer, with no shared storage.

To make that work, each request carries what it needs.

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

(Abridged from the spec's example.) Note that the protocol version and client capabilities travel in `_meta` on every call.

| Aspect | Up to 2025-11-25 | 2026-07-28 |
| --- | --- | --- |
| Start | `initialize` handshake | None; each request carries version and capabilities |
| Sessions | Optional `Mcp-Session-Id` | Protocol-level sessions removed |
| Standing stream | HTTP GET stream | GET removed; replaced by `subscriptions/listen` |
| Server-initiated requests | Could be sent over SSE | Not allowed; embedded in results (MRTR) |
| Stream resumption | `Last-Event-ID` | Removed |

## What changed, in detail

This follows the changelog entry by entry.

### Sessions and handshake removed

The `Mcp-Session-Id` header and the `initialize` / `notifications/initialized` exchange are gone, and list endpoints such as `tools/list` no longer vary per connection (SEP-2567, SEP-2575). On a version mismatch the server returns `UnsupportedProtocolVersionError` and the client retries with a supported version.

What if a server needs state? The spec's guidance is to return an explicit **handle** (such as `basket_id`) from a creation tool and accept it as an argument in later calls. It adds that a handle is a name, not a capability: check authorization on every call, make handles opaque and hard to guess, and set a lifetime ([Stateful Tools in the Tools spec](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)).

### `server/discover`

Servers MUST implement `server/discover`, an RPC that advertises supported versions, capabilities and identity. Clients may call it first to pick a version, but need not. On stdio it also serves as a probe for legacy servers.

### Change notifications: `subscriptions/listen`

The HTTP GET endpoint and `resources/subscribe` are replaced by `subscriptions/listen`. The client POSTs the notification types it wants (such as `toolsListChanged`), and the response stream stays open to carry them.

### Server-to-client questions: MRTR

Previously a server could send its own request (such as `elicitation/create`) over SSE. With **Multi Round-Trip Requests (MRTR)**, the server instead returns a result with `resultType: "input_required"` and an `inputRequests` field. The client gathers the input and **retries the original request with `inputResponses`** (SEP-2322). No server has to hold a connection open waiting, which is what keeps this compatible with statelessness. The retry must use a new JSON-RPC `id`.

### Other changes that matter operationally

- SSE stream resumption (`Last-Event-ID`) is removed. If a response stream breaks, the in-flight request is lost and the client re-issues it with a new request ID.
- On HTTP, the `Mcp-Method` and `Mcp-Name` headers are required, so gateways and WAFs can route and rate-limit without parsing JSON bodies (SEP-2243). If headers and body disagree, the server rejects with `400` and `HeaderMismatch`.
- `tools/list` and similar results gain `ttlMs` and `cacheScope` for client caching (SEP-2549). Servers SHOULD return tools in a deterministic order.
- `ping`, `logging/setLevel` and `notifications/roots/list_changed` are removed. Log level is set per request in `_meta`.
- An error-code allocation policy reserves `-32020` to `-32099` for the MCP specification.

### Tasks become an extension; Roots, Sampling and Logging are deprecated

The experimental **Tasks** feature moved out of the core into the official extension `io.modelcontextprotocol/tasks`. It replaces the blocking `tasks/result` with polling via `tasks/get`, adds `tasks/update` for client-to-server input, and removes `tasks/list` (SEP-2663). Extensions are negotiated through an `extensions` field: clients declare them on each request, and servers declare them in their `server/discover` result.

**Roots, Sampling and Logging are deprecated** (SEP-2577). They keep working, but new implementations should not adopt them. The changelog suggests alternatives: tool parameters or resource URIs instead of Roots, direct LLM provider APIs instead of Sampling, and stderr (stdio) or OpenTelemetry instead of Logging.

The changelog also reclassifies the HTTP+SSE transport as Deprecated, and deprecates OAuth Dynamic Client Registration (RFC 7591) in favor of Client ID Metadata Documents.

## Deprecation policy and release cadence

The changelog says the revision adopts a feature lifecycle policy (SEP-2596) with a **minimum twelve-month deprecation window**. Deprecated does not mean gone.

The release cadence is not in the 2026-07-28 changelog. It comes from a separate official post dated November 11, 2026: specification releases follow a fixed six-month schedule, generally the last Tuesday of March and September, with the next one targeted for March 30, 2027. A proposal that is not ready moves to a later release rather than delaying the spec ([MCP release cycle](https://blog.modelcontextprotocol.io/posts/mcp-release-cycle/)).

## What implementers should do

This checklist is my own synthesis of the changelog and the compatibility sections.

**Servers**

1. Stop depending on `initialize` and session IDs; implement `server/discover`.
2. Read version and capabilities from each request's `_meta`. On HTTP, validate that `MCP-Protocol-Version`, `Mcp-Method` and `Mcp-Name` match the body.
3. Replace stateful behavior with explicit handles.
4. Replace server-initiated requests with `input_required` results.
5. To keep serving older clients, you may implement both eras (an `initialize` request selects legacy behavior). A modern-only server that receives `Mcp-Session-Id` should ignore it, and should answer GET or DELETE with `405`.

**Clients**

1. Put version and capabilities in `_meta` on every request.
2. To talk to older servers, probe with `server/discover` on stdio; on HTTP, send a modern request and inspect the body of a `400` before falling back to `initialize`.
3. Check `resultType` and retry when it is `input_required`.
4. Do not build new features on Roots, Sampling or Logging.

Note that a modern client talking to a legacy server can fail; the spec's compatibility matrix marks that combination "Fails".

On SDKs, the official post says the TypeScript, Python, Go and C# Tier 1 SDKs support 2026-07-28 at release, with Rust in beta. It also acknowledges some migration cost, especially for people who relied on session identifiers.

## Summary

- MCP has hosts, clients and servers talking JSON-RPC; servers offer tools, resources and prompts.
- 2026-07-28 removes `initialize` and sessions and puts version and capabilities in every request, so it scales horizontally without sticky sessions.
- State goes in explicit handles, server questions go through MRTR, and notifications go through `subscriptions/listen`.
- Tasks became an extension; Roots, Sampling and Logging are deprecated, with at least twelve months of notice.

## References

- [Key Changes (2026-07-28 changelog)](https://modelcontextprotocol.io/specification/2026-07-28/changelog)
- [MCP specification 2026-07-28 overview](https://modelcontextprotocol.io/specification/2026-07-28)
- [Streamable HTTP transport](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)
- [stdio transport](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio)
- [Versioning and Compatibility](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning)
- [Tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)
- [The 2026-07-28 MCP Specification (official blog)](https://blog.modelcontextprotocol.io/posts/2026-07-28/)
- [MCP release cycle (official blog, 2026-11-11)](https://blog.modelcontextprotocol.io/posts/mcp-release-cycle/)
