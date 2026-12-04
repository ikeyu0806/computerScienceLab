import { base64urlToBytes, bytesToBase64url } from '../../lib/bytes'

export interface DecodedJwt {
  headerB64: string
  payloadB64: string
  signatureB64: string
  header: Record<string, unknown>
  payload: Record<string, unknown>
}

function decodeJsonPart(part: string): Record<string, unknown> {
  const v: unknown = JSON.parse(new TextDecoder().decode(base64urlToBytes(part)))
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error('JWT part is not a JSON object')
  return v as Record<string, unknown>
}

/** 署名は検証しない。単に base64url をほどくだけ。 */
export function decodeJwt(token: string): DecodedJwt {
  const parts = token.trim().split('.')
  if (parts.length !== 3) throw new Error('A JWS has exactly 3 dot-separated parts')
  const [headerB64, payloadB64, signatureB64] = parts
  return { headerB64, payloadB64, signatureB64, header: decodeJsonPart(headerB64), payload: decodeJsonPart(payloadB64) }
}

function encodeJson(o: unknown): string {
  return bytesToBase64url(new TextEncoder().encode(JSON.stringify(o)))
}

/** 学習用のサンプル ID トークン。署名はダミーで、検証には通らない。 */
export function buildSampleIdToken(): string {
  const header = { alg: 'RS256', typ: 'JWT', kid: 'key-2026-01' }
  const payload = {
    iss: 'https://auth.example.com',
    sub: '248289761001',
    aud: 'my-client-id',
    exp: 1893456000,
    iat: 1893452400,
    nonce: 'n-0S6_WzA2Mj',
    auth_time: 1893452390,
    name: 'Jane Doe',
    email: 'jane@example.com',
  }
  const sig = bytesToBase64url(new TextEncoder().encode('dummy-signature-for-illustration-only'))
  return `${encodeJson(header)}.${encodeJson(payload)}.${sig}`
}
