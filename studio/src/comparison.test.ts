import { expect, it } from 'vitest'
import { comparisonInput } from './comparison-input'

it('preserves duplicate values in one validated sorting input', () => {
  expect(comparisonInput('sort', '4, 2, 7, 2')).toEqual({ values: [4, 2, 7, 2] })
  expect(() => comparisonInput('sort', '1000')).toThrow()
})
it('builds one common knapsack input for both solvers', () => {
  expect(comparisonInput('pack', '5; 2:3; 3:4')).toEqual({
    capacity: 5, items: [{ name: 'A', weight: 2, value: 3 }, { name: 'B', weight: 3, value: 4 }],
  })
  expect(() => comparisonInput('pack', '5; 0:3')).toThrow()
})
