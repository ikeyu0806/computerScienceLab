import { useState } from 'react'
import { useI18n } from '../../i18n'
import { Badge, Container, PageHeader, Panel, Select } from '../../components/ui'
import { PlaybackControls, useStepper } from '../../components/playback'
import { SequenceDiagram } from '../../components/SequenceDiagram'
import { ACTORS, FLOWS, type FlowMode } from './steps'
import { PasskeyDemo } from './PasskeyDemo'

function Flow() {
  const { tr } = useI18n()
  const [mode, setMode] = useState<FlowMode>('register')
  const steps = FLOWS[mode]
  const stepper = useStepper(steps.length, 3)
  const step = steps[stepper.index]

  return (
    <Panel title={tr({ ja: 'A. シーケンス図', en: 'A. Sequence diagram' })}>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <Select
          label={tr({ ja: 'フロー', en: 'Flow' })}
          value={mode}
          onChange={(m) => setMode(m)}
          options={[
            { value: 'register', label: tr({ ja: '登録 (navigator.credentials.create)', en: 'Registration (navigator.credentials.create)' }) },
            { value: 'authenticate', label: tr({ ja: '認証 (navigator.credentials.get)', en: 'Authentication (navigator.credentials.get)' }) },
          ]}
        />
      </div>
      <PlaybackControls stepper={stepper} />
      <div className="mt-4">
        <SequenceDiagram
          actors={ACTORS}
          messages={steps.map((s) => s.msg)}
          current={stepper.index}
          onSelect={stepper.setIndex}
        />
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
  const rows: { label: { ja: string; en: string }; pw: { ja: string; en: string }; totp: { ja: string; en: string }; pk: { ja: string; en: string } }[] = [
    {
      label: { ja: 'フィッシング耐性', en: 'Phishing resistance' },
      pw: { ja: 'なし。偽サイトに入力できてしまう', en: 'None: can be typed into a fake site' },
      totp: { ja: '弱い。コードをリアルタイムで中継されうる', en: 'Weak: codes can be relayed in real time' },
      pk: { ja: '強い。origin / RP ID に束縛される', en: 'Strong: bound to origin / RP ID' },
    },
    {
      label: { ja: 'サーバ漏えい時', en: 'If the server leaks' },
      pw: { ja: 'ハッシュが解読されうる', en: 'Hashes can be cracked' },
      totp: { ja: '共有シークレットが漏れると突破される', en: 'A leaked shared secret breaks it' },
      pk: { ja: '公開鍵のみ。ログインには使えない', en: 'Only public keys: useless for login' },
    },
    {
      label: { ja: '使い回し', en: 'Reuse across sites' },
      pw: { ja: '起きやすい', en: 'Common' },
      totp: { ja: 'サイトごとに別のシークレット', en: 'Separate secret per site' },
      pk: { ja: 'サイトごとに別の鍵ペア', en: 'Separate key pair per site' },
    },
    {
      label: { ja: 'リプレイ', en: 'Replay' },
      pw: { ja: '盗まれたら再利用可能', en: 'Reusable once stolen' },
      totp: { ja: '有効時間内は再利用可能', en: 'Reusable within the validity window' },
      pk: { ja: '不可。毎回チャレンジに署名', en: 'No: every login signs a fresh challenge' },
    },
    {
      label: { ja: 'ユーザーの手間', en: 'User effort' },
      pw: { ja: '記憶・入力が必要', en: 'Remember and type' },
      totp: { ja: 'アプリを開いて 6 桁を入力', en: 'Open an app and type 6 digits' },
      pk: { ja: '生体認証や PIN の一操作', en: 'One biometric / PIN gesture' },
    },
    {
      label: { ja: '端末を失ったとき', en: 'Losing a device' },
      pw: { ja: '影響なし (記憶していれば)', en: 'Unaffected (if remembered)' },
      totp: { ja: '移行・リカバリーコードが必要', en: 'Needs migration or recovery codes' },
      pk: { ja: '同期型なら他端末で継続。非同期型は別手段が必要', en: 'Synced: continue elsewhere. Device-bound: needs another method' },
    },
  ]
  return (
    <Panel title={tr({ ja: 'C. 解説', en: 'C. Explanation' })}>
      <div className="space-y-6 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
        <section>
          <h3 className="mb-1 text-base font-semibold text-slate-900 dark:text-slate-100">
            {tr({ ja: 'なぜフィッシングに強いのか', en: 'Why passkeys resist phishing' })}
          </h3>
          <p>
            {tr({
              ja: 'パスキーの鍵ペアは作成時に RP ID (例: example.com) に束縛されます。ユーザーが exannple.com のような偽サイトを開いても、ブラウザは clientDataJSON の origin に偽サイトの実際のオリジンを入れ、認証器には偽サイトの RP ID を渡します。認証器にはその RP ID 用の鍵がないため署名できず、仮に別の経路で署名が得られても、サーバは origin と rpIdHash の不一致で拒否します。「人間が騙されるかどうか」に依存しない、プロトコルレベルの防御です。',
              en: 'A passkey key pair is bound to its RP ID (e.g. example.com) at creation. If the user lands on a look-alike such as exannple.com, the browser puts the fake site\'s real origin into clientDataJSON and gives the authenticator the fake RP ID. The authenticator has no key for that RP ID so it cannot sign, and even if a signature were obtained some other way, the real server would reject the mismatched origin and rpIdHash. The defence lives in the protocol and does not depend on a human spotting the fake.',
            })}
          </p>
        </section>
        <section>
          <h3 className="mb-1 text-base font-semibold text-slate-900 dark:text-slate-100">
            {tr({ ja: '同期型パスキーとデバイス固定型', en: 'Synced vs device-bound passkeys' })}
          </h3>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <strong>{tr({ ja: '同期型 (multi-device)', en: 'Synced (multi-device)' })}</strong>:{' '}
              {tr({
                ja: 'iCloud キーチェーン、Google パスワードマネージャー、パスワードマネージャー等が E2E 暗号化して同じアカウントの端末間で同期します。端末を失っても復旧しやすく、authenticatorData の BE=1 / BS=1 になります。',
                en: 'iCloud Keychain, Google Password Manager and third-party managers sync them end-to-end encrypted across your devices. Recovery is easy, and authenticatorData shows BE=1 / BS=1.',
              })}
            </li>
            <li>
              <strong>{tr({ ja: 'デバイス固定型 (device-bound)', en: 'Device-bound' })}</strong>:{' '}
              {tr({
                ja: 'セキュリティキー (FIDO2) など、秘密鍵が一つのデバイスから出ないタイプ。BE=0。紛失時の復旧手段 (複数登録など) が必要ですが、鍵の所在を厳密に管理できます。',
                en: 'Security keys (FIDO2) and similar: the private key never leaves one device (BE=0). You need a recovery plan such as registering several keys, but you control exactly where the key lives.',
              })}
            </li>
          </ul>
          <p className="mt-2">
            {tr({
              ja: 'BE / BS フラグにより、サーバはどちらの種類かを把握し、リスクに応じて追加の確認を求められます。',
              en: 'The BE / BS flags let the server know which kind it is and ask for extra assurance accordingly.',
            })}
          </p>
        </section>
        <section>
          <h3 className="mb-2 text-base font-semibold text-slate-900 dark:text-slate-100">
            {tr({ ja: 'パスワード・TOTP との比較', en: 'Comparison with passwords and TOTP' })}
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-300 dark:border-slate-700">
                  <th className="p-2" />
                  <th className="p-2">{tr({ ja: 'パスワード', en: 'Password' })}</th>
                  <th className="p-2">{tr({ ja: 'TOTP (ワンタイムコード)', en: 'TOTP' })}</th>
                  <th className="p-2">
                    {tr({ ja: 'パスキー', en: 'Passkey' })} <Badge>WebAuthn</Badge>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.label.en} className="border-b border-slate-200 align-top dark:border-slate-800">
                    <th className="p-2 font-semibold">{tr(r.label)}</th>
                    <td className="p-2">{tr(r.pw)}</td>
                    <td className="p-2">{tr(r.totp)}</td>
                    <td className="p-2">{tr(r.pk)}</td>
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

export default function PasskeyPage() {
  const { tr } = useI18n()
  return (
    <Container className="space-y-6 pb-16">
      <PageHeader
        eyebrow={tr({ ja: '認証・セキュリティ', en: 'Auth & Security' })}
        title={tr({ ja: 'パスキー (WebAuthn)', en: 'Passkeys (WebAuthn)' })}
        lead={tr({
          ja: '公開鍵暗号でパスワードをなくす仕組みを、シーケンス図と本物の WebAuthn API で確かめます。',
          en: 'See how public-key cryptography replaces passwords, with a sequence diagram and the real WebAuthn API.',
        })}
      />
      <Flow />
      <PasskeyDemo />
      <Explanation />
    </Container>
  )
}
