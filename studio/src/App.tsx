import { useEffect, useRef, useState } from 'react'
import { ArrowDownRight } from 'lucide-react'
import { Catalogue } from './Catalogue'
import { ChallengeWorkspace } from './ChallengeWorkspace'
import { Comparison } from './Comparison'
import { Landing } from './Landing'
import { Lesson } from './Lesson'
import { LessonGuide } from './LessonGuide'
import { LessonQuestions } from './LessonQuestions'
import { PythonChallenges } from './PythonChallenges'
import { LearningProfile } from './LearningProfile'
import { SignIn } from './SignIn'
import { QuickSort } from './QuickSort'
import { Activity } from './Activity'
import { Knapsack } from './Knapsack'
import { Fractional } from './Fractional'
import { MatrixChain } from './MatrixChain'
import { KnapsackBnb } from './KnapsackBnb'
import { TravellingSalesperson } from './TravellingSalesperson'
import { canRequestTeachingAccess, canTeach, fixtureActors, request, RequestError, type Actor, type AuthMethods, type FixtureActor, type Profile } from './challenge-api'
import './shell.css'

const lessonPath = '/lessons/merge-sort'
const titles: Record<string, string> = {
  '/': 'Algorithm Studio',
  '/lessons': 'Lessons · Algorithm Studio',
  '/compare': 'Compare strategies · Algorithm Studio',
  '/sign-in': 'Sign in · Algorithm Studio',
}

const lessonRoutes = new Map([
  ['/lessons/merge-sort', { title: 'Merge sort', Page: Lesson }],
  ['/lessons/quicksort', { title: 'Quicksort', Page: QuickSort }],
  ['/lessons/activity-selection', { title: 'Activity selection', Page: Activity }],
  ['/lessons/fractional-knapsack', { title: 'Fractional knapsack', Page: Fractional }],
  ['/lessons/matrix-chain', { title: 'Matrix-chain ordering', Page: MatrixChain }],
  ['/lessons/travelling-salesperson', { title: 'Travelling salesperson', Page: TravellingSalesperson }],
  ['/lessons/knapsack-bnb', { title: '0/1 knapsack · branch and bound', Page: KnapsackBnb }],
  ['/lessons/knapsack-dp', { title: '0/1 knapsack', Page: Knapsack }],
])

export function App() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/'
  const [profile, setProfile] = useState<Profile>()
  const [signOutError, setSignOutError] = useState(false)
  const [actor, setActor] = useState<Actor>()
  const [authState, setAuthState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const recorded = useRef(false)
  const publicId = path.match(/^\/profiles\/([^/]+)$/)?.[1]
  const pythonRoute = path === '/challenges' || /^\/(?:challenges\/python|practice\/teaching\/python)(?:\/[^/]+)?$/.test(path)
  const profileRoute = path === '/profile' || !!publicId
  const lesson = lessonRoutes.get(path)
  const LessonPage = lesson?.Page
  const practicePage = pythonRoute || /^\/challenges(?:\/[^/]+)?$/.test(path) || /^\/practice\/(?:history(?:\/[^/]+)?|teaching(?:\/.*)?|access)$/.test(path)

  useEffect(() => {
    document.title = lesson ? lesson.title + ' · Algorithm Studio' : titles[path] ?? (profileRoute ? 'Profile · Algorithm Studio' : pythonRoute ? 'Python challenges · Algorithm Studio' : practicePage ? 'Practice · Algorithm Studio' : 'Page not found · Algorithm Studio')
  }, [lesson, path, practicePage, profileRoute, pythonRoute])

  useEffect(() => {
    let active = true
    request<AuthMethods>(null, '/auth/methods').then(methods => {
      if (!active) return
      const fixture = methods.fixtures && fixtureActors.find(id => id === sessionStorage.getItem('studio.practice-actor'))
      setActor(fixture || (methods.fixtures && practicePage ? 'student' : null))
    }, () => { if (active) setActor(null) })
    return () => { active = false }
  }, [practicePage])

  useEffect(() => {
    if (actor === undefined) return
    let active = true
    request<Profile>(actor, '/me').then(
      user => {
        if (!active) return
        setProfile(user)
        setAuthState('ready')
      },
      failure => {
        if (!active) return
        setProfile(undefined)
        setAuthState(failure instanceof RequestError && failure.status === 401 ? 'ready' : 'failed')
      },
    )
    return () => { active = false }
  }, [actor])

  function selectFixture(fixture: FixtureActor) {
    sessionStorage.setItem('studio.practice-actor', fixture)
    setAuthState('loading')
    setProfile(undefined)
    setActor(fixture)
  }

  function recordInteraction(target: EventTarget) {
    if (!profile || recorded.current || !(target instanceof Element) || !target.closest('button, input, select')) return
    recorded.current = true
    void request(actor ?? null, '/learning/' + path.split('/').at(-1), 'POST').catch(() => { recorded.current = false })
  }

  async function signOut() {
    setSignOutError(false)
    try {
      await request(null, '/auth/logout', 'POST')
      window.location.assign('/sign-in')
    } catch {
      setSignOutError(true)
    }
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
            {profile && <a href="/challenges" aria-current={path.startsWith('/challenges') ? 'page' : undefined}>Challenges</a>}
            {(path === lessonPath || path === '/lessons/activity-selection') && <a className="shell-jump" href="#run-heading">Jump to full run <ArrowDownRight size={14} aria-hidden="true" /></a>}
            {profile ? (
              <div className="demo-session">
                <a className="session-name" href="/profile">My profile</a>
                {!profile.fixture && <button type="button" className="shell-account" onClick={() => void signOut()}>Sign out</button>}
              </div>
            ) : (
              <a className="shell-account" href="/sign-in" aria-current={path === '/sign-in' ? 'page' : undefined}>Sign in</a>
            )}
          </nav>
        </div>
        {(canTeach(profile) || canRequestTeachingAccess(profile)) && (
          <nav className="shell role-nav" aria-label="Account actions">
            {canTeach(profile) && <a className="shell-account" href="/practice/teaching/python" aria-current={path.startsWith('/practice/teaching') ? 'page' : undefined}>Manage challenges</a>}
            {profile?.roles.includes('admin') && <a className="shell-account" href="/practice/access" aria-current={path === '/practice/access' ? 'page' : undefined}>Review TA/TF requests</a>}
            {canRequestTeachingAccess(profile) && <a className="shell-account" href="/profile#teaching-access">Request TA/TF access</a>}
          </nav>
        )}
        {practicePage && profile?.fixture && actor && <div className="shell practice-bar">
          <label>Local test role <select value={actor} onChange={event => {
            const selected = fixtureActors.find(option => option === event.target.value)
            if (selected) selectFixture(selected)
          }}>
            {fixtureActors.map(option => <option key={option}>{option}</option>)}
          </select></label>
        </div>}
        {signOutError && <p role="alert" className="shell sign-in-error">Could not sign out. Try again.</p>}
      </header>

      <main id="main-content" tabIndex={-1}>
        {path === '/' ? <Landing signedIn={!!profile} /> : path === '/lessons' ? <Catalogue /> : path === '/compare' ? <Comparison /> : LessonPage && lesson ? <><LessonGuide path={path} /><div onClickCapture={event => recordInteraction(event.target)} onChangeCapture={event => recordInteraction(event.target)}><LessonPage /></div><LessonQuestions path={path} onAnswer={(question, choice) => {
          if (profile) void request(actor ?? null, '/learning/' + path.split('/').at(-1) + '/answer', 'POST', { question, choice }).catch(() => {})
        }} /></> : practicePage ? (
          profile ? (pythonRoute
            ? <PythonChallenges key={path} path={path} actor={actor ?? null} account={profile} />
            : <ChallengeWorkspace path={path} actor={actor ?? null} profile={profile} />)
          : <section className="shell challenge-workspace">
            <h1>Challenges</h1>
            {authState === 'loading' ? <p role="status">Checking sign-in…</p> : authState === 'failed'
              ? <p role="alert">Could not check sign-in. Refresh the page to try again.</p>
              : <a className="practice-action" href={'/sign-in?' + new URLSearchParams({ next: path })}>Sign in to view challenges</a>}
          </section>
        ) : profileRoute ? <LearningProfile key={path + String(actor)} publicId={publicId} account={profile} actor={actor ?? null} /> : path === '/sign-in' ? (
          <SignIn />
        ) : (
          <section className="shell missing-page">
            <h1>Page not found.</h1>
            <a className="text-action" href="/">Back to Algorithm Studio</a>
          </section>
        )}
      </main>
      <footer className="site-footer">
        <div className="shell footer-line">
          <div>
            <a className="brand" href="/"><img src="/mark.svg" alt="" width="28" height="28" /> Algorithm Studio</a>
            <p>Ashoka University · Team Em_Dash</p>
          </div>
          <nav aria-label="Footer navigation">
            <a href="/lessons">Lessons</a>
            {profile && <a href="/challenges">Challenges</a>}
            <a href="/#how">How it works</a>
          </nav>
        </div>
      </footer>
    </>
  )
}
