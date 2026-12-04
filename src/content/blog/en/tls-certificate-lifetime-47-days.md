---
title: 'TLS certificate lifetimes drop to 47 days: SC-081 explained'
description: Under CA/Browser Forum ballot SC-081, public TLS certificates are capped at 47 days by 2029-03-15. The schedule, how browsers check certificates, why, and automation.
category: security
tags: [tls, cryptography]
topics: [web-request]
publishedAt: 2026-12-04
---

# TLS certificate lifetimes drop to 47 days: SC-081 explained

**Under CA/Browser Forum ballot SC-081, the maximum validity of publicly trusted TLS server certificates shrinks in steps from 398 days to 47 days.** The first step (200 days) took effect on 2026-03-15, so as of this article's date (2026-12-04) it is already in force.

This article covers what a certificate and a certificate chain are, how a browser checks them during the TLS handshake, why lifetimes are being cut, and what operators should do. For the whole connection flow, see [From URL to Rendered Page](/en/learn/web-request).

## The SC-081 schedule

I checked the dates and day counts against the CA/Browser Forum Baseline Requirements (BR; the latest version on GitHub is 2.3.2), sections 6.3.2 and 4.2.1. SC-081v3 finished voting on 2025-04-11 and became BR 2.1.5 on 2025-05-16. Apple proposed it, with Sectigo, Google Chrome and Mozilla endorsing.

| Certificate issued | Max validity | Max reuse of domain/IP validation |
| --- | --- | --- |
| Before 2026-03-15 | 398 days | 398 days |
| On or after 2026-03-15 | 200 days | 200 days |
| On or after 2027-03-15 | 100 days | 100 days |
| On or after 2029-03-15 | 47 days | 10 days |

Three notes:

- The date that counts is the **issuance date**. Certificates already issued do not get shorter midway.
- "Reuse" is how far back a CA may look for a previous domain-control validation when issuing a new certificate. At 10 days, domain validation becomes **nearly a per-issuance event**.
- The BR tells CAs not to issue at the exact limit: the SHOULD NOT value is one day less (for example 46 days in the final step).

The BR keeps being revised, so check the current version before building anything on these numbers.

## Certificates and chains

A TLS certificate is an X.509 document in which a certificate authority (CA) signs a statement that "this public key belongs to this domain name" (profiled in [RFC 5280](https://www.rfc-editor.org/rfc/rfc5280.html)). It is valid from `notBefore` to `notAfter`.

A server certificate cannot be trusted on its own. Trust is traced through a **chain**:

1. Server (end-entity) certificate: your domain's public key, signed by an intermediate CA
2. Intermediate CA certificate: signed by a root CA
3. Root CA certificate: already present in the browser's or OS's trust store

[RFC 8446](https://www.rfc-editor.org/rfc/rfc8446.html) (TLS 1.3) says the server's own certificate comes first in the `Certificate` message and each following certificate should certify the one before it. A certificate that names a trust anchor may be omitted.

## What the browser checks

In TLS 1.3 the server sends the chain plus a `CertificateVerify`: a signature over the handshake transcript, proving it holds the private key matching the certificate's public key (RFC 8446, sections 4.4.2 and 4.4.3). If verification fails, the handshake is aborted.

Here is a summary of the client's checks. It combines what RFC 8446 says with the general idea of path validation; it is my own summary, and implementations differ in the details.

| Check | What it means |
| --- | --- |
| Signature chain | Do signatures link the server certificate to a root in the trust store? |
| Validity period | Is the current time within `notBefore` and `notAfter`? |
| Name | Does the host name appear in `subjectAltName`? |
| Key possession | Does the `CertificateVerify` signature verify under the certificate's key? |
| Revocation | Has it been revoked? (depends on implementation and environment) |

The validity check needs only a clock. The revocation check needs outside information, and that is where the case for shorter lifetimes begins.

## Why shorten lifetimes?

Here are the main reasons given in SC-081's ballot description, with my interpretation marked as such.

**1. Relying on revocation alone does not work.** The ballot calls relying solely on revocation "untenable", citing the scalability, reliability and performance costs of certificate status services. There are two main ways to distribute revocation data:

| Method | How it works | Problem |
| --- | --- | --- |
| CRL | The CA publishes a signed list of revoked certificates | Lists grow large; data is stale between updates |
| OCSP | The client queries a CA responder per certificate | Responder operations; the CA can learn who visits which site |

Let's Encrypt ended OCSP for privacy and operational reasons and moved to CRLs only ([their announcement](https://letsencrypt.org/2024/12/05/ending-ocsp/); responders were turned off on 2025-08-06). Since revocation is imperfect, **a short-lived certificate caps the damage even if revocation never reaches the client.**

**2. Less stale data.** A certificate records facts at issuance time. The ballot argues that the longer a certificate lives, the more likely its contents diverge from reality, so shorter validity and shorter validation reuse raise average reliability.

**3. Cryptographic agility.** The ballot says a shorter maximum validity helps with moving smoothly to other algorithms when weaknesses appear. Applying this to the post-quantum transition, where long-lived certificates would not linger, is my own extension of that point.

**4. Bounded impact of key compromise.** If a private key leaks, the window in which it can impersonate you is at most the certificate's lifetime. This is my interpretation, not a point the ballot makes separately.

The ballot also says automation is not a panacea but certainly helps. The schedule assumes automation.

## What operators should do

Renewing a 47-day certificate by hand is not realistic. Three things matter.

**1. Automate with ACME.** ACME, standardized in [RFC 8555](https://www.rfc-editor.org/rfc/rfc8555.html) (March 2019), automates validation and issuance between a CA and an applicant. You place an order, prove control of the domain through a challenge (`http-01` or `dns-01`), submit a CSR, and download the certificate. From 2027-03-15 the BR also requires CAs to process the CAA `accounturi` and `validationmethods` parameters as defined in [RFC 8657](https://datatracker.ietf.org/doc/html/rfc8657), which lets you restrict issuance to a specific ACME account.

```bash
# Example: obtain a certificate with certbot and automate renewal
certbot certonly --webroot -w /var/www/html -d example.com
certbot renew --dry-run   # check that renewal works; run it from a systemd timer or cron in production
```

**2. Let the CA schedule renewals with ARI.** [RFC 9773](https://www.rfc-editor.org/rfc/rfc9773.html) (ACME Renewal Information, June 2025) lets the CA return a `suggestedWindow` with `start` and `end`. The client fetches it right after issuance and renews at a random time within the window. Shorter lifetimes concentrate renewals, so this lets the CA spread the load. The `Retry-After` header says when to check again, and clients must not check after the certificate has expired.

**3. Monitor.** Automation fails silently. These are my recommendations:

- Probe from outside and alert on the `notAfter` of the certificate actually being served, not on whether the renewal job succeeded
- Decide who is notified on failure, and schedule renewals well before expiry (for example with a third of the lifetime remaining) so you can retry
- Confirm that servers reload the new certificate after renewal
- Find every place where certificates are **installed by hand**: load balancers, CDNs, mail servers, internal systems

Systems that pin certificates or distribute them manually need review before the periods shrink.

## Summary

- SC-081 lowers the maximum validity to 200 days (issued from 2026-03-15), 100 days (2027-03-15) and 47 days (2029-03-15), and cuts domain-validation reuse to 10 days. The first step is already in effect.
- Browsers check the chain, validity, name and key possession. Revocation checking is imperfect, so short-lived certificates bound the damage instead.
- Operating this means automation with ACME and ARI, and monitoring the certificate actually served.

## References

- [Ballot SC-081v3 (CA/Browser Forum)](https://cabforum.org/2025/04/11/ballot-sc081v3-introduce-schedule-of-reducing-validity-and-data-reuse-periods/)
- [SC-081 pull request on GitHub (ballot rationale)](https://github.com/cabforum/servercert/pull/553)
- [Baseline Requirements (BR.md, GitHub)](https://github.com/cabforum/servercert/blob/main/docs/BR.md), sections 4.2.1 and 6.3.2
- [RFC 5280: X.509 certificate and CRL profile](https://www.rfc-editor.org/rfc/rfc5280.html)
- [RFC 8446: TLS 1.3](https://www.rfc-editor.org/rfc/rfc8446.html)
- [RFC 8555: ACME](https://www.rfc-editor.org/rfc/rfc8555.html)
- [RFC 9773: ACME Renewal Information (ARI)](https://www.rfc-editor.org/rfc/rfc9773.html)
- [Let's Encrypt: Ending OCSP Support in 2025](https://letsencrypt.org/2024/12/05/ending-ocsp/)
