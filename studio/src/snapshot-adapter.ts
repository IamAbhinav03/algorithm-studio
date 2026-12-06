import { deltaBetween, PlaybackHistory, type TraceBatch } from './playback'

export type SnapshotTrace<S> = { initial: S; batches: TraceBatch<S>[] }

export function packSnapshots<S extends object>(runId: number, states: S[], batchSize = 16): SnapshotTrace<S> {
  if (!states.length || !Number.isInteger(batchSize) || batchSize < 1) throw new Error('Invalid snapshot trace.')
  const batches: TraceBatch<S>[] = []
  for (let first = 1; first < states.length; first += batchSize) {
    const events = states.slice(first, first + batchSize).map((state, i) => deltaBetween(states[first + i - 1], state))
    batches.push({ version: 1, runId, first, events })
  }
  return { initial: states[0], batches }
}

export function unpackSnapshots<S extends object>(runId: number, trace: SnapshotTrace<S>, isState: (value: unknown) => value is S, maxEvents = 4096): PlaybackHistory<S> {
  const history = new PlaybackHistory(runId, trace.initial, isState, { checkpointEvery: 16, maxEvents, maxBytes: 4_194_304 })
  for (const batch of trace.batches) {
    if (history.append(batch) !== 'accepted') throw new Error('The playback history could not be loaded.')
  }
  return history
}
