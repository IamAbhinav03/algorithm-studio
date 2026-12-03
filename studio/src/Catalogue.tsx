import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { ArrowRight, Search } from 'lucide-react'
import { lessons, paradigms, type CatalogueLesson, type Paradigm } from './lesson-catalogue'
import './catalogue.css'

function followPointer(event: PointerEvent<HTMLElement>) {
  if (event.pointerType !== 'mouse' ||
      !matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches) return
  const artwork = event.currentTarget
  const bounds = artwork.getBoundingClientRect()
  artwork.style.setProperty('--drift-x', ((event.clientX - bounds.left) / bounds.width - 0.5) * 18 + 'px')
  artwork.style.setProperty('--drift-y', ((event.clientY - bounds.top) / bounds.height - 0.5) * 14 + 'px')
}

function MergeArtwork() {
  return (
    <div className="catalogue-art" aria-hidden="true" onPointerMove={followPointer}
      onPointerLeave={event => {
        event.currentTarget.style.removeProperty('--drift-x')
        event.currentTarget.style.removeProperty('--drift-y')
      }}>
      <svg viewBox="0 0 230 150">
        <path className="catalogue-art-path" d="M64 60v9c0 16 51 17 51 30M166 60v9c0 16-51 17-51 30"/>
        <path className="catalogue-art-path" d="m110 94 5 6 5-6"/>
        <g className="catalogue-art-tiles">
          <g transform="translate(64 43)"><rect width="37" height="35" x="-18.5" y="-17.5" rx="4"/><text y="6">2</text></g>
          <g transform="translate(166 43)" className="catalogue-art-right"><rect width="37" height="35" x="-18.5" y="-17.5" rx="4"/><text y="6">2</text></g>
          <g transform="translate(115 118)" className="catalogue-art-output"><rect width="37" height="35" x="-18.5" y="-17.5" rx="4"/><text y="6">?</text></g>
        </g>
      </svg>
    </div>
  )
}

function LessonArtwork({ lesson }: { lesson: CatalogueLesson }) {
  if (lesson.href === '/lessons/merge-sort') return <MergeArtwork />
  return (
    <div className="catalogue-art" aria-hidden="true">
      <svg viewBox="0 0 230 150" className="catalogue-art-tiles">
        {lesson.href === '/lessons/quicksort' ? <>
          {[4, 2, 7, 3].map((value, index) => <g key={index} transform={'translate(' + (52 + index * 42) + ',72)'}>
            <g className={index === 3 ? 'catalogue-art-output' : undefined}><rect x="-17" y="-16" width="34" height="32" rx="4"/><text y="7">{value}</text></g>
          </g>)}
          <path className="catalogue-art-path" d="M178 95v18m-4-4 4 4 4-4"/>
        </> : lesson.paradigm === 'Greedy algorithms' ? <>
          <path className="catalogue-art-path" d="M43 112h151"/>
          <rect x="49" y="42" width="85" height="19" rx="4" style={{fill:'var(--left)'}}/>
          <rect x="104" y="73" width="81" height="19" rx="4" style={{fill:'var(--right)'}}/>
        </> : <>
          {[0, 0, 3, 0, 4, 7].map((value, index) => <g key={index} transform={'translate(' + (73 + index % 3 * 42) + ',' + (55 + Math.floor(index / 3) * 38) + ')'} className={index === 5 ? 'catalogue-art-output' : undefined}>
            <rect x="-17" y="-16" width="34" height="32" rx="4"/><text y="7">{value}</text>
          </g>)}
        </>}
      </svg>
    </div>
  )
}

function FeaturedLesson({ lesson }: { lesson: CatalogueLesson }) {
  const rowRef = useRef<HTMLLIElement>(null)

  useEffect(() => {
    const row = rowRef.current
    if (!row || !('IntersectionObserver' in window) ||
        !matchMedia('(prefers-reduced-motion: no-preference)').matches) return

    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      if (!row.matches(':focus-within')) row.classList.add('catalogue-entered')
      observer.disconnect()
    }, { threshold: 0.12 })

    observer.observe(row)
    return () => observer.disconnect()
  }, [])

  return (
    <li ref={rowRef}>
      <article className="catalogue-feature">
        <LessonArtwork lesson={lesson} />
        <div className="catalogue-feature-copy">
          <p className="catalogue-meta">{lesson.paradigm} <span aria-hidden="true">·</span> {lesson.structure}</p>
          <h3>{lesson.title}</h3>
          <p>{lesson.description}</p>
          <a className="catalogue-open" href={lesson.href} aria-label={'Open lesson: ' + lesson.title}>Open lesson <ArrowRight size={17} aria-hidden="true"/></a>
        </div>
      </article>
    </li>
  )
}

export function Catalogue() {
  const [query, setQuery] = useState('')
  const [paradigm, setParadigm] = useState<Paradigm | 'All'>('All')
  const needle = query.trim().toLowerCase()
  const results = lessons.filter(lesson => (paradigm === 'All' || lesson.paradigm === paradigm) &&
    [lesson.title, lesson.paradigm, lesson.structure, lesson.description].join(' ').toLowerCase().includes(needle))
  const available = results.filter(lesson => lesson.href)
  const planned = results.filter(lesson => !lesson.href)

  function clear() {
    setQuery('')
    setParadigm('All')
  }

  return (
    <div className="shell catalogue">
      <div className="catalogue-heading">
        <h1>Lessons</h1>
        <p>Find a worked example by topic, approach, or data structure.</p>
      </div>

      <div className="catalogue-controls">
        <div className="catalogue-field">
          <label htmlFor="lesson-search">Search lessons</label>
          <div className="catalogue-search"><Search size={18} aria-hidden="true"/><input id="lesson-search" type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Try arrays or knapsack"/></div>
        </div>
        <div className="catalogue-field">
          <label htmlFor="lesson-paradigm">Paradigm</label>
          <select id="lesson-paradigm" value={paradigm} onChange={event => {
            const next = event.target.value
            const match = paradigms.find(option => option === next)
            setParadigm(match ?? 'All')
          }}>
            <option value="All">All paradigms</option>
            {paradigms.map(option => <option key={option}>{option}</option>)}
          </select>
        </div>
      </div>

      <p className="catalogue-count" role="status">{available.length} available · {planned.length} planned</p>
      {results.length === 0 && <div className="catalogue-empty"><h2>No matching lessons.</h2><button className="text-action" type="button" onClick={clear}>Clear filters</button></div>}
      {available.length > 0 && <section aria-labelledby="available-lessons">
        <h2 id="available-lessons">Available now</h2>
        <ul className="catalogue-available" role="list">
          {available.map(lesson => <FeaturedLesson key={lesson.href} lesson={lesson}/>)}
        </ul>
      </section>}
      {planned.length > 0 && <section className="catalogue-planned" aria-labelledby="planned-lessons">
        <h2 id="planned-lessons">Planned lessons</h2>
        <ul>
          {planned.map(lesson => (
            <li key={lesson.paradigm + lesson.title}>
              <div><h3>{lesson.title}</h3><p className="catalogue-meta">{lesson.paradigm} · {lesson.structure}</p></div>
              <p>{lesson.description}</p>
            </li>
          ))}
        </ul>
      </section>}
    </div>
  )
}
