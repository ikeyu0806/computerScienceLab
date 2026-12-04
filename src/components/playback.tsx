import { useCallback, useEffect, useRef, useState } from 'react'
import { useI18n } from '../i18n'
import { Button, Slider } from './ui'

/**
 * 事前に計算したステップ列を再生するためのフック。
 * アルゴリズムの可視化は「全ステップを先に生成 → index を動かして描画」の形にそろえる。
 */
export function useStepper(totalSteps: number, initialSpeed = 5) {
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  /** 1〜10。大きいほど速い */
  const [speed, setSpeed] = useState(initialSpeed)
  const timer = useRef<number | null>(null)

  const last = Math.max(0, totalSteps - 1)

  useEffect(() => {
    if (!playing) return
    const interval = 1000 / Math.pow(1.7, speed - 1)
    timer.current = window.setInterval(() => {
      setIndex((i) => {
        if (i >= last) {
          setPlaying(false)
          return i
        }
        return i + 1
      })
    }, interval)
    return () => {
      if (timer.current !== null) window.clearInterval(timer.current)
    }
  }, [playing, speed, last])

  // ステップ列が作り直されたら先頭へ戻す
  useEffect(() => {
    setIndex(0)
    setPlaying(false)
  }, [totalSteps])

  const play = useCallback(() => {
    setIndex((i) => (i >= last ? 0 : i))
    setPlaying(true)
  }, [last])
  const pause = useCallback(() => setPlaying(false), [])
  const next = useCallback(() => setIndex((i) => Math.min(last, i + 1)), [last])
  const prev = useCallback(() => setIndex((i) => Math.max(0, i - 1)), [])
  const reset = useCallback(() => {
    setPlaying(false)
    setIndex(0)
  }, [])

  return { index, setIndex, playing, play, pause, next, prev, reset, speed, setSpeed, last }
}

export type Stepper = ReturnType<typeof useStepper>

/** 再生・一時停止・コマ送り・速度・シークバーをまとめたコントロール */
export function PlaybackControls({ stepper, showSpeed = true }: { stepper: Stepper; showSpeed?: boolean }) {
  const { t } = useI18n()
  const { index, last, playing, play, pause, next, prev, reset, speed, setSpeed, setIndex } = stepper
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button onClick={reset} ariaLabel={t('reset')}>
        ⏮ <span className="hidden sm:inline">{t('reset')}</span>
      </Button>
      <Button onClick={prev} disabled={index === 0} ariaLabel={t('stepBack')}>
        ◀
      </Button>
      {playing ? (
        <Button variant="primary" onClick={pause} ariaLabel={t('pause')}>
          ⏸ {t('pause')}
        </Button>
      ) : (
        <Button variant="primary" onClick={play} ariaLabel={t('play')}>
          ▶ {t('play')}
        </Button>
      )}
      <Button onClick={next} disabled={index >= last} ariaLabel={t('step')}>
        ▶︎|
      </Button>
      {showSpeed && <Slider label={t('speed')} value={speed} min={1} max={10} onChange={setSpeed} />}
      <input
        type="range"
        min={0}
        max={last}
        value={index}
        onChange={(e) => setIndex(Number(e.target.value))}
        aria-label="seek"
        className="min-w-32 flex-1 accent-indigo-600"
      />
      <span className="text-xs tabular-nums text-slate-500">
        {index + 1} / {last + 1}
      </span>
    </div>
  )
}
