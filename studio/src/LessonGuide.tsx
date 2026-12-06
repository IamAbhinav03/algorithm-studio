import { ArrowDown, ArrowUpRight } from 'lucide-react'
import { lessonGuides } from './lesson-guides'
import './lesson-guide.css'

export function LessonContents({ title }: { title: string }) {
  return (
    <nav className="shell lesson-contents" aria-label="Lesson sections">
      <div className="lesson-contents-intro">
        <a className="lesson-contents-title" href="/lessons">Lessons <span aria-hidden="true">/</span> <strong>{title}</strong></a>
        <p>Start with an example, explore a run, then review how the algorithm works.</p>
      </div>
      <ol className="lesson-steps">
        <li><a href="#lesson-introduction"><span>01</span> Start with an example <ArrowDown size={14} aria-hidden="true" /></a></li>
        <li><a href="#lesson-visualizer"><span>02</span> Explore the visualizer <ArrowDown size={14} aria-hidden="true" /></a></li>
        <li><a href="#lesson-guide"><span>03</span> Follow the walkthrough <ArrowDown size={14} aria-hidden="true" /></a></li>
        <li><a href="#lesson-complexity"><span>04</span> Check time and space <ArrowDown size={14} aria-hidden="true" /></a></li>
      </ol>
    </nav>
  )
}

export function LessonGuide({ path }: { path: string }) {
  const guide = lessonGuides[path]
  if (!guide) return null

  return (
    <article className="shell lesson-guide" id="lesson-guide" aria-labelledby="lesson-guide-title">
      <header>
        <p className="guide-label">03 · How the algorithm works</p>
        <h2 id="lesson-guide-title">{guide.title}</h2>
        <p>{guide.idea}</p>
      </header>
      <div className="guide-columns">
        <section aria-labelledby="guide-example">
          <h3 id="guide-example">Follow the example</h3>
          <p className="guide-example">{guide.example}</p>
          <ol className="guide-steps">
            {guide.steps.map(([title, body]) => <li key={title}><h4>{title}</h4><p>{body}</p></li>)}
          </ol>
        </section>
        <section className="guide-code" aria-labelledby="guide-algorithm">
          <h3 id="guide-algorithm">Pseudocode</h3>
          <pre tabIndex={0}><code>{guide.pseudocode}</code></pre>
        </section>
      </div>
      <section className="guide-complexity" id="lesson-complexity" aria-labelledby="guide-complexity-heading">
        <h3 id="guide-complexity-heading">Time and space complexity</h3>
        <dl>
          <div><dt>Time <strong>{guide.time[0]}</strong></dt><dd>{guide.time[1]}</dd></div>
          <div><dt>Space <strong>{guide.space[0]}</strong></dt><dd>{guide.space[1]}</dd></div>
        </dl>
        <p className="guide-note">These bounds describe the algorithm. The visualizer also keeps step history for replay.</p>
      </section>
      <aside className="guide-experiment"><h3>Try a different input</h3><p>{guide.tryNext}</p><a className="text-action" href="#lesson-visualizer">Back to the visualizer <ArrowUpRight size={16} aria-hidden="true" /></a></aside>
    </article>
  )
}
