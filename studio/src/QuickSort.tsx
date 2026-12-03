import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Step } from './quickTrace'
import './quick.css'

export function QuickSort() {
  const [input, setInput] = useState('4, 7, 2, 5')
  const [steps, setSteps] = useState<Step[]>([])
  const [index, setIndex] = useState(0)
  const [guess, setGuess] = useState<'left' | 'right' | null>(null)
  const [error, setError] = useState('')
  const [playing, setPlaying] = useState(false)
  const worker = useRef<Worker | null>(null)
  const runId = useRef(0)
  const step = steps[index]
  function start(values: number[]) {
    worker.current?.terminate()
    const id = ++runId.current
    const next = new Worker(new URL('./quick.worker.ts', import.meta.url), { type: 'module' })
    worker.current = next
    setPlaying(false); setSteps([]); setIndex(0); setError('')
    next.onmessage = event => {
      if (event.data.id !== runId.current) return
      if (event.data.error) setError(event.data.error)
      else setSteps(event.data.steps)
      next.terminate(); if (worker.current === next) worker.current = null
    }
    next.onerror = () => { if (id === runId.current) setError('The run could not start. Try again.'); next.terminate() }
    next.postMessage({ id, values })
  }
  useEffect(() => { start([4, 7, 2, 5]); return () => { ++runId.current; worker.current?.terminate() } }, [])
  useEffect(() => {
    if (!playing || index >= steps.length - 1) return
    const timer = window.setTimeout(() => setIndex(i => i + 1), 750)
    return () => clearTimeout(timer)
  }, [playing, index, steps.length])
  useEffect(() => { if (steps.length && index === steps.length - 1) setPlaying(false) }, [index, steps.length])
  function run(event: FormEvent) {
    event.preventDefault()
    const parts = input.trim().split(/\s*,\s*|\s+/)
    if (!input.trim() || parts.length > 12 || parts.some(x => !/^-?\d+$/.test(x) || Math.abs(Number(x)) > 999)) { setError('Enter 1–12 whole numbers from −999 to 999.'); return }
    start(parts.map(Number))
  }
  return <div className="quick shell">
    <section className="quick-intro"><div><p className="quick-kicker">Divide and conquer · Quicksort</p><h1>Where does<br/>4 belong?</h1><p>The pivot is 5. Should 4 go to its left or right?</p><div className="quick-choices"><button onClick={() => setGuess('left')}>Left of 5</button><button onClick={() => setGuess('right')}>Right of 5</button></div>{guess && <p role="status"><strong>{guess === 'left' ? 'Exactly.' : 'Try the left side.'}</strong> 4 is less than 5. During partition, values at most the pivot move left.</p>}</div><figure className="quick-picture"><span>Compare</span><div><b>4</b><i>≤</i><b>5</b></div><figcaption>4 is the current value. 5 is the pivot.</figcaption></figure></section>
    <section className="quick-work" aria-labelledby="quick-title"><div className="quick-head"><div><h2 id="quick-title">Follow the partition.</h2><p>Each pass places the last value of a range in its final position.</p></div><form onSubmit={run}><label htmlFor="quick-input">Your list</label><div><input id="quick-input" value={input} onChange={e => setInput(e.target.value)} aria-describedby="quick-help" aria-invalid={!!error}/><button>Run</button></div><small id="quick-help" role={error ? 'alert' : undefined}>{error || '1–12 whole numbers, from −999 to 999.'}</small></form></div>
      {step && <><div className="quick-stage"><div className="quick-stage-top"><span>Active range {step.low + 1}–{step.high + 1}</span><span>Step {index + 1} of {steps.length}</span></div><div className="quick-values">{step.values.map((value, i) => <div className={'quick-value ' + (i === step.pivot ? 'pivot ' : '') + (i === step.scan ? 'scan ' : '') + (i < step.low || i > step.high ? 'outside' : '')} key={i}><small>{i === step.pivot ? 'Pivot' : i === step.scan ? 'Comparing' : '\u00a0'}</small><b>{value}</b><span>{i + 1}</span></div>)}</div><p role="status">{step.message}</p><p className="quick-hint">Left partition: {Math.max(0, step.boundary - step.low)} values.</p></div><div className="quick-controls"><button disabled={index===0} onClick={() => {setPlaying(false);setIndex(i=>i-1)}}>← Back</button><button onClick={() => { if (index === steps.length-1) setIndex(0); setPlaying(!playing) }}>{playing ? 'Pause' : 'Play'}</button><button disabled={index===steps.length-1} onClick={() => {setPlaying(false);setIndex(i=>i+1)}}>Next →</button><button onClick={() => {setPlaying(false);setIndex(0)}}>Restart</button><button onClick={() => {++runId.current;worker.current?.terminate();setPlaying(false)}}>Cancel</button><input type="range" aria-label="Step" min="0" max={steps.length-1} value={index} onChange={e=>{setPlaying(false);setIndex(Number(e.target.value))}}/></div></>}
    </section><section className="quick-note"><h2>What about equal values?</h2><p>This version moves values equal to the pivot into the left partition. Swaps can change their original order, so this quicksort is not stable.</p></section>
  </div>
}
