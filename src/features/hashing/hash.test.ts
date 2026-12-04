import { describe, expect, it } from 'vitest'
import { bytesToHex, diffIndices, pbkdf2Sha256, sha256Text, toBits } from './hash'

describe('hash helpers', () => {
  it('SHA-256("abc") test vector', async () => {
    expect(bytesToHex(await sha256Text('abc'))).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  })
  it('toBits returns 256 bits MSB first', async () => {
    const bits = toBits(await sha256Text('abc'))
    expect(bits.length).toBe(256)
    expect(bits.slice(0, 8)).toEqual([1, 0, 1, 1, 1, 0, 1, 0]) // 0xba
  })
  it('diffIndices finds differing positions', () => {
    expect(diffIndices([0, 1, 1, 0], [0, 0, 1, 1])).toEqual([1, 3])
  })
  it('avalanche: one char change flips roughly half of the bits', async () => {
    const a = toBits(await sha256Text('hello'))
    const b = toBits(await sha256Text('hellp'))
    const d = diffIndices(a, b).length
    expect(d).toBeGreaterThan(90)
    expect(d).toBeLessThan(166)
  })
  it('PBKDF2-HMAC-SHA256 known vector (c=1)', async () => {
    const out = await pbkdf2Sha256('password', new TextEncoder().encode('salt'), 1)
    expect(bytesToHex(out)).toBe('120fb6cffcf8b32c43e7225256c4f837a86548c92ccc35480805987cb70be17b')
  })
})
