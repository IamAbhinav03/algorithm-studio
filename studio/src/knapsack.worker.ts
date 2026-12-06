import { calculate, type Item } from './knapsack-trace'
import { knapsackFrames } from './knapsack-playback'
import { packSnapshots } from './snapshot-adapter'

self.addEventListener('message', ({ data }: MessageEvent<{ id: number; items: Item[]; capacity: number }>) => {
  const { id, items, capacity } = data
  try {
    const result = calculate(items, capacity)
    self.postMessage({
      id,
      table: result.table,
      selected: result.selected,
      fillLength: result.steps.length,
      trace: packSnapshots(id, knapsackFrames(result)),
    })
  } catch (error) {
    self.postMessage({ id, error: error instanceof Error ? error.message : 'Could not prepare the table.' })
  }
})
