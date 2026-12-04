import { useMemo, useState } from 'react'
import { useI18n } from '../../i18n'
import { Panel } from '../../components/ui'
import { buildSampleIdToken, decodeJwt } from './jwt'

const CLAIM_HELP: Record<string, { ja: string; en: string }> = {
  iss: { ja: '発行者 (検証: 期待する OP と一致)', en: 'Issuer (check: equals the expected OP)' },
  sub: { ja: 'ユーザーの一意な識別子', en: 'Unique user identifier' },
  aud: { ja: '対象クライアント (検証: 自分の client_id を含む)', en: 'Audience (check: contains your client_id)' },
  exp: { ja: '有効期限 (検証: 現在時刻より後)', en: 'Expiry (check: in the future)' },
  iat: { ja: '発行時刻', en: 'Issued at' },
  nonce: { ja: '認可リクエストで送った値 (検証: 一致)', en: 'Value from the request (check: equal)' },
  auth_time: { ja: 'ユーザーが認証した時刻', en: 'Time the user authenticated' },
}

export function JwtDecoder() {
  const { tr } = useI18n()
  const sample = useMemo(() => buildSampleIdToken(), [])
  const [token, setToken] = useState(sample)

  const decoded = useMemo(() => {
    try {
      return { ok: true as const, value: decodeJwt(token) }
    } catch (e) {
      return { ok: false as const, error: e instanceof Error ? e.message : String(e) }
    }
  }, [token])

  const parts = token.trim().split('.')

  return (
    <Panel title={tr({ ja: 'JWT (ID トークン) デコーダ', en: 'JWT (ID token) decoder' })}>
      <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">
        {tr({
          ja: 'ID トークンは header.payload.signature の 3 つを base64url で並べた JWT です。下はサンプルです (署名はダミー)。自分のトークンを貼って試すこともできますが、トークンは機密情報なので本番のものは貼らないでください。',
          en: 'An ID token is a JWT: header.payload.signature, each base64url-encoded. The sample below has a dummy signature. You can paste your own, but never paste production tokens, as they are credentials.',
        })}
      </p>
      <textarea
        value={token}
        onChange={(e) => setToken(e.target.value)}
        rows={4}
        spellCheck={false}
        aria-label="JWT"
        className="w-full rounded-md border border-slate-300 bg-white p-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
      />
      {parts.length === 3 && (
        <p className="mt-2 break-all font-mono text-xs leading-relaxed">
          <span className="text-rose-600 dark:text-rose-400">{parts[0]}</span>
          <span className="text-slate-400">.</span>
          <span className="text-violet-600 dark:text-violet-400">{parts[1]}</span>
          <span className="text-slate-400">.</span>
          <span className="text-sky-600 dark:text-sky-400">{parts[2]}</span>
        </p>
      )}
      <p className="mt-1 text-xs text-slate-500">
        <span className="text-rose-600 dark:text-rose-400">■ header</span>{' '}
        <span className="text-violet-600 dark:text-violet-400">■ payload</span>{' '}
        <span className="text-sky-600 dark:text-sky-400">■ signature</span>
      </p>

      {decoded.ok ? (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div>
            <h3 className="mb-1 text-sm font-semibold text-rose-600 dark:text-rose-400">HEADER</h3>
            <pre className="overflow-auto rounded-md bg-slate-100 p-2 font-mono text-xs dark:bg-slate-800">
              {JSON.stringify(decoded.value.header, null, 2)}
            </pre>
            <p className="mt-1 text-xs text-slate-500">
              {tr({
                ja: 'alg は署名アルゴリズム、kid は JWKS から公開鍵を選ぶための ID。',
                en: 'alg is the signature algorithm; kid picks the public key from the JWKS.',
              })}
            </p>
          </div>
          <div>
            <h3 className="mb-1 text-sm font-semibold text-violet-600 dark:text-violet-400">PAYLOAD</h3>
            <table className="w-full text-xs">
              <tbody>
                {Object.entries(decoded.value.payload).map(([k, v]) => {
                  const isTime = (k === 'exp' || k === 'iat' || k === 'auth_time') && typeof v === 'number'
                  return (
                    <tr key={k} className="border-b border-slate-200 align-top dark:border-slate-800">
                      <td className="py-1 pr-2 font-mono font-semibold">{k}</td>
                      <td className="py-1 pr-2 break-all font-mono">
                        {JSON.stringify(v)}
                        {isTime && <span className="block text-slate-500">{new Date((v as number) * 1000).toISOString()}</span>}
                      </td>
                      <td className="py-1 text-slate-500">{CLAIM_HELP[k] ? tr(CLAIM_HELP[k]) : ''}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <p className="mt-3 text-sm text-rose-600 dark:text-rose-400">
          {tr({ ja: 'デコードできません: ', en: 'Cannot decode: ' })}
          {decoded.error}
        </p>
      )}

      <p className="mt-4 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
        {tr({
          ja: '注意: デコードは検証ではありません。base64url は暗号化ではなく誰でも読めます。信頼するには、発行者の公開鍵 (JWKS) で署名を検証し、iss / aud / exp / nonce を確認する必要があります。このデコーダは署名を検証しません。',
          en: 'Note: decoding is not verifying. base64url is an encoding, not encryption; anyone can read it. To trust a token you must verify the signature with the issuer\'s public key (JWKS) and check iss / aud / exp / nonce. This decoder does not verify the signature.',
        })}
      </p>
    </Panel>
  )
}
