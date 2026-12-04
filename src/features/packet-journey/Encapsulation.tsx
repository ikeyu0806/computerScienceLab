import { useEffect, useState, type ReactNode } from 'react'
import { useI18n, type Localized } from '../../i18n'
import { fieldRows, fieldValue, type EncapLevel, type JourneyStep } from './model'

export type LayerModel = 'osi' | 'tcpip'

const L = (ja: string, en: string): Localized => ({ ja, en })

interface LayerNames {
  title: Record<LayerModel, Localized>
  unit: Localized
}

const NAMES: Record<'eth' | 'ip' | 'tcp' | 'data', LayerNames> = {
  eth: {
    title: { osi: L('L2 データリンク層', 'L2 Data Link'), tcpip: L('リンク層', 'Link layer') },
    unit: L('Ethernet フレーム', 'Ethernet frame'),
  },
  ip: {
    title: { osi: L('L3 ネットワーク層', 'L3 Network'), tcpip: L('インターネット層', 'Internet layer') },
    unit: L('IP パケット', 'IP packet'),
  },
  tcp: {
    title: { osi: L('L4 トランスポート層', 'L4 Transport'), tcpip: L('トランスポート層', 'Transport layer') },
    unit: L('TCP セグメント', 'TCP segment'),
  },
  data: {
    title: {
      osi: L('L5〜L7 セッション・プレゼンテーション・アプリケーション層', 'L5-L7 Session / Presentation / Application'),
      tcpip: L('アプリケーション層', 'Application layer'),
    },
    unit: L('HTTP データ', 'HTTP data'),
  },
}

const TONES = {
  eth: 'border-pink-400 bg-pink-50 dark:border-pink-500 dark:bg-pink-950/40',
  ip: 'border-sky-400 bg-sky-50 dark:border-sky-500 dark:bg-sky-950/40',
  tcp: 'border-emerald-400 bg-emerald-50 dark:border-emerald-500 dark:bg-emerald-950/40',
}

function Field({ label, value, changed }: { label: string; value: string; changed: boolean }) {
  return (
    <span
      className={`inline-flex gap-1 rounded px-1.5 py-0.5 text-[11px] ${
        changed
          ? 'bg-amber-200 font-semibold text-amber-900 ring-1 ring-amber-500 dark:bg-amber-900 dark:text-amber-100'
          : 'bg-white/80 text-slate-700 dark:bg-slate-900/70 dark:text-slate-200'
      }`}
    >
      <span className="text-slate-500 dark:text-slate-400">{label}</span>
      <span className="font-mono">{value}</span>
    </span>
  )
}

function Shell({
  present,
  tone,
  title,
  fields,
  footer,
  children,
}: {
  present: boolean
  tone: string
  title: string
  fields: ReactNode
  footer?: string
  children: ReactNode
}) {
  return (
    <div
      className={`rounded-lg transition-all duration-500 ${
        present ? `border-2 p-2 ${tone}` : 'border-0 border-transparent p-0'
      }`}
    >
      <div className={`grid transition-all duration-500 ${present ? 'mb-1.5 grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
        <div className="overflow-hidden">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">{title}</div>
          <div className="mt-1 flex flex-wrap gap-1">{fields}</div>
        </div>
      </div>
      {children}
      {footer !== undefined && (
        <div className={`grid transition-all duration-500 ${present ? 'mt-1.5 grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
          <div className="overflow-hidden text-[11px] text-slate-500 dark:text-slate-400">{footer}</div>
        </div>
      )}
    </div>
  )
}

/** 層の積み重ねを順に再生する。step が変わるたびに key で作り直す */
function EncapBody({ step, model }: { step: JourneyStep; model: LayerModel }) {
  const { tr } = useI18n()
  const seq = step.sequence
  const [i, setI] = useState(0)
  useEffect(() => {
    if (i >= seq.length - 1) return
    const id = window.setTimeout(() => setI((v) => v + 1), 650)
    return () => window.clearTimeout(id)
  }, [i, seq.length])

  const level: EncapLevel = seq[i]
  const rows = fieldRows(step.inH, step.outH)
  const changedKeys = new Set(rows.filter((r) => r.changed).map((r) => r.key))
  // ルーターでは最初の段階（Ethernet 付き）は受信時の値、書き換え後は送信時の値を見せる
  const rewriting = step.inH !== null && step.outH !== null
  const showIn = rewriting && i === 0
  const h = showIn ? step.inH : (step.outH ?? step.inH)
  const mark = (key: string) => !showIn && changedKeys.has(key)
  const labelOf = (key: string) => tr(rows.find((r) => r.key === key)?.label ?? L(key, key))
  const f = (key: string) =>
    h ? <Field key={key} label={labelOf(key)} value={fieldValue(h, key)} changed={mark(key)} /> : null

  const title = (k: keyof typeof NAMES) => `${tr(NAMES[k].title[model])} — ${tr(NAMES[k].unit)}`

  return (
    <Shell
      present={level >= 3}
      tone={TONES.eth}
      title={title('eth')}
      fields={['eth.dst', 'eth.src'].map(f)}
      footer="FCS (CRC-32)"
    >
      <Shell
        present={level >= 2}
        tone={TONES.ip}
        title={title('ip')}
        fields={['ip.src', 'ip.dst', 'ip.ttl'].map(f)}
      >
        <Shell
          present={level >= 1}
          tone={TONES.tcp}
          title={title('tcp')}
          fields={['tcp.sport', 'tcp.dport', 'tcp.seq', 'tcp.ack', 'tcp.flags'].map(f)}
        >
          <div className="rounded-lg border-2 border-indigo-400 bg-indigo-50 p-2 dark:border-indigo-500 dark:bg-indigo-950/40">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">{title('data')}</div>
            <code className="mt-1 block break-all font-mono text-[11px] text-slate-700 dark:text-slate-200">
              {(h ?? step.outH ?? step.inH)?.payload}
            </code>
          </div>
        </Shell>
      </Shell>
    </Shell>
  )
}

function processedLabel(p: JourneyStep['processed'], model: LayerModel, tr: <T>(v: Localized<T>) => T): string {
  if (model === 'osi') {
    return tr(
      [
        L('', ''),
        L('L1〜L2（フレームの宛先を見て処理）', 'L1-L2 (looks at the frame)'),
        L('L1〜L3（IP ヘッダまで見て転送）', 'L1-L3 (forwards using the IP header)'),
        L('L1〜L4（NAT でポート番号まで書き換え）', 'L1-L4 (NAT also rewrites the port)'),
        L('L1〜L7（アプリケーションまで処理）', 'L1-L7 (full stack up to the application)'),
      ][p],
    )
  }
  return tr(
    [
      L('', ''),
      L('リンク層', 'Link layer'),
      L('リンク層 + インターネット層（IP まで見て転送）', 'Link + Internet layer (forwards using IP)'),
      L('リンク層〜トランスポート層（NAT でポートまで書き換え）', 'Link to Transport layer (NAT rewrites ports)'),
      L('全層（アプリケーションまで処理）', 'All layers (up to the application)'),
    ][p],
  )
}

export function Encapsulation({
  step,
  stepIndex,
  model,
}: {
  step: JourneyStep
  stepIndex: number
  model: LayerModel
}) {
  const { tr } = useI18n()
  return (
    <div>
      <div className="mb-2 rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-200">
        {tr(L('このデバイスが処理する層: ', 'Layers handled by this device: '))}
        <span className="font-semibold">{processedLabel(step.processed, model, tr)}</span>
      </div>
      <EncapBody key={`${stepIndex}-${model}`} step={step} model={model} />
      <div className="mt-2 rounded-md border border-dashed border-slate-300 px-2 py-1 text-center text-[11px] text-slate-500 dark:border-slate-600 dark:text-slate-400">
        {model === 'osi'
          ? tr(L('L1 物理層 — ビット列として電気・光・電波で送られる', 'L1 Physical: sent as bits over electrical, optical or radio signals'))
          : tr(L('物理媒体（TCP/IP モデルではリンク層に含める）', 'Physical medium (folded into the link layer in the TCP/IP model)'))}
      </div>
    </div>
  )
}
