import { useEffect, useState } from 'react'
import { ArrowDownRight } from 'lucide-react'
import { Catalogue } from './Catalogue'
import { Activity } from './Activity'
import { Landing } from './Landing'
import { Lesson } from './Lesson'
import { SignIn } from './SignIn'
import './shell.css'

const lessonPath = '/lessons/merge-sort'
const demoKey = 'algorithm-studio.demo-student'
const titles: Record<string, string> = {
  '/': 'Algorithm Studio',
  [lessonPath]: 'Merge sort · Algorithm Studio',
  '/lessons/activity-selection': 'Activity selection · Algorithm Studio',
  '/lessons': 'Lessons · Algorithm Studio',
  '/sign-in': 'Sign in · Algorithm Studio',
}

export function App() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/'
  const [demo, setDemo] = useState(() => sessionStorage.getItem(demoKey) === 'active')
  const isLesson = path === lessonPath

  useEffect(() => {
    document.title = titles[path] ?? 'Page not found · Algorithm Studio'
  }, [path])

  function enterDemo() {
    sessionStorage.setItem(demoKey, 'active')
    window.location.assign(lessonPath)
  }

  function leaveDemo() {
    sessionStorage.removeItem(demoKey)
    setDemo(false)
  }

  return (
    <>
      <a className="skip" href="#main-content">Skip to content</a>
      <header className="site-header">
        <div className="shell header-line">
          <a href="/" className="brand" aria-label="Algorithm Studio home">
            <img src="/mark.svg" alt="" width="33" height="33" /> Algorithm Studio
          </a>
          <nav aria-label="Main navigation" className="site-nav">
            <a href="/lessons" aria-current={path === '/lessons' ? 'page' : undefined}>Lessons</a>
            {isLesson && <a className="shell-jump" href="#run-heading">Jump to full run <ArrowDownRight size={14} aria-hidden="true" /></a>}
            {demo ? (
              <div className="demo-session">
                <span>Demo student</span>
                <button type="button" className="shell-account" onClick={leaveDemo}>Exit demo</button>
              </div>
            ) : (
              <a className="shell-account" href="/sign-in" aria-current={path === '/sign-in' ? 'page' : undefined}>Sign in</a>
            )}
          </nav>
        </div>
      </header>

      <main id="main-content" tabIndex={-1}>
        {path === '/' ? <Landing /> : path === '/lessons' ? <Catalogue /> : path === '/lessons/activity-selection' ? <Activity /> : isLesson ? <Lesson /> : path === '/sign-in' ? (
          <SignIn onDemo={enterDemo} />
        ) : (
          <section className="shell missing-page">
            <h1>Page not found.</h1>
            <a className="text-action" href="/">Back to Algorithm Studio</a>
          </section>
        )}
      </main>
    </>
  )
}
