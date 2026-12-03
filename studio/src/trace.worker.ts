import { generateTrace } from './trace';

type TraceRequest = { id: number; values: number[] };

self.addEventListener('message', ({ data }: MessageEvent<TraceRequest>) => {
  const { id, values } = data;
  try {
    self.postMessage({ id, frames: generateTrace(values) });
  } catch (error) {
    self.postMessage({
      id,
      error: error instanceof Error ? error.message : 'The trace could not be built.',
    });
  }
});
