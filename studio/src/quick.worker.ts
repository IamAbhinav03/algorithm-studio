import { packSnapshots } from './snapshot-adapter'
import { quickTrace } from './quickTrace'
self.addEventListener('message', ({ data }: MessageEvent<{id: number; values: number[]}>) => {
  try { self.postMessage({ id: data.id, trace: packSnapshots(data.id, quickTrace(data.values)) }) }
  catch (error) { self.postMessage({ id: data.id, error: error instanceof Error ? error.message : 'Could not run quicksort.' }) }
})
