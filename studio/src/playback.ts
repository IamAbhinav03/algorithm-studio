export type Delta<S> = { set: Partial<S>; remove: (keyof S)[] }
export type TraceBatch<S> = {
  version: 1
  runId: number
  first: number
  events: Delta<S>[]
}

export type AppendResult = 'accepted' | 'stale' | 'invalid' | 'limited'

function applyDelta<S extends object>(state: S, delta: Delta<S>) {
  const next = { ...state, ...delta.set }
  for (const key of delta.remove) delete next[key]
  return next
}

export function deltaBetween<S extends object>(previous: S, next: S): Delta<S> {
  const set: Partial<S> = {}
  const remove: (keyof S)[] = []
  for (const key of Object.keys(next) as (keyof S)[]) {
    if (!Object.is(previous[key], next[key])) set[key] = next[key]
  }
  for (const key of Object.keys(previous) as (keyof S)[]) {
    if (!Object.hasOwn(next, key)) remove.push(key)
  }
  return { set, remove }
}

export class PlaybackHistory<S extends object> {
  private readonly events: Delta<S>[] = []
  private readonly checkpoints = new Map<number, S>()
  private readonly validKeys = new Set<string>()
  private readonly removableKeys = new Set<string>()
  private retainedBytes: number
  private tail: S

  constructor(readonly runId: number, initial: S, private readonly isState: (input: unknown) => input is S, private readonly options: {
    checkpointEvery: number
    maxEvents: number
    maxBytes: number
    optionalKeys?: (keyof S)[]
  } = { checkpointEvery: 16, maxEvents: 4096, maxBytes: 4_194_304 }) {
    if (!isState(initial) || options.checkpointEvery < 1 || options.maxEvents < 0 || options.maxBytes < 0) {
      throw new Error('Invalid playback configuration.')
    }
    this.tail = initial
    this.retainedBytes = byteSize(initial)
    this.checkpoints.set(0, initial)
    for (const key of Object.keys(initial)) this.validKeys.add(key)
    for (const key of options.optionalKeys ?? []) {
      this.validKeys.add(String(key))
      this.removableKeys.add(String(key))
    }
  }

  get length() { return this.events.length + 1 }

  append(batch: TraceBatch<S>): AppendResult {
    if (batch.runId !== this.runId) return 'stale'
    if (batch.version !== 1 || batch.first !== this.length || !Array.isArray(batch.events) || !batch.events.length) return 'invalid'
    if (this.events.length + batch.events.length > this.options.maxEvents) return 'limited'

    let next = this.tail
    let bytes = this.retainedBytes
    const checkpoints = new Map<number, S>()
    for (const [index, event] of batch.events.entries()) {
      if (!event || !event.set || typeof event.set !== 'object' || Array.isArray(event.set) ||
          !Array.isArray(event.remove) || event.remove.some(key => !this.removableKeys.has(String(key))) ||
          Object.keys(event.set).some(key => !this.validKeys.has(key))) return 'invalid'
      next = applyDelta(next, event)
      if (!this.isState(next)) return 'invalid'
      bytes += byteSize(event)
      const sequence = batch.first + index
      if (sequence % this.options.checkpointEvery === 0) {
        bytes += byteSize(next)
        checkpoints.set(sequence, next)
      }
      if (bytes > this.options.maxBytes) return 'limited'
    }
    this.events.push(...batch.events)
    for (const [sequence, state] of checkpoints) this.checkpoints.set(sequence, state)
    this.tail = next
    this.retainedBytes = bytes
    return 'accepted'
  }

  at(sequence: number): S | undefined {
    if (!Number.isInteger(sequence) || sequence < 0 || sequence >= this.length) return
    const start = sequence - sequence % this.options.checkpointEvery
    const checkpoint = this.checkpoints.get(start)!
    let state = checkpoint
    for (let index = start; index < sequence; index++) state = applyDelta(state, this.events[index])
    return state
  }

  findIndex(predicate: (state: S) => boolean) {
    let state = this.checkpoints.get(0)!
    for (let index = 0; index < this.length; index++) {
      if (predicate(state)) return index
      if (index < this.events.length) state = applyDelta(state, this.events[index])
    }
    return -1
  }
}

const encoder = new TextEncoder()
function byteSize(value: unknown) { return encoder.encode(JSON.stringify(value)).length }
