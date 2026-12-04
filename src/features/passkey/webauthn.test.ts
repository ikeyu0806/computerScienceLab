import { describe, expect, it } from 'vitest'
import {
  base64urlToBytes,
  bytesToBase64url,
  bytesToHex,
  concatBytes,
  derToRawEcdsa,
  parseAuthenticatorData,
  parseClientDataJSON,
  sha256,
  verifyAssertionSignature,
  COSE_ES256,
} from './webauthn'

/** テスト用: raw r||s を DER に直す */
function rawToDer(raw: Uint8Array): Uint8Array {
  const enc = (v: Uint8Array): number[] => {
    let i = 0
    while (i < v.length - 1 && v[i] === 0) i++
    const t = Array.from(v.slice(i))
    if (t[0] >= 0x80) t.unshift(0)
    return [0x02, t.length, ...t]
  }
  const body = [...enc(raw.slice(0, 32)), ...enc(raw.slice(32))]
  return new Uint8Array([0x30, body.length, ...body])
}

describe('base64url', () => {
  it('round-trips and uses the URL alphabet', () => {
    const bytes = new Uint8Array([0xfb, 0xff, 0xfe, 0x01, 0x02])
    const s = bytesToBase64url(bytes)
    expect(s).toBe('-__-AQI')
    expect(base64urlToBytes(s)).toEqual(bytes)
  })
})

describe('derToRawEcdsa', () => {
  it('strips sign byte and pads short integers', () => {
    // r = 0x00 0x80 ... (33 bytes with sign byte), s = short (2 bytes)
    const r = new Uint8Array(33)
    r[1] = 0x80
    const der = new Uint8Array([0x30, 2 + 33 + 2 + 2, 0x02, 33, ...r, 0x02, 2, 0x01, 0x02])
    const raw = derToRawEcdsa(der)
    expect(raw.length).toBe(64)
    expect(raw[0]).toBe(0x80)
    expect(raw[62]).toBe(0x01)
    expect(raw[63]).toBe(0x02)
    expect(raw[40]).toBe(0)
  })
  it('rejects malformed input', () => {
    expect(() => derToRawEcdsa(new Uint8Array([0x31, 0]))).toThrow()
  })
})

describe('parseAuthenticatorData', () => {
  it('parses flags and signCount', () => {
    const data = new Uint8Array(37)
    data.fill(0xab, 0, 32)
    data[32] = 0x01 | 0x04 | 0x08 | 0x10
    data[33] = 0
    data[34] = 0
    data[35] = 1
    data[36] = 2
    const p = parseAuthenticatorData(data)
    expect(p.rpIdHashHex).toBe('ab'.repeat(32))
    expect(p.flags).toEqual({ up: true, uv: true, be: true, bs: true, at: false, ed: false })
    expect(p.signCount).toBe(258)
  })
  it('parses attested credential data', () => {
    const head = new Uint8Array(37)
    head[32] = 0x45
    const aaguid = new Uint8Array(16).fill(1)
    const id = new Uint8Array([9, 8, 7])
    const data = concatBytes(head, aaguid, new Uint8Array([0, 3]), id)
    const p = parseAuthenticatorData(data)
    expect(p.flags.at).toBe(true)
    expect(p.attested?.credentialId).toBe(bytesToBase64url(id))
    expect(p.attested?.aaguidHex).toBe('01'.repeat(16))
  })
  it('throws when too short', () => {
    expect(() => parseAuthenticatorData(new Uint8Array(10))).toThrow()
  })
})

describe('parseClientDataJSON', () => {
  it('extracts type, challenge, origin', () => {
    const b = new TextEncoder().encode('{"type":"webauthn.get","challenge":"abc","origin":"https://x.test","crossOrigin":false}')
    expect(parseClientDataJSON(b)).toEqual({ type: 'webauthn.get', challenge: 'abc', origin: 'https://x.test', crossOrigin: false })
  })
  it('throws on missing fields', () => {
    expect(() => parseClientDataJSON(new TextEncoder().encode('{"type":"x"}'))).toThrow()
  })
})

describe('verifyAssertionSignature (ES256)', () => {
  it('verifies a DER-encoded signature over authData || SHA-256(clientDataJSON)', async () => {
    const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
    const spki = new Uint8Array(await crypto.subtle.exportKey('spki', kp.publicKey))
    const authData = new Uint8Array(37).fill(3)
    const clientData = new TextEncoder().encode('{"type":"webauthn.get","challenge":"c","origin":"https://x.test"}')
    const signed = concatBytes(authData, await sha256(clientData))
    const raw = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, kp.privateKey, signed))
    const der = rawToDer(raw)
    const args = { alg: COSE_ES256, publicKeySpki: spki, authenticatorData: authData, clientDataJSON: clientData, signature: der }
    expect(await verifyAssertionSignature(args)).toBe(true)
    const tampered = new TextEncoder().encode('{"type":"webauthn.get","challenge":"d","origin":"https://x.test"}')
    expect(await verifyAssertionSignature({ ...args, clientDataJSON: tampered })).toBe(false)
    expect(bytesToHex(raw).length).toBe(128)
  })
})
