import { Link } from 'react-router'
import { useI18n } from '../../i18n'
import { Prose } from '../../components/ui'
import { D_K, getHead, computeHead, headStats, type Matrix } from './attention'

const OLSSON = 'https://transformer-circuits.pub/2022/in-context-learning-and-induction-heads/index.html'
const PAPER = 'https://arxiv.org/abs/1706.03762'

export default function Explanation({ x, causal, sharpness }: { x: Matrix; causal: boolean; sharpness: number }) {
  const { tr, to } = useI18n()
  const rows = (['rand1', 'rand2'] as const).map((id) => {
    const on = headStats(computeHead(x, getHead(id), { causal, scale: true, sharpness }).weights)
    const off = headStats(computeHead(x, getHead(id), { causal, scale: false, sharpness }).weights)
    return { id, on, off }
  })
  const dks = [1, 8, 64, 512]
  const blog = (
    <Link to={to('/blog/how-transformer-attention-works')}>
      {tr({ ja: '解説記事「Transformer の Attention とは？」', en: 'the article “How Transformer Attention Works”' })}
    </Link>
  )

  return (
    <Prose>
      {tr({
        ja: (
          <>
            <h3>Q・K・V の考え方</h3>
            <p>
              各トークンのベクトルから、3 種類のベクトルを線形変換で作ります。<strong>Q（Query）</strong>は「いま何を探しているか」、
              <strong>K（Key）</strong>は「自分はこういう内容だ」という名札、<strong>V（Value）</strong>は「注目されたときに渡す中身」です。
              トークン i の Q と、全トークン j の K の内積が大きいほど、j の V が多く混ざります。
            </p>
            <pre>Attention(Q, K, V) = softmax(Q Kᵀ / √d_k) V</pre>
            <p>
              ヒートマップの<strong>1 行</strong>は、あるクエリトークンが各キートークンに向ける重みで、<strong>合計が 1 の確率分布</strong>
              です。出力は、その分布で V を重み付き平均したものです。
            </p>
            <h3>なぜ √d_k で割るのか</h3>
            <p>
              平均 0・分散 1 の独立な成分を持つ d_k 次元ベクトルの内積は、分散が d_k、標準偏差が √d_k になります。d_k が大きいと
              スコアが大きくばらつき、softmax がほぼ one-hot になって勾配が極端に小さくなります（論文の脚注の説明です）。√d_k で割ると標準偏差が 1 にそろいます。
            </p>
            <div className="overflow-x-auto">
<table>
              <thead>
                <tr>
                  <th>d_k</th>
                  {dks.map((d) => (
                    <th key={d}>{d}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>内積の標準偏差</td>
                  {dks.map((d) => (
                    <td key={d}>{Math.sqrt(d).toFixed(1)}</td>
                  ))}
                </tr>
                <tr>
                  <td>√d_k で割った後</td>
                  {dks.map((d) => (
                    <td key={d}>1.0</td>
                  ))}
                </tr>
              </tbody>
            </table>
</div>
            <p>
              このページの d_k は {D_K} と小さいので差は控えめですが、ランダムヘッドで「√d_k でスケール」をオフにすると、重みが特定のトークンに偏ります。現在の文での比較です。
            </p>
            <StatsTable rows={rows} lang="ja" />
            <h3>因果マスク（デコーダ）</h3>
            <p>
              文章を左から右へ生成するモデルは、未来のトークンを見てはいけません。そこで、j &gt; i のスコアを −∞ にしてから softmax をかけます。
              exp(−∞) = 0 なので、未来の重みはちょうど 0 になり、残りの重みで合計 1 に正規化されます。ヒートマップでは対角線より上が斜線になります。
            </p>
            <h3>マルチヘッド</h3>
            <p>
              Attention は 1 回ではなく、別々の射影（Wq・Wk・Wv）で並列に何個も行います。これが<strong>ヘッド</strong>です。ヘッドごとに別の関係を拾えます。
              実際のモデルでは「直前のトークンを見る」「同じ語を探す」といったパターンが報告されています（例:{' '}
              <a href={OLSSON} target="_blank" rel="noreferrer">
                Olsson ら, “In-context Learning and Induction Heads”, 2022
              </a>
              ）。ただしこのページのヘッドは<strong>そのパターンを説明するために手で作った射影</strong>で、学習で得たものではありません。ランダムヘッドは未学習の乱数で、パターンに意味はありません。
            </p>
            <h3>計算量は O(n²)</h3>
            <p>
              ヒートマップは n × n の表です。系列長 n が 2 倍になると、重みの数は 4 倍になります。全トークンが直接つながって並列に計算できる代わりに、長い文脈ほど重くなります。
            </p>
            <p>
              論文は{' '}
              <a href={PAPER} target="_blank" rel="noreferrer">
                Attention Is All You Need
              </a>
              （Vaswani ら, 2017）。式や位置エンコーディングの詳細は {blog} も参照してください。
            </p>
            <h3>このページの簡略化</h3>
            <ul>
              <li>トークン化は空白で区切るだけ（日本語の例はあらかじめ空白で区切っています）。</li>
              <li>埋め込みはトークン文字列から決めた乱数で、意味は持ちません。d_model = 16、d_k = 8 と、論文（512 / 64）よりずっと小さな値です。</li>
              <li>位置エンコーディングは論文の sin / cos です。ただし設計ヘッドが読みやすいよう、埋め込みは一部の次元だけに置いています。</li>
              <li>1 層・単一ヘッドの計算だけを見ており、残差接続・LayerNorm・FFN・出力射影は含みません。</li>
            </ul>
          </>
        ),
        en: (
          <>
            <h3>The idea of Q, K and V</h3>
            <p>
              From each token’s vector, three vectors are made by linear maps. <strong>Q (query)</strong> is what the token is looking for,
              <strong> K (key)</strong> is a label saying what the token contains, and <strong>V (value)</strong> is the content handed over when
              the token is attended to. The larger the dot product between the Q of token i and the K of token j, the more of j’s V is mixed in.
            </p>
            <pre>Attention(Q, K, V) = softmax(Q Kᵀ / √d_k) V</pre>
            <p>
              <strong>One row</strong> of the heatmap holds the weights a query token gives to each key token, and it is a{' '}
              <strong>probability distribution that sums to 1</strong>. The output is the weighted average of V under that distribution.
            </p>
            <h3>Why divide by √d_k</h3>
            <p>
              For d_k-dimensional vectors with independent zero-mean, unit-variance components, the dot product has variance d_k and standard
              deviation √d_k. With a large d_k the scores spread out, softmax becomes nearly one-hot, and its gradients become tiny (the paper’s
              footnote explains this). Dividing by √d_k brings the standard deviation back to 1.
            </p>
            <div className="overflow-x-auto">
<table>
              <thead>
                <tr>
                  <th>d_k</th>
                  {dks.map((d) => (
                    <th key={d}>{d}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Std of dot product</td>
                  {dks.map((d) => (
                    <td key={d}>{Math.sqrt(d).toFixed(1)}</td>
                  ))}
                </tr>
                <tr>
                  <td>After ÷ √d_k</td>
                  {dks.map((d) => (
                    <td key={d}>1.0</td>
                  ))}
                </tr>
              </tbody>
            </table>
</div>
            <p>
              Here d_k is only {D_K}, so the effect is modest, but turning “scale by √d_k” off on a random head makes the weights lean on a few
              tokens. This is the comparison for the current sentence.
            </p>
            <StatsTable rows={rows} lang="en" />
            <h3>Causal mask (decoders)</h3>
            <p>
              A model that generates text left to right must not see future tokens. So the scores with j &gt; i are set to −∞ before softmax.
              Since exp(−∞) = 0, future weights are exactly 0 and the rest are normalized to sum to 1. In the heatmap, everything above the diagonal is hatched.
            </p>
            <h3>Multi-head attention</h3>
            <p>
              Attention is run several times in parallel with different projections (Wq, Wk, Wv). Each run is a <strong>head</strong>, and
              different heads can pick up different relations. Patterns such as “look at the previous token” or “find the same word” have been
              reported in real models (for example{' '}
              <a href={OLSSON} target="_blank" rel="noreferrer">
                Olsson et al., “In-context Learning and Induction Heads”, 2022
              </a>
              ). The heads on this page, though, are <strong>projections built by hand to illustrate those patterns</strong>, not learned ones.
              The random heads are untrained noise, so their patterns mean nothing.
            </p>
            <h3>The cost is O(n²)</h3>
            <p>
              The heatmap is an n × n table. Doubling the sequence length n quadruples the number of weights. Every token connects directly
              to every other and everything can be computed in parallel, but long contexts get expensive.
            </p>
            <p>
              The paper is{' '}
              <a href={PAPER} target="_blank" rel="noreferrer">
                Attention Is All You Need
              </a>{' '}
              (Vaswani et al., 2017). See also {blog} for the formulas and positional encoding.
            </p>
            <h3>Simplifications on this page</h3>
            <ul>
              <li>Tokenization just splits on whitespace (the Japanese example is pre-spaced).</li>
              <li>Embeddings are random numbers derived from the token string and carry no meaning. d_model = 16 and d_k = 8 are far smaller than the paper’s 512 / 64.</li>
              <li>Positional encoding is the paper’s sin / cos, but embeddings occupy only some dimensions so the designed heads stay readable.</li>
              <li>Only a single attention computation is shown, without residual connections, LayerNorm, the FFN or the output projection.</li>
            </ul>
          </>
        ),
      })}
    </Prose>
  )
}

interface StatRow {
  id: 'rand1' | 'rand2'
  on: { meanMax: number; meanEntropy: number }
  off: { meanMax: number; meanEntropy: number }
}

function StatsTable({ rows, lang }: { rows: StatRow[]; lang: 'ja' | 'en' }) {
  const ja = lang === 'ja'
  return (
    <div className="overflow-x-auto">
<table>
      <thead>
        <tr>
          <th>{ja ? 'ランダムヘッド' : 'Random head'}</th>
          <th>{ja ? '最大重みの平均（スケールあり）' : 'Mean max weight (scaled)'}</th>
          <th>{ja ? '最大重みの平均（スケールなし）' : 'Mean max weight (unscaled)'}</th>
          <th>{ja ? 'エントロピー あり → なし' : 'Entropy scaled → unscaled'}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r, idx) => (
          <tr key={r.id}>
            <td>{ja ? `ランダム ${idx + 1}` : `Random ${idx + 1}`}</td>
            <td>{r.on.meanMax.toFixed(2)}</td>
            <td>{r.off.meanMax.toFixed(2)}</td>
            <td>
              {r.on.meanEntropy.toFixed(2)} → {r.off.meanEntropy.toFixed(2)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
</div>
  )
}
