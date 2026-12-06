import { describe, expect, it } from 'vitest'
import { deltaBetween, PlaybackHistory } from './playback'

type Step = { index: number; label?: string }
const isStep = (value: unknown): value is Step => typeof value === 'object' && value !== null &&
  'index' in value && typeof value.index === 'number' && (!('label' in value) || typeof value.label === 'string')
const sample: Step[] = [{ index: 0 }, { index: 1, label: 'one' }, { index: 2 }, { index: 3, label: 'three' }]

function history(maxEvents = 8) {
  return new PlaybackHistory(2, sample[0], isStep, { checkpointEvery: 2, maxEvents, maxBytes: 1000, optionalKeys: ['label'] })
}

describe('playback history', () => {
  it('recreates every state across a checkpoint, including removal of optional properties', () => {
    const trace = history()
    const events = sample.slice(1).map((step, index) => deltaBetween(sample[index], step))
    expect(trace.append({ version: 1, runId: 2, first: 1, events })).toBe('accepted')
    expect(sample.map((_, index) => trace.at(index))).toEqual(sample)
    expect(trace.findIndex(step => step.label === 'three')).toBe(3)
    expect(trace.at(4)).toBeUndefined()
  })
  it('ignores stale data, refuses gaps and leaves a malformed batch atomic', () => {
    const trace = history()
    const event = deltaBetween(sample[0], sample[1])
    expect(trace.append({ version: 1, runId: 1, first: 1, events: [event] })).toBe('stale')
    expect(trace.append({ version: 1, runId: 2, first: 2, events: [event] })).toBe('invalid')
    expect(trace.append({ version: 1, runId: 2, first: 1, events: [event, { set: {}, remove: ['index'] }] })).toBe('invalid')
    expect(trace.length).toBe(1)
    expect(trace.at(0)).toEqual(sample[0])
  })
  it('refuses a batch that needs more history than the configured limit', () => {
    const trace = history(0)
    expect(trace.append({ version: 1, runId: 2, first: 1, events: [deltaBetween(sample[0], sample[1])] })).toBe('limited')
    expect(trace.length).toBe(1)
  })
})
