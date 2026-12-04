import { useEffect, useMemo, useState } from 'react'
import { useI18n } from '../../i18n'
import { Button, Container, PageHeader, Panel, Slider } from '../../components/ui'
import { bytesToHex, diffIndices, pbkdf2Sha256, sha256Concat, sha256Text, toBits } from './hash'

function useSha256(text: string): Uint8Array | null {
  const [h, setH] = useState<Uint8Array | null>(null)
  useEffect(() => {
    let alive = true
    sha256Text(text).then((v) => alive && setH(v))
    return () => {
      alive = false
    }
  }, [text])
  return h
}

function BitGrid({ bits, diff, label }: { bits: number[]; diff?: Set<number>; label: string }) {
  return (
    <div role="img" aria-label={label} className="grid grid-cols-[repeat(32,minmax(0,1fr))] gap-px sm:gap-0.5">
      {bits.map((b, i) => {
        const d = diff?.has(i)
        return (
          <div
            key={i}
            className={`aspect-square rounded-[2px] ${
              b ? 'bg-indigo-600 dark:bg-indigo-400' : 'bg-slate-200 dark:bg-slate-700'
            } ${d ? 'ring-2 ring-amber-500 ring-offset-1 ring-offset-white dark:ring-offset-slate-900' : ''}`}
          />
        )
      })}
    </div>
  )
}

const inputCls =
  'w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900'

function Avalanche() {
  const { tr } = useI18n()
  const [a, setA] = useState('The quick brown fox')
  const [b, setB] = useState('The quick brown fix')
  const ha = useSha256(a)
  const hb = useSha256(b)
  const info = useMemo(() => {
    if (!ha || !hb) return null
    const ba = toBits(ha)
    const bb = toBits(hb)
    const d = diffIndices(ba, bb)
    return { ba, bb, d, set: new Set(d) }
  }, [ha, hb])

  return (
    <Panel title={tr({ ja: '1. SHA-256 とアバランシェ効果', en: '1. SHA-256 and the avalanche effect' })}>
      <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">
        {tr({
          ja: '入力を 1 文字変えるだけで、出力の約半分のビットが反転します。ハッシュ値から元の入力の近さが推測できない性質です。',
          en: 'Changing a single character of the input flips about half of the output bits, so the digest reveals nothing about how close two inputs are.',
        })}
      </p>
      <div className="grid gap-4 lg:grid-cols-2">
        {[
          { label: tr({ ja: '入力 A', en: 'Input A' }), v: a, set: setA, h: ha, bits: info?.ba, diff: undefined },
          { label: tr({ ja: '入力 B (A と 1 文字違い)', en: 'Input B (one char off from A)' }), v: b, set: setB, h: hb, bits: info?.bb, diff: info?.set },
        ].map((x, i) => (
          <div key={i} className="min-w-0 space-y-2">
            <label className="block text-sm font-semibold">
              {x.label}
              <input value={x.v} onChange={(e) => x.set(e.target.value)} className={`${inputCls} mt-1 font-normal`} />
            </label>
            <code className="block break-all rounded-md bg-slate-100 p-2 font-mono text-xs dark:bg-slate-800">
              {x.h ? bytesToHex(x.h) : '...'}
            </code>
            {x.bits && <BitGrid bits={x.bits} diff={x.diff} label={`SHA-256 ${x.label}`} />}
          </div>
        ))}
      </div>
      {info && (
        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
          <span>
            <span className="mr-1 inline-block h-3 w-3 rounded-[2px] bg-indigo-600 align-middle dark:bg-indigo-400" /> 1
            <span className="mx-1 inline-block h-3 w-3 rounded-[2px] bg-slate-200 align-middle dark:bg-slate-700" /> 0
            <span className="mx-1 inline-block h-3 w-3 rounded-[2px] bg-slate-200 align-middle ring-2 ring-amber-500 dark:bg-slate-700" />{' '}
            {tr({ ja: '= A と異なるビット', en: '= differs from A' })}
          </span>
          <strong>
            {tr({
              ja: `異なるビット: ${info.d.length} / 256 (${((info.d.length / 256) * 100).toFixed(1)}%)`,
              en: `Differing bits: ${info.d.length} / 256 (${((info.d.length / 256) * 100).toFixed(1)}%)`,
            })}
          </strong>
          {a === b && (
            <span className="text-slate-500">{tr({ ja: '同じ入力なら出力も同一 (決定的)', en: 'Identical inputs give identical output (deterministic)' })}</span>
          )}
        </div>
      )}
    </Panel>
  )
}

function randomSalt(): string {
  return bytesToHex(crypto.getRandomValues(new Uint8Array(8)))
}

function SaltDemo() {
  const { tr } = useI18n()
  const [pw, setPw] = useState('password123')
  const [salts, setSalts] = useState<[string, string]>(() => [randomSalt(), randomSalt()])
  const [rows, setRows] = useState<{ plain: [string, string]; salted: [string, string] } | null>(null)

  useEffect(() => {
    let alive = true
    Promise.all([sha256Text(pw), sha256Text(pw), sha256Concat(salts[0], pw), sha256Concat(salts[1], pw)]).then((r) => {
      if (alive)
        setRows({ plain: [bytesToHex(r[0]), bytesToHex(r[1])], salted: [bytesToHex(r[2]), bytesToHex(r[3])] })
    })
    return () => {
      alive = false
    }
  }, [pw, salts])

  const users = ['alice', 'bob']
  return (
    <Panel title={tr({ ja: '2. ソルト', en: '2. Salt' })}>
      <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">
        {tr({
          ja: '2 人のユーザーがたまたま同じパスワードを使っているとします。',
          en: 'Suppose two users happen to choose the same password.',
        })}
      </p>
      <div className="mb-3 flex flex-wrap items-end gap-3">
        <label className="text-sm">
          <span className="mb-1 block text-slate-600 dark:text-slate-400">{tr({ ja: '共通のパスワード', en: 'Shared password' })}</span>
          <input value={pw} onChange={(e) => setPw(e.target.value)} className={inputCls} />
        </label>
        <Button onClick={() => setSalts([randomSalt(), randomSalt()])}>{tr({ ja: 'ソルトを再生成', en: 'New salts' })}</Button>
      </div>
      {rows && (
        <div className="grid gap-4 lg:grid-cols-2">
          {(['plain', 'salted'] as const).map((kind) => {
            const same = rows[kind][0] === rows[kind][1]
            return (
              <div key={kind} className="min-w-0 rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                <h3 className="mb-2 text-sm font-semibold">
                  {kind === 'plain' ? 'SHA-256(password)' : 'SHA-256(salt + password)'}{' '}
                  <span className="font-normal text-slate-500">
                    {kind === 'plain' ? tr({ ja: '(ソルトなし)', en: '(no salt)' }) : tr({ ja: '(ユーザーごとのソルト)', en: '(per-user salt)' })}
                  </span>
                </h3>
                <ul className="space-y-2 text-xs">
                  {users.map((u, i) => (
                    <li key={u}>
                      <span className="font-semibold">{u}</span>
                      {kind === 'salted' && <span className="ml-2 font-mono text-slate-500">salt={salts[i]}</span>}
                      <code className="mt-0.5 block break-all rounded bg-slate-100 p-1.5 font-mono dark:bg-slate-800">{rows[kind][i]}</code>
                    </li>
                  ))}
                </ul>
                <p className={`mt-2 text-sm font-semibold ${same ? 'text-rose-700 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
                  {same
                    ? tr({ ja: '✘ 同一: 1 人が破られると同じ人が分かる', en: '✘ Identical: cracking one reveals everyone who shares it' })
                    : tr({ ja: '✔ 別々: 使い回しを見抜けない', en: '✔ Different: reuse is invisible' })}
                </p>
              </div>
            )
          })}
        </div>
      )}
      <div className="mt-4 space-y-2 text-sm text-slate-700 dark:text-slate-300">
        <p>
          <strong>{tr({ ja: 'レインボーテーブル', en: 'Rainbow tables' })}</strong>:{' '}
          {tr({
            ja: '「よくあるパスワード → ハッシュ」を事前計算して引く (連鎖で圧縮した) 表です。ソルトなしのハッシュなら、DB が漏れた瞬間に表を引くだけで多くのパスワードが判明します。ユーザーごとの乱数ソルトを付けると事前計算がそのまま使えず、ユーザーごとに計算し直す必要があります。',
            en: 'Precomputed tables (compressed with hash chains) mapping common passwords to hashes. With unsalted hashes, a leaked DB falls to a table lookup. A unique random salt per user makes precomputation useless; the attacker must redo the work for each user.',
          })}
        </p>
        <p className="text-slate-600 dark:text-slate-400">
          {tr({
            ja: 'ソルトは秘密にしなくてよく、ハッシュと一緒に保存します。ただしソルトだけでは総当たりは防げません。次の「ストレッチング」が必要です。',
            en: 'A salt need not be secret and is stored beside the hash. Salting alone does not stop brute force; that is what key stretching below is for.',
          })}
        </p>
      </div>
    </Panel>
  )
}

interface Run {
  iterations: number
  ms: number
}

function Stretching() {
  const { tr } = useI18n()
  const [iter, setIter] = useState(100_000)
  const [busy, setBusy] = useState(false)
  const [runs, setRuns] = useState<Run[]>([])
  const [baselineMs, setBaselineMs] = useState<number | null>(null)
  const [error, setError] = useState(false)

  const run = async () => {
    setBusy(true)
    setError(false)
    try {
      const salt = crypto.getRandomValues(new Uint8Array(16))
      // ウォームアップ (初回の JIT / 鍵インポートの影響を避ける)
      await pbkdf2Sha256('warmup', salt, 1000)
      const t0 = performance.now()
      await pbkdf2Sha256('correct horse battery staple', salt, iter)
      const ms = performance.now() - t0
      setRuns((r) => [...r.filter((x) => x.iterations !== iter), { iterations: iter, ms }].sort((x, y) => x.iterations - y.iterations))
      if (baselineMs === null) {
        const N = 2000
        const b0 = performance.now()
        for (let i = 0; i < N; i++) await sha256Text('guess' + i)
        setBaselineMs((performance.now() - b0) / N)
      }
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Panel title={tr({ ja: '3. キーストレッチング (PBKDF2-HMAC-SHA256)', en: '3. Key stretching (PBKDF2-HMAC-SHA256)' })}>
      <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">
        {tr({
          ja: '攻撃者の推測 1 回あたりのコストを意図的に重くします。正規ユーザーのログインは 1 回の計算で済みますが、攻撃者は 1 秒に試せる推測数が反比例して減ります。',
          en: 'Make each guess deliberately expensive. A legitimate login computes it once, while the attacker\'s guesses per second drop in inverse proportion.',
        })}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Slider
          label={tr({ ja: '反復回数', en: 'Iterations' })}
          value={iter}
          min={1000}
          max={600000}
          step={1000}
          onChange={setIter}
          format={(v) => v.toLocaleString()}
        />
        <Button variant="primary" onClick={run} disabled={busy}>
          {busy ? tr({ ja: '計算中...', en: 'Computing...' }) : tr({ ja: '計測する', en: 'Measure' })}
        </Button>
      </div>
      {error && (
        <p className="mt-2 text-sm text-rose-600 dark:text-rose-400">
          {tr({ ja: 'この環境では WebCrypto (PBKDF2) を使えませんでした。', en: 'WebCrypto (PBKDF2) is unavailable in this environment.' })}
        </p>
      )}
      {runs.length > 0 && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[28rem] border-collapse text-left text-sm tabular-nums">
            <thead>
              <tr className="border-b border-slate-300 dark:border-slate-700">
                <th className="p-2">{tr({ ja: '反復回数', en: 'Iterations' })}</th>
                <th className="p-2">{tr({ ja: '1 回の所要時間', en: 'Time per hash' })}</th>
                <th className="p-2">{tr({ ja: '1 スレッドの推測/秒 (この端末)', en: 'Guesses/s per thread (this device)' })}</th>
                {baselineMs !== null && <th className="p-2">{tr({ ja: '素の SHA-256 比', en: 'vs. plain SHA-256' })}</th>}
              </tr>
            </thead>
            <tbody>
              {runs.map((r) => (
                <tr key={r.iterations} className="border-b border-slate-200 dark:border-slate-800">
                  <td className="p-2">{r.iterations.toLocaleString()}</td>
                  <td className="p-2">{r.ms.toFixed(1)} ms</td>
                  <td className="p-2">{(1000 / r.ms).toFixed(1)}</td>
                  {baselineMs !== null && <td className="p-2">{`x ${(r.ms / baselineMs).toFixed(0)}`}</td>}
                </tr>
              ))}
            </tbody>
          </table>
          {baselineMs !== null && (
            <p className="mt-1 text-xs text-slate-500">
              {tr({
                ja: `素の SHA-256 1 回 (WebCrypto の呼び出し込み): 約 ${baselineMs.toFixed(3)} ms。この端末での実測値であり、攻撃者の GPU / ASIC の速度ではありません。`,
                en: `Plain SHA-256, one call incl. WebCrypto overhead: about ${baselineMs.toFixed(3)} ms. This is measured on your device, not an attacker's GPU / ASIC speed.`,
              })}
            </p>
          )}
        </div>
      )}
      <div className="mt-4 space-y-2 text-sm text-slate-700 dark:text-slate-300">
        <p>
          {tr({
            ja: '反復回数を 2 倍にすれば、攻撃者のコストも (同じハードウェアなら) 約 2 倍になります。ただし PBKDF2 は計算が軽く並列化しやすいため、GPU を持つ攻撃者に対しては、メモリを要求する方式のほうが有利です。',
            en: 'Doubling the iterations roughly doubles the attacker\'s cost on the same hardware. But PBKDF2 is light on memory and parallelizes well, so against GPU attackers memory-hard functions hold up better.',
          })}
        </p>
        <p>
          {tr({
            ja: 'OWASP Password Storage Cheat Sheet の推奨は、第一選択が Argon2id、次いで scrypt、bcrypt、FIPS 準拠が必要な場合のみ PBKDF2 です。PBKDF2-HMAC-SHA256 では 600,000 回が目安とされています。パラメータは定期的に見直してください。',
            en: 'The OWASP Password Storage Cheat Sheet recommends Argon2id first, then scrypt, then bcrypt, and PBKDF2 only where FIPS compliance is required. For PBKDF2-HMAC-SHA256 it gives 600,000 iterations. Review parameters periodically.',
          })}
        </p>
      </div>
    </Panel>
  )
}

function Explanation() {
  const { tr } = useI18n()
  const props = [
    {
      n: tr({ ja: '原像攻撃耐性 (preimage resistance)', en: 'Preimage resistance' }),
      d: tr({ ja: 'ハッシュ値 h が与えられても、H(x) = h となる x を見つけるのが困難 (SHA-256 で理想的には 2^256 の手間)。', en: 'Given h, it is infeasible to find any x with H(x) = h (ideally about 2^256 work for SHA-256).' }),
    },
    {
      n: tr({ ja: '第二原像攻撃耐性 (second-preimage resistance)', en: 'Second-preimage resistance' }),
      d: tr({ ja: '入力 x が与えられたとき、H(x) = H(x\') となる別の x\' を見つけるのが困難。', en: 'Given x, it is infeasible to find a different x\' with H(x) = H(x\').' }),
    },
    {
      n: tr({ ja: '衝突耐性 (collision resistance)', en: 'Collision resistance' }),
      d: tr({ ja: 'H(x) = H(x\') となる任意の組 (x, x\') を見つけるのが困難。誕生日のパラドックスにより、n ビット出力で約 2^(n/2) の手間なので、SHA-256 なら 2^128 が目安。', en: 'It is infeasible to find any pair (x, x\') with H(x) = H(x\'). Because of the birthday paradox the cost is about 2^(n/2) for n output bits, so about 2^128 for SHA-256.' }),
    },
  ]
  return (
    <Panel title={tr({ ja: '解説', en: 'Explanation' })}>
      <div className="space-y-6 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
        <section>
          <h3 className="mb-2 text-base font-semibold text-slate-900 dark:text-slate-100">
            {tr({ ja: '暗号学的ハッシュ関数の性質', en: 'Properties of cryptographic hash functions' })}
          </h3>
          <ul className="list-disc space-y-1 pl-5">
            {props.map((p, i) => (
              <li key={i}>
                <strong>{p.n}</strong>: {p.d}
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h3 className="mb-1 text-base font-semibold text-slate-900 dark:text-slate-100">
            {tr({ ja: 'なぜ高速なハッシュはパスワードに向かないか', en: 'Why fast hashes are bad for passwords' })}
          </h3>
          <p>
            {tr({
              ja: 'SHA-256 は大きなデータを速く処理するために設計されており、速いことは長所です。しかしパスワードは人間が覚えられる低エントロピーの入力なので、攻撃者が漏えいしたハッシュに対し辞書や総当たりで推測すれば、速いハッシュほど短時間で大量に試せます。パスワード用には、ソルトを内蔵し、意図的に遅く (必要ならメモリも使う) 設計された Argon2id / scrypt / bcrypt のような関数を使います。',
              en: 'SHA-256 is designed to process large data quickly, which is a virtue elsewhere. Passwords are low-entropy human-memorable inputs, so against a leaked hash an attacker can run dictionary and brute-force guesses, and the faster the hash the more guesses per second. For passwords use functions with built-in salting that are deliberately slow (and memory-hard): Argon2id, scrypt or bcrypt.',
            })}
          </p>
        </section>
        <section>
          <h3 className="mb-1 text-base font-semibold text-slate-900 dark:text-slate-100">
            {tr({ ja: 'ハッシュと暗号化の違い', en: 'Hashing vs encryption' })}
          </h3>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              {tr({
                ja: '暗号化は鍵があれば元に戻せる (可逆)。ハッシュは一方向で、元に戻す鍵は存在しません。',
                en: 'Encryption is reversible with the key. Hashing is one-way; there is no key to reverse it.',
              })}
            </li>
            <li>
              {tr({
                ja: '出力長が違う: 暗号文は入力と同程度に伸びるが、ハッシュは入力サイズに関わらず固定長 (SHA-256 は 256 ビット)。',
                en: 'Output size differs: ciphertext grows with the input, while a hash is fixed length (256 bits for SHA-256).',
              })}
            </li>
            <li>
              {tr({
                ja: 'パスワードは「保存して後で読み出す」必要がなく「入力と照合できればよい」ので、暗号化ではなくハッシュで保存します。暗号化して保存すると鍵が漏れた時に全パスワードが復元されます。',
                en: 'Passwords never need to be read back, only matched, so store a hash rather than ciphertext. Encrypted passwords are all recoverable if the key leaks.',
              })}
            </li>
          </ul>
        </section>
      </div>
    </Panel>
  )
}

export default function HashingPage() {
  const { tr } = useI18n()
  return (
    <Container className="space-y-6 pb-16">
      <PageHeader
        eyebrow={tr({ ja: '認証・セキュリティ', en: 'Auth & Security' })}
        title={tr({ ja: 'ハッシュとパスワード保存', en: 'Hashing and Password Storage' })}
        lead={tr({
          ja: 'SHA-256 のアバランシェ効果から、ソルト、キーストレッチングまで。WebCrypto で実際に計算しながら学びます。',
          en: 'From the avalanche effect of SHA-256 to salting and key stretching, computed live with WebCrypto.',
        })}
      />
      <Avalanche />
      <SaltDemo />
      <Stretching />
      <Explanation />
    </Container>
  )
}
