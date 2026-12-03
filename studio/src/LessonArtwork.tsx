import type { CatalogueLesson } from './lesson-catalogue'

type Tone = 'left' | 'right' | 'output' | 'empty' | 'skipped'

function Tile({ x, y, value, tone }: { x: number; y: number; value?: number; tone?: Tone }) {
  return (
    <g transform={`translate(${x} ${y})`} className={tone ? 'preview-' + tone : undefined}>
      <rect x="-17" y="-16" width="34" height="32" rx="4" />
      {value !== undefined && <text y="6">{value}</text>}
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

const previews = {
  '/lessons/merge-sort': MergePreview,
  '/lessons/quicksort': QuickPreview,
  '/lessons/activity-selection': SchedulePreview,
  '/lessons/knapsack-dp': KnapsackPreview,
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
