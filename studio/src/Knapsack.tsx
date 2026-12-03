import { useMemo, useState } from 'react'
import { ArrowRight, ArrowLeft } from 'lucide-react'
import './knapsack.css'

type Item = { name: string; weight: number; value: number }
type Step = { row: number; capacity: number; exclude: number; include: number | null; value: number; take: boolean }
const sample: Item[] = [{name:'A',weight:2,value:3},{name:'B',weight:3,value:4},{name:'C',weight:4,value:5}]
function calculate(items: Item[], capacity: number) {
  const table = Array.from({length:items.length+1},()=>Array<number>(capacity+1).fill(0))
  const steps: Step[] = []
  for (let row=1; row<=items.length; row++) {
    const item=items[row-1]
    for (let c=0;c<=capacity;c++) {
      const exclude=table[row-1][c]
      const include=item.weight<=c ? item.value+table[row-1][c-item.weight] : null
      const take=include!==null && include>exclude
      const value=take ? include! : exclude
      table[row][c]=value
      steps.push({row,capacity:c,exclude,include,value,take})
    }
  }
  let c=capacity
  const selected: string[]=[]
  for(let row=items.length;row>0;row--) {
    if(table[row][c]!==table[row-1][c]) { selected.push(items[row-1].name); c-=items[row-1].weight }
  }
  return {table,steps,selected:selected.reverse()}
}
export function Knapsack() {
  const [guess,setGuess]=useState<string|null>(null)
  const [items,setItems]=useState(sample)
  const [capacity,setCapacity]=useState(5)
  const [cursor,setCursor]=useState(0)
  const data=useMemo(()=>calculate(items,capacity),[items,capacity])
  const step=data.steps[cursor]
  const completed=cursor===data.steps.length
  const visible=completed ? null : step
  function reset() {setCursor(0)}
  function updateItem(i:number, key:'weight'|'value', value:number) {setItems(old=>old.map((x,j)=>j===i?{...x,[key]:value}:x));reset()}
  return <div className="shell knapsack">
    <section className="knapsack-intro"><div><p className="knapsack-kicker">Dynamic programming · 0/1 knapsack</p><h1>What belongs<br/>in the bag?</h1><p>A bag holds 5 units. Each item can be taken once. Which choice gives the highest value?</p><div className="knapsack-guesses" role="group" aria-label="Predict the best selection">{['A + B','C','A + C'].map(x=><button key={x} aria-pressed={guess===x} onClick={()=>setGuess(x)}>{x} <ArrowRight size={16}/></button>)}</div><div className="knapsack-answer" aria-live="polite">{guess && <p><strong>{guess==='A + B'?'Exactly.':'Try the weights first.'}</strong> A + B weighs 5 and is worth 7. A + C weighs 6, so it does not fit. C alone is worth 5.</p>}</div></div><figure className="knapsack-illustration"><div className="bag-title">Capacity <strong>5</strong></div><div className="item-cards">{sample.map(x=><div key={x.name} className="item-card"><span>{x.name}</span><b>{x.value}</b><small>value</small><footer>weight {x.weight}</footer></div>)}</div><figcaption>Compare the weight and value of each item.</figcaption></figure></section>
    <section className="knapsack-run" id="run-heading"><h2>Build the answer, one cell at a time.</h2><p>Each cell asks for the best value using the items seen so far. Compare leaving the current item out with taking it.</p><div className="knapsack-setup"><label>Bag capacity <input type="number" min="0" max="12" value={capacity} onChange={e=>{setCapacity(Math.max(0,Math.min(12,Number(e.target.value)||0)));reset()}}/></label>{items.map((item,i)=><fieldset key={item.name}><legend>Item {item.name}</legend><label>Weight <input type="number" min="1" max="12" value={item.weight} onChange={e=>updateItem(i,'weight',Math.max(1,Math.min(12,Number(e.target.value)||1)))}/></label><label>Value <input type="number" min="0" max="99" value={item.value} onChange={e=>updateItem(i,'value',Math.max(0,Math.min(99,Number(e.target.value)||0)))}/></label></fieldset>)}</div>
    <div className="knapsack-work"><div className="knapsack-table-wrap"><table><caption>Best value at each capacity</caption><thead><tr><th scope="col">Items</th>{Array.from({length:capacity+1},(_,c)=><th scope="col" key={c}>{c}</th>)}</tr></thead><tbody>{data.table.map((row,i)=><tr key={i}><th scope="row">{i===0?'None':items[i-1].name}</th>{row.map((value,c)=>{const index=(i-1)*(capacity+1)+c;const shown=i===0||index<=cursor||completed;const active=visible&&i===visible.row&&c===visible.capacity;const dep=visible&&i===visible.row-1&&(c===visible.capacity||(visible.include!==null&&c===visible.capacity-items[visible.row-1].weight));return <td key={c} className={active?'active':dep?'dependency':''}>{shown?value:'·'}</td>})}</tr>)}</tbody></table></div><aside className="knapsack-explain" aria-live="polite">{completed?<><span>Finished</span><h3>Best value: {data.table[items.length][capacity]}</h3><p>Backtracking from the final cell selects {data.selected.length?data.selected.join(' + '):'no items'}. Each chosen item reduces the remaining capacity by its weight.</p></>:<><span>Item {items[step.row-1].name} · capacity {step.capacity}</span><h3>{step.include===null?'This item does not fit.':step.take?'Taking it gives more.':'Leave it out.'}</h3><p>Without {items[step.row-1].name}: <strong>{step.exclude}</strong>. {step.include===null?`Its weight is ${items[step.row-1].weight}, more than the capacity.`:`With it: ${items[step.row-1].value} + ${step.include-items[step.row-1].value} = ${step.include}. ${step.include===step.exclude?'The values tie, so we leave it out.':''}`}</p><p>The outlined cells are the earlier answers used for this decision.</p></>}</aside></div>
    <div className="knapsack-controls"><button onClick={()=>setCursor(Math.max(0,cursor-1))} disabled={cursor===0}><ArrowLeft size={16}/> Back</button><span>{Math.min(cursor+1,data.steps.length)} / {data.steps.length}</span><button onClick={()=>setCursor(Math.min(data.steps.length,cursor+1))} disabled={completed}>Next <ArrowRight size={16}/></button><button onClick={()=>setCursor(0)}>Restart</button><button onClick={()=>setCursor(data.steps.length)}>Show answer</button></div></section></div>
}
