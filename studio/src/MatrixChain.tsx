import { useEffect, useState } from 'react'
import { StepControls } from './StepControls'
import { VisualizerTools } from './VisualizerTools'
import type { calculate } from './matrix-trace'
import './study-workbench.css'

const example = '10, 30, 5, 60'
const fmt = (value: number) => value.toLocaleString()

export function MatrixChain() {
  const [input, setInput] = useState(example)
  const [run, setRun] = useState(() => example.split(', ').map(Number))
  const [data, setData] = useState<ReturnType<typeof calculate>>()
  const [cursor, setCursor] = useState(0)
  const [error, setError] = useState('')

  useEffect(() => {
    const worker = new Worker(new URL('./matrix.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data: reply }) => {
      setData(reply.data)
      setError(reply.error ?? '')
      worker.terminate()
    }
    worker.onerror = () => setError('Could not prepare the splits. Try running them again.')
    worker.postMessage(run)
    return () => worker.terminate()
  }, [run])

  function start(text: string) {
    const raw = text.trim().split(/\s*,\s*/)
    if (raw.length < 2 || raw.length > 9 || raw.some(value => !/^\d+$/.test(value) || Number(value) < 1 || Number(value) > 1000)) {
      setError('Enter 2–9 positive whole dimensions, each between 1 and 1,000.')
      return
    }
    setCursor(0)
    setError('')
    setData(undefined)
    setRun(raw.map(Number))
  }

  const step = data?.steps[cursor - 1]
  const complete = data && cursor === data.steps.length

  return (
    <div className="shell study-lesson matrix-lesson">
      <header className="study-intro" id="lesson-introduction">
        <p className="guide-label">Dynamic programming · Matrix-chain ordering</p>
        <h1>Choose the order, save the work.</h1>
        <p>The matrices stay in the same order. Parentheses decide which pair to multiply first and how many operations it takes.</p>
      </header>
      <section aria-labelledby="matrix-run-title">
        <form className="study-setup" onSubmit={event => { event.preventDefault(); start(input) }}>
          <div className="study-fields"><label>Matrix dimensions<input value={input} onChange={event => setInput(event.target.value)}
            aria-describedby="matrix-help" aria-invalid={!!error} /></label>
            <button className="study-primary">Run dimensions</button>
            <button type="button" className="text-action" onClick={() => { setInput(example); start(example) }}>Reset example</button>
          </div>
          <p className="study-key" id="matrix-help">Separate 2–9 dimensions with commas. Four dimensions describe three matrices.</p>
          {error && <p className="study-error" role="alert">{error}</p>}
        </form>
        <div className="study-workbench" id="lesson-visualizer">
          <VisualizerTools />
          <header className="study-result">
            <div><h2 id="matrix-run-title">Compare the splits</h2>
              <p>{run.slice(0, -1).map((value, index) => 'A' + (index + 1) + ' ' + value + ' × ' + run[index + 1]).join(' · ')}</p>
            </div>
            {complete && <dl><div><dt>Final order</dt><dd>{data.grouping}</dd></div><div><dt>Minimum cost</dt><dd>{fmt(data.cost)}</dd></div></dl>}
          </header>
          {!data ? <p role="status">{error ? 'Correct the dimensions and run again.' : 'Preparing the table…'}</p> : <>
            <div className="workbench-table-scroll" tabIndex={0} aria-label="Matrix-chain cost table">
              <table className="study-table">
                <caption>Minimum scalar multiplications by interval</caption>
                <thead><tr><th scope="col">From / to</th>{run.slice(1).map((_, index) => <th scope="col" key={index}>A{index + 1}</th>)}</tr></thead>
                <tbody>{data.table.map((row, i) => <tr key={i}><th scope="row">A{i + 1}</th>{row.map((value, j) => {
                  const active = step?.i === i && step.j === j
                  const dependency = step && ((i === step.i && j === step.k) || (i === step.k + 1 && j === step.j))
                  const filled = i === j || data.steps.some((candidate, index) => index < cursor && candidate.i === i && candidate.j === j && candidate.k === j - 1)
                  return <td key={j} data-state={j < i ? 'unused' : active ? 'active' : dependency ? 'dependency' : undefined}>
                    {j < i ? '—' : active ? fmt(step.best) : filled ? fmt(value) : '·'}
                  </td>
                })}</tr>)}</tbody>
              </table>
            </div>
            <p className="study-key"><span><i />Cell being filled</span><span><i className="dependency-key" />Cells used by this split</span></p>
            <section className="matrix-operation" aria-live="polite">
              {step ? <>
                <h3>A{step.i + 1}–A{step.j + 1} · Split after A{step.k + 1}</h3>
                <dl><div><dt>Left interval</dt><dd>{fmt(step.left)}</dd></div><div><dt>Right interval</dt><dd>{fmt(step.right)}</dd></div>
                  <div><dt>Multiply the results</dt><dd>{fmt(step.multiply)}</dd></div><div><dt>Candidate cost</dt><dd>{fmt(step.candidate)}</dd></div></dl>
                <p>{step.improved ? 'This is the cheapest split so far.' : 'Keep the earlier split. This one is no cheaper.'} Best cost {fmt(step.best)}, split after A{step.split + 1}.</p>
              </> : <><h3>Start with single matrices</h3><p>A single matrix costs zero. Try possible split points when two or more matrices are in the interval.</p></>}
            </section>
            <StepControls count={data.steps.length + 1} cursor={cursor} seek={setCursor} />
          </>}
        </div>
      </section>
    </div>
  )
}
