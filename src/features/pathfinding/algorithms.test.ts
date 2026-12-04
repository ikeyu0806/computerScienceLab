import { describe, expect, it } from 'vitest'
import { ALGO_IDS, runSearch, type GridSpec } from './algorithms'
import { emptyGrid, generateMaze } from './grid'

function lcg(seed: number): () => number {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

describe('pathfinding', () => {
  it('BFS finds the shortest path on an open grid', () => {
    const g = emptyGrid(10, 10)
    g.start = 0
    g.goal = 9 * 10 + 9
    const r = runSearch(g, 'bfs')
    expect(r.found).toBe(true)
    expect(r.path.length - 1).toBe(18)
    expect(r.path[0]).toBe(g.start)
    expect(r.path[r.path.length - 1]).toBe(g.goal)
  })

  it('every algorithm finds a valid path when one exists', () => {
    const g = emptyGrid(10, 10)
    g.start = 0
    g.goal = 99
    for (const a of ALGO_IDS) {
      const r = runSearch(g, a)
      expect(r.found).toBe(true)
      expect(r.steps.length).toBe(r.visitedCount)
    }
  })

  it('Dijkstra and A* agree on cost with weights, and detour around weights', () => {
    const rng = lcg(7)
    for (let t = 0; t < 20; t++) {
      const g = emptyGrid(12, 12)
      g.start = 0
      g.goal = 143
      g.weights = g.weights.map((_, i) => i !== 0 && i !== 143 && rng() < 0.3)
      g.walls = g.walls.map((_, i) => i !== 0 && i !== 143 && !g.weights[i] && rng() < 0.15)
      const d = runSearch(g, 'dijkstra')
      const a = runSearch(g, 'astar')
      expect(a.found).toBe(d.found)
      expect(a.pathCost).toBe(d.pathCost)
      expect(a.visitedCount).toBeLessThanOrEqual(d.visitedCount + 1)
    }
    // 中央に重みの帯がある 3x? グリッド: 迂回した方が安い
    const g: GridSpec = { ...emptyGrid(3, 5), start: 5, goal: 9 }
    g.weights[6] = g.weights[7] = g.weights[8] = true
    const r = runSearch(g, 'dijkstra')
    expect(r.pathCost).toBe(6) // 上へ1 + 右へ4 + 下へ1 = 6（直進は 5+5+5+1=16）
  })

  it('handles an unreachable goal', () => {
    const g = emptyGrid(5, 5)
    g.start = 0
    g.goal = 24
    for (const i of [3, 7, 11, 15, 19, 21, 22, 23]) g.walls[i] = true
    g.walls[19] = g.walls[23] = true
    g.walls[24 - 1] = true
    g.walls[24 - 5] = true
    for (const a of ALGO_IDS) {
      const r = runSearch(g, a)
      expect(r.found).toBe(false)
      expect(r.path).toEqual([])
      expect(r.visitedCount).toBeGreaterThan(0)
    }
  })

  it('start equals goal', () => {
    const g = emptyGrid(4, 4)
    g.goal = g.start
    const r = runSearch(g, 'astar')
    expect(r.found).toBe(true)
    expect(r.path).toEqual([g.start])
    expect(r.pathCost).toBe(0)
  })

  it('maze is solvable from (1,1) to the opposite corner', () => {
    const rows = 19
    const cols = 31
    const g = emptyGrid(rows, cols)
    g.walls = generateMaze(rows, cols, lcg(3))
    g.start = 1 * cols + 1
    g.goal = (rows - 2) * cols + (cols - 2)
    expect(runSearch(g, 'bfs').found).toBe(true)
  })
})
