import { useEffect, useRef, useState, type FormEvent } from 'react'
import { comparisonInput, strategyPairs, type ComparisonResult, type Pair } from './comparison-input'
import './comparison.css'

type Pane = { status: 'idle' | 'pending' | 'cancelled' } | { status: 'error'; message: string } | { status: 'result'; result: ComparisonResult }
const examples = { sort: '4, 2, 7, 2', pack: '5; 2:3; 3:4; 4:5' }
const idle: Pane = { status: 'idle' }

export function Comparison() {
  const [pair, setPair] = useState<Pair>('sort')
  const [input, setInput] = useState(examples.sort)
  const [error, setError] = useState('')
  const [panes, setPanes] = useState<Pane[]>([idle, idle])
  const [steps, setSteps] = useState([0, 0])
  const workers = useRef<(Worker | null)[]>([null, null])

  function stopWorkers() {
    for (const worker of workers.current) worker?.terminate()
    workers.current = [null, null]
  }

  useEffect(() => stopWorkers, [])

  function updatePane(index: number, pane: Pane) {
    setPanes(current => current.map((old, position) => position === index ? pane : old))
  }

  function run(event: FormEvent) {
    event.preventDefault()
    let accepted
    try { accepted = comparisonInput(pair, input) }
    catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Check the input.')
      return
    }
    setError('')
    stopWorkers()
    setSteps([0, 0])
    setPanes([{ status: 'pending' }, { status: 'pending' }])
    strategyPairs[pair].forEach((strategy, index) => {
      const worker = new Worker(new URL('./comparison.worker.ts', import.meta.url), { type: 'module' })
      workers.current[index] = worker
      function finish(pane: Pane) {
        if (workers.current[index] !== worker) return
        worker.terminate()
        workers.current[index] = null
        updatePane(index, pane)
      }
      worker.onmessage = ({ data }: MessageEvent<{ result: ComparisonResult } | { error: string }>) => {
        finish('result' in data ? { status: 'result', result: data.result } : { status: 'error', message: data.error })
      }
      worker.onerror = () => finish({ status: 'error', message: 'The calculation stopped. Try running again.' })
      worker.postMessage({ strategy, input: accepted })
    })
  }

  return (
    <div className="shell comparison">
      <h1>Compare strategies</h1>
      <p>Give two algorithms the same problem, then look at how each gets its answer.</p>
      <form className="comparison-form" onSubmit={run}>
        <label>Problem
          <select value={pair} onChange={event => {
            const next = event.target.value === 'pack' ? 'pack' : 'sort'
            stopWorkers()
            setPair(next)
            setInput(examples[next])
            setPanes([idle, idle])
            setError('')
          }}><option value="sort">Sort an array</option><option value="pack">Pack a 0/1 knapsack</option></select>
        </label>
        <label>{pair === 'sort' ? 'Array values' : 'Capacity and items'}
          <input value={input} onChange={event => setInput(event.target.value)} aria-invalid={!!error} aria-describedby="comparison-help" />
        </label>
        <button className="comparison-run">Run both</button>
      </form>
      <p id="comparison-help">{pair === 'sort' ? 'Separate values with commas or spaces.' : 'Write capacity first, then weight:value for each item. Separate entries with semicolons.'}</p>
      {error && <p className="comparison-error" role="alert">{error}</p>}
      <div className="comparison-panes">
        {strategyPairs[pair].map((strategy, index) => {
          const pane = panes[index]
          const step = steps[index]
          return (
            <section className="comparison-pane" aria-labelledby={'strategy-' + index} key={strategy}>
              <h2 id={'strategy-' + index}>{strategy}</h2>
              <div role="status">
                {pane.status === 'idle' && 'Ready when you are.'}
                {pane.status === 'pending' && 'Calculating…'}
                {pane.status === 'cancelled' && 'Cancelled.'}
                {pane.status === 'error' && pane.message}
                {pane.status === 'result' && <>
                  <p className="comparison-answer">{pane.result.answer}</p>
                  {!pane.result.complete && <p>Search incomplete. Best answer found so far.</p>}
                  <dl>{pane.result.metrics.map(metric => <div key={metric.name}><dt>{metric.name}</dt><dd>{metric.value}</dd></div>)}
                    <div><dt>Worker time, including trace generation</dt><dd>{pane.result.computeMs.toFixed(2)} ms</dd></div></dl>
                </>}
              </div>
              {pane.status === 'pending' && <button className="text-action" onClick={() => {
                workers.current[index]?.terminate()
                workers.current[index] = null
                updatePane(index, { status: 'cancelled' })
              }}>Cancel {strategy}</button>}
              {pane.status === 'result' && pane.result.trace.length > 0 && <>
                <label className="comparison-step">Trace step {step + 1} of {pane.result.trace.length}
                  <input type="range" min={0} max={pane.result.trace.length - 1} value={step} onChange={event => {
                    const value = Number(event.target.value)
                    setSteps(current => current.map((old, position) => position === index ? value : old))
                  }} />
                </label>
                <p aria-live="polite">{pane.result.trace[step]}</p>
              </>}
            </section>
          )
        })}
      </div>
    </div>
  )
}
