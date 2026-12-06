import { expect, it } from 'vitest'
import { calculate } from '../src/knapsack-trace'

const first = { name: 'A', weight: 2, value: 3 }
const second = { ...first, name: 'B' }

it('leaves out an item whose weight exceeds the available capacity', () => {
  const result = calculate([first], 1)
  expect(result.steps.at(-1)).toMatchObject({ capacity: 1, exclude: 0, include: null, value: 0, take: false })
  expect(result.selected).toEqual([])
})

it('uses the earlier zero-capacity cell when an item fits and improves the value', () => {
  const result = calculate([first], 2)
  expect(result.steps.at(-1)).toMatchObject({ capacity: 2, exclude: 0, include: 3, value: 3, take: true })
  expect(result.backtrack[0]).toMatchObject({ capacity: 2, nextCapacity: 0, take: true })
  expect(result.selected).toEqual(['A'])
})

it('keeps the earlier solution when the include and exclude values are tied', () => {
  const result = calculate([first, second], 2)
  expect(result.steps.at(-1)).toMatchObject({ row: 2, capacity: 2, exclude: 3, include: 3, value: 3, take: false })
  expect(result.selected).toEqual(['A'])
})

it('starts with zero value for an empty input and zero capacity', () => {
  expect(calculate([], 0)).toEqual({ table: [[0]], steps: [], backtrack: [], selected: [] })
})
