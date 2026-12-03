import { useEffect, useRef, useState } from 'react'
import './activity.css'

type Activity = { start: number; end: number; id: number }
type Decision = Activity & { accepted: boolean; prior: number }
function parse(input: string): Activity[] {
  const parts = input.split(',').map(x => x.trim())
  if (parts.length > 8 || parts.some(x => !/^-?\d+\s*-\s*-?\d+$/.test(x))) throw new Error('Enter up to 8 intervals such as 1-4, 3-5.')
  return parts.map((part, id) => {
    const match = part.match(/^(-?\d+)\s*-\s*(-?\d+)$/)!
    const start = Number(match[1]); const end = Number(match[2])
    if (start >= end || start < 0 || end > 24) throw new Error('Use times from 0 to 24 with each start earlier than its finish.')
    return { start, end, id }
  })
}
export function Activity() {
  const [input, setInput] = useState('1-4, 3-5, 4-7, 5-9')
  const [data, setData] = useState(() => parse(input))
  const [index, setIndex] = useState(0)
  const [error, setError] = useState('')
  const [choice, setChoice] = useState<number | null>(null)
  const [decisions, setDecisions] = useState<Decision[]>([])
  const run = useRef(0)
  useEffect(() => {
    const id = ++run.current
    const worker = new Worker(new URL('./activity.worker.ts', import.meta.url), { type: 'module' })
    setDecisions([])
    worker.onmessage = ({ data: result }: MessageEvent<{ id: number; decisions: Decision[] }>) => {
      if (result.id === run.current) setDecisions(result.decisions)
      worker.terminate()
    }
    worker.onerror = () => { if (id === run.current) setError('The schedule could not run. Try again.'); worker.terminate() }
    worker.postMessage({ id, activities: data })
    return () => { run.current++; worker.terminate() }
  }, [data])
  const active = decisions[index]
  const minimum = Math.min(...data.map(a => a.start)); const maximum = Math.max(...data.map(a => a.end)); const span = maximum-minimum
  return <div className="shell activity-page"><p className="activity-kicker">Greedy algorithms</p><h1>Make room for more.</h1><p className="activity-lead">You have one room and several activities. Which one would you choose first to leave the most room for the rest?</p>
    <div className="activity-question"><div><h2>Which finishes first?</h2><p>Take a guess, then see why the finishing time matters.</p><div className="activity-choices"><button onClick={() => setChoice(0)}>1–4</button><button onClick={() => setChoice(1)}>3–5</button></div><p aria-live="polite">{choice === null ? 'Two activities compete for the room.' : choice === 0 ? 'Yes. The activity ending at 4 leaves more time for the next one.' : 'The first activity ends at 4, leaving more time for the rest.'}</p></div><div className="activity-question-art" aria-hidden="true"><div><span style={{width:'75%'}}>1—4</span></div><div><span style={{width:'50%', marginLeft:'50%'}}>3—5</span></div><div className="activity-axis"><span>1</span><span>2</span><span>3</span><span>4</span><span>5</span></div></div></div>
    <section className="activity-run" id="run-heading"><h2>Follow the schedule.</h2><p>Check activities in order of finishing time. A new activity can start exactly when the last one finishes.</p><form onSubmit={e => {e.preventDefault(); try { setData(parse(input)); setIndex(0); setError('') } catch(e) {setError((e as Error).message)} }}><label htmlFor="intervals">Activities (start–finish)</label><div className="activity-input"><input id="intervals" value={input} onChange={e => setInput(e.target.value)} aria-describedby={error ? 'activity-error' : 'activity-help'}/><button>Run</button></div><p id={error ? 'activity-error' : 'activity-help'} role={error ? 'alert' : undefined}>{error || 'Up to 8 intervals. Use whole numbers from 0 to 24.'}</p></form>
    {active && <div className="activity-board"><div className="activity-timeline" aria-label="Activities ordered by finish time">{decisions.map((a,i) => <div className="activity-row" key={a.id}><span>{a.start}–{a.end}</span><div className="activity-track"><div className={'activity-bar '+(i>index?'future':a.accepted?'chosen':'rejected')} style={{marginLeft:((a.start-minimum)/span*100)+'%',width:((a.end-a.start)/span*100)+'%'}}/></div><span>{i>index?'Waiting':a.accepted?'Keep':'Skip'}</span></div>)}</div><div className="activity-explain" aria-live="polite"><p className="activity-kicker">{active.accepted ? 'Keep this activity' : 'Skip this activity'}</p><h3>{active.start}–{active.end}</h3><p>{active.prior === -Infinity ? 'It finishes first, leaving as much time as possible for the remaining activities.' : active.accepted ? `It starts at ${active.start}, after or exactly when the last chosen activity ends at ${active.prior}.` : `It starts at ${active.start}, before the last chosen activity ends at ${active.prior}.`}</p><p>Chosen so far: {decisions.slice(0,index+1).filter(x=>x.accepted).length}</p><div className="activity-controls"><button onClick={() => setIndex(i=>Math.max(0,i-1))} disabled={index===0}>← Back</button><button onClick={() => setIndex(i=>Math.min(decisions.length-1,i+1))} disabled={index===decisions.length-1}>Next →</button><button onClick={() => setIndex(0)}>Restart</button></div></div></div>}</section>
  </div>
}
