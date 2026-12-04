/**
 * WebAuthn の純粋な解析・検証ヘルパー。
 * ブラウザ API (navigator.credentials) には依存せず、WebCrypto のみを使う。
 */

import { base64urlToBytes, bytesToBase64url, bytesToHex, concatBytes, type Bytes } from '../../lib/bytes'

export { base64urlToBytes, bytesToBase64url, bytesToHex, concatBytes, type Bytes }

export async function sha256(data: Uint8Array<ArrayBuffer>): Promise<Bytes> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', data))
}

/**
 * ASN.1 DER の ECDSA 署名 (SEQUENCE { INTEGER r, INTEGER s }) を
 * WebCrypto が期待する raw 形式 r || s (各 `size` バイト、P-256 なら計 64 バイト) に変換する。
 */
export function derToRawEcdsa(der: Uint8Array, size = 32): Bytes {
  let pos = 0
  const readLen = (): number => {
    const first = der[pos++]
    if (first === undefined) throw new Error('DER: unexpected end')
    if (first < 0x80) return first
    const n = first & 0x7f
    if (n === 0 || n > 2) throw new Error('DER: unsupported length')
    let len = 0
    for (let i = 0; i < n; i++) {
      const b = der[pos++]
      if (b === undefined) throw new Error('DER: unexpected end')
      len = (len << 8) | b
    }
    return len
  }
  if (der[pos++] !== 0x30) throw new Error('DER: expected SEQUENCE')
  const seqLen = readLen()
  if (pos + seqLen > der.length) throw new Error('DER: bad sequence length')
  const readInt = (): Bytes => {
    if (der[pos++] !== 0x02) throw new Error('DER: expected INTEGER')
    const len = readLen()
    if (pos + len > der.length) throw new Error('DER: bad integer length')
    let v = der.slice(pos, pos + len)
    pos += len
    // 先頭の 0x00 (正数にするための符号バイト) を落とす
    while (v.length > 1 && v[0] === 0) v = v.slice(1)
    if (v.length > size) throw new Error('DER: integer too large')
    const out = new Uint8Array(size)
    out.set(v, size - v.length)
    return out
  }
  const r = readInt()
  const s = readInt()
  return concatBytes(r, s)
}

export interface AuthDataFlags {
  /** User Present */
  up: boolean
  /** User Verified */
  uv: boolean
  /** Backup Eligible (同期可能なパスキーか) */
  be: boolean
  /** Backup State (現在バックアップ・同期されているか) */
  bs: boolean
  /** Attested credential data を含む (登録時) */
  at: boolean
  /** Extension data を含む */
  ed: boolean
}

export interface ParsedAuthData {
  rpIdHashHex: string
  flagsByte: number
  flags: AuthDataFlags
  signCount: number
  attested?: { aaguidHex: string; credentialId: string }
}

export function parseFlags(byte: number): AuthDataFlags {
  return {
    up: (byte & 0x01) !== 0,
    uv: (byte & 0x04) !== 0,
    be: (byte & 0x08) !== 0,
    bs: (byte & 0x10) !== 0,
    at: (byte & 0x40) !== 0,
    ed: (byte & 0x80) !== 0,
  }
}

/** authenticatorData: rpIdHash(32) | flags(1) | signCount(4, BE) | [attestedCredentialData] | [extensions] */
export function parseAuthenticatorData(data: Uint8Array): ParsedAuthData {
  if (data.length < 37) throw new Error('authenticatorData is too short')
  const flagsByte = data[32]
  const flags = parseFlags(flagsByte)
  const signCount = ((data[33] << 24) | (data[34] << 16) | (data[35] << 8) | data[36]) >>> 0
  const result: ParsedAuthData = {
    rpIdHashHex: bytesToHex(data.slice(0, 32)),
    flagsByte,
    flags,
    signCount,
  }
  if (flags.at) {
    if (data.length < 55) throw new Error('attested credential data is truncated')
    const aaguidHex = bytesToHex(data.slice(37, 53))
    const idLen = (data[53] << 8) | data[54]
    if (data.length < 55 + idLen) throw new Error('credential id is truncated')
    result.attested = { aaguidHex, credentialId: bytesToBase64url(data.slice(55, 55 + idLen)) }
  }
  return result
}

export interface ClientData {
  type: string
  challenge: string
  origin: string
  crossOrigin?: boolean
}

export function parseClientDataJSON(bytes: Uint8Array): ClientData {
  const json: unknown = JSON.parse(new TextDecoder().decode(bytes))
  if (typeof json !== 'object' || json === null) throw new Error('clientDataJSON is not an object')
  const o = json as Record<string, unknown>
  if (typeof o.type !== 'string' || typeof o.challenge !== 'string' || typeof o.origin !== 'string') {
    throw new Error('clientDataJSON is missing type / challenge / origin')
  }
  return {
    type: o.type,
    challenge: o.challenge,
    origin: o.origin,
    crossOrigin: typeof o.crossOrigin === 'boolean' ? o.crossOrigin : undefined,
  }
}

/** COSE アルゴリズム識別子 */
export const COSE_ES256 = -7
export const COSE_RS256 = -257

export async function sha256Utf8(text: string): Promise<Bytes> {
  return sha256(new TextEncoder().encode(text))
}

/**
 * assertion の署名を検証する。署名対象は authenticatorData || SHA-256(clientDataJSON)。
 * ES256 の署名は DER なので raw (r||s) に変換してから verify する。RS256 はそのまま。
 */
export async function verifyAssertionSignature(args: {
  alg: number
  publicKeySpki: Uint8Array<ArrayBuffer>
  authenticatorData: Uint8Array
  clientDataJSON: Uint8Array<ArrayBuffer>
  signature: Uint8Array
}): Promise<boolean> {
  const { alg, publicKeySpki, authenticatorData, clientDataJSON, signature } = args
  const clientDataHash = await sha256(clientDataJSON)
  const signedData = concatBytes(authenticatorData, clientDataHash)
  if (alg === COSE_ES256) {
    const key = await crypto.subtle.importKey('spki', publicKeySpki, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify'])
    return crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, derToRawEcdsa(signature), signedData)
  }
  if (alg === COSE_RS256) {
    const key = await crypto.subtle.importKey(
      'spki',
      publicKeySpki,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify'],
    )
    return crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, concatBytes(signature), signedData)
  }
  throw new Error(`unsupported COSE algorithm: ${alg}`)
}
