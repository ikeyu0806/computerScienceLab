import { bytesToBase64url } from '../../lib/bytes'

/** RFC 7636: code_verifier は 43〜128 文字の unreserved 文字 [A-Za-z0-9-._~] */
export function generateCodeVerifier(byteLength = 32): string {
  return bytesToBase64url(crypto.getRandomValues(new Uint8Array(byteLength)))
}

/** code_challenge = BASE64URL(SHA-256(ASCII(code_verifier))) (S256) */
export async function codeChallengeS256(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  return bytesToBase64url(new Uint8Array(digest))
}

export function isValidVerifier(v: string): boolean {
  return /^[A-Za-z0-9\-._~]{43,128}$/.test(v)
}
