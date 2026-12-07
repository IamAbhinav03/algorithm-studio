import { useEffect, useMemo, useState } from 'react'
import { SearchWorkbench, type SearchEntry } from './SearchWorkbench'
import { maxTravelCost, validTravelCost, type solveTsp } from './tsp-bnb'
import './knapsack.css'

const matrixSample = [[0, 10, 15, 20], [10, 0, 35, 25], [15, 35, 0, 30], [20, 25, 30, 0]]
const initial = { matrix: matrixSample, mode: 'detailed' as 'detailed' | 'summary', budget: 5000 }
const city = (index: number) => String.fromCharCode(65 + index)
const labels = {
  bound: { status: 'Pruned', tone: 'pruned', detail: 'The cheapest possible completion cannot improve the best tour.' },
  tour: { status: 'Complete tour', tone: 'solution', detail: 'This cost includes the final leg back to A.' },
  expand: { status: 'Expanded', tone: 'expanded', detail: 'Try the next unvisited city in alphabetical order.' },
} as const

function cellError(matrix: number[][], row: number, column: number) {
  const value = matrix[row][column]
  if (!validTravelCost(value)) return 'Enter a cost from 0 to 1,000,000.'
  if (value !== matrix[column][row]) return 'Must match ' + city(column) + ' to ' + city(row) + '.'
  return ''
}

function RouteDiagram({ count, path }: { count: number; path: number[] }) {
  const points = Array.from({ length: count }, (_, index) => {
    const angle = index / count * Math.PI * 2 - Math.PI / 2
    return [112 + Math.cos(angle) * 64, 88 + Math.sin(angle) * 64]
  })
  const coords = (index: number) => points[index].join(',')
  return (
    <svg className="search-route" viewBox="0 0 224 176" role="img" aria-label={'Current route: ' + path.map(city).join(' to ')}>
      {points.map(([x, y], index) => points.slice(index + 1).map(([toX, toY], offset) =>
        <line className="city-edge" key={index + ':' + offset} x1={x} y1={y} x2={toX} y2={toY} />,
      ))}
      <polyline className="city-route" points={path.map(coords).join(' ')} />
      {points.map(([x, y], index) => <g key={index} className={path.includes(index) ? 'visited' : ''}>
        <circle cx={x} cy={y} r={12} /><text x={x} y={y + 4}>{city(index)}</text>
      </g>)}
    </svg>
  )
}

export function TravellingSalesperson() {
  const [input, setInput] = useState(initial)
  const [run, setRun] = useState(initial)
  const [data, setData] = useState<ReturnType<typeof solveTsp>>()
  const [error, setError] = useState('')
  const [cursor, setCursor] = useState(0)
  const { matrix } = input
  const invalid = matrix.some((row, i) => row.some((_, j) => cellError(matrix, i, j)))
  const step = data?.decisions[cursor]
  const entries = useMemo<SearchEntry[]>(() => data?.decisions.map(decision => ({
    path: decision.path.map(city),
    label: (decision.reason === 'tour' ? [...decision.path, 0] : decision.path).map(city).join(' → '),
    ...labels[decision.reason],
  })) ?? [], [data])

  useEffect(() => {
    const worker = new Worker(new URL('./tsp-bnb.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data: reply }) => {
      setData(reply.result)
      setError(reply.error ?? '')
      worker.terminate()
    }
    worker.onerror = () => setError('Could not start the search. Try running it again.')
    worker.postMessage([run.matrix, { mode: run.mode, nodeBudget: run.budget }])
    return () => worker.terminate()
  }, [run])

  function search(next: typeof initial) {
    setData(undefined)
    setCursor(0)
    setError('')
    setRun({ ...next })
  }

  function resize(size: number) {
    setInput(previous => ({
      ...previous,
      matrix: Array.from({ length: size }, (_, i) => Array.from({ length: size }, (_, j) => previous.matrix[i]?.[j] ?? 0)),
    }))
  }

  return (
    <div className="shell study-lesson">
      <header className="study-intro" id="lesson-introduction">
        <p className="guide-label">Branch and bound · Depth-first search</p>
        <h1>Which route is cheapest?</h1>
        <p>Start at A, visit each city once and return home. Follow the lower bound to see when a partial route stops being worth exploring.</p>
      </header>
      <form className="study-setup" onSubmit={event => { event.preventDefault(); if (!invalid) search(input) }}>
        <div className="study-fields study-actions">
          <label>Number of cities<select value={matrix.length} onChange={event => resize(Number(event.target.value))}>
            {[3, 4, 5, 6, 7, 8, 9].map(size => <option key={size}>{size}</option>)}
          </select></label>
          <label>Display<select value={input.mode} onChange={event => setInput({ ...input, mode: event.target.value === 'summary' ? 'summary' : 'detailed' })}>
            <option value="detailed">Detailed</option><option value="summary">Summary</option>
          </select></label>
          <label>Node budget<input type="number" min={1} max={5000} value={Number.isNaN(input.budget) ? '' : input.budget} required
            onChange={event => setInput({ ...input, budget: event.target.valueAsNumber })} /></label>
          <button className="study-primary" disabled={invalid || !Number.isInteger(input.budget) || input.budget < 1 || input.budget > 5000}>Run search</button>
          <button type="button" className="text-action" onClick={() => { setInput(initial); search(initial) }}>Reset example</button>
        </div>
        <div className="workbench-table-scroll tsp-costs" tabIndex={0} aria-label="Travel cost matrix">
          <table className="study-table">
            <caption>Symmetric travel costs</caption>
            <thead><tr><th scope="col">From / to</th>{matrix.map((_, index) => <th scope="col" key={index}>{city(index)}</th>)}</tr></thead>
            <tbody>{matrix.map((row, i) => <tr key={i}><th scope="row">{city(i)}</th>{row.map((value, j) => {
              if (i === j) return <td key={j} className="same-city">0</td>
              const message = cellError(matrix, i, j)
              const id = 'cell-error-' + i + '-' + j
              return <td key={j}>
                <input aria-label={city(i) + ' to ' + city(j)} aria-invalid={!!message} aria-describedby={message ? id : undefined}
                  type="number" min={0} max={maxTravelCost} step="any" required value={Number.isNaN(value) ? '' : value} onChange={event => {
                    const next = event.target.valueAsNumber
                    setInput(previous => ({ ...previous, matrix: previous.matrix.map((line, rowIndex) =>
                      rowIndex === i ? line.map((cell, columnIndex) => columnIndex === j ? next : cell) : line) }))
                  }} />
                {message && <small id={id}>{message}</small>}
              </td>
            })}</tr>)}</tbody>
          </table>
        </div>
        {invalid && <p className="study-error" role="alert">Correct the marked cells before running. Both directions must have equal costs.</p>}
      </form>
      <SearchWorkbench key={run.mode + JSON.stringify(run.matrix) + run.budget} title="Route search" ready={!!data} complete={data?.complete}
        stop={data?.stopReason} error={error} mode={run.mode} entries={entries} cursor={cursor} seek={setCursor}
        best={data && (data.bestCost === null ? 'No complete tour yet' : data.bestCost + ' · ' + data.bestTour.map(city).join(' → '))}
        metrics={data && [['Visited', data.visited], ['Pruned', data.pruned], ['Omitted', data.collapsed]]}>
        {step && <>
          <RouteDiagram count={run.matrix.length} path={step.reason === 'tour' ? [...step.path, 0] : step.path} />
          <dl className="search-decision-metrics">
            <div><dt>{step.reason === 'tour' ? 'Tour cost' : 'Partial cost'}</dt><dd>{step.cost}</dd></div>
            <div><dt>Legs left</dt><dd>{step.reason === 'tour' ? 0 : run.matrix.length - step.path.length + 1}</dd></div>
            <div><dt>Lower bound</dt><dd>{step.bound}</dd></div>
            <div><dt>Best at this step</dt><dd>{step.incumbent ?? '—'}</dd></div>
          </dl>
          <p>{labels[step.reason].detail}</p>
        </>}
      </SearchWorkbench>
    </div>
  )
}
