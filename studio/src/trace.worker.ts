import { deltaBetween } from './playback'
import { generateTrace } from './trace'

type TraceRequest = { id: number; values: number[] };

self.addEventListener('message', ({ data }: MessageEvent<TraceRequest>) => {
  const { id, values } = data;
  try {
    const frames = generateTrace(values)
    self.postMessage({ id, initial: frames[0] })
    for (let first = 1; first < frames.length; first += 16) {
      const events = frames.slice(first, first + 16).map((next, index) => deltaBetween(frames[first + index - 1], next))
      self.postMessage({ id, batch: { version: 1, runId: id, first, events } })
    }
    self.postMessage({ id, done: true })
  } catch (error) {
    self.postMessage({
      id,
      error: error instanceof Error ? error.message : 'The trace could not be built.',
    });
  }
});
