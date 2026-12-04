import { useEffect, useState } from 'react'
import { useI18n } from '../../i18n'
import { Button, Panel } from '../../components/ui'
import { codeChallengeS256, generateCodeVerifier, isValidVerifier } from './pkce'

export function PkceDemo() {
  const { tr } = useI18n()
  const [verifier, setVerifier] = useState(() => generateCodeVerifier())
  // 認可リクエスト時に送った verifier (固定)。編集後の verifier と比べて不一致を見せる
  const [sentVerifier, setSentVerifier] = useState(verifier)
  const [sentChallenge, setSentChallenge] = useState('')
  const [currentChallenge, setCurrentChallenge] = useState('')

  useEffect(() => {
    let alive = true
    codeChallengeS256(verifier).then((c) => alive && setCurrentChallenge(c))
    return () => {
      alive = false
    }
  }, [verifier])

  useEffect(() => {
    let alive = true
    codeChallengeS256(sentVerifier).then((c) => alive && setSentChallenge(c))
    return () => {
      alive = false
    }
  }, [sentVerifier])

  const regenerate = () => {
    const v = generateCodeVerifier()
    setVerifier(v)
    setSentVerifier(v)
  }

  const match = sentChallenge !== '' && currentChallenge === sentChallenge
  const valid = isValidVerifier(verifier)

  return (
    <Panel title={tr({ ja: 'PKCE プレイグラウンド', en: 'PKCE playground' })}>
      <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">
        {tr({
          ja: 'WebCrypto で本物の code_verifier を生成し、S256 の code_challenge を計算しています。verifier を書き換えて、トークン交換時にサーバが行う照合がどう失敗するか確認してください。',
          en: 'A real code_verifier is generated and the S256 code_challenge is computed with WebCrypto. Edit the verifier to see how the server\'s check at the token endpoint fails.',
        })}
      </p>
      <div className="space-y-3 text-sm">
        <div>
          <div className="mb-1 flex items-center justify-between gap-2">
            <label htmlFor="verifier" className="font-semibold">code_verifier</label>
            <Button onClick={regenerate}>{tr({ ja: '新しく生成', en: 'Generate new' })}</Button>
          </div>
          <input
            id="verifier"
            value={verifier}
            onChange={(e) => setVerifier(e.target.value)}
            spellCheck={false}
            className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
          />
          <p className={`mt-1 text-xs ${valid ? 'text-slate-500' : 'text-amber-700 dark:text-amber-400'}`}>
            {tr({
              ja: `${verifier.length} 文字。RFC 7636 では 43〜128 文字の [A-Za-z0-9-._~] ${valid ? '(OK)' : '(範囲外)'}`,
              en: `${verifier.length} chars. RFC 7636 requires 43-128 chars of [A-Za-z0-9-._~] ${valid ? '(OK)' : '(out of range)'}`,
            })}
          </p>
        </div>
        <div>
          <div className="mb-1 font-semibold">
            code_challenge = BASE64URL(SHA-256(code_verifier))
          </div>
          <code className="block break-all rounded-md bg-slate-100 p-2 font-mono text-xs dark:bg-slate-800">{currentChallenge}</code>
        </div>
        <div>
          <div className="mb-1 font-semibold">
            {tr({ ja: '認可リクエストで送った code_challenge (サーバが保存)', en: 'code_challenge sent in the authorization request (stored by the server)' })}
          </div>
          <code className="block break-all rounded-md bg-slate-100 p-2 font-mono text-xs dark:bg-slate-800">{sentChallenge}</code>
        </div>
        <p
          className={`rounded-md border px-3 py-2 font-semibold ${
            match
              ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
              : 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200'
          }`}
        >
          {match
            ? tr({ ja: '✔ 一致: トークンを発行します', en: '✔ Match: tokens are issued' })
            : tr({
                ja: '✘ 不一致: invalid_grant でトークン要求を拒否します (verifier を知らない攻撃者はここで失敗)',
                en: '✘ Mismatch: the token request is rejected with invalid_grant (an attacker without the verifier fails here)',
              })}
        </p>
      </div>
    </Panel>
  )
}
