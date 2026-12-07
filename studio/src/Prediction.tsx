import { useState } from 'react'
import { ArrowDown, ArrowRight, RotateCcw } from 'lucide-react'
import { generateTrace } from './trace'

const trace = generateTrace([4, 2, 7, 2])
const tieIndex = trace.findIndex(frame => frame.kind === 'compare' &&
  frame.left[frame.leftIndex]?.value === frame.right[frame.rightIndex]?.value)
const tie = trace[tieIndex]
const winner = trace[tieIndex + 1].out[0]

type Guess = 'left' | 'right' | 'reveal'

export function Prediction({ reduced }: { reduced: boolean }) {
  const [guess, setGuess] = useState<Guess | null>(null)
  const revealed = guess !== null
  return (
    <section className="opening" id="lesson-introduction" aria-labelledby="lesson-title">
      <div className="opening-copy">
        <p className="algorithm-name">Merge sort</p>
        <h1 id="lesson-title">Which 2<br />goes first?</h1>
        <p className="intro-copy">Both halves are already in order. If you can only look at the first number of each half, which one would you take?</p>
        <div className="prediction-actions" role="group" aria-label="Pick the first value" aria-describedby="prediction-input">
          <span className="sr-only" id="prediction-input">Left half: 2 from original position 2, then 4. Right half: 2 from original position 4, then 7.</span>
          <button className="choice choice-left" type="button" aria-pressed={guess === 'left'} onClick={() => setGuess('left')}>
            Left 2 <ArrowRight size={16} aria-hidden="true" />
          </button>
          <button className="choice choice-right" type="button" aria-pressed={guess === 'right'} onClick={() => setGuess('right')}>
            Right 2 <ArrowRight size={16} aria-hidden="true"/>
          </button>
        </div>
        <div className="opening-feedback" aria-live="polite">
          {revealed && <p><strong>{guess === 'left' ? 'Yes. The left 2 goes first.' : 'Merge sort takes the left 2 first.'}</strong> It was earlier in the input. Keeping equal values in their original order makes this sort <em>stable.</em></p>}
          <button type="button" className="text-action" onClick={() => setGuess(revealed ? null : 'reveal')}>
            {revealed ? <>Reset example <RotateCcw size={14} aria-hidden="true"/></> : <>Show the answer <ArrowDown size={15} aria-hidden="true"/></>}
          </button>
        </div>
      </div>

      <figure className="prediction-board">
        <svg viewBox="0 0 560 360" role="img" aria-label={revealed
          ? 'The left 2, originally in position ' + winner.id + ', moves into the first output slot.'
          : 'Left half: 2 from position 2, then 4. Right half: 2 from position 4, then 7. The output is empty.'}>
          <defs>
            <pattern id="prediction-stripes" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
              <path d="M0 0V8" stroke="#c3cff8" strokeWidth="3"/>
            </pattern>
            <marker id="ink-arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
              <path d="M1 0l5 3-5 3" fill="none" stroke="#293caa" strokeWidth="1.1" strokeLinejoin="round"/>
            </marker>
          </defs>
          <text className="board-label" textAnchor="middle" x="153" y="43">Left half</text>
          <text className="board-label" textAnchor="middle" x="407" y="43">Right half</text>
          <path d="M103 127C103 190 237 168 237 223" className={revealed ? 'track committed' : 'track'} markerEnd="url(#ink-arrow)"/>
          <path d="M357 127C357 191 251 175 251 223" className={revealed ? 'track waiting' : 'track'} markerEnd="url(#ink-arrow)"/>
          {[235, 285, 335, 385].map((x, i) =>
            <rect key={x} className="prediction-slot" x={x - 22} y="238" width="44" height="58" rx="5"
              fill={i === 0 ? 'url(#prediction-stripes)' : 'none'}/>
          )}
          <text className="board-label" textAnchor="middle" x="311" y="324">Merged list</text>
          <g className={'hero-slip left-hero ' + (revealed ? 'placed' : '') + (reduced ? ' instant' : '')}>
            <Slip x={103} value={tie.left[0].value} id={tie.left[0].id} />
          </g>
          <g className="hero-slip left-hero"><Slip x={203} value={tie.left[1].value} id={tie.left[1].id} secondary/></g>
          <g className={'hero-slip right-hero ' + (revealed ? 'waiting' : '')}><Slip x={357} value={tie.right[0].value} id={tie.right[0].id} /></g>
          <g className="hero-slip right-hero"><Slip x={457} value={tie.right[1].value} id={tie.right[1].id} secondary/></g>
          {!revealed && <text x="231" y="274" className="board-question" textAnchor="middle">?</text>}
        </svg>
        <figcaption>The small numbers record where each value started.</figcaption>
      </figure>
    </section>
  )
}

function Slip({x, value, id, secondary = false}: {x: number; value: number; id: number; secondary?: boolean}) {
  return <g transform={'translate(' + x + ',100)'} className={secondary ? 'secondary-slip' : ''}>
    <rect className="slip-shadow" x="-24" y="-27" width="54" height="63" rx="5"/>
    <rect className="slip-face" x="-27" y="-31" width="54" height="63" rx="5"/>
    <text className="slip-value" textAnchor="middle" y="6">{value}</text>
    <text className="slip-index" textAnchor="middle" y="22">#{id}</text>
  </g>
}
