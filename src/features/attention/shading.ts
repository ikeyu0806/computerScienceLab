/** ヒートマップの色。重みを不透明度にそのまま写す（凡例も同じ線形） */
export const CELL_COLOR = '#6366f1'

export function truncate(s: string, max = 8): string {
  const chars = Array.from(s)
  return chars.length > max ? `${chars.slice(0, max - 1).join('')}…` : s
}

export function fmt(x: number, digits = 2): string {
  if (x === -Infinity) return '−∞'
  const s = x.toFixed(digits)
  return s === '-0.00' ? '0.00' : s.replace('-', '−')
}
