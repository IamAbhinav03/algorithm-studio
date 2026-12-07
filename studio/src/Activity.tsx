import { VisualizerTools } from './VisualizerTools'
import { StepControls } from './StepControls'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowDownRight, ArrowRight } from 'lucide-react'
import { isActivityDecision, type Activity, type Decision } from './activity-trace'
import { unpackSnapshots, type SnapshotTrace } from './snapshot-adapter'
import type { PlaybackHistory } from './playback'
import './activity.css'

const example = '1-4, 3-5, 4-7, 5-9'

function parse(input: string): Activity[] {
  const parts = input.split(',')
  if (parts.length > 8) throw new Error('Enter up to 8 intervals.')

  return parts.map((part, id) => {
    const match = part.trim().match(/^(-?\d+)\s*-\s*(-?\d+)$/)
    if (!match) throw new Error('Separate intervals with commas, like 1-4, 3-5.')
    const start = Number(match[1])
    const end = Number(match[2])
    if (start >= end || start < 0 || end > 24) {
      throw new Error('Use times from 0 to 24 with each start earlier than its finish.')
    }
    return { start, end, id }
  })
}

function percent(value: number, start: number, finish: number) {
  return ((value - start) / (finish - start) * 100) + '%'
}

function TimeAxis({ start, finish }: { start: number; finish: number }) {
  const step = Math.ceil((finish - start) / 4)
  const ticks = [start]
  for (let tick = start + step; tick <= finish - step; tick += step) ticks.push(tick)
  ticks.push(finish)

  return (
    <div className="activity-axis" aria-hidden="true">
      {ticks.map(tick => <span key={tick} style={{ left: percent(tick, start, finish) }}>{tick}</span>)}
    </div>
  )
}

function DecisionDetail({ decision }: { decision: Decision }) {
  if (decision.prior === null) return <>It finishes first, leaving the room free at <strong>{decision.end}</strong>.</>
  if (decision.start === decision.prior) return <>It starts at <strong>{decision.start}</strong>, exactly when the last activity ends.</>
  return (
    <>It starts at <strong>{decision.start}</strong>, {decision.accepted ? 'after' : 'before'} the last activity ends at <strong>{decision.prior}</strong>.</>
  )
}

export function Activity() {
  const [input, setInput] = useState(example)
  const [data, setData] = useState(() => parse(example))
  const [index, setIndex] = useState(0)
  const [inputError, setInputError] = useState('')
  const [runError, setRunError] = useState('')
  const [choice, setChoice] = useState<number | null>(null)
  const [history, setHistory] = useState<PlaybackHistory<Decision>>()
  const inputRef = useRef<HTMLInputElement>(null)
  const run = useRef(0)

  useEffect(() => {
    const id = ++run.current
    const worker = new Worker(new URL('./activity.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data: result }: MessageEvent<{ id: number; trace: SnapshotTrace<Decision> }>) => {
      if (result.id === run.current) {
        try { setHistory(unpackSnapshots(id, result.trace, isActivityDecision)) }
        catch { setRunError('The schedule could not be loaded. Try again.') }
      }
      worker.terminate()
    }
    worker.onerror = () => {
      if (id === run.current) setRunError('The schedule could not run. Try again.')
      worker.terminate()
    }
    worker.postMessage({ id, activities: data })
    return () => worker.terminate()
  }, [data])

  function startRun(value: string) {
    try {
      const activities = parse(value)
      run.current++
      setData(activities)
      setHistory(undefined)
      setIndex(0)
      setInputError('')
      setRunError('')
    } catch (error) {
      setInputError(error instanceof Error ? error.message : 'Check the intervals.')
      inputRef.current?.focus()
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    startRun(input)
  }

  const decisions = history ? Array.from({ length: history.length }, (_, position) => history.at(position)!) : []
  const active = history?.at(index)
  const minimum = Math.min(...data.map(activity => activity.start))
  const maximum = Math.max(...data.map(activity => activity.end))
  const kept = decisions.slice(0, index + 1).filter(activity => activity.accepted).length

  return (
    <div className="shell activity-page">
      <section className="activity-opening" id="lesson-introduction" aria-labelledby="activity-heading">
        <div>
          <p className="activity-topic">Greedy algorithms · Activity selection</p>
          <h1 id="activity-heading">Which activity goes first?</h1>
          <p className="activity-lead">You have one room and two overlapping bookings. Which booking leaves more time for the next one?</p>
          <div className="activity-choices" role="group" aria-label="Choose a booking">
            <button type="button" aria-pressed={choice === 0} onClick={() => setChoice(0)}>1–4</button>
            <button type="button" aria-pressed={choice === 1} onClick={() => setChoice(1)}>3–5</button>
          </div>
          <p className="activity-answer" aria-live="polite">
            {choice !== null && <>{choice === 0 ? 'Yes. ' : 'Try the earlier finish. '}The first booking frees the room at <strong>4</strong>, a full hour sooner.</>}
          </p>
          <a className="text-action" href="#run-heading">Try a full schedule <ArrowDownRight size={16} aria-hidden="true" /></a>
        </div>

        <figure className="activity-example">
          <div className="activity-example-chart" aria-hidden="true">
            <div className="activity-track">
              <div className={`activity-bar ${choice === null ? 'first' : 'chosen'}`} style={{ width: '75%' }}>1–4</div>
            </div>
            <div className="activity-track">
              <div className={`activity-bar ${choice === null ? 'second' : 'rejected'}`} style={{ left: '50%', width: '50%' }}>3–5</div>
            </div>
            <TimeAxis start={1} finish={5} />
          </div>
          <figcaption>Two bookings on the same timeline.</figcaption>
        </figure>
      </section>

      <section className="activity-run" aria-labelledby="run-heading">
        <div className="activity-run-intro">
          <div>
            <h2 id="run-heading">Follow the schedule.</h2>
            <p>Check bookings in order of finishing time. The next one can start as soon as the room is free.</p>
          </div>
          <form className="activity-form" onSubmit={submit}>
            <div className="activity-input-heading">
              <label htmlFor="intervals">Bookings (start–finish)</label>
              <button type="button" className="text-action" onClick={() => { setInput(example); startRun(example) }}>Use example</button>
            </div>
            <div className="activity-input">
              <input id="intervals" ref={inputRef} value={input} onChange={event => {
                setInput(event.target.value)
                setInputError('')
              }} aria-invalid={!!inputError} aria-describedby={inputError ? 'activity-error' : 'activity-help'} autoComplete="off" spellCheck={false} />
              <button type="submit" className="activity-primary">Run <ArrowRight size={17} aria-hidden="true" /></button>
            </div>
            {inputError ? <p id="activity-error" role="alert">{inputError}</p> :
              <p id="activity-help">Up to 8 intervals using whole numbers from 0 to 24.</p>}
          </form>
        </div>

        <div id="lesson-visualizer" className="activity-visualizer">
        {active ? (
          <div className="activity-board">
            <VisualizerTools />
            <header className="activity-board-header">
              <h3>Schedule workbench</h3>
              <span>Step {index + 1} of {decisions.length}</span>
            </header>
            <div className="activity-workspace">
              <div className="activity-timeline" role="group" aria-label="Bookings ordered by finish time">
                <div className="activity-timeline-heading">
                  <strong>Earliest finish first</strong>
                  {active.prior !== null && <span><i aria-hidden="true" /> Last finish: {active.prior}</span>}
                </div>
                <ol className="activity-rows">
                  {decisions.map((booking, position) => {
                    const pending = position > index
                    const state = pending ? 'future' : booking.accepted ? 'chosen' : 'rejected'
                    return (
                      <li className="activity-row" key={booking.id} aria-current={position === index ? 'step' : undefined}>
                        <span className="activity-interval">{booking.start}–{booking.end}</span>
                        <div className="activity-track" aria-hidden="true">
                          <div className={`activity-bar ${state}`} style={{
                            left: percent(booking.start, minimum, maximum),
                            width: percent(minimum + booking.end - booking.start, minimum, maximum),
                          }} />
                          {active.prior !== null && <span className="activity-cutoff" style={{ left: percent(active.prior, minimum, maximum) }} />}
                        </div>
                        <span className={`activity-state ${state}`}>{pending ? 'Waiting' : booking.accepted ? 'Keep' : 'Skip'}</span>
                      </li>
                    )
                  })}
                </ol>
                <div className="activity-axis-row"><TimeAxis start={minimum} finish={maximum} /></div>
              </div>
              <div className="activity-explain" aria-live="polite">
                <p className={`activity-verdict ${active.accepted ? 'chosen' : 'rejected'}`}>{active.accepted ? 'Keep' : 'Skip'}</p>
                <h4>{active.start}–{active.end}</h4>
                <p><DecisionDetail decision={active} /></p>
                <p className="activity-kept">{index === decisions.length - 1 ? 'Total kept' : 'Kept so far'} <strong>{kept}</strong></p>
              </div>
            </div>
            <StepControls count={decisions.length} cursor={index} seek={setIndex} label="Schedule steps" />
          </div>
        ) : <p className="activity-run-status" role={runError ? 'alert' : 'status'}>{runError || 'Preparing the schedule…'}</p>}
        </div>
      </section>
    </div>
  )
}
