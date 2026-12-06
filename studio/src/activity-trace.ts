export type Activity = { start: number; end: number; id: number }
export type Decision = Activity & { accepted: boolean; prior: number | null }

export function scheduleActivities(activities: Activity[]): Decision[] {
  const ordered = [...activities].sort((a, b) => a.end - b.end || a.start - b.start || a.id - b.id)
  let finish: number | null = null
  return ordered.map(activity => {
    const prior = finish
    const accepted = finish === null || activity.start >= finish
    if (accepted) finish = activity.end
    return { ...activity, accepted, prior }
  })
}

export function isActivityDecision(value: unknown): value is Decision {
  if (!value || typeof value !== 'object') return false
  const decision = value as Decision
  return [decision.start, decision.end, decision.id].every(Number.isInteger) &&
    typeof decision.accepted === 'boolean' &&
    (decision.prior === null || Number.isInteger(decision.prior))
}
