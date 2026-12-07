import type { CatalogueLesson } from './lesson-catalogue'

type Tone = 'left' | 'right' | 'output' | 'empty' | 'skipped'

function Tile({ x, y, value, tone }: { x: number; y: number; value?: number; tone?: Tone }) {
  return (
    <g transform={`translate(${x} ${y})`} className={tone ? 'preview-' + tone : undefined}>
      <rect x="-17" y="-16" width="34" height="32" rx="4" />
      {value !== undefined && <text className={String(value).length > 3 ? 'preview-compact-value' : undefined} y="6">{value}</text>}
    </g>
  )
}

function MergePreview({ frame }: { frame: number }) {
  return <>
    <path className="preview-guide" d="M86 54v8q0 12 10 17 M144 54v8q0 12-10 17" />
    <Tile x={86} y={38} value={frame === 0 ? 2 : undefined} tone={frame ? 'empty' : 'left'} />
    <Tile x={144} y={38} value={frame < 2 ? 4 : undefined} tone={frame === 2 ? 'empty' : 'right'} />
    <Tile x={95} y={101} value={frame ? 2 : undefined} tone={frame ? 'output' : 'empty'} />
    <Tile x={135} y={101} value={frame === 2 ? 4 : undefined} tone={frame === 2 ? 'output' : 'empty'} />
  </>
}

const partitions = [[4, 2, 7, 3], [2, 4, 7, 3], [2, 3, 7, 4]]

function QuickPreview({ frame }: { frame: number }) {
  const pivot = frame === 2 ? 1 : 3
  const x = 52 + pivot * 42
  return <>
    {partitions[frame].map((value, index) => (
      <Tile key={index} x={52 + index * 42} y={65} value={value}
        tone={index === pivot ? 'output' : index === 0 && frame > 0 ? 'left' : undefined} />
    ))}
    <path className="preview-guide" d={`M${x} 93v11`} />
    <text className="preview-label" x={x} y="121">pivot</text>
  </>
}

function SchedulePreview({ frame }: { frame: number }) {
  return <>
    <path className="preview-guide" d="M49 120h132 M115 21v99" />
    <rect x="49" y="26" width="66" height="18" rx="4" className="preview-output" />
    <rect x="93" y="54" width="44" height="18" rx="4" className={frame >= 1 ? 'preview-skipped' : 'preview-right'} />
    <rect x="115" y="82" width="66" height="18" rx="4" className={frame === 2 ? 'preview-output' : 'preview-left'} />
    {frame >= 1 && <path className="preview-guide" d="m106 59 8 8m0-8-8 8" />}
  </>
}

function KnapsackPreview({ frame }: { frame: number }) {
  return <>
    <Tile x={74} y={49} value={3} tone={frame >= 1 ? 'left' : undefined} />
    <Tile x={115} y={49} value={3} />
    <Tile x={156} y={49} value={3} tone={frame >= 1 ? 'right' : undefined} />
    {frame >= 1 && <path className="preview-guide" d="M74 67v7q0 5 5 5h58m19-12v15" />}
    <Tile x={74} y={101} value={3} />
    <Tile x={115} y={101} value={4} />
    <Tile x={156} y={101} value={frame === 2 ? 7 : undefined} tone={frame === 2 ? 'output' : 'empty'} />
  </>
}

function FractionalPreview({ frame }: { frame: number }) {
  return <>
    <rect x="45" y="64" width="140" height="24" rx="4" className="preview-empty" />
    <rect x="45" y="64" width={frame === 0 ? 28 : 84} height="24" rx="4" className="preview-left" />
    {frame === 2 && <rect x="129" y="64" width="56" height="24" rx="4" className="preview-output" />}
    <text className="preview-label" x="115" y="111">capacity {frame === 0 ? '10' : frame === 1 ? '30' : '50'} / 50</text>
  </>
}

function MatrixPreview({ frame }: { frame: number }) {
  return <>
    <Tile x={76} y={52} value={0} />
    <Tile x={115} y={52} value={1500} tone={frame > 0 ? 'left' : undefined} />
    <rect x="134" y="36" width="64" height="32" rx="4" className={frame === 2 ? 'preview-output' : 'preview-empty'} />
    {frame === 2 && <text className="preview-label" x="166" y="56">4500</text>}
    <Tile x={115} y={93} value={0} />
    <Tile x={166} y={93} value={0} />
    <path className="preview-guide" d="M132 52h6m28 22v3" />
  </>
}

function SearchPreview({ frame }: { frame: number }) {
  return <>
    <path className="preview-guide" d="M115 48 75 75m40-27 40 27M75 91 55 109m20-18 20 18" />
    <Tile x={115} y={34} value={7} tone="output" />
    <Tile x={75} y={83} value={7} tone={frame >= 1 ? 'left' : 'empty'} />
    <Tile x={155} y={83} value={5} tone={frame === 2 ? 'skipped' : 'right'} />
    {frame === 2 && <path className="preview-guide" d="m183 78 10 10m0-10-10 10" />}
  </>
}

function TravelPreview({ frame }: { frame: number }) {
  return <>
    <path className="preview-guide" d="M65 39H165V111H65ZM65 39l100 72m0-72L65 111" />
    <path className="preview-route" d={frame === 0 ? 'M65 39h100' : frame === 1 ? 'M65 39h100L65 111' : 'M65 39h100L65 111h100z'} />
    {[[65, 39], [165, 39], [165, 111], [65, 111]].map(([x, y]) =>
      <circle key={x + ':' + y} cx={x} cy={y} r="8" className="preview-city" />,
    )}
  </>
}

const previews = {
  '/lessons/merge-sort': MergePreview,
  '/lessons/quicksort': QuickPreview,
  '/lessons/activity-selection': SchedulePreview,
  '/lessons/knapsack-dp': KnapsackPreview,
  '/lessons/fractional-knapsack': FractionalPreview,
  '/lessons/matrix-chain': MatrixPreview,
  '/lessons/knapsack-bnb': SearchPreview,
  '/lessons/travelling-salesperson': TravelPreview,
  '/lessons/tsp-bnb': TravelPreview,
}

export function LessonArtwork({ lesson }: { lesson: CatalogueLesson }) {
  const Preview = previews[lesson.href as keyof typeof previews]
  if (!Preview) return null

  return (
    <div className="catalogue-art" aria-hidden="true">
      <svg viewBox="0 0 230 150" focusable="false">
        {[0, 1, 2].map(frame => (
          <g className="preview-frame" key={frame}><Preview frame={frame} /></g>
        ))}
      </svg>
    </div>
  )
}
