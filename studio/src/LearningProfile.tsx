import { useEffect, useRef, useState } from 'react'
import { canRequestTeachingAccess, request, RequestError, type Actor, type Profile } from './challenge-api'
import { lessons } from './lesson-catalogue'
import './learning-profile.css'

type Progress = { display_name: string | null; lessons: string[]; quizzes_solved: number; challenges: number; streak: number }
type OwnProgress = Progress & { id: string; visible: boolean }

export function RoleRequestForm({ actor }: { actor: Actor }) {
  const heading = useRef<HTMLHeadingElement>(null)
  const [status, setStatus] = useState('')
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    request<{ items: { status: string }[] }>(actor, '/role-requests').then(result => {
      if (active) setStatus(result.items.at(-1)?.status ?? '')
    }, () => {})
    return () => { active = false }
  }, [actor])

  useEffect(() => {
    function focusTeachingAccess() {
      if (window.location.hash === '#teaching-access') heading.current?.focus()
    }

    focusTeachingAccess()
    window.addEventListener('hashchange', focusTeachingAccess)
    return () => window.removeEventListener('hashchange', focusTeachingAccess)
  }, [])

  return <section className="challenge-card practice-extra">
    <h2 id="teaching-access" tabIndex={-1} ref={heading}>TA/TF access</h2>
    {status && <p role="status">Latest request: {status}</p>}
    {status !== 'pending' && status !== 'approved' && <form className="profile-form" onSubmit={async event => {
      event.preventDefault()
      setBusy(true)
      setError('')
      try {
        await request(actor, '/role-requests', 'POST', { reason })
        setStatus('pending')
        setReason('')
      } catch (failure) {
        setError(failure instanceof Error ? failure.message : 'Could not send the request.')
      } finally { setBusy(false) }
    }}>
      <label className="challenge-field">Why would you like TA/TF access?
        <textarea value={reason} onChange={event => setReason(event.target.value)} minLength={20} maxLength={1000} aria-describedby="teaching-access-help" required />
      </label>
      <p id="teaching-access-help" className="profile-form-help">Write at least 20 characters about how you’d help students.</p>
      <div className="profile-form-actions">
        <button type="submit" className="practice-action" disabled={busy || reason.trim().length < 20}>{busy ? 'Sending…' : 'Request TA/TF access'}</button>
      </div>
    </form>}
    {error && <p role="alert">{error}</p>}
  </section>
}

export function LearningProfile({ publicId, account, actor }: { publicId?: string; account?: Profile; actor: Actor }) {
  const [progress, setProgress] = useState<Progress>()
  const [own, setOwn] = useState<OwnProgress>()
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    const endpoint = publicId ? '/profiles/' + encodeURIComponent(publicId) : '/profile'
    Promise.resolve(publicId ? request<Progress>(null, endpoint) : request<OwnProgress>(actor, endpoint))
      .then(data => {
        if (!active) return
        setProgress(data)
        if ('visible' in data) {
          const mine = data as OwnProgress
          setOwn(mine)
          setDisplayName(mine.display_name ?? '')
          setVisible(mine.visible)
        }
      }, failure => {
        if (!active) return
        setError(!publicId && failure instanceof RequestError && failure.status === 401
          ? 'Sign in to view your learning profile.' : failure.message)
      })
    return () => { active = false }
  }, [actor, publicId])

  if (!progress) return <section className="shell challenge-workspace">
    <h1>{publicId ? 'Public profile' : 'My profile'}</h1>
    {error ? <><p role="alert">{error}</p>{!publicId && <a href="/sign-in?next=/profile">Sign in</a>}</> : <p role="status">Loading…</p>}
  </section>

  return <section className="shell challenge-workspace">
    <h1>{publicId ? progress.display_name : 'My profile'}</h1>
    <dl className="learning-stats">
      <div><dt>Day streak</dt><dd>{progress.streak}</dd></div>
      <div><dt>Lessons explored</dt><dd>{progress.lessons.length}</dd></div>
      <div><dt>Questions solved</dt><dd>{progress.quizzes_solved}</dd></div>
      <div><dt>Challenges attempted</dt><dd>{progress.challenges}</dd></div>
    </dl>
    <section className="challenge-card">
      <h2>Lessons explored</h2>
      {progress.lessons.length ? <ul>{progress.lessons.map(slug => {
        const href = '/lessons/' + slug
        return <li key={slug}><a href={href}>{lessons.find(lesson => lesson.href === href)?.title ?? slug}</a></li>
      })}</ul> : <p>Lesson activity will appear here.</p>}
    </section>
    {own && <>
      <p className="challenge-note">Use a visualizer, solve a question or submit a challenge to keep your streak going. Days follow Ashoka campus time.</p>
      <form className="challenge-card practice-extra profile-form" onSubmit={async event => {
        event.preventDefault()
        setBusy(true)
        setNotice('')
        try {
          const settings = await request<Pick<OwnProgress, 'visible' | 'display_name'>>(actor, '/profile', 'PUT', { visible, display_name: displayName })
          setOwn({ ...own, ...settings })
          setNotice(settings.visible ? 'Your public profile is available.' : 'Your profile is private.')
        } catch (failure) { setNotice(failure instanceof Error ? failure.message : 'Could not save visibility.') }
        finally { setBusy(false) }
      }}>
        <h2>Sharing</h2>
        <p>Sharing publishes your display name, the lesson list and the four totals above.</p>
        <label className="challenge-field">Public display name<input value={displayName} maxLength={48} onChange={event => setDisplayName(event.target.value)} /></label>
        <label className="profile-form-checkbox"><input type="checkbox" checked={visible} onChange={event => setVisible(event.target.checked)} /> Enable public profile</label>
        <div className="profile-form-actions"><button className="practice-action" disabled={busy}>{busy ? 'Saving…' : 'Save sharing settings'}</button>
          {own.visible && <a href={'/profiles/' + encodeURIComponent(own.id)}>Open public profile</a>}
        </div>
        {notice && <p role="status">{notice}</p>}
      </form>
      {canRequestTeachingAccess(account) && <RoleRequestForm actor={actor} />}
    </>}
  </section>
}
