/**
 * ページ内に置いた「疑似 Relying Party サーバ」。
 * 本物のサーバはいないので、チャレンジはメモリ、公開鍵は localStorage に持つ。
 * 検証ロジックはサーバ側で行うべき処理をそのまま書いてある。
 */
import {
  base64urlToBytes,
  bytesToBase64url,
  bytesToHex,
  COSE_ES256,
  COSE_RS256,
  parseAuthenticatorData,
  parseClientDataJSON,
  sha256Utf8,
  verifyAssertionSignature,
  type ClientData,
  type ParsedAuthData,
  type Bytes,
} from './webauthn'

const STORAGE_KEY = 'csl-passkey-demo-credentials'

export interface StoredCredential {
  id: string
  alg: number
  publicKeySpki: string
  signCount: number
  userName: string
}

export interface Check {
  id: string
  ok: boolean
  label: { ja: string; en: string }
  detail?: string
}

function loadAll(): StoredCredential[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const v: unknown = JSON.parse(raw)
    return Array.isArray(v) ? (v as StoredCredential[]) : []
  } catch {
    return []
  }
}

function saveAll(list: StoredCredential[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list))
  } catch {
    /* localStorage が使えない環境ではメモリ上だけで動かす */
    memoryFallback = list
  }
}
let memoryFallback: StoredCredential[] | null = null

export function listCredentials(): StoredCredential[] {
  return memoryFallback ?? loadAll()
}

export function clearCredentials() {
  memoryFallback = null
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    /* ignore */
  }
}

// サーバが発行して未使用のチャレンジ (使い切り)
const pending = new Map<string, 'webauthn.create' | 'webauthn.get'>()

export function randomBytes(n: number): Bytes {
  return crypto.getRandomValues(new Uint8Array(n))
}

function issueChallenge(type: 'webauthn.create' | 'webauthn.get'): Bytes {
  const c = randomBytes(32)
  pending.set(bytesToBase64url(c), type)
  return c
}

export function beginRegistration(userName: string): PublicKeyCredentialCreationOptions {
  return {
    challenge: issueChallenge('webauthn.create'),
    rp: { name: 'CS Lab passkey demo', id: location.hostname },
    user: { id: randomBytes(16), name: userName, displayName: userName },
    pubKeyCredParams: [
      { type: 'public-key', alg: COSE_ES256 },
      { type: 'public-key', alg: COSE_RS256 },
    ],
    authenticatorSelection: { residentKey: 'preferred', userVerification: 'preferred' },
    excludeCredentials: listCredentials().map((c) => ({ type: 'public-key', id: base64urlToBytes(c.id) })),
    timeout: 60000,
    attestation: 'none',
  }
}

export function beginAuthentication(): PublicKeyCredentialRequestOptions {
  return {
    challenge: issueChallenge('webauthn.get'),
    rpId: location.hostname,
    allowCredentials: listCredentials().map((c) => ({ type: 'public-key', id: base64urlToBytes(c.id) })),
    userVerification: 'preferred',
    timeout: 60000,
  }
}

/** challenge / origin / type の共通チェック。使ったチャレンジは必ず破棄する。 */
async function commonChecks(
  clientData: ClientData,
  expectedType: 'webauthn.create' | 'webauthn.get',
  authData: ParsedAuthData,
): Promise<Check[]> {
  const checks: Check[] = []
  checks.push({
    id: 'type',
    ok: clientData.type === expectedType,
    label: { ja: `clientDataJSON.type が ${expectedType}`, en: `clientDataJSON.type is ${expectedType}` },
    detail: clientData.type,
  })
  const issued = pending.get(clientData.challenge)
  pending.delete(clientData.challenge)
  checks.push({
    id: 'challenge',
    ok: issued === expectedType,
    label: {
      ja: 'チャレンジが自分の発行したもので、未使用 (リプレイ対策)',
      en: 'Challenge was issued by us and is unused (replay protection)',
    },
    detail: clientData.challenge,
  })
  checks.push({
    id: 'origin',
    ok: clientData.origin === location.origin,
    label: { ja: 'origin が期待値と一致 (フィッシング対策)', en: 'origin matches the expected value (anti-phishing)' },
    detail: `${clientData.origin} / expected ${location.origin}`,
  })
  const expectedRpIdHash = bytesToHex(await sha256Utf8(location.hostname))
  checks.push({
    id: 'rpIdHash',
    ok: authData.rpIdHashHex === expectedRpIdHash,
    label: { ja: 'rpIdHash = SHA-256(RP ID)', en: 'rpIdHash = SHA-256(RP ID)' },
    detail: authData.rpIdHashHex,
  })
  checks.push({
    id: 'up',
    ok: authData.flags.up,
    label: { ja: 'UP (ユーザーの在席) フラグが立っている', en: 'UP (user present) flag is set' },
  })
  return checks
}

export interface RegistrationInput {
  userName: string
  credentialId: string
  alg: number
  publicKeySpki: Uint8Array
  authenticatorData: Uint8Array
  clientDataJSON: Uint8Array
}

export async function finishRegistration(input: RegistrationInput) {
  const clientData = parseClientDataJSON(input.clientDataJSON)
  const authData = parseAuthenticatorData(input.authenticatorData)
  const checks = await commonChecks(clientData, 'webauthn.create', authData)
  checks.push({
    id: 'at',
    ok: authData.flags.at && authData.attested?.credentialId === input.credentialId,
    label: { ja: 'AT フラグがあり、認証器が資格情報 ID を証明している', en: 'AT flag set and credential ID is attested' },
  })
  checks.push({
    id: 'alg',
    ok: input.alg === COSE_ES256 || input.alg === COSE_RS256,
    label: { ja: '要求したアルゴリズム (ES256 / RS256) のいずれか', en: 'Algorithm is one we requested (ES256 / RS256)' },
    detail: String(input.alg),
  })
  const ok = checks.every((c) => c.ok)
  if (ok) {
    const list = listCredentials().filter((c) => c.id !== input.credentialId)
    list.push({
      id: input.credentialId,
      alg: input.alg,
      publicKeySpki: bytesToBase64url(input.publicKeySpki),
      signCount: authData.signCount,
      userName: input.userName,
    })
    saveAll(list)
  }
  return { ok, checks, clientData, authData }
}

export interface AuthenticationInput {
  credentialId: string
  authenticatorData: Uint8Array
  clientDataJSON: Uint8Array
  signature: Uint8Array
}

export async function finishAuthentication(input: AuthenticationInput) {
  const clientData = parseClientDataJSON(input.clientDataJSON)
  const authData = parseAuthenticatorData(input.authenticatorData)
  const checks = await commonChecks(clientData, 'webauthn.get', authData)
  const stored = listCredentials().find((c) => c.id === input.credentialId)
  checks.push({
    id: 'known',
    ok: stored !== undefined,
    label: { ja: '資格情報 ID が登録済み', en: 'Credential ID is registered' },
    detail: input.credentialId,
  })
  let sigOk = false
  let sigError: string | undefined
  if (stored) {
    try {
      sigOk = await verifyAssertionSignature({
        alg: stored.alg,
        publicKeySpki: base64urlToBytes(stored.publicKeySpki),
        authenticatorData: input.authenticatorData,
        clientDataJSON: new Uint8Array(input.clientDataJSON),
        signature: input.signature,
      })
    } catch (e) {
      sigError = e instanceof Error ? e.message : String(e)
    }
  }
  checks.push({
    id: 'signature',
    ok: sigOk,
    label: {
      ja: '署名が保存済みの公開鍵で検証できる',
      en: 'Signature verifies with the stored public key',
    },
    detail: sigError,
  })
  // signCount は 0 のまま変わらない認証器 (多くの同期パスキー) もある。両方 0 以外で後退していたら警告。
  const counterOk = !stored || (authData.signCount === 0 && stored.signCount === 0) || authData.signCount > stored.signCount
  checks.push({
    id: 'signCount',
    ok: counterOk,
    label: {
      ja: 'signCount が増加している (両方 0 の認証器は対象外)',
      en: 'signCount increased (not applicable when both are 0)',
    },
    detail: `${stored?.signCount ?? '-'} -> ${authData.signCount}`,
  })
  const ok = checks.every((c) => c.ok)
  if (ok && stored) {
    saveAll(listCredentials().map((c) => (c.id === stored.id ? { ...c, signCount: authData.signCount } : c)))
  }
  return { ok, checks, clientData, authData }
}
