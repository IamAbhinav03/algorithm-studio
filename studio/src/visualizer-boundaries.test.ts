import { expect, it } from 'vitest'
import { calculate } from './knapsack-trace'
import { solveTsp } from './tsp-bnb'

it('rejects inputs that cannot index the knapsack table', () => {
  const items = [{ name: 'A', weight: 2, value: 3 }]
  expect(() => calculate(items, 3.5)).toThrow(/whole numbers/)
  expect(() => calculate([{ ...items[0], weight: 1.5 }], 3)).toThrow(/whole numbers/)
  expect(() => calculate([{ ...items[0], value: Infinity }], 3)).toThrow(/whole numbers/)
  expect(() => calculate(items, 13)).toThrow(/whole numbers/)
  expect(calculate(items, 0).table[1]).toEqual([0])
})

it('finds a cheaper decimal tour even when its rounded cost ties the first tour', () => {
  const costs = [
    [0, 0.10000000000000002, 0.1, 0.1],
    [0.10000000000000002, 0, 0.1, 0.1],
    [0.1, 0.1, 0, 0.1],
    [0.1, 0.1, 0.1, 0],
  ]
  const result = solveTsp(costs)
  expect(result.complete).toBe(true)
  expect(result.bestCost).toBe(0.4)
  expect(result.bestTour).toEqual([0, 2, 1, 3, 0])
})

it('supports travel costs written with an exponent and respects the search budget', () => {
  const costs = [
    [0, 1e-8, 3e-8],
    [1e-8, 0, 2e-8],
    [3e-8, 2e-8, 0],
  ]
  expect(solveTsp(costs).bestCost).toBe(6e-8)
  expect(solveTsp(costs, { nodeBudget: 1 })).toMatchObject({
    visited: 1, complete: false, bestCost: null, stopReason: 'node-budget',
  })
})
