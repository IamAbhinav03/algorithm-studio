import { useLayoutEffect, useRef } from 'react'
import type { Frame, Token } from './trace'

type Point = { x: number; y: number }
type Placed = Token & Point & { tone: string }
const center = 320
const step = 45

function row(count: number, x: number, i: number) {
  return x + (i - (count - 1) / 2) * step
}

function Tile({ item, previous, animate, highlight }: {
  item: Placed; previous?: Point; animate: boolean; highlight: boolean
}) {
  const ref = useRef<SVGGElement>(null)
  useLayoutEffect(() => {
    if (!animate || !previous || !ref.current) return
    const dx = previous.x - item.x
    const dy = previous.y - item.y
    if (!dx && !dy) return
    const movement = ref.current.animate([
      { transform: 'translate(' + dx + 'px,' + dy + 'px)' },
      { transform: 'translate(' + (dx * 0.53) + 'px,' + (dy * 0.20) + 'px)', offset: 0.62 },
      { transform: 'translate(0,0)' },
    ], { duration: 370, easing: 'cubic-bezier(.22,.73,.29,1)' })
    return () => movement.cancel()
  }, [animate, item.x, item.y, previous?.x, previous?.y])
  const digits = String(item.value).length
  return (
    <g transform={'translate(' + item.x + ',' + item.y + ')'}>
      <g ref={ref} className={'tile ' + item.tone + (highlight ? ' highlight' : '')}>
        <path className="tile-side" d="M-19 20H19L23 25H-15Z M19-22L23-17V25L19 20Z" />
        <rect className="tile-face" x="-19" y="-22" width="38" height="42" rx="3" />
        <text className="tile-number" y="3" textAnchor="middle" style={digits > 4 ? { fontSize: 11 } : digits > 3 ? { fontSize: 14 } : undefined}>{item.value}</text>
        <text className="tile-id" y="14" textAnchor="middle">#{item.id}</text>
      </g>
    </g>
  )
}

function hiCount(frame: Frame) { return frame.hi - frame.lo }

function poses(frame: Frame) {
  const { kind, left, right, out, leftIndex, rightIndex } = frame
  const merging = ['merge', 'compare', 'write'].includes(kind)
  const branching = (kind === 'split' || kind === 'start') && out.length > 1
  const mid = left.length || Math.floor(out.length / 2)
  const first = left.length ? left : out.slice(0, mid)
  const second = right.length ? right : out.slice(mid)
  // Centres give each half its own lane, including the widest supported input.
  const a = hiCount(frame) <= 6 ? 187 : 158
  const b = 640 - a
  const tiles: Placed[] = merging
    ? [
        ...left.flatMap((v, i) => i < leftIndex ? [] : [{ ...v, x: row(left.length, a, i), y: 102, tone: 'left' }]),
        ...right.flatMap((v, i) => i < rightIndex ? [] : [{ ...v, x: row(right.length, b, i), y: 102, tone: 'right' }]),
        ...out.map((v, i) => ({ ...v, x: row(left.length + right.length, center, i), y: 240, tone: 'output' })),
      ]
    : out.map((v, i) => ({ ...v, x: row(out.length, center, i), y: branching ? 94 : 157, tone: kind === 'done' ? 'output' : 'plain' }))
  return { tiles, merging, branching, first, second, a, b }
}

export function Diagram({ frame, previous, motion }: { frame: Frame; previous?: Frame; motion: boolean }) {
  const { tiles, merging, branching, first, second, a, b } = poses(frame)
  const prev = previous ? poses(previous).tiles : []
  const bridge = merging
    ? 'M' + a + ' 132V165Q' + a + ' 183 ' + (a + 18) + ' 183H302Q320 183 320 201 M' + b + ' 132V165Q' + b + ' 183 ' + (b - 18) + ' 183H338Q320 183 320 201'
    : 'M320 124V153Q320 169 304 169H' + (a + 16) + 'Q' + a + ' 169 ' + a + ' 185V204 M320 153Q320 169 336 169H' + (b - 16) + 'Q' + b + ' 169 ' + b + ' 185V204'
  const size = frame.left.length + frame.right.length
  const leftHead = frame.left[frame.leftIndex]
  const rightHead = frame.right[frame.rightIndex]
  const comparison = frame.kind === 'compare' && leftHead && rightHead
    ? leftHead.value + (leftHead.value === rightHead.value ? ' = ' : leftHead.value < rightHead.value ? ' < ' : ' > ') + rightHead.value
    : null
  const label = frame.kind === 'done' ? 'Sorted list' : frame.kind === 'return' ? 'This range is sorted' : frame.kind === 'leaf' ? 'One item' : 'Current list'
  const describe = (items: Token[]) => items.map(item => item.value + ' (original position ' + (item.id) + ')').join(', ')
  return (
    <svg className="diagram" viewBox={hiCount(frame) <= 6 ? "80 0 480 310" : "0 0 640 310"} role="img" aria-label={merging
      ? 'Left remaining: ' + (describe(frame.left.slice(frame.leftIndex)) || 'empty') + '. Right remaining: ' + (describe(frame.right.slice(frame.rightIndex)) || 'empty') + '. Output: ' + (describe(frame.out) || 'empty')
      : label + ': ' + describe(frame.out)}>
      {(merging || branching) && <path className="bridge" d={bridge} />}
      {(merging || branching) && <circle className="junction" cx="320" cy={merging ? 183 : 169} r="4" />}
      {comparison && <g className="comparison-mark">
        <path d="M253 144h18m98 0h18"/>
        <text x={center} y="149" textAnchor="middle">{comparison}</text>
      </g>}
      {merging ? <>
        <text className="lane-label" x={a} y="59" textAnchor="middle">Left half</text>
        <text className="lane-label right-label" x={b} y="59" textAnchor="middle">Right half</text>
        {frame.left.map((v, i) => <rect key={v.id} className="slot" x={row(frame.left.length, a, i) - 19} y="80" width="38" height="42" rx="3" />)}
        {frame.right.map((v, i) => <rect key={v.id} className="slot" x={row(frame.right.length, b, i) - 19} y="80" width="38" height="42" rx="3" />)}
        {Array.from({ length: size }, (_, i) => <rect key={i} className="slot output-slot" x={row(size, center, i) - 19} y="218" width="38" height="42" rx="3" />)}
        <text className="lane-label" x={center} y="286" textAnchor="middle">Output · {frame.out.length} of {size}</text>
      </> : <>
        <text className="lane-label" x={center} y={branching ? 51 : 111} textAnchor="middle">{label} · {frame.out.length}</text>
        {branching && [first, second].map((items, index) => {
          const x = index === 0 ? a : b
          return <g key={index}>
            {items.map((v, i) => <g key={v.id} transform={'translate(' + row(items.length, x, i) + ',233)'}>
              <rect className={'preview-tile ' + (index ? 'right' : '')} x="-19" y="-22" width="38" height="42" rx="3"/>
              <text className="preview-number" textAnchor="middle" y="5" style={String(v.value).length > 3 ? { fontSize: 11 } : undefined}>{v.value}</text>
            </g>)}
            <text className={'lane-label ' + (index ? 'right-label' : '')} x={x} y="283" textAnchor="middle">{index ? 'Right half' : 'Left half'}</text>
          </g>
        })}
      </>}
      {tiles.map(item => <Tile key={item.id} item={item} previous={prev.find(v => v.id === item.id)}
        animate={motion && frame.kind === 'write' && item.id === frame.moved} highlight={frame.active.includes(item.id)} />)}
    </svg>
  )
}

type Branch = { path: string; x: number; y: number; from?: Point }
function branches(lo: number, hi: number, path = '', depth = 0, from?: Point): Branch[] {
  const point = { x: 10 + ((lo + hi) / 2) * 12, y: 12 + depth * 23 }
  const node = { path, ...point, from }
  if (hi - lo < 2) return [node]
  const middle = lo + Math.floor((hi - lo) / 2)
  return [node, ...branches(lo, middle, path + 'L', depth + 1, point), ...branches(middle, hi, path + 'R', depth + 1, point)]
}

export function RecursionMap({ count, path }: { count: number; path: string }) {
  const nodes = branches(0, count)
  return (
    <svg className="recursion-map" viewBox={'0 0 ' + (20 + count * 12) + ' ' + (Math.max(...nodes.map(n => n.y)) + 11)} role="img"
      aria-label={'Recursion map. Current range: ' + (path ? [...path].map(c => c === 'L' ? 'left' : 'right').join(', ') : 'whole list')}>
      {nodes.filter(n => n.from).map(n => <path key={n.path} className={path.startsWith(n.path) ? 'on-route' : ''} d={'M' + n.from!.x + ' ' + n.from!.y + 'L' + n.x + ' ' + n.y} />)}
      {nodes.map(n => <circle key={n.path} className={n.path === path ? 'you-are-here' : ''} cx={n.x} cy={n.y} r={path === n.path ? 4 : 2.5}/>)}
    </svg>
  )
}
