import type { Localized } from '../../i18n'
import type { HeadId } from './attention'

export interface HeadInfo {
  name: Localized
  desc: Localized
}

export const HEAD_INFO: Record<HeadId, HeadInfo> = {
  prev: {
    name: { ja: '直前のトークン', en: 'Previous token' },
    desc: {
      ja: 'Q を「自分の位置を 1 つ前にずらした位置エンコーディング」、K を「自分の位置エンコーディング」にした設計。内積は 1 つ前のトークンで最大になります。',
      en: 'Q is the positional encoding shifted back by one position and K is the plain positional encoding, so the dot product peaks at the token just before.',
    },
  },
  dup: {
    name: { ja: '同じトークン', en: 'Same token' },
    desc: {
      ja: 'Q と K がどちらもトークン埋め込みだけを読む設計。同じ文字列どうしで内積が最大になるので、同じ語に注目します（自分自身も同じ語なので含まれます）。',
      en: 'Both Q and K read only the token embedding, so identical strings have the largest dot product. The token itself counts as identical and is included.',
    },
  },
  bos: {
    name: { ja: '先頭トークン (BOS)', en: 'First token (BOS)' },
    desc: {
      ja: 'Q はどのトークンでもほぼ同じ向き、K は先頭に近いほど大きくなる設計。全員が文の先頭に注目します。',
      en: 'Q points almost the same way for every token and K is largest at the start, so every token attends to the first position.',
    },
  },
  window: {
    name: { ja: '近くのトークン（窓）', en: 'Nearby tokens (window)' },
    desc: {
      ja: '低周波の位置エンコーディングどうしの内積を使う設計。距離が近いほど内積が大きく、前後数トークンの窓に注目します。',
      en: 'Uses dot products between low-frequency positional encodings, which are larger for nearby positions, so each token attends to a small window around itself.',
    },
  },
  rand1: {
    name: { ja: 'ランダム 1', en: 'Random 1' },
    desc: {
      ja: 'シード付き乱数の Wq・Wk・Wv。学習していないので、出るパターンに意味はありません。',
      en: 'Seeded random Wq, Wk and Wv. Nothing was trained, so the pattern means nothing.',
    },
  },
  rand2: {
    name: { ja: 'ランダム 2', en: 'Random 2' },
    desc: {
      ja: '別のシードのランダム射影。同じ入力でもヘッドごとに別の分布になることを示します。',
      en: 'Random projections from another seed. Shows that different heads give different distributions for the same input.',
    },
  },
}

export const AVG_INFO: HeadInfo = {
  name: { ja: '全ヘッドの平均', en: 'Average of all heads' },
  desc: {
    ja: '6 つのヘッドの重みを単純平均したもの（論文のマルチヘッドは各ヘッドの出力を連結して射影します。これは見やすさのための平均です）。',
    en: 'A simple average of the six heads’ weights. (The paper concatenates head outputs and projects them; averaging here is only for readability.)',
  },
}
