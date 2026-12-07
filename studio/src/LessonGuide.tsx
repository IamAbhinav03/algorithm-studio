import { ArrowUpRight } from 'lucide-react'
import { learningFor } from './lesson-learning'
import { lessonGuides } from './lesson-guides'
import './lesson-guide.css'

export function LessonGuide({ path }: { path: string }) {
  const guide = lessonGuides[path]
  const learning = learningFor(path)
  if (!guide || !learning) return null

  return (
    <article className="shell lesson-guide" id="lesson-guide" aria-labelledby="lesson-guide-title">
      <header>
        <p className="guide-label">Algorithm guide</p>
        <h2 id="lesson-guide-title">{guide.title}</h2>
      </header>
      <nav className="guide-links" aria-label="Lesson sections">
        <a href="#lesson-visualizer">Visualize the algorithm</a>
        <a href="#lesson-questions">Practice questions</a>
      </nav>
      <div className="guide-intro">
        <section><h3>The problem</h3><p>{learning.problem}</p></section>
        <section><h3>The straightforward approach and its cost</h3><p>{learning.baseline}</p></section>
        <section><h3>How {guide.title.toLowerCase()} works</h3><p>{guide.idea}</p></section>
      </div>
      <div className="guide-columns">
        <section aria-labelledby="guide-example">
          <h3 id="guide-example">Worked example</h3>
          <p className="guide-example">{guide.example}</p>
          <ol className="guide-steps">
            {guide.steps.map(([title, body]) => <li key={title}><h4>{title}</h4><p>{body}</p></li>)}
          </ol>
        </section>
        <section className="guide-code" aria-labelledby="guide-algorithm">
          <h3 id="guide-algorithm">Algorithm</h3>
          <pre tabIndex={0}><code>{guide.pseudocode}</code></pre>
        </section>
      </div>
      <section className="guide-complexity" id="lesson-complexity" aria-labelledby="guide-complexity-heading">
        <h3 id="guide-complexity-heading">Complexity analysis</h3>
        <dl>
          <div><dt>Time <strong>{guide.time[0]}</strong></dt><dd>{guide.time[1]}</dd></div>
          <div><dt>Space <strong>{guide.space[0]}</strong></dt><dd>{guide.space[1]}</dd></div>
        </dl>
        <p className="guide-note">These bounds describe the algorithm. The visualizer also keeps step history for replay.</p>
      </section>
      <section className="guide-limitations"><h3>When this approach fits</h3><p>{guide.caveat}</p></section>
      <aside className="guide-experiment"><h3>Try a different input</h3><p>{guide.tryNext}</p><a className="text-action" href="#lesson-visualizer">Open the visualizer <ArrowUpRight size={16} aria-hidden="true" /></a></aside>
    </article>
  )
}
