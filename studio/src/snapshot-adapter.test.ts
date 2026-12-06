import { describe, expect, it } from 'vitest'
import { packSnapshots, unpackSnapshots } from './snapshot-adapter'

describe('snapshot adapter', () => {
  const states = Array.from({ length: 40 }, (_, index) => ({ index, label: `step ${index}`, values: [index, 2] }))
  const isState = (value: unknown): value is typeof states[number] => !!value && typeof value === 'object' && typeof (value as typeof states[number]).index === 'number'
  it('replays snapshots across batch and checkpoint boundaries', () => {
    const history = unpackSnapshots(3, packSnapshots(3, states, 7), isState)
    expect(states.map((_, i) => history.at(i))).toEqual(states)
  })
  it('rejects stale, missing and over-budget batches', () => {
    const trace = packSnapshots(3, states)
    expect(() => unpackSnapshots(4, trace, isState)).toThrow()
    expect(() => unpackSnapshots(3, { ...trace, batches: trace.batches.slice(1) }, isState)).toThrow()
    expect(() => unpackSnapshots(3, trace, isState, 2)).toThrow()
  })
})
