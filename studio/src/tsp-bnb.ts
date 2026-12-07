export type TspDecision = {
  path: number[]
  cost: number
  bound: number
  incumbent: number | null
  reason: 'expand' | 'bound' | 'tour'
}

export const maxTravelCost = 1_000_000

export function validTravelCost(value: number) {
  return Number.isFinite(value) && value >= 0 && value <= maxTravelCost
}

function decimalParts(value: number) {
  const [digits, exponent = '0'] = String(value).split('e')
  const [whole, fraction = ''] = digits.split('.')
  return { coefficient: BigInt(whole + fraction), power: Number(exponent) - fraction.length }
}

export function solveTsp(matrix: number[][], options: { mode?: 'detailed' | 'summary'; nodeBudget?: number } = {}) {
  const n = matrix.length
  if (n < 2 || n > 9 || matrix.some((row, i) => row.length !== n ||
    row.some((value, j) => !validTravelCost(value) || value !== matrix[j]?.[i] || (i === j && value !== 0)))) {
    throw new Error('Enter a symmetric matrix for 2–9 cities with zero diagonals and costs from 0 to 1,000,000.')
  }

  // Use a shared decimal unit so rounding cannot make a lower bound unsafe.
  const decimal = matrix.map(row => row.map(decimalParts))
  const unit = Math.min(...decimal.flat().map(cost => cost.power))
  const exact = decimal.map(row => row.map(({ coefficient, power }) => coefficient * 10n ** BigInt(power - unit)))
  const display = (value: bigint) => Number(value.toString() + 'e' + unit)
  const budget = Math.max(0, Math.floor(options.nodeBudget ?? 5000))
  const recordLimit = options.mode === 'summary' ? 100 : 2000
  const decisions: TspDecision[] = []
  let bestCost: bigint | null = null
  let bestTour: number[] = []
  let visited = 0
  let pruned = 0
  let total = 0
  let stopped = false

  function record(path: number[], cost: bigint, bound: bigint, reason: TspDecision['reason']) {
    total++
    if (decisions.length < recordLimit) {
      decisions.push({
        path: [...path], cost: display(cost), bound: display(bound),
        incumbent: bestCost === null ? null : display(bestCost), reason,
      })
    }
  }

  let cheapest = exact[0][1]
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (exact[i][j] < cheapest) cheapest = exact[i][j]
    }
  }

  function visit(path: number[], cost: bigint) {
    if (visited >= budget) {
      stopped = true
      return
    }
    visited++
    const lower = cost + BigInt(n - path.length + 1) * cheapest
    if (bestCost !== null && lower >= bestCost) {
      pruned++
      record(path, cost, lower, 'bound')
      return
    }
    if (path.length === n) {
      const tourCost = cost + exact[path[n - 1]][0]
      if (bestCost === null || tourCost < bestCost) {
        bestCost = tourCost
        bestTour = [...path, 0]
      }
      record(path, tourCost, tourCost, 'tour')
      return
    }
    record(path, cost, lower, 'expand')
    for (let city = 1; city < n; city++) {
      if (path.includes(city)) continue
      visit([...path, city], cost + exact[path[path.length - 1]][city])
      if (stopped) break
    }
  }

  visit([0], 0n)
  return {
    bestCost: bestCost === null ? null : display(bestCost), bestTour, visited, pruned,
    complete: !stopped, stopReason: stopped ? 'node-budget' : 'exhausted',
    decisions, collapsed: total - decisions.length,
  }
}
