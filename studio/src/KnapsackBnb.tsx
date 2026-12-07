import { useEffect, useMemo, useState } from 'react'
import { SearchWorkbench, type SearchEntry } from './SearchWorkbench'
import type { solveKnapsack } from './knapsack-bnb'
import type { Item } from './knapsack-trace'
import './knapsack.css'

const sample: Item[] = [{ name: 'A', weight: 2, value: 3 }, { name: 'B', weight: 3, value: 4 }, { name: 'C', weight: 4, value: 5 }]
const decisions = {
  expand: { status: 'Expanded', tone: 'expanded', detail: 'Check both choices for the next item.' },
  bound: { status: 'Pruned by bound', tone: 'pruned', detail: 'Even its upper bound cannot improve the best valid packing.' },
  overweight: { status: 'Overweight', tone: 'pruned', detail: 'The items in this branch already exceed the capacity.' },
  incumbent: { status: 'New best', tone: 'solution', detail: 'This feasible packing improves the best value found.' },
} as const
const initial = { items: sample, capacity: 5, budget: 5000, mode: 'detailed' as 'detailed' | 'summary' }

export function KnapsackBnb() {
  const [input, setInput] = useState(initial)
  const [run, setRun] = useState(initial)
  const [data, setData] = useState<ReturnType<typeof solveKnapsack>>()
  const [error, setError] = useState('')
  const [cursor, setCursor] = useState(0)

  useEffect(() => {
    const worker = new Worker(new URL('./knapsack-bnb.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data: reply }) => {
      setData(reply.result)
      setError(reply.error ?? '')
      worker.terminate()
    }
    worker.onerror = () => setError('Could not start the search. Try running it again.')
    worker.postMessage([run.items, run.capacity, { mode: run.mode, nodeBudget: run.budget }])
    return () => worker.terminate()
  }, [run])

  function search(next: typeof initial) {
    setData(undefined)
    setError('')
    setCursor(0)
    setRun({ ...next })
  }

  const ordered = useMemo(() => [...run.items].sort((a, b) => b.value * a.weight - a.value * b.weight), [run.items])
  const entries = useMemo<SearchEntry[]>(() => data?.decisions.map(decision => {
    const path = [...decision.path].map((choice, index) => (choice === 'I' ? '+' : '−') + ordered[index].name)
    return { path, label: path.join('  ') || 'Start with an empty bag', ...decisions[decision.reason] }
  }) ?? [], [data, ordered])
  const step = data?.decisions[cursor]
  const valid = Number.isInteger(input.capacity) && input.capacity >= 0 && input.capacity <= 12 &&
    Number.isInteger(input.budget) && input.budget >= 1 && input.budget <= 5000 &&
    input.items.every(item => Number.isInteger(item.weight) && item.weight >= 1 && item.weight <= 12 &&
      Number.isInteger(item.value) && item.value >= 0 && item.value <= 99)

  return (
    <div className="shell study-lesson">
      <header className="study-intro" id="lesson-introduction">
        <p className="guide-label">Branch and bound · Best-first search</p>
        <h1>Which packing can still win?</h1>
        <p>Compare a branch’s best possible value with a packing you can actually carry. Skip a branch once it cannot beat that packing.</p>
      </header>
      <form className="study-setup" onSubmit={event => { event.preventDefault(); if (valid) search(input) }}>
        <div className="study-fields">
          {input.items.map((item, index) => <fieldset key={item.name}><legend>Item {item.name}</legend>
            {(['weight', 'value'] as const).map(key => <label key={key}>{key === 'weight' ? 'Weight' : 'Value'}
              <input type="number" min={key === 'weight' ? 1 : 0} max={key === 'weight' ? 12 : 99}
                value={Number.isNaN(item[key]) ? '' : item[key]} required onChange={event => {
                  const value = event.target.valueAsNumber
                  setInput(previous => ({ ...previous, items: previous.items.map((other, position) => position === index ? { ...other, [key]: value } : other) }))
                }} />
            </label>)}
          </fieldset>)}
        </div>
        <div className="study-fields study-actions">
          <label>Capacity<input type="number" min={0} max={12} required value={Number.isNaN(input.capacity) ? '' : input.capacity}
            onChange={event => setInput({ ...input, capacity: event.target.valueAsNumber })} /></label>
          <label>Display<select value={input.mode} onChange={event => setInput({ ...input, mode: event.target.value === 'summary' ? 'summary' : 'detailed' })}>
            <option value="detailed">Detailed</option><option value="summary">Summary</option>
          </select></label>
          <label>Node budget<input type="number" min={1} max={5000} required value={Number.isNaN(input.budget) ? '' : input.budget}
            onChange={event => setInput({ ...input, budget: event.target.valueAsNumber })} /></label>
          <button className="study-primary" disabled={!valid}>Run search</button>
          <button type="button" className="text-action" onClick={() => { setInput(initial); search(initial) }}>Reset example</button>
        </div>
      </form>
      <SearchWorkbench key={run.mode + JSON.stringify(run.items) + run.capacity + run.budget} title="Knapsack search" ready={!!data}
        complete={data?.complete} stop={data?.stopReason} error={error} mode={run.mode} entries={entries} cursor={cursor} seek={setCursor}
        best={data && 'Value ' + data.bestValue + ' · ' + (data.selected.map(index => run.items[index].name).join(' + ') || 'Empty bag')}
        metrics={data && [['Visited', data.visited], ['Pruned', data.pruned], ['Waiting', data.frontier], ['Omitted', data.collapsed]]}>
        {step && <>
          <dl className="search-decision-metrics">
            <div><dt>Weight</dt><dd>{step.weight} / {run.capacity}</dd></div>
            <div><dt>Packed value</dt><dd>{step.value}</dd></div>
            <div><dt>Upper bound</dt><dd>{step.reason === 'overweight' ? '—' : step.bound}</dd></div>
            <div><dt>Best at this step</dt><dd>{step.incumbent}</dd></div>
          </dl>
          <p>{decisions[step.reason].detail}</p>
        </>}
      </SearchWorkbench>
    </div>
  )
}
