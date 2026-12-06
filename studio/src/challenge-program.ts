export type MergeStrategy = { order: 'ascending' | 'descending'; tie: 'left' | 'right' }

export const starterCode = 'function takeLeft(left, right) {\n  // Compare the two values at the front.\n  return ;\n}'

export function readStrategy(code: string): MergeStrategy {
  if (code.length > 2000) throw new Error('Keep the comparison under 2,000 characters.')
  const clean = code.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, ' ')
  const match = /^\s*function\s+takeLeft\s*\(\s*left\s*,\s*right\s*\)\s*\{\s*return\s+left\s*(<=|<|>=|>)\s*right\s*;?\s*\}\s*$/.exec(clean)
  if (!match) throw new Error('Complete the return statement with left, a comparison operator (<, <=, > or >=), and right.')
  const operator = match[1]
  return { order: operator.startsWith('<') ? 'ascending' : 'descending', tie: operator.endsWith('=') ? 'left' : 'right' }
}

export function runPublicExample(input: number[], expected: number[], strategy: MergeStrategy) {
  type Value = { value: number; index: number }
  function sort(values: Value[]): Value[] {
    if (values.length < 2) return values
    const middle = Math.floor(values.length / 2)
    const left = sort(values.slice(0, middle))
    const right = sort(values.slice(middle))
    let i = 0
    let j = 0
    const merged: Value[] = []
    while (i < left.length && j < right.length) {
      const a = left[i].value
      const b = right[j].value
      const takeLeft = a === b ? strategy.tie === 'left' : strategy.order === 'ascending' ? a < b : a > b
      merged.push(takeLeft ? left[i++] : right[j++])
    }
    return [...merged, ...left.slice(i), ...right.slice(j)]
  }

  const result = sort(input.map((value, index) => ({ value, index })))
  const values = result.map(token => token.value)
  const stable = result.every((token, index) => index === 0 ||
    token.value !== result[index - 1].value || token.index > result[index - 1].index)
  return {
    values,
    stable,
    matches: expected.length === values.length && expected.every((value, index) => value === values[index]),
  }
}
