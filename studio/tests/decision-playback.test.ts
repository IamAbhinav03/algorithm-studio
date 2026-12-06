import { expect, it } from 'vitest'
import { isActivityDecision, scheduleActivities } from '../src/activity-trace'
import { calculate } from '../src/knapsack-trace'
import { isKnapsackFrame, knapsackFrames } from '../src/knapsack-playback'
import { packSnapshots, unpackSnapshots } from '../src/snapshot-adapter'

it('replays earliest-finish decisions and preserves the unset finish across transport', () => {
  const activities = [[4, 7], [3, 5], [1, 4]].map(([start, end], id) => ({ id, start, end }))
  const packed = packSnapshots(3, scheduleActivities(activities))
  const history = unpackSnapshots(3, packed, isActivityDecision)
  expect([0, 1, 2].map(index => history.at(index))).toEqual([
    { start: 1, end: 4, id: 2, accepted: true, prior: null },
    { start: 3, end: 5, id: 1, accepted: false, prior: 4 },
    { start: 4, end: 7, id: 0, accepted: true, prior: 4 },
  ])
})

it('seeks across a DP checkpoint and transitions from filling to recovering the packing', () => {
  const result = calculate([{ name: 'A', weight: 2, value: 3 }, { name: 'B', weight: 3, value: 4 }], 12)
  const snapshots = knapsackFrames(result)
  const retained = unpackSnapshots(4, packSnapshots(4, snapshots), isKnapsackFrame)
  expect(retained.at(16)).toEqual(snapshots[16])
  expect(retained.at(result.steps.length)).toEqual({ fill: null, backtrack: result.backtrack[0] })
  expect(retained.at(retained.length - 1)).toEqual({ fill: null, backtrack: null })
})
