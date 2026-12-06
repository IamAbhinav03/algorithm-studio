import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { StepControls } from './StepControls'
import { VisualizerTools } from './VisualizerTools'
import './study-workbench.css'

type Tone = 'expanded' | 'pruned' | 'solution'
export type SearchEntry = { path: string[]; label: string; status: string; tone: Tone }
type Node = { path: string[]; entries: number[]; children: Node[] }

function makeTree(entries: SearchEntry[]) {
  const roots: Node[] = []
  const nodes = new Map<string, Node>()
  entries.forEach(({ path }, index) => {
    const key = JSON.stringify(path)
    const previous = nodes.get(key)
    if (previous) { previous.entries.push(index); return }
    const node = { path, entries: [index], children: [] }
    const parent = nodes.get(JSON.stringify(path.slice(0, -1)))
    if (parent && path.length) parent.children.push(node)
    else roots.push(node)
    nodes.set(key, node)
  })
  return roots
}

function DecisionButton({ entry, active, select }: { entry: SearchEntry; active: boolean; select: () => void }) {
  return (
    <button className="search-node-button" type="button" aria-current={active ? 'step' : undefined} onClick={select}>
      <span>{entry.label}</span><span className={'search-badge ' + entry.tone}>{entry.status}</span>
    </button>
  )
}

function DecisionTree({ nodes, entries, cursor, seek }: { nodes: Node[]; entries: SearchEntry[]; cursor: number; seek: (value: number) => void }) {
  const [collapsed, setCollapsed] = useState(new Set<string>())
  return (
    <ol className="search-tree">
      {nodes.map(node => {
        const key = JSON.stringify(node.path)
        const open = !collapsed.has(key)
        const hasChildren = node.children.length > 0
        return (
          <li key={key}>
            <div className="search-node-row">
              {hasChildren ? <button className="search-fold" type="button" aria-expanded={open}
                aria-label={(open ? 'Collapse ' : 'Expand ') + entries[node.entries[0]].label} onClick={() => setCollapsed(previous => {
                  const next = new Set(previous)
                  if (open) next.add(key)
                  else next.delete(key)
                  return next
                })}>{open ? <ChevronDown size={15} aria-hidden="true" /> : <ChevronRight size={15} aria-hidden="true" />}</button> :
                <span className="search-fold-spacer" />}
              <div>
                {node.entries.map(index => <DecisionButton key={index} entry={entries[index]} active={index === cursor} select={() => seek(index)} />)}
              </div>
            </div>
            {hasChildren && open && <DecisionTree nodes={node.children} entries={entries} cursor={cursor} seek={seek} />}
          </li>
        )
      })}
    </ol>
  )
}

export function SearchWorkbench({ title, ready, complete, best, stop, metrics, mode, entries, cursor, seek, children, error }: {
  title: string
  ready: boolean
  complete?: boolean
  best?: string
  stop?: string
  metrics?: [string, number][]
  mode: 'detailed' | 'summary'
  entries: SearchEntry[]
  cursor: number
  seek: (value: number) => void
  children?: ReactNode
  error?: string
}) {
  const tree = useMemo(() => mode === 'detailed' ? makeTree(entries) : [], [entries, mode])
  const selected = entries[cursor]
  const log = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = log.current
    const row = container?.querySelector('[aria-current="step"]')
    if (!container || !row) return
    const visible = container.getBoundingClientRect()
    const bounds = row.getBoundingClientRect()
    if (bounds.top < visible.top) container.scrollTop += bounds.top - visible.top
    if (bounds.bottom > visible.bottom) container.scrollTop += bounds.bottom - visible.bottom
  }, [entries, cursor])
  return (
    <section id="lesson-visualizer" className="study-workbench search-workbench" aria-label={title}>
      <VisualizerTools />
      {error ? <p className="study-error" role="alert">{error}</p> : !ready ? <p role="status">Preparing search…</p> : <>
        <header className="study-result">
          <div>
            <p className={'search-badge ' + (complete ? 'solution' : 'expanded')}>{complete ? 'Optimality proved' : 'Search incomplete'}</p>
            <h2>{best}</h2>
            {!complete && <p role="status">Search stopped before optimality was proved: {stop}.</p>}
          </div>
          <dl>{metrics?.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        </header>
        <div className="search-layout">
          <section className="search-panel" aria-labelledby="search-log-title">
            <header><h3 id="search-log-title">{mode === 'detailed' ? 'Search tree' : 'Retained decisions'}</h3>
              <p>{mode === 'detailed' ? 'Expand a branch or select a decision to inspect it.' : 'This view keeps a sample of decisions and totals from the full run.'}</p></header>
            <div className="search-log" ref={log}>
              {entries.length === 0 ? <p>No decisions were recorded.</p> : mode === 'detailed' ?
                <DecisionTree nodes={tree} entries={entries} cursor={cursor} seek={seek} /> :
                <ol className="search-tree flat">{entries.map((entry, index) => (
                  <li key={index}><DecisionButton entry={entry} active={index === cursor} select={() => seek(index)} /></li>
                ))}</ol>}
            </div>
          </section>
          <aside className="search-inspector" aria-label="Current decision">
            {selected && <div aria-live="polite">
              <p className={'search-badge ' + selected.tone}>{selected.status}</p>
              <h3>{selected.label}</h3>
              {children}
            </div>}
          </aside>
        </div>
        <StepControls count={entries.length} cursor={cursor} seek={seek} label={title + ' steps'} />
      </>}
    </section>
  )
}
