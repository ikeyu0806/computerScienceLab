import { bytesToHex } from '../../lib/bytes'

export { bytesToHex }

export async function sha256Text(text: string): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))
}

/** バイト列を 0/1 の配列にする (MSB first)。SHA-256 なら 256 要素。 */
export function toBits(bytes: Uint8Array): number[] {
  const bits: number[] = []
  for (const b of bytes) for (let i = 7; i >= 0; i--) bits.push((b >> i) & 1)
  return bits
}

/** 2 つのビット列で異なる位置の添字 */
export function diffIndices(a: number[], b: number[]): number[] {
  const out: number[] = []
  const n = Math.min(a.length, b.length)
  for (let i = 0; i < n; i++) if (a[i] !== b[i]) out.push(i)
  return out
}

export async function pbkdf2Sha256(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<Uint8Array<ArrayBuffer>> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256)
  return new Uint8Array(bits)
}

export async function sha256Concat(salt: string, password: string): Promise<Uint8Array<ArrayBuffer>> {
  return sha256Text(salt + password)
}
