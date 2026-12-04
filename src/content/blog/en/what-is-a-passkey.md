---
title: What is a passkey? How it differs from a password
description: A passkey signs you in with public-key cryptography, so the server never stores a secret. Learn what is exchanged during registration and sign-in, and why passkeys resist phishing.
category: security
tags: [passkey, webauthn, cryptography]
topics: [passkey]
publishedAt: 2026-12-04
---

# What is a passkey? How it differs from a password

**A passkey replaces your password with a public-key cryptography key pair.** The private key never leaves your device (or password manager), and the server stores only the public key. Even if the server's data leaks, that data alone cannot be used to sign in.

This article covers how passkeys differ from passwords, what is exchanged during registration and sign-in, and why they resist phishing. On the [passkey visualizer](/en/learn/passkey) you can create a real passkey in your browser and follow the flow.

## Passwords vs. passkeys

| Aspect | Password | Passkey |
| --- | --- | --- |
| What the server stores | A hash of the password | A public key |
| What you send at sign-in | The password itself | A signature over a challenge |
| If you type it into a fake site | It is stolen | The signature is bound to the domain, so it is useless |
| Reuse risk | Yes | A separate key pair per site |

Passwords authenticate by having you and the server know the same secret. Passkeys authenticate because only you hold the private key, and the server can verify your signature with the public key. **There is no shared secret** — that is the fundamental difference.

## Registration

Passkeys are built on the W3C [Web Authentication (WebAuthn)](https://www.w3.org/TR/webauthn-3/) standard and FIDO Alliance's CTAP. Registration (`navigator.credentials.create()`) proceeds as follows.

1. The server issues a random **challenge** and a user ID
2. The browser asks the device's authenticator (the OS passkey manager, a security key, etc.) to generate a key pair
3. You verify yourself with a fingerprint, face, or PIN (user verification)
4. The authenticator creates a key pair dedicated to that site (its **RP ID**, usually the domain) and returns the public key and a credential ID
5. The server stores the public key and the credential ID

## Sign-in

At sign-in (`navigator.credentials.get()`), you prove who you are with a signature from your private key.

1. The server issues a fresh challenge
2. After verifying you, the authenticator signs data that includes the challenge and the RP ID with the private key
3. The server verifies the signature with the stored public key, and checks that the challenge is one it issued and that the origin is correct

Because the challenge changes every time, replaying a stolen signature does not work.

## Why passkeys resist phishing

The browser automatically includes **the origin of the page you are on** in the data passed to the authenticator. If a fake site `examp1e.com` asks you to sign in, your `example.com` passkey is not even offered, and even a signature produced there would fail the server's origin check. Unlike one-time codes, this protection does not depend on the user noticing anything.

## Synced vs. device-bound passkeys

- **Synced passkeys** sync across devices via iCloud Keychain, Google Password Manager, and similar services. They survive a phone upgrade
- **Device-bound passkeys** never leave a single authenticator, such as a security key. Losing it means losing the passkey, but control is stricter

Consumer services usually use synced passkeys; business systems with strict requirements often choose device-bound ones.

## Things to watch when adopting passkeys

- **Provide account recovery**: decide in advance how users who lose every device can get back in
- **Choose the RP ID carefully**: passkeys are bound to the RP ID, so changing domains later breaks existing passkeys
- **Leave server-side verification to a library**: signature formats and attestation are complex, so use a well-tested WebAuthn library

Start with the [visualizer](/en/learn/passkey) and step through the registration and sign-in messages one at a time.
