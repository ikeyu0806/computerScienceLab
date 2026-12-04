---
title: OAuth 2.0 authorization code flow with PKCE, and why implicit is deprecated
description: The authorization code flow with PKCE is the standard way to use OAuth today, because a stolen code is useless without the verifier. Covers RFC 7636, RFC 9700 (BCP 240) and why implicit is avoided.
category: security
tags: [oauth, cryptography]
topics: [oauth-oidc]
publishedAt: 2026-12-04
---

# OAuth 2.0 authorization code flow with PKCE, and why implicit is deprecated

**The authorization code flow with PKCE is the standard way for an OAuth 2.0 client to get tokens today.** The authorization server first hands back only a short-lived authorization code, and the client must present a secret (the `code_verifier`) that only the party that started the request knows when it exchanges the code for an access token. A code stolen in transit cannot be redeemed.

This article explains how PKCE ([RFC 7636](https://www.rfc-editor.org/rfc/rfc7636.html), September 2015) works and why [RFC 9700](https://www.rfc-editor.org/rfc/rfc9700.html) (OAuth 2.0 Security Best Current Practice, BCP 240, January 2025) tells clients to avoid the implicit grant. You can follow the message order on the [OAuth & OpenID Connect visualizer](/en/learn/oauth-oidc).

## The authorization code flow

1. The app sends the user's browser to the authorization endpoint (with `client_id`, `redirect_uri`, `state`, `code_challenge`, and so on)
2. The user signs in at the authorization server and grants permission
3. The authorization server redirects the browser back to the `redirect_uri` with an authorization code
4. The app sends the code and the `code_verifier` to the token endpoint, from its backend or directly
5. The authorization server verifies them and returns an access token

The key points: the code **travels through the browser URL**, while the token is received over a **separate direct request**.

## What PKCE prevents

The attack RFC 7636 addresses is **authorization code interception** against public clients such as native apps. For example, a malicious app registers the same custom URI scheme as the legitimate app, captures the code from the redirect and exchanges it for an access token.

PKCE works like this.

- The client creates a random `code_verifier` for each request: 43 to 128 characters from letters, digits and `-` `.` `_` `~`. The RFC suggests base64url-encoding 32 random octets, which gives 43 characters
- The authorization request carries a `code_challenge` derived from it, using `S256` (the base64url SHA-256 hash) or `plain` (the verifier itself). The RFC recommends S256 and limits `plain` to clients that cannot use S256
- At the token exchange the client sends the `code_verifier`, and the server checks it against the challenge

A hash cannot be reversed, so seeing the challenge does not reveal the verifier. An attacker who steals the code does not know this one-time key and cannot redeem it.

## What RFC 9700 requires

RFC 9700 (January 2025, BCP 240) updates RFC 6749 and others and is the current best practice. The main points:

| Topic | What RFC 9700 says |
| --- | --- |
| PKCE | MUST for public clients; recommended for confidential clients. Authorization servers MUST support it and enforce the verifier when a challenge was sent |
| Downgrade defense | Reject a token request that carries a verifier when the authorization request had no challenge |
| Implicit | Clients SHOULD NOT use response types that return the access token in the authorization response (such as `token`) unless specific protections are in place |
| Redirect URIs | Exact string matching (the port of a localhost redirect for native apps is the exception) |
| Password grant | MUST NOT be used |
| CSRF | Prevent with `state`, PKCE, or the OIDC `nonce` |
| Access tokens | Do not put them in URI query parameters; restrict the audience and keep privileges minimal |

## Why implicit is avoided

The implicit grant **returned the access token directly** in the authorization response URL (the fragment). That puts the token on paths such as browser history and URLs, so a leak does much more damage. In the code flow the URL carries only a single-use code, which with PKCE is useless on its own. RFC 9700 asks clients not to use implicit-style flows that issue access tokens in the authorization response.

This reasoning is the author's summary of the RFC's requirements and common understanding; RFC 9700 contains a more detailed attack analysis.

## Where OAuth 2.1 stands

[OAuth 2.1](https://datatracker.ietf.org/doc/draft-ietf-oauth-v2-1/) is an IETF draft that consolidates these recommendations into one specification. As of this writing (December 2026) it was at draft-17, dated October 31, 2026, and is not yet an RFC. The draft leaves out the implicit and password grants and requires PKCE.

## Implementation checklist

- Use PKCE (S256) in every authorization code flow
- Register `redirect_uri` for exact matching
- Issue and verify `state`
- Do not use the implicit or password grants
- Use a well-tested OAuth library instead of hand-rolling

On the [visualizer](/en/learn/oauth-oidc), check which messages carry the `code_challenge` and the `code_verifier`. For a different authentication approach, see the [passkey article](/en/blog/what-is-a-passkey).
