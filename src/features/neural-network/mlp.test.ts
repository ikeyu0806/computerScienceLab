import { describe, expect, it } from 'vitest'
import { makeDataset } from './datasets'
import { createNetwork, evaluate, gradients, mulberry32, trainEpoch, type Activation } from './mlp'

function train(sizes: number[], act: Activation, kind: 'xor' | 'spiral' | 'circle' | 'linear', epochs: number, lr: number, seed = 1) {
  const data = makeDataset(kind, 200, 0, 42)
  const net = createNetwork(sizes, act, mulberry32(seed))
  for (let e = 0; e < epochs; e++) trainEpoch(net, data.xs, data.ys, { lr, optimizer: 'adam' })
  return evaluate(net, data.xs, data.ys)
}

describe('mlp', () => {
  it('mulberry32 is deterministic', () => {
    const a = mulberry32(5)
    const b = mulberry32(5)
    expect([a(), a(), a()]).toEqual([b(), b(), b()])
  })

  it('backprop matches numeric gradients', () => {
    const data = makeDataset('xor', 20, 0, 3)
    const net = createNetwork([2, 3, 2, 1], 'tanh', mulberry32(9))
    const { gW } = gradients(net, data.xs, data.ys)
    const h = 1e-5
    const loss = () => evaluate(net, data.xs, data.ys).loss
    for (const [l, j, i] of [[0, 1, 0], [1, 0, 2], [2, 0, 1]]) {
      const w = net.W[l][j][i]
      net.W[l][j][i] = w + h
      const up = loss()
      net.W[l][j][i] = w - h
      const down = loss()
      net.W[l][j][i] = w
      expect(gW[l][j][i]).toBeCloseTo((up - down) / (2 * h), 5)
    }
  })

  it('learns XOR (>95%) with a hidden layer', () => {
    expect(train([2, 4, 1], 'tanh', 'xor', 600, 0.05).accuracy).toBeGreaterThan(0.95)
  })

  it('learns XOR with ReLU too', () => {
    expect(train([2, 8, 1], 'relu', 'xor', 800, 0.05).accuracy).toBeGreaterThan(0.95)
  })

  it('cannot learn XOR or spirals without non-linearity', () => {
    expect(train([2, 1], 'tanh', 'xor', 800, 0.05, 2).accuracy).toBeLessThan(0.8)
    expect(train([2, 6, 6, 1], 'linear', 'spiral', 800, 0.05).accuracy).toBeLessThan(0.8)
    expect(train([2, 1], 'tanh', 'spiral', 800, 0.05, 2).accuracy).toBeLessThan(0.8)
  })

  it('learns a linear split without hidden layers', () => {
    expect(train([2, 1], 'tanh', 'linear', 400, 0.1).accuracy).toBeGreaterThan(0.95)
  })
})
