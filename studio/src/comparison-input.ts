import type { Item } from './knapsack-trace'

export const strategyPairs = {
  sort: ['Merge Sort', 'Quicksort'],
  pack: ['Dynamic programming', 'Branch and Bound'],
} as const
export type Pair = keyof typeof strategyPairs
export type Strategy = typeof strategyPairs[Pair][number]
export type ComparisonInput = { values: number[] } | { capacity: number; items: Item[] }
export type ComparisonResult = {
  answer: string
  complete: boolean
  metrics: { name: string; value: number }[]
  trace: string[]
  computeMs: number
}

export function comparisonInput(pair: Pair, text: string): ComparisonInput {
  if (pair === 'sort') {
    const values = text.trim().split(/[\s,]+/)
    if (values.length > 12 || values.some(value => !/^[+-]?\d+$/.test(value) || Math.abs(Number(value)) > 999)) {
      throw new Error('Enter 1–12 whole numbers from −999 to 999.')
    }
    return { values: values.map(Number) }
  }
  const [capacityText, ...rows] = text.trim().split(/\s*;\s*/)
  if (!/^\d+$/.test(capacityText) || Number(capacityText) > 12 || rows.length < 1 || rows.length > 8) {
    throw new Error('Enter capacity 0–12, followed by 1–8 weight:value pairs.')
  }
  const items = rows.map((row, index) => {
    const match = row.match(/^(\d+)\s*:\s*(\d+)$/)
    if (!match || Number(match[1]) < 1 || Number(match[1]) > 12 || Number(match[2]) > 99) {
      throw new Error('Weights must be 1–12 and values 0–99. Separate pairs with semicolons.')
    }
    return { name: String.fromCharCode(65 + index), weight: Number(match[1]), value: Number(match[2]) }
  })
  return { capacity: Number(capacityText), items }
}
