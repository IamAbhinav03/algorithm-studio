import { scheduleActivities, type Activity } from './activity-trace'
import { packSnapshots } from './snapshot-adapter'

self.addEventListener('message', ({ data }: MessageEvent<{ id: number; activities: Activity[] }>) => {
  self.postMessage({ id: data.id, trace: packSnapshots(data.id, scheduleActivities(data.activities)) })
})
