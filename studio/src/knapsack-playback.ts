import type { calculate, Step } from './knapsack-trace'

type Result = ReturnType<typeof calculate>
type BacktrackStep = Result['backtrack'][number]
export type KnapsackPlaybackFrame = { fill: Step | null; backtrack: BacktrackStep | null }

export function knapsackFrames(result: Result): KnapsackPlaybackFrame[] {
  return [
    ...result.steps.map(fill => ({ fill, backtrack: null })),
    ...result.backtrack.map(backtrack => ({ fill: null, backtrack })),
    { fill: null, backtrack: null },
  ]
}

export function isKnapsackFrame(value: unknown): value is KnapsackPlaybackFrame {
  if (!value || typeof value !== 'object') return false
  const step = value as KnapsackPlaybackFrame
  const { fill, backtrack } = step
  if (fill !== null) {
    return Boolean(fill && backtrack === null &&
      [fill.row, fill.capacity, fill.exclude, fill.value].every(Number.isInteger) &&
      (fill.include === null || Number.isInteger(fill.include)) && typeof fill.take === 'boolean')
  }
  return backtrack === null || Boolean(backtrack &&
    [backtrack.row, backtrack.capacity, backtrack.nextCapacity].every(Number.isInteger) &&
    typeof backtrack.take === 'boolean' && Array.isArray(backtrack.selected))
}
