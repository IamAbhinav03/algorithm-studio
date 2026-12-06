import { expect, it } from 'vitest'
import { readStrategy, runPublicExample, starterCode } from './challenge-program'

it('only accepts one of the four supported comparisons', () => {
  expect(readStrategy(starterCode.replace('return ;', 'return left <= right;'))).toEqual({ order: 'ascending', tie: 'left' })
  expect(readStrategy('function takeLeft(left, right) { return left > right }')).toEqual({ order: 'descending', tie: 'right' })
  expect(() => readStrategy(starterCode)).toThrow()
  expect(() => readStrategy('function takeLeft(left, right) { return left + right; }')).toThrow()
  expect(() => readStrategy('function takeLeft(left, right) { return left <= right; } other();')).toThrow()
})

it('checks both the example values and the order of equal original values', () => {
  const input = [4, 2, 7, 2]
  const expected = [2, 2, 4, 7]
  expect(runPublicExample(input, expected, { order: 'ascending', tie: 'left' })).toEqual({ values: expected, matches: true, stable: true })
  expect(runPublicExample(input, expected, { order: 'ascending', tie: 'right' })).toEqual({ values: expected, matches: true, stable: false })
  expect(runPublicExample(input, expected, { order: 'descending', tie: 'left' }).matches).toBe(false)
})
