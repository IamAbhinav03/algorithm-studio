import { ArrowRight, ArrowDownRight } from 'lucide-react'
import { HeroSlats } from './HomeEffects'
import { lessons } from './lesson-catalogue'
import './landing.css'

function StructuresIllustration() {
  return (
    <figure className="home-figure">
      <svg viewBox="0 0 500 370" role="img" aria-label="Three examples from the lesson library: moving a value in an array, filling a cell in a table, and ruling out a branch in a search tree.">
        <path d="M30 128H470M30 241H470" className="home-figure-rule"/>
        <text x="34" y="63" className="home-svg-label">Array</text>
        <text x="34" y="88" className="home-svg-note">Follow a value</text>
        <g className="home-ink">
          {[4, 2, 7, 2].map((value, index) => (
            <g key={index} transform={'translate(' + (281 + index * 47) + ',71)'}>
              <rect x="-19" y="-23" width="38" height="43" rx="4" className={index === 1 ? 'home-cell-blue' : undefined}/>
              <text textAnchor="middle" y="7">{value}</text>
            </g>
          ))}
        </g>
        <path className="home-diagram-line" d="M328 96q-18 24-47 8m0 0 5 7m-5-7 8-1"/>
        <text x="34" y="173" className="home-svg-label">Table</text>
        <text x="34" y="198" className="home-svg-note">See which answers a cell uses</text>
        <g className="home-ink home-table">
          {[0, 0, 3, 0, 4, 7].map((value, index) => (
            <g key={index} transform={'translate(' + (318 + index % 3 * 38) + ',' + (168 + Math.floor(index / 3) * 33) + ')'}>
              <rect x="-16" y="-13" width="32" height="28" rx="3" className={index === 5 ? 'home-cell-yellow' : index === 2 ? 'home-cell-blue' : undefined}/>
              <text y="7" textAnchor="middle">{value}</text>
            </g>
          ))}
        </g>
        <text x="34" y="286" className="home-svg-label">Search tree</text>
        <text x="34" y="311" className="home-svg-note">Rule out a branch</text>
        <path className="home-diagram-line" d="M356 273L316 304L292 333M316 304L338 333"/>
        <path className="home-pruned-line" d="M356 273L403 304L429 333"/>
        <g className="home-tree">
          <circle cx="356" cy="273" r="8" className="home-cell-blue"/>
          <circle cx="316" cy="304" r="7"/>
          <circle cx="292" cy="333" r="6"/>
          <circle cx="338" cy="333" r="6" className="home-cell-yellow"/>
          <circle cx="403" cy="304" r="8" className="home-cell-peach"/>
          <path d="m399 300 8 8m0-8-8 8" className="home-diagram-line"/>
        </g>
      </svg>
      <figcaption>A few ways to see what an algorithm is doing.</figcaption>
    </figure>
  )
}

export function Landing({ signedIn }: { signedIn: boolean }) {
  return (
    <div className="home">
      <section className="home-hero" aria-labelledby="home-heading">
        <HeroSlats />
        <div className="home-hero-copy">
          <h1 id="home-heading">Data structures<br />&amp; algorithms.</h1>
          <p className="home-lede">Follow an algorithm one decision at a time. Change the input, see what happens to the data, and put what you learn into practice.</p>
          <div className="home-actions">
            <a className="home-primary" href="/lessons">Browse lessons <ArrowRight size={18} aria-hidden="true" /></a>
            <a className="home-text-link" href="#how">How it works <ArrowDownRight size={16} aria-hidden="true" /></a>
          </div>
        </div>
        <StructuresIllustration />
      </section>

      <section className="home-how" id="how" aria-labelledby="how-heading">
        <h2 id="how-heading">Follow a decision.<br />Then try your own.</h2>
        <div className="home-how-copy">
          <p><strong>Explore.</strong> Step through worked examples and rewind to see why a value moved, a table cell changed, or a branch was skipped.</p>
          <p><strong>Experiment.</strong> Change the input to see which decisions change with it.</p>
          <p><strong>Practise.</strong> {signedIn ? <a href="/challenges">Try a challenge</a> : 'Sign in to try a challenge'} and see whether your answer holds up on another input.</p>
        </div>
      </section>

      <section className="home-library" id="lessons" aria-labelledby="library-heading">
        <div className="home-library-heading"><h2 id="library-heading">Lessons</h2></div>
        <ul className="home-lesson-list">
          {lessons.filter(lesson => lesson.href).map(lesson => (
            <li key={lesson.href}>
              <a className="home-lesson" href={lesson.href}>
                <div className="home-lesson-copy">
                  <span>{lesson.paradigm} · {lesson.structure}</span>
                  <h3>{lesson.title}</h3>
                  <p>{lesson.description}</p>
                </div>
                <span className="home-lesson-open">Open lesson <ArrowRight size={19} aria-hidden="true" /></span>
              </a>
            </li>
          ))}
        </ul>
        <a className="home-text-link home-catalogue-link" href="/lessons">View the full catalogue <ArrowRight size={16} aria-hidden="true" /></a>
      </section>
    </div>
  )
}
