import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Search } from 'lucide-react'
import { lessons, paradigms, type CatalogueLesson, type Paradigm } from './lesson-catalogue'
import { LessonArtwork } from './LessonArtwork'
import './catalogue.css'

function FeaturedLesson({ lesson }: { lesson: CatalogueLesson }) {
  const rowRef = useRef<HTMLLIElement>(null)

  useEffect(() => {
    const row = rowRef.current
    if (!row || !('IntersectionObserver' in window) ||
        !matchMedia('(prefers-reduced-motion: no-preference)').matches) return

    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      row.classList.add('catalogue-preview-ready')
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
          <a className="catalogue-open" href={lesson.href} aria-label={'Open lesson: ' + lesson.title + (lesson.title === '0/1 knapsack' ? ' · ' + lesson.paradigm : '')}>Open lesson <ArrowRight size={17} aria-hidden="true"/></a>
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
        <a className="text-action" href="/compare">Compare strategies <ArrowRight size={16} aria-hidden="true" /></a>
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
