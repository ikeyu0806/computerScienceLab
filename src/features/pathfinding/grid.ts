import type { GridSpec } from './algorithms'

export const ROWS = 19
export const COLS = 31

export function emptyGrid(rows = ROWS, cols = COLS): GridSpec {
  const mid = Math.floor(rows / 2)
  return {
    rows,
    cols,
    walls: new Array<boolean>(rows * cols).fill(false),
    weights: new Array<boolean>(rows * cols).fill(false),
    start: mid * cols + 3,
    goal: mid * cols + cols - 4,
  }
}

/** 再帰バックトラッカー（深さ優先）で迷路を作る。rows / cols は奇数を想定。壁なら true */
export function generateMaze(rows: number, cols: number, rng: () => number = Math.random): boolean[] {
  const walls = new Array<boolean>(rows * cols).fill(true)
  const at = (r: number, c: number) => r * cols + c
  walls[at(1, 1)] = false
  const stack: [number, number][] = [[1, 1]]
  const dirs: [number, number][] = [
    [-2, 0],
    [0, 2],
    [2, 0],
    [0, -2],
  ]
  while (stack.length > 0) {
    const [r, c] = stack[stack.length - 1]
    const cand = dirs
      .map(([dr, dc]) => [r + dr, c + dc, dr, dc] as const)
      .filter(([nr, nc]) => nr > 0 && nr < rows - 1 && nc > 0 && nc < cols - 1 && walls[at(nr, nc)])
    if (cand.length === 0) {
      stack.pop()
      continue
    }
    const [nr, nc, dr, dc] = cand[Math.floor(rng() * cand.length)]
    walls[at(r + dr / 2, c + dc / 2)] = false
    walls[at(nr, nc)] = false
    stack.push([nr, nc])
  }
  return walls
}

/** ランダムに壁を置く（density は 0〜1）。start / goal は空ける */
export function randomWalls(spec: GridSpec, density: number, rng: () => number = Math.random): boolean[] {
  return spec.walls.map((_, i) => i !== spec.start && i !== spec.goal && rng() < density)
}
