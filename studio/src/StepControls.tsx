import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import './step-controls.css'

type Props = {
  count: number
  cursor: number
  seek: (index: number) => void
  label?: string
  jump?: { label: string; index: number }
  cancel?: () => void
}

export function StepControls({ count, cursor, seek, label = 'Playback controls', jump, cancel }: Props) {
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const last = Math.max(0, count - 1)
  const ready = count > 0

  useEffect(() => {
    if (!playing) return
    if (cursor >= last || !ready) {
      setPlaying(false)
      return
    }
    const timer = window.setTimeout(() => seek(cursor + 1), 780 / speed)
    return () => window.clearTimeout(timer)
  }, [cursor, last, playing, ready, seek, speed])

  function move(index: number) {
    setPlaying(false)
    seek(Math.min(last, Math.max(0, index)))
  }

  return (
    <div className="step-controls" role="group" aria-label={label}>
      <div className="step-buttons">
        <button type="button" disabled={!ready || cursor === 0} onClick={() => move(cursor - 1)}><ArrowLeft size={16} aria-hidden="true" /> Back</button>
        <button className="step-play" type="button" disabled={!ready || last === 0} onClick={() => {
          if (!playing && cursor === last) seek(0)
          setPlaying(!playing)
        }}>{playing ? 'Pause' : 'Play'}</button>
        <button type="button" disabled={!ready || cursor >= last} onClick={() => move(cursor + 1)}>Next <ArrowRight size={16} aria-hidden="true" /></button>
        <button type="button" disabled={!ready} onClick={() => move(0)}>Restart</button>
        {jump && <button type="button" disabled={!ready} onClick={() => move(jump.index)}>{jump.label}</button>}
        {cancel && <button type="button" onClick={() => { setPlaying(false); cancel() }}>Cancel</button>}
      </div>
      <label className="step-seek">
        <span>{ready ? 'Step ' + (cursor + 1) + ' of ' + count : 'No recorded steps'}</span>
        <input type="range" aria-label="Step" min={0} max={last} value={cursor} disabled={last === 0}
          aria-valuetext={ready ? 'Step ' + (cursor + 1) + ' of ' + count : 'No recorded steps'}
          onChange={event => move(Number(event.target.value))} />
      </label>
      <label className="step-speed">Speed
        <select value={speed} onChange={event => setSpeed(Number(event.target.value))}>
          <option value={0.5}>0.5×</option><option value={1}>1×</option><option value={2}>2×</option>
        </select>
      </label>
    </div>
  )
}
