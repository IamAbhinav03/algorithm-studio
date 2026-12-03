type Activity = { start: number; end: number; id: number }
self.addEventListener('message', ({ data }: MessageEvent<{ id: number; activities: Activity[] }>) => {
  const ordered = [...data.activities].sort((a, b) => a.end - b.end || a.start - b.start || a.id - b.id)
  let finish = -Infinity
  const decisions = ordered.map(activity => {
    const prior = finish
    const accepted = activity.start >= finish
    if (accepted) finish = activity.end
    return { ...activity, accepted, prior }
  })
  self.postMessage({ id: data.id, decisions })
})
