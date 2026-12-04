import { useState } from 'react'
import { useI18n } from '../../i18n'
import { Badge, Button, Panel } from '../../components/ui'
import {
  bytesToBase64url,
  bytesToHex,
  type ClientData,
  type ParsedAuthData,
} from './webauthn'
import {
  beginAuthentication,
  beginRegistration,
  clearCredentials,
  finishAuthentication,
  finishRegistration,
  listCredentials,
  type Check,
  type StoredCredential,
} from './mockServer'

interface DemoResult {
  kind: 'register' | 'authenticate'
  ok: boolean
  checks: Check[]
  clientData: ClientData
  clientDataText: string
  authData: ParsedAuthData
  extra: { label: string; value: string }[]
}

type Msg = { ja: string; en: string }

function describeError(e: unknown): Msg {
  const name = e instanceof DOMException ? e.name : e instanceof Error ? e.name : ''
  switch (name) {
    case 'NotAllowedError':
      return {
        ja: 'キャンセルされたか、タイムアウトしました (または対応する資格情報がありません)。',
        en: 'The request was cancelled or timed out (or no matching credential exists).',
      }
    case 'InvalidStateError':
      return {
        ja: 'この認証器にはすでに同じ資格情報が登録されています。',
        en: 'This authenticator already has a credential registered for this account.',
      }
    case 'SecurityError':
      return {
        ja: 'このドメインでは RP ID を使えません (IP アドレスや非セキュアなコンテキストでは動きません)。localhost か HTTPS のドメインで開いてください。',
        en: 'The RP ID is not valid for this origin (IP addresses and insecure contexts do not work). Open the site on localhost or an HTTPS domain.',
      }
    case 'NotSupportedError':
      return {
        ja: 'この環境は要求したアルゴリズムや認証器の種類に対応していません。',
        en: 'This environment does not support the requested algorithm or authenticator type.',
      }
    case 'AbortError':
      return { ja: '操作が中断されました。', en: 'The operation was aborted.' }
    default:
      return {
        ja: `予期しないエラー: ${e instanceof Error ? e.message : String(e)}`,
        en: `Unexpected error: ${e instanceof Error ? e.message : String(e)}`,
      }
  }
}

const FLAG_DEFS: { key: 'up' | 'uv' | 'be' | 'bs' | 'at' | 'ed'; name: string; ja: string; en: string }[] = [
  { key: 'up', name: 'UP', ja: 'ユーザー在席', en: 'User present' },
  { key: 'uv', name: 'UV', ja: 'ユーザー検証済み', en: 'User verified' },
  { key: 'be', name: 'BE', ja: '同期可能', en: 'Backup eligible' },
  { key: 'bs', name: 'BS', ja: 'バックアップ済み', en: 'Backup state' },
  { key: 'at', name: 'AT', ja: '資格情報データあり', en: 'Attested cred. data' },
  { key: 'ed', name: 'ED', ja: '拡張データあり', en: 'Extension data' },
]

function Mono({ children }: { children: string }) {
  return (
    <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-all rounded-md bg-slate-100 p-2 font-mono text-xs dark:bg-slate-800">
      {children}
    </pre>
  )
}

function ResultView({ r }: { r: DemoResult }) {
  const { tr } = useI18n()
  let pretty = r.clientDataText
  try {
    pretty = JSON.stringify(JSON.parse(r.clientDataText), null, 2)
  } catch {
    /* そのまま表示 */
  }
  return (
    <div className="mt-4 space-y-4">
      <p
        className={`rounded-md border px-3 py-2 text-sm font-semibold ${
          r.ok
            ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
            : 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200'
        }`}
      >
        {r.ok
          ? tr({
              ja: r.kind === 'register' ? '✔ サーバ検証に成功し、公開鍵を保存しました' : '✔ 署名の検証に成功しました (ログイン成功)',
              en: r.kind === 'register' ? '✔ Server verification passed; public key stored' : '✔ Signature verified (signed in)',
            })
          : tr({ ja: '✘ 検証に失敗しました', en: '✘ Verification failed' })}
      </p>

      <div className="grid gap-4 lg:grid-cols-2">
        <div>
          <h3 className="mb-1 text-sm font-semibold">clientDataJSON</h3>
          <Mono>{pretty}</Mono>
        </div>
        <div>
          <h3 className="mb-1 text-sm font-semibold">authenticatorData</h3>
          <dl className="space-y-1 text-xs">
            <div>
              <dt className="text-slate-500">rpIdHash</dt>
              <dd className="break-all font-mono">{r.authData.rpIdHashHex}</dd>
            </div>
            <div>
              <dt className="text-slate-500">flags</dt>
              <dd className="mt-1 flex flex-wrap gap-1.5">
                <span className="font-mono">0x{r.authData.flagsByte.toString(16).padStart(2, '0')}</span>
                {FLAG_DEFS.map((f) => {
                  const on = r.authData.flags[f.key]
                  return (
                    <span
                      key={f.key}
                      title={tr(f)}
                      className={`rounded px-1.5 py-0.5 font-mono ${
                        on
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200'
                          : 'bg-slate-100 text-slate-400 line-through dark:bg-slate-800 dark:text-slate-500'
                      }`}
                    >
                      {on ? '✔' : '✘'} {f.name}
                    </span>
                  )
                })}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">signCount</dt>
              <dd className="font-mono">{r.authData.signCount}</dd>
            </div>
            {r.extra.map((e) => (
              <div key={e.label}>
                <dt className="text-slate-500">{e.label}</dt>
                <dd className="break-all font-mono">{e.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <div>
        <h3 className="mb-1 text-sm font-semibold">{tr({ ja: 'サーバの検証項目', en: 'Server checks' })}</h3>
        <ul className="space-y-1 text-sm">
          {r.checks.map((c) => (
            <li key={c.id} className="flex gap-2">
              <span className={c.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                {c.ok ? '✔' : '✘'}
              </span>
              <span>
                {tr(c.label)}
                {c.detail && <span className="block break-all font-mono text-xs text-slate-500">{c.detail}</span>}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

export function PasskeyDemo() {
  const { tr } = useI18n()
  const [userName, setUserName] = useState('demo-user')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<Msg | null>(null)
  const [result, setResult] = useState<DemoResult | null>(null)
  const [creds, setCreds] = useState<StoredCredential[]>(() => listCredentials())

  const supported = typeof window !== 'undefined' && 'PublicKeyCredential' in window && !!navigator.credentials
  const secure = typeof window !== 'undefined' && window.isSecureContext

  const register = async () => {
    setBusy(true)
    setError(null)
    setResult(null)
    try {
      const options = beginRegistration(userName.trim() || 'demo-user')
      const cred = await navigator.credentials.create({ publicKey: options })
      if (!(cred instanceof PublicKeyCredential)) throw new Error('unexpected credential type')
      const res = cred.response as AuthenticatorAttestationResponse
      const spki = res.getPublicKey()
      const alg = res.getPublicKeyAlgorithm?.()
      const authData = res.getAuthenticatorData?.()
      if (!spki || alg === undefined || !authData) {
        throw new Error(
          'This browser does not implement getPublicKey() / getPublicKeyAlgorithm() / getAuthenticatorData() (WebAuthn Level 2+).',
        )
      }
      const r = await finishRegistration({
        userName: userName.trim() || 'demo-user',
        credentialId: cred.id,
        alg,
        publicKeySpki: new Uint8Array(spki),
        authenticatorData: new Uint8Array(authData),
        clientDataJSON: new Uint8Array(res.clientDataJSON),
      })
      setResult({
        kind: 'register',
        ok: r.ok,
        checks: r.checks,
        clientData: r.clientData,
        clientDataText: new TextDecoder().decode(res.clientDataJSON),
        authData: r.authData,
        extra: [
          { label: 'credentialId', value: cred.id },
          { label: 'AAGUID', value: r.authData.attested?.aaguidHex ?? '-' },
          { label: 'alg (COSE)', value: `${alg} (${alg === -7 ? 'ES256' : alg === -257 ? 'RS256' : '?'})` },
          { label: 'public key (SPKI, hex)', value: bytesToHex(new Uint8Array(spki)) },
          { label: 'transports', value: res.getTransports?.().join(', ') || '-' },
        ],
      })
      setCreds(listCredentials())
    } catch (e) {
      setError(describeError(e))
    } finally {
      setBusy(false)
    }
  }

  const authenticate = async () => {
    setBusy(true)
    setError(null)
    setResult(null)
    try {
      const options = beginAuthentication()
      const cred = await navigator.credentials.get({ publicKey: options })
      if (!(cred instanceof PublicKeyCredential)) throw new Error('unexpected credential type')
      const res = cred.response as AuthenticatorAssertionResponse
      const r = await finishAuthentication({
        credentialId: cred.id,
        authenticatorData: new Uint8Array(res.authenticatorData),
        clientDataJSON: new Uint8Array(res.clientDataJSON),
        signature: new Uint8Array(res.signature),
      })
      const sig = new Uint8Array(res.signature)
      setResult({
        kind: 'authenticate',
        ok: r.ok,
        checks: r.checks,
        clientData: r.clientData,
        clientDataText: new TextDecoder().decode(res.clientDataJSON),
        authData: r.authData,
        extra: [
          { label: 'credentialId', value: cred.id },
          { label: 'signature (DER, base64url)', value: bytesToBase64url(sig) },
          { label: 'signature length', value: `${sig.length} bytes (DER) -> 64 bytes (raw r||s)` },
          { label: 'userHandle', value: res.userHandle ? bytesToBase64url(new Uint8Array(res.userHandle)) : '-' },
        ],
      })
      setCreds(listCredentials())
    } catch (e) {
      setError(describeError(e))
    } finally {
      setBusy(false)
    }
  }

  const reset = () => {
    clearCredentials()
    setCreds([])
    setResult(null)
    setError(null)
  }

  return (
    <Panel title={tr({ ja: 'B. ライブデモ: 本物の WebAuthn API', en: 'B. Live demo: the real WebAuthn API' })}>
      <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">
        {tr({
          ja: 'このページ内に疑似サーバ (チャレンジはメモリ、公開鍵は localStorage) を置き、ブラウザ・OS の本物のパスキー機能を呼び出します。ES256 署名は WebCrypto でブラウザ内で実際に検証します。データはどこにも送信されません。',
          en: 'A simulated in-page server (challenges in memory, public keys in localStorage) drives your browser and OS\'s real passkey support. The ES256 signature is genuinely verified in the browser with WebCrypto. Nothing is sent anywhere.',
        })}
      </p>

      {!supported || !secure ? (
        <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
          {!supported
            ? tr({
                ja: 'このブラウザは WebAuthn (PublicKeyCredential) に対応していません。最新の Chrome / Safari / Firefox / Edge でお試しください。上のシーケンス図で流れを確認できます。',
                en: 'This browser does not support WebAuthn (PublicKeyCredential). Try a current Chrome, Safari, Firefox or Edge. The sequence diagram above still shows the flow.',
              })
            : tr({
                ja: 'WebAuthn は HTTPS (または localhost) でのみ動作します。',
                en: 'WebAuthn only works over HTTPS (or on localhost).',
              })}
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-sm">
              <span className="mb-1 block text-slate-600 dark:text-slate-400">{tr({ ja: 'ユーザー名', en: 'User name' })}</span>
              <input
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </label>
            <Button variant="primary" onClick={register} disabled={busy}>
              {tr({ ja: '1. パスキーを登録 (create)', en: '1. Register a passkey (create)' })}
            </Button>
            <Button variant="primary" onClick={authenticate} disabled={busy || creds.length === 0}>
              {tr({ ja: '2. 認証 (get) して署名を検証', en: '2. Authenticate (get) and verify' })}
            </Button>
            <Button onClick={reset} disabled={busy || creds.length === 0}>
              {tr({ ja: '保存した公開鍵を削除', en: 'Delete stored public keys' })}
            </Button>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {tr({
              ja: '登録済みの公開鍵 (疑似サーバ側):',
              en: 'Public keys on the simulated server:',
            })}{' '}
            <Badge>{creds.length}</Badge>
            {creds.length > 0 && (
              <span className="ml-2 break-all font-mono">{creds.map((c) => `${c.userName} / ${c.id.slice(0, 16)}...`).join(', ')}</span>
            )}
          </p>
        </>
      )}

      {busy && (
        <p className="mt-3 text-sm text-slate-500">
          {tr({ ja: 'ブラウザ / OS のダイアログで操作してください...', en: 'Follow the browser / OS prompt...' })}
        </p>
      )}
      {error && (
        <p className="mt-3 rounded-md border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200">
          {tr(error)}
        </p>
      )}
      {result && <ResultView r={result} />}
    </Panel>
  )
}
