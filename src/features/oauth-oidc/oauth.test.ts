import { describe, expect, it } from 'vitest'
import { codeChallengeS256, generateCodeVerifier, isValidVerifier } from './pkce'
import { buildSampleIdToken, decodeJwt } from './jwt'

describe('PKCE', () => {
  it('matches the RFC 7636 Appendix B test vector', async () => {
    expect(await codeChallengeS256('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe(
      'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    )
  })
  it('generates valid verifiers', () => {
    const v = generateCodeVerifier()
    expect(v.length).toBe(43)
    expect(isValidVerifier(v)).toBe(true)
    expect(isValidVerifier('short')).toBe(false)
  })
})

describe('JWT decoding', () => {
  it('decodes the sample token', () => {
    const d = decodeJwt(buildSampleIdToken())
    expect(d.header.alg).toBe('RS256')
    expect(d.payload.iss).toBe('https://auth.example.com')
    expect(d.payload.aud).toBe('my-client-id')
  })
  it('rejects malformed tokens', () => {
    expect(() => decodeJwt('a.b')).toThrow()
  })
})
