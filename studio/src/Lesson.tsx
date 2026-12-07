import { VisualizerTools } from './VisualizerTools'
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { ArrowLeft, ArrowRight, Play, Pause, RotateCcw, Square, SlidersHorizontal } from 'lucide-react'
import { Prediction } from './Prediction'
import { Diagram, RecursionMap } from './Diagram'
import type { Frame } from './trace'
import { PlaybackHistory, type TraceBatch } from './playback'

const example = [4, 2, 7, 2]
const exampleText = example.join(', ')
const phases = {
  start: 'Starting list', split: 'Split', leaf: 'Base case', merge: 'Begin merge',
  compare: 'Compare', write: 'Place a value', return: 'Return the sorted half', done: 'Sorted',
}
const placeholder: Frame = {
  kind: 'start', path: '', lo: 0, hi: example.length, left: [], right: [], leftIndex: 0, rightIndex: 0,
  active: [], comparisons: 0, writes: 0, out: example.map((value, i) => ({ id: i + 1, value })),
  title: 'Start with the original order.', detail: 'Split the list, sort each half, then merge them.',
}

function parseValues(input: string) {
  const parts = input.trim().split(/\s*,\s*|\s+/)
  if (!input.trim() || parts.length > 12) throw new Error('Enter 1 to 12 whole numbers.')
  if (parts.some(part => !/^[+-]?\d+$/.test(part) || Math.abs(Number(part)) > 999)) {
    throw new Error('Use whole numbers from −999 to 999, separated by commas or spaces.')
  }
  return parts.map(Number)
}

type RunReply = { id: number } & ({ initial: Frame } | { batch: TraceBatch<Frame> } | { done: true } | { error: string })

function isFrame(value: unknown): value is Frame {
  if (!value || typeof value !== 'object') return false
  const frame = value as Frame
  return Object.hasOwn(phases, frame.kind) && typeof frame.path === 'string' &&
    [frame.lo, frame.hi, frame.leftIndex, frame.rightIndex, frame.comparisons, frame.writes].every(Number.isInteger) &&
    [frame.left, frame.right, frame.out, frame.active].every(Array.isArray) &&
    (frame.moved === undefined || Number.isInteger(frame.moved)) &&
    typeof frame.title === 'string' && typeof frame.detail === 'string'
}

export function Lesson() {
  const [size, setSize] = useState(0)
  const history = useRef<PlaybackHistory<Frame> | null>(null)
  const [values, setValues] = useState(example)
  const [input, setInput] = useState(exampleText)
  const [error, setError] = useState('')
  const [workerError, setWorkerError] = useState('')
  const [cursor, setCursor] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [loading, setLoading] = useState(true)
  const [stopped, setStopped] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [reduce, setReduce] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [animateWrite, setAnimateWrite] = useState(false)
  const worker = useRef<Worker | null>(null)
  const run = useRef(0)
  const heading = useRef<HTMLHeadingElement>(null)
  const inputField = useRef<HTMLInputElement>(null)
  const frames = history.current
  const last = Math.max(0, size - 1)
  const frame = frames?.at(cursor) ?? placeholder
  const ready = size > 0 && !loading
  const hasSortedFrame = ready && frames?.at(last)?.kind === 'done'
  const mergeAt = frames?.findIndex(step => step.kind === 'merge' && step.path === '') ?? -1
  const tieAt = frames?.findIndex(step => step.kind === 'compare'
    && step.left[step.leftIndex]?.value === step.right[step.rightIndex]?.value) ?? -1
  const chapters = [
    { label: 'Split', index: frames?.findIndex(step => step.kind === 'split') ?? -1 },
    { label: 'Final merge', index: mergeAt },
    { label: 'Sorted', index: hasSortedFrame ? last : -1 },
  ]

  function load(next: number[]) {
    worker.current?.terminate()
    const id = ++run.current
    setValues(next)
    history.current = null
    setSize(0)
    setCursor(0)
    setStopped(false)
    setPlaying(false)
    setLoading(true)
    setWorkerError('')
    setAnimateWrite(false)
    const instance = new Worker(new URL('./trace.worker.ts', import.meta.url), { type: 'module' })
    worker.current = instance
    function close() {
      instance.terminate()
      if (worker.current === instance) worker.current = null
    }
    instance.onmessage = ({ data }: MessageEvent<RunReply>) => {
      if (id !== run.current || data.id !== id) return
      if ('initial' in data && !history.current && isFrame(data.initial)) {
        history.current = new PlaybackHistory(id, data.initial, isFrame, {
          checkpointEvery: 16, maxEvents: 4096, maxBytes: 4_194_304, optionalKeys: ['moved'],
        })
        setSize(1)
        return
      }
      if ('batch' in data) {
        const result = history.current?.append(data.batch)
        if (result === 'accepted') {
          setSize(history.current!.length)
          return
        }
        if (result === 'stale') return
        setWorkerError(result === 'limited' ? 'History limit reached. You can inspect the steps kept so far.' : 'The worker sent an incomplete trace.')
      } else if ('error' in data) {
        setWorkerError(data.error)
      } else if (!('done' in data) || !history.current) {
        setWorkerError('The worker sent an incomplete trace.')
      }
      setLoading(false)
      close()
    }
    instance.onerror = () => {
      if (id !== run.current) return
      setWorkerError('The run could not start. Try running the input again.')
      setLoading(false)
      close()
    }
    instance.postMessage({ id, values: next })
  }

  useEffect(() => {
    load(example)
    return () => {
      run.current += 1
      worker.current?.terminate()
    }
  }, [])

  useEffect(() => {
    const query = matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReduce(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    if (!playing || cursor >= last) return
    const timer = window.setTimeout(() => {
      setAnimateWrite(true)
      setCursor(cursor + 1)
      if (cursor + 1 === last) setPlaying(false)
    }, 820 / speed)
    return () => clearTimeout(timer)
  }, [playing, cursor, last, speed])

  function seek(index: number, move = false) {
    if (!ready) return
    setPlaying(false)
    setStopped(false)
    setAnimateWrite(move)
    setCursor(Math.min(last, Math.max(0, index)))
  }

  function toggle() {
    if (!ready || last === 0) return
    if (!playing && cursor >= last) seek(0)
    setStopped(false)
    setPlaying(!playing)
  }

  function cancel() {
    run.current += 1
    worker.current?.terminate()
    worker.current = null
    setLoading(false)
    setPlaying(false)
    setStopped(true)
    setAnimateWrite(false)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    try {
      const next = parseValues(input)
      setError('')
      load(next)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Check your input.')
      inputField.current?.focus()
    }
  }

  function jump(index: number) {
    seek(index)
    heading.current?.focus()
  }

  function keyboard(event: KeyboardEvent<HTMLElement>) {
    if ((event.target as HTMLElement).closest('input, select, textarea, button, summary, a') || !ready ||
      event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    if (![' ', 'ArrowLeft', 'ArrowRight', 'Home'].includes(event.key)) return
    event.preventDefault()
    if (event.key === ' ') toggle()
    else if (event.key === 'Home') seek(0)
    else if (event.key === 'ArrowLeft') seek(cursor - 1)
    else seek(cursor + 1, true)
  }

  const range = frame.lo + 1 === frame.hi ? String(frame.hi) : (frame.lo + 1) + '–' + frame.hi
  const section = cursor === last && hasSortedFrame ? 2 : mergeAt >= 0 && cursor >= mergeAt ? 1 : 0

  return (
      <div className="shell">
        <Prediction reduced={reduce} />

        <section className="lesson-intro" aria-labelledby="run-heading">
          <div>
            <h2 id="run-heading">Sort the whole list.</h2>
            <p className="intro-copy">See how the halves from the example were made. Start with the original list and follow the split, then the merge.</p>
          </div>
          <form className="input-form" onSubmit={submit} noValidate>
            <div className="input-heading">
              <label htmlFor="values">Your list</label>
              <button type="button" className="example" onClick={() => { setInput(exampleText); setError(''); load(example) }}>
                Use example
              </button>
            </div>
            <div className="input-line">
              <input ref={inputField} id="values" value={input} maxLength={96}
                aria-describedby={error ? 'input-error' : 'input-help'} aria-invalid={!!error}
                onChange={event => { setInput(event.target.value); setError('') }} autoComplete="off" spellCheck={false} />
              <button type="submit" aria-label="Run this list">Run <ArrowRight size={17} aria-hidden="true"/></button>
            </div>
            {error ? <p className="field-note error" id="input-error" role="alert">{error}</p> :
              <p className="field-note" id="input-help">1–12 whole numbers, from −999 to 999.</p>}
          </form>
        </section>

        <section className="workbench" id="lesson-visualizer" aria-labelledby="workbench-title" onKeyDown={keyboard} tabIndex={0}><VisualizerTools />
          <header className="bench-header">
            <h2 id="workbench-title" ref={heading} tabIndex={-1}>The merge workbench</h2>
            <div className="range-label">Input {values.map((value, i) => <span key={i}>{value}{i < values.length - 1 ? ',' : ''}</span>)}</div>
          </header>

          <div className="bench-body">
            <aside className="navigation">
              <div className="map-title">Recursion map</div>
              <RecursionMap count={values.length} path={frame.path}/>
              <nav aria-label="Jump to an algorithm phase" className="chapter-nav">
                {chapters.map((chapter, i) => <button key={chapter.label} disabled={chapter.index < 0}
                  aria-current={i === section ? 'step' : undefined} onClick={() => seek(chapter.index)}>
                  <span className="chapter-count">0{i + 1}</span> {chapter.label} <ArrowRight size={14} aria-hidden="true"/>
                </button>)}
              </nav>
            </aside>

            <div className="stage" aria-busy={loading}>
              <Diagram frame={frame} previous={frames?.at(cursor - 1)} motion={!reduce && animateWrite && !stopped}/>
              <div className="stage-caption">
                <span><span className="mini-square">#</span> Original position</span>
                <span>Viewing positions {range}</span>
              </div>
            </div>

            <aside className="decision">
              <div className="decision-label"><span />{stopped ? 'Stopped' : loading ? 'Preparing run' : phases[frame.kind]}</div>
              <div className="decision-copy" aria-live={playing ? 'off' : 'polite'} aria-atomic="true">
                <h3>{workerError ? 'Couldn’t start the run.' : stopped && !ready ? 'Run cancelled.' : frame.title}</h3>
                <p>{workerError || (stopped && !ready ? 'Run the list again to start over.' : frame.detail)}</p>
              </div>
              <dl className="readout">
                <div><dt>Comparisons</dt><dd>{frame.comparisons}</dd></div>
                <div><dt>Writes</dt><dd>{frame.writes}</dd></div>
              </dl>
            </aside>
          </div>

          <div className="transport">
            <div className="transport-buttons">
              <button type="button" className="icon-control" aria-label="Previous step" title="Previous step (←)" disabled={!ready || cursor === 0} onClick={() => seek(cursor - 1)}><ArrowLeft size={19} /></button>
              <button type="button" className="play-control" onClick={toggle} disabled={!ready || last === 0}>
                {playing ? <Pause size={16} aria-hidden="true"/> : <Play size={16} aria-hidden="true"/>}{playing ? 'Pause' : 'Play'}
              </button>
              <button type="button" className="icon-control" aria-label="Next step" title="Next step (→)" disabled={!ready || cursor === last} onClick={() => seek(cursor + 1, true)}><ArrowRight size={19} /></button>
            </div>
            <div className="scrubber">
              <span id="step-label">{ready ? cursor + 1 : '–'} / {ready ? size : '–'}</span>
              <input type="range" aria-label="Step" aria-valuetext={ready ? 'Step ' + (cursor + 1) + ' of ' + size : 'Preparing run'}
                min={0} max={last} value={cursor} disabled={!ready || last === 0}
                onChange={event => seek(Number(event.target.value))} />
            </div>
            <div className="utility-buttons">
              <select aria-label="Playback speed" value={speed} onChange={event => setSpeed(Number(event.target.value))}>
                <option value={0.5}>½×</option><option value={1}>1×</option><option value={2}>2×</option>
              </select>
              <button type="button" className="icon-control" aria-label="Restart" title="Restart (Home)" disabled={loading} onClick={() => ready ? seek(0) : load(values)}><RotateCcw size={17} /></button>
              <button type="button" className="icon-control" aria-label="Cancel run" title="Cancel run" disabled={stopped || (!loading && (!ready || cursor === last))} onClick={cancel}><Square size={15} /></button>
            </div>
          </div>
        </section>

        <div className="workbench-settings">
          <span className="key-hint"><kbd>←</kbd> <kbd>→</kbd> Step <kbd>Space</kbd> Play / Pause</span>
          <label><SlidersHorizontal size={14} aria-hidden="true"/><input type="checkbox" checked={reduce} onChange={event => setReduce(event.target.checked)} /> Reduce motion</label>
        </div>

        <section className="lesson-notes" aria-labelledby="notes-title">
          <div>
            <h2 id="notes-title">Try a different tie.</h2>
            <p>Put the same number near each end of your list. Can you find where the two copies are compared?</p>
          </div>
          <button type="button" className="text-action" onClick={() => jump(tieAt)} disabled={tieAt < 0}>Find a tie in this run <ArrowRight size={16} aria-hidden="true"/></button>
        </section>
      </div>
  )
}
