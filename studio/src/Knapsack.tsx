import { VisualizerTools } from './VisualizerTools'
import { StepControls } from './StepControls'
import { useEffect, useRef, useState } from 'react'
import { ArrowRight, ArrowLeft } from 'lucide-react'
import './knapsack.css'

import { validKnapsackInput, validKnapsackNumber, type Item } from './knapsack-trace'
import { isKnapsackFrame, type KnapsackPlaybackFrame } from './knapsack-playback'
import { unpackSnapshots, type SnapshotTrace } from './snapshot-adapter'
import type { PlaybackHistory } from './playback'

type KnapsackMeta = { table: number[][]; selected: string[]; fillLength: number }
type KnapsackReply = { id: number } & (KnapsackMeta & { trace: SnapshotTrace<KnapsackPlaybackFrame> } | { error: string })
const sample: Item[] = [{name:'A',weight:2,value:3},{name:'B',weight:3,value:4},{name:'C',weight:4,value:5}]
export function Knapsack() {
  const [guess,setGuess]=useState<string|null>(null)
  const [input, setInput] = useState({ items: sample, capacity: 5 })
  const [accepted, setAccepted] = useState(input)
  const {items, capacity} = accepted
  const valid = validKnapsackInput(input.items, input.capacity)
  const [cursor,setCursor]=useState(0)
  const [data, setData] = useState<(KnapsackMeta & { history: PlaybackHistory<KnapsackPlaybackFrame> }) | null>(null)
  const [workerError, setWorkerError] = useState('')
  const run = useRef(0)
  useEffect(() => {
    const id = ++run.current
    const worker = new Worker(new URL('./knapsack.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data: result }: MessageEvent<KnapsackReply>) => {
      if (result.id !== run.current || run.current !== id) return
      if ('error' in result) setWorkerError(result.error)
      else {
        try {
          const { table, selected, fillLength, trace } = result
          setData({ table, selected, fillLength, history: unpackSnapshots(id, trace, isKnapsackFrame) })
        } catch { setWorkerError('The table history could not be loaded. Try editing the input.') }
      }
      worker.terminate()
    }
    worker.onerror = () => {
      if (id === run.current) setWorkerError('Could not prepare the table. Try editing the input.')
      worker.terminate()
    }
    worker.postMessage({ id, ...accepted })
    return () => worker.terminate()
  }, [accepted])
  const frame = data?.history.at(cursor)
  const step = frame?.fill
  const back = frame?.backtrack
  const completed = !!data && cursor >= data.history.length - 1
  const visible=step ?? null
  function updateInput(next: typeof input) {
    setInput(next)
    if (!validKnapsackInput(next.items, next.capacity)) return
    ++run.current
    setCursor(0)
    setData(null)
    setWorkerError('')
    setAccepted(next)
  }

  function field(label: string, value: number, min: number, max: number, change: (value: number) => void) {
    return <label key={label}>{label}
      <input type="number" min={min} max={max} step={1} required
        value={Number.isNaN(value) ? '' : value} aria-invalid={!validKnapsackNumber(value, min, max)}
        aria-describedby="knapsack-input-help" onChange={event => change(event.target.valueAsNumber)} />
    </label>
  }

  return <div className="shell knapsack">
    <section className="knapsack-intro" id="lesson-introduction"><div><p className="knapsack-kicker">Dynamic programming · 0/1 knapsack</p><h1>What belongs<br/>in the bag?</h1><p>A bag holds 5 units. Each item can be taken once. Which choice gives the highest value?</p><div className="knapsack-guesses" role="group" aria-label="Predict the best selection">{['A + B','C','A + C'].map(x=><button key={x} aria-pressed={guess===x} onClick={()=>setGuess(x)}>{x} <ArrowRight size={16}/></button>)}</div><div className="knapsack-answer" aria-live="polite">{guess && <p><strong>{guess==='A + B'?'Exactly.':'Try the weights first.'}</strong> A + B weighs 5 and is worth 7. A + C weighs 6, so it does not fit. C alone is worth 5.</p>}</div></div><figure className="knapsack-illustration"><div className="bag-title">Capacity <strong>5</strong></div><div className="item-cards">{sample.map(x=><div key={x.name} className="item-card"><span>{x.name}</span><b>{x.value}</b><small>value</small><footer>weight {x.weight}</footer></div>)}</div><figcaption>Compare the weight and value of each item.</figcaption></figure></section>
    <section className="knapsack-run" id="lesson-visualizer"><VisualizerTools /><h2 id="run-heading">Build the answer, one cell at a time.</h2><p>Each cell asks for the best value using the items seen so far. Compare leaving the current item out with taking it.</p><div className="knapsack-setup">
      {field('Bag capacity', input.capacity, 0, 12, value => updateInput({ ...input, capacity: value }))}
      {input.items.map((item, index) => <fieldset key={item.name}><legend>Item {item.name}</legend>
        {(['weight', 'value'] as const).map(key => field(key === 'weight' ? 'Weight' : 'Value',
          item[key], key === 'weight' ? 1 : 0, key === 'weight' ? 12 : 99, value => {
            const items = input.items.map((entry, position) => position === index ? { ...entry, [key]: value } : entry)
            updateInput({ ...input, items })
          }))}
      </fieldset>)}
    </div>
    <p id="knapsack-input-help" role={valid ? undefined : 'alert'}>{valid
      ? 'Use whole numbers. Capacity 0–12, weight 1–12, and value 0–99.'
      : 'Enter whole numbers in range. Showing the last valid table.'}</p>
    {data ? <><div className="knapsack-work"><div className="knapsack-table-wrap"><table><caption>Best value at each capacity</caption><thead><tr><th scope="col">Items</th>{Array.from({length:capacity+1},(_,c)=><th scope="col" key={c}>{c}</th>)}</tr></thead><tbody>{data.table.map((row,i)=><tr key={i}><th scope="row">{i===0?'None':items[i-1].name}</th>{row.map((value,c)=>{const index=(i-1)*(capacity+1)+c;const shown=i===0||index<=cursor||!!back||completed;const active=visible&&i===visible.row&&c===visible.capacity;const dep=visible&&i===visible.row-1&&(c===visible.capacity||(visible.include!==null&&c===visible.capacity-items[visible.row-1].weight));return <td key={c} className={active?'active':dep?'dependency':''}>{shown?value:'·'}</td>})}</tr>)}</tbody></table></div><aside className="knapsack-explain" aria-live="polite">{completed?<><span>Finished</span><h3>Best value: {data.table[items.length][capacity]}</h3><p>Backtracking from the final cell selects {data.selected.length?data.selected.join(' + '):'no items'}. Each chosen item reduces the remaining capacity by its weight.</p></>:back?<><span>Backtracking · capacity {back.capacity}</span><h3>{back.take?'Take':'Leave'} item {items[back.row-1].name}.</h3><p>{back.take?'The value improved with this item.':'The value matches the row above.'} Remaining capacity: {back.nextCapacity}.</p><p>Selected so far: {back.selected.join(' + ')||'none'}.</p></>:step?<><span>Item {items[step.row-1].name} · capacity {step.capacity}</span><h3>{step.include===null?'This item does not fit.':step.take?'Taking it gives more.':'Leave it out.'}</h3><p>Without {items[step.row-1].name}: <strong>{step.exclude}</strong>. {step.include===null?`Its weight is ${items[step.row-1].weight}, more than the capacity.`:`With it: ${items[step.row-1].value} + ${step.include-items[step.row-1].value} = ${step.include}. ${step.include===step.exclude?'The values tie, so we leave it out.':''}`}</p><p>The outlined cells are the earlier answers used for this decision.</p></>:null}</aside></div>
    <StepControls count={data.history.length} cursor={cursor} seek={setCursor} jump={{ label: "Start backtracking", index: data.fillLength }} /></> : <p role={workerError ? "alert" : "status"}>{workerError || "Preparing the table…"}</p>}</section></div>
}
