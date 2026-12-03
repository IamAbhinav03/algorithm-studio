export type Token = { id: number; value: number };

export type Frame = {
  kind: 'start' | 'split' | 'leaf' | 'merge' | 'compare' | 'write' | 'return' | 'done';
  path: string;
  lo: number;
  hi: number;
  left: Token[];
  right: Token[];
  out: Token[];
  leftIndex: number;
  rightIndex: number;
  active: number[];
  moved?: number;
  comparisons: number;
  writes: number;
  title: string;
  detail: string;
};

type FrameInput = Pick<Frame, 'kind' | 'path' | 'lo' | 'hi' | 'out' | 'title' | 'detail'> &
  Partial<Pick<Frame, 'left' | 'right' | 'leftIndex' | 'rightIndex' | 'active' | 'moved'>>;

export function generateTrace(values: number[]): Frame[] {
  if (!Array.isArray(values) || values.length < 1 || values.length > 12) {
    throw new Error('Enter between 1 and 12 whole numbers.');
  }

  if (!values.every(Number.isSafeInteger)) {
    throw new Error('Use whole numbers between −9,007,199,254,740,991 and 9,007,199,254,740,991.');
  }

  const tokens = values.map((value, index) => ({ id: index + 1, value }));
  const frames: Frame[] = [];
  let comparisons = 0;
  let writes = 0;

  function record(input: FrameInput) {
    frames.push({
      left: [],
      right: [],
      leftIndex: 0,
      rightIndex: 0,
      active: [],
      ...input,
      out: [...input.out],
      comparisons,
      writes,
    });
  }

  function sort(lo: number, hi: number, path: string): Token[] {
    const range = { lo, hi, path };
    const source = tokens.slice(lo, hi);
    if (hi - lo === 1) {
      record({
        ...range,
        kind: 'leaf',
        out: source,
        active: [source[0].id],
        title: 'One number is already sorted.',
        detail: 'This part can go straight back to the merge above it.',
      });
      return source;
    }

    const mid = lo + Math.floor((hi - lo) / 2);
    record({
      ...range,
      kind: 'split',
      out: source,
      title: 'Split the range in two.',
      detail: `Sort the first ${mid - lo} ${mid - lo === 1 ? 'number' : 'numbers'} and the last ${hi - mid} separately.`,
    });

    const left = sort(lo, mid, path + 'L');
    const right = sort(mid, hi, path + 'R');
    const out: Token[] = [];
    let leftIndex = 0;
    let rightIndex = 0;

    function mergeFrame(input: Pick<Frame, 'kind' | 'title' | 'detail' | 'active'> & { moved?: number }) {
      record({ ...range, left, right, out, leftIndex, rightIndex, ...input });
    }

    mergeFrame({
      kind: 'merge',
      active: [left[0].id, right[0].id],
      title: 'Bring the two sorted halves together.',
      detail: 'Look at the first unused number on each side. One of them belongs in the next open slot.',
    });

    while (leftIndex < left.length || rightIndex < right.length) {
      const a = left[leftIndex];
      const b = right[rightIndex];
      let takeLeft: boolean;
      let reason: string;

      if (a && b) {
        comparisons += 1;
        takeLeft = a.value <= b.value;
        if (a.value === b.value) {
          reason = 'Choose the left copy first. It appeared earlier in the original input.';
        } else {
          const first = takeLeft ? a : b;
          const second = takeLeft ? b : a;
          reason = `${first.value} is smaller than ${second.value}, so it goes first.`;
        }

        mergeFrame({
          kind: 'compare',
          active: [a.id, b.id],
          title: a.value === b.value ? `Two ${a.value}s are tied.` : `Compare ${a.value} and ${b.value}.`,
          detail: reason,
        });
      } else {
        takeLeft = Boolean(a);
        reason = takeLeft
          ? 'The right half is empty. The unused numbers on the left are already in order.'
          : 'The left half is empty. The unused numbers on the right are already in order.';
      }

      const next = takeLeft ? a : b;
      out.push(next);
      if (takeLeft) {
        leftIndex += 1;
      } else {
        rightIndex += 1;
      }
      writes += 1;

      mergeFrame({
        kind: 'write',
        active: [next.id],
        moved: next.id,
        title: `Place ${next.value} in slot ${out.length}.`,
        detail: reason,
      });
    }

    record({
      ...range,
      kind: 'return',
      out,
      title: 'This range is sorted.',
      detail: path
        ? 'These numbers are ready to join the neighbouring half.'
        : 'Every number has a place in the completed list.',
    });
    return out;
  }

  record({
    kind: 'start',
    path: '',
    lo: 0,
    hi: tokens.length,
    out: tokens,
    title: 'Start with the original order.',
    detail: 'Split the input into smaller parts, then merge those parts in sorted order.',
  });

  const sorted = sort(0, tokens.length, '');
  record({
    kind: 'done',
    path: '',
    lo: 0,
    hi: tokens.length,
    out: sorted,
    title: 'The list is sorted.',
    detail: 'Equal numbers still appear in the same order they had in the input.',
  });
  return frames;
}
