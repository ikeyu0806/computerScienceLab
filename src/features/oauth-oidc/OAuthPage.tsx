import { useI18n } from '../../i18n'
import { Container, PageHeader, Panel } from '../../components/ui'
import { PlaybackControls, useStepper } from '../../components/playback'
import { SequenceDiagram } from '../../components/SequenceDiagram'
import { ACTORS, STEPS } from './steps'
import { PkceDemo } from './PkceDemo'
import { JwtDecoder } from './JwtDecoder'

function Flow() {
  const { tr } = useI18n()
  const stepper = useStepper(STEPS.length, 3)
  const step = STEPS[stepper.index]
  return (
    <Panel title={tr({ ja: '認可コードフロー + PKCE + OIDC', en: 'Authorization Code flow + PKCE + OIDC' })}>
      <PlaybackControls stepper={stepper} />
      <div className="mt-4">
        <SequenceDiagram actors={ACTORS} messages={STEPS.map((s) => s.msg)} current={stepper.index} onSelect={stepper.setIndex} />
      </div>
      <div className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-950/40">
        <p className="mb-1 text-xs font-semibold text-amber-800 dark:text-amber-300">
          {tr({ ja: `ステップ ${stepper.index + 1}`, en: `Step ${stepper.index + 1}` })}
        </p>
        <h3 className="font-semibold">{tr(step.title)}</h3>
        <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">{tr(step.body)}</p>
        {step.fields && (
          <dl className="mt-3 grid gap-x-4 gap-y-1.5 text-sm sm:grid-cols-[max-content_1fr]">
            {step.fields.map((f) => (
              <div key={f.name} className="contents">
                <dt className="font-mono text-xs font-semibold text-indigo-700 dark:text-indigo-300">{f.name}</dt>
                <dd className="text-slate-600 dark:text-slate-400">{tr(f.desc)}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </Panel>
  )
}

function Explanation() {
  const { tr } = useI18n()
  const rows = [
    {
      name: 'state',
      attack: { ja: 'CSRF / ログイン CSRF (攻撃者の code を被害者に使わせる)', en: 'CSRF / login CSRF (victim consumes the attacker\'s code)' },
      how: { ja: 'リクエストごとの乱数をセッションに保存し、戻りで照合', en: 'Per-request random value stored in the session and compared on return' },
      where: { ja: '認可リクエスト → コールバック', en: 'Authorization request -> callback' },
    },
    {
      name: 'nonce',
      attack: { ja: 'ID トークンのリプレイ / 別セッションへの差し込み', en: 'ID token replay / injection into another session' },
      how: { ja: 'nonce を ID トークンの claim に入れてもらい、送った値と照合', en: 'Echoed inside the ID token as a claim and compared to the value sent' },
      where: { ja: '認可リクエスト → ID トークン', en: 'Authorization request -> ID token' },
    },
    {
      name: 'PKCE',
      attack: { ja: '認可コードの横取り (URL・ログ・悪意あるアプリ経由)', en: 'Authorization code interception (via URLs, logs, malicious apps)' },
      how: { ja: 'code_verifier を持つ本人しか code をトークンに交換できない', en: 'Only the holder of the code_verifier can redeem the code' },
      where: { ja: '認可リクエスト → トークンリクエスト', en: 'Authorization request -> token request' },
    },
  ]
  return (
    <Panel title={tr({ ja: '解説', en: 'Explanation' })}>
      <div className="space-y-6 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
        <section>
          <h3 className="mb-1 text-base font-semibold text-slate-900 dark:text-slate-100">
            {tr({ ja: 'OAuth は認可、OIDC が認証を足す', en: 'OAuth is authorization; OIDC adds authentication' })}
          </h3>
          <p>
            {tr({
              ja: 'OAuth 2.0 (RFC 6749) は「アプリが、ユーザーの代わりに特定のリソースへアクセスする許可 (アクセストークン)」を扱う仕組みで、ユーザーが誰かは定義しません。アクセストークンを受け取れたことは「ログインした」ことの証明にはならない点に注意してください。OpenID Connect (OIDC Core) は OAuth 2.0 の上に、ID トークン (署名付き JWT)、UserInfo エンドポイント、標準 claim (sub, name, email など) を足し、「誰が、いつ、どう認証されたか」をクライアントに伝えます。scope に openid を含めると OIDC になります。',
              en: 'OAuth 2.0 (RFC 6749) is about delegated authorization: an app gets permission (an access token) to reach specific resources on the user\'s behalf. It does not define who the user is, and receiving an access token does not prove the user logged in. OpenID Connect (OIDC Core) layers an ID token (a signed JWT), a UserInfo endpoint and standard claims (sub, name, email, ...) on top, telling the client who was authenticated, when and how. Including openid in scope makes the request OIDC.',
            })}
          </p>
        </section>
        <section>
          <h3 className="mb-1 text-base font-semibold text-slate-900 dark:text-slate-100">
            {tr({ ja: 'なぜ Implicit フローは非推奨か', en: 'Why the implicit flow is discouraged' })}
          </h3>
          <p>
            {tr({
              ja: 'Implicit フロー (response_type=token) は認可レスポンスの URL フラグメントでアクセストークンを直接返します。トークンがブラウザ履歴、Referer、拡張機能、ログなどに露出し、発行先の確認 (送信者の拘束) もできず、トークン差し替えの攻撃にも弱くなります。OAuth 2.0 Security Best Current Practice (RFC 9700) は、アクセストークンを返す implicit の使用を避け、PKCE 付きの認可コードフローを使うよう求めています。CORS が広く使える今は、SPA も認可コード + PKCE で足ります。',
              en: 'The implicit flow (response_type=token) returns the access token directly in the URL fragment of the authorization response. Tokens are exposed to browser history, Referer, extensions and logs, there is no way to bind the token to the client that asked for it, and token injection attacks are easier. The OAuth 2.0 Security Best Current Practice (RFC 9700) advises against implicit flows that return access tokens and recommends the authorization code flow with PKCE. With CORS widely available, SPAs can use code + PKCE too.',
            })}
          </p>
        </section>
        <section>
          <h3 className="mb-2 text-base font-semibold text-slate-900 dark:text-slate-100">
            {tr({ ja: 'state・nonce・PKCE は何を守るか', en: 'What state, nonce and PKCE each protect' })}
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[36rem] border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-300 dark:border-slate-700">
                  <th className="p-2" />
                  <th className="p-2">{tr({ ja: '防ぐ攻撃', en: 'Attack prevented' })}</th>
                  <th className="p-2">{tr({ ja: '仕組み', en: 'How' })}</th>
                  <th className="p-2">{tr({ ja: '結びつけるもの', en: 'Binds' })}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.name} className="border-b border-slate-200 align-top dark:border-slate-800">
                    <th className="p-2 font-mono">{r.name}</th>
                    <td className="p-2">{tr(r.attack)}</td>
                    <td className="p-2">{tr(r.how)}</td>
                    <td className="p-2">{tr(r.where)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </Panel>
  )
}

export default function OAuthPage() {
  const { tr } = useI18n()
  return (
    <Container className="space-y-6 pb-16">
      <PageHeader
        eyebrow={tr({ ja: '認証・セキュリティ', en: 'Auth & Security' })}
        title={tr({ ja: 'OAuth 2.0 / OpenID Connect', en: 'OAuth 2.0 / OpenID Connect' })}
        lead={tr({
          ja: '認可コードフロー + PKCE を 1 ステップずつたどり、code_challenge の計算と ID トークンの中身を手元で確かめます。',
          en: 'Walk the authorization code flow with PKCE step by step, then compute a code_challenge and open up an ID token yourself.',
        })}
      />
      <Flow />
      <PkceDemo />
      <JwtDecoder />
      <Explanation />
    </Container>
  )
}
