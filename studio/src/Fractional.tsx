import { useEffect, useState } from 'react'
import { StepControls } from './StepControls'
import { VisualizerTools } from './VisualizerTools'
import type { Item, calculate } from './fractional-trace'
import './study-workbench.css'

const example = { capacity: 50, items: [{ name: 'A', weight: 10, value: 60 }, { name: 'B', weight: 20, value: 100 }, { name: 'C', weight: 30, value: 120 }] }
const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 3 })
const fmt = (value: number) => number.format(value)

export function Fractional() {
  const [input, setInput] = useState(example)
  const [run, setRun] = useState(example)
  const [data, setData] = useState<ReturnType<typeof calculate>>()
  const [cursor, setCursor] = useState(0)
  const [error, setError] = useState('')

  useEffect(() => {
    const worker = new Worker(new URL('./fractional.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data: reply }) => {
      setData(reply.data)
      setError(reply.error ?? '')
      worker.terminate()
    }
    worker.onerror = () => setError('Could not prepare the choices. Try running them again.')
    worker.postMessage(run)
    return () => worker.terminate()
  }, [run])

  function start(next: typeof example) {
    setCursor(0)
    setError('')
    setData(undefined)
    setRun({ ...next })
  }

  function edit(index: number, key: keyof Item, value: string | number) {
    setInput(previous => ({ ...previous, items: previous.items.map((item, position) => position === index ? { ...item, [key]: value } : item) }))
  }

  const step = data?.picks[cursor - 1]
  const used = run.capacity - (step?.remaining ?? run.capacity)

  return (
    <div className="shell study-lesson fractional-lesson">
      <header className="study-intro" id="lesson-introduction">
        <p className="guide-label">Greedy algorithms · Fractional knapsack</p>
        <h1>Fill the bag by value.</h1>
        <p>Take the most valuable units of weight first. When a whole item no longer fits, take the fraction that fills the remaining space.</p>
      </header>
      <section aria-labelledby="fractional-run-title">
        <form className="study-setup" onSubmit={event => { event.preventDefault(); start(input) }}>
          <p>Use whole numbers. Weights can be 1–10,000, and values and capacity can be 0–10,000.</p>
          <div className="study-fields">
            {input.items.map((item, index) => <fieldset key={index}><legend>Item {index + 1}</legend>
              <label>Name<input value={item.name} required maxLength={40} size={4} onChange={event => edit(index, 'name', event.target.value)} /></label>
              <label>Weight<input type="number" min={1} max={10000} required value={Number.isNaN(item.weight) ? '' : item.weight} onChange={event => edit(index, 'weight', event.target.valueAsNumber)} /></label>
              <label>Value<input type="number" min={0} max={10000} required value={Number.isNaN(item.value) ? '' : item.value} onChange={event => edit(index, 'value', event.target.valueAsNumber)} /></label>
            </fieldset>)}
          </div>
          <div className="study-fields study-actions">
            <label>Capacity<input type="number" min={0} max={10000} required value={Number.isNaN(input.capacity) ? '' : input.capacity}
              onChange={event => setInput({ ...input, capacity: event.target.valueAsNumber })} /></label>
            <button className="study-primary">Run these items</button>
            <button type="button" className="text-action" onClick={() => { setInput(example); start(example) }}>Reset example</button>
          </div>
        </form>
        <div className="study-workbench" id="lesson-visualizer">
          <VisualizerTools />
          <header className="study-result">
            <div><h2 id="fractional-run-title">Pack the bag</h2>
              <label>Weight used <strong>{fmt(used)} / {fmt(run.capacity)}</strong>
                <progress className="bag-meter" value={used} max={run.capacity || 1} />
              </label>
            </div>
            <dl><div><dt>Running value</dt><dd>{fmt(step?.total ?? 0)}</dd></div>
              <div><dt>Weight left</dt><dd>{fmt(step?.remaining ?? run.capacity)}</dd></div></dl>
          </header>
          {error ? <p className="study-error" role="alert">{error}</p> : !data ? <p role="status">Preparing the choices…</p> : <>
            <div className="workbench-table-scroll" tabIndex={0} aria-label="Item choices">
              <table className="study-table">
                <caption>Items in value-per-weight order</caption>
                <thead><tr>{['Item', 'Weight', 'Value', 'Value / weight', 'Weight taken', 'Decision'].map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
                <tbody>{data.picks.map((pick, index) => (
                  <tr key={pick.index} aria-current={index === cursor - 1 ? 'step' : undefined}>
                    <th scope="row">{pick.item.name}</th><td>{fmt(pick.item.weight)}</td><td>{fmt(pick.item.value)}</td>
                    <td>{fmt(pick.item.value / pick.item.weight)}</td>
                    <td>{index < cursor ? fmt(pick.fraction * pick.item.weight) + ' / ' + fmt(pick.item.weight) : '—'}</td>
                    <td>{index >= cursor ? 'Waiting' : pick.fraction === 1 ? 'Whole' : pick.fraction > 0 ? 'Partial' : 'Skip'}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
            <section className="matrix-operation" aria-live="polite">
              <h3>{!step ? 'Start with the highest ratio' : step.fraction === 1 ? 'Take all of ' + step.item.name :
                step.fraction > 0 ? 'Take part of ' + step.item.name : 'No room for ' + step.item.name}</h3>
              <p>{!step ? 'Compare value per unit of weight. Ties keep their original order.' :
                step.fraction === 1 ? 'The whole item fits.' : step.fraction > 0 ?
                  'Take ' + fmt(step.fraction * step.item.weight) + ' of ' + fmt(step.item.weight) + ' weight units (' + fmt(step.fraction * 100) + '%).' :
                  'The capacity is exhausted.'}</p>
            </section>
            <StepControls count={data.picks.length + 1} cursor={cursor} seek={setCursor} />
          </>}
        </div>
      </section>
    </div>
  )
}
