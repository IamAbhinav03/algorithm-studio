import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { ArrowRight } from 'lucide-react'
import { fixtureActors, parseIntegers, request, RequestError, type Actor, type Case, type Challenge, type Draft, type Profile, type Receipt } from './challenge-api'
import { ChallengeRankings, PracticeAchievements, PracticeResources, TeachingFeedback, StudentFeedback } from './PracticeExtras'
import './challenges.css'

function useRequest<T>(actor: Actor, path: string, refresh = 0) {
  const [data, setData] = useState<T>()
  const [error, setError] = useState('')
  useEffect(() => {
    let current = true
    setData(undefined)
    setError('')
    request<T>(actor, path).then(value => {
      if (current) setData(value)
    }, failure => {
      if (current) setError(failure.message)
    })
    return () => { current = false }
  }, [actor, path, refresh])
  return { data, error }
}

function Result<T>({ data, error, children }: { data: T | undefined; error: string; children: (data: T) => ReactNode }) {
  if (error) return <p className="challenge-error" role="alert">{error}</p>
  if (data === undefined) return <p role="status">Loading…</p>
  return children(data)
}

export function ChallengeWorkspace({ path }: { path: string }) {
  const [actor, setActor] = useState<Actor>(() => {
    const saved = sessionStorage.getItem('studio.practice-actor')
    return fixtureActors.find(option => option === saved) ?? 'student'
  })
  const profile = useRequest<Profile>(actor, '/me')
  const canTeach = profile.data?.roles.some(role => ['ta', 'professor', 'admin'].includes(role))
  const isAdmin = profile.data?.roles.includes('admin')
  const challengeId = path.match(/^\/challenges\/([^/]+)$/)?.[1]
  const attemptId = path.match(/^\/practice\/history\/([^/]+)$/)?.[1]

  return (
    <div className="shell challenge-workspace">
      <div className="practice-bar">
        <nav aria-label="Practice workspace">
          <a href="/challenges">Challenges</a>
          <a href="/practice/history">Attempt history</a>
          {canTeach && <a href="/practice/teaching">Teaching</a>}
          {isAdmin && <a href="/practice/access">Access</a>}
        </nav>
        <label>Local test role
          <select value={actor} onChange={event => {
            const selected = fixtureActors.find(option => option === event.target.value)
            if (selected) {
              sessionStorage.setItem('studio.practice-actor', selected)
              setActor(selected)
            }
          }}>
            {fixtureActors.map(option => <option key={option}>{option}</option>)}
          </select>
        </label>
      </div>
      {profile.error && <p role="status" className="challenge-note">The local practice service is unavailable. Check that the backend is running with test roles enabled.</p>}
      {path === '/challenges' && <ChallengeList key={actor} actor={actor} />}
      {challengeId && <ChallengeDetail key={actor + challengeId} actor={actor} id={challengeId} />}
      {path === '/practice/history' && <History key={actor} actor={actor} />}
      {attemptId && <AttemptDetail key={actor + attemptId} actor={actor} id={attemptId} />}
      {path === '/practice/teaching' && (canTeach ? <Teaching key={actor} actor={actor} /> : <p>Teaching access is required.</p>)}
      {path === '/practice/access' && (isAdmin ? <Access key={actor} actor={actor} /> : <p>Administrator access is required.</p>)}
    </div>
  )
}

function ChallengeList({ actor }: { actor: Actor }) {
  const result = useRequest<{ items: Challenge[] }>(actor, '/challenges')
  const [query, setQuery] = useState('')
  return (
    <>
      <h1>Challenges</h1>
      <p className="challenge-note">Try a lesson on a fresh input, then check your answer.</p>
      <label className="challenge-field">Search challenges<input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
      <Result {...result}>{({ items }) => {
        const filtered = items.filter(challenge => (challenge.title + ' ' + challenge.description).toLowerCase().includes(query.trim().toLowerCase()))
        if (!filtered.length) return <p>{items.length ? 'No challenges match.' : 'No challenges have been published.'}</p>
        return (
          <ul className="challenge-stack">
            {filtered.map(challenge => <li className="challenge-card" key={challenge.id}>
              <span className="challenge-meta">Merge Sort · Revision {challenge.version}</span>
              <h2>{challenge.title}</h2><p>{challenge.description}</p>
              <a className="text-action" href={'/challenges/' + challenge.id}>Open challenge <ArrowRight size={16} aria-hidden="true" /></a>
            </li>)}
          </ul>
        )
      }}</Result>
    </>
  )
}

function ChallengeDetail({ actor, id }: { actor: Actor; id: string }) {
  const [refresh, setRefresh] = useState(0)
  const result = useRequest<Challenge>(actor, '/challenges/' + encodeURIComponent(id), refresh)
  const storage = 'studio.answer.' + actor + '.' + id
  const [answer, setAnswer] = useState(() => localStorage.getItem(storage) ?? '')
  const [format, setFormat] = useState<'strategy' | 'examples'>('strategy')
  const [order, setOrder] = useState<'ascending' | 'descending'>('ascending')
  const [tie, setTie] = useState<'left' | 'right'>('left')
  const [receipt, setReceipt] = useState<Receipt>()
  const [error, setError] = useState('')
  const [stale, setStale] = useState(false)
  const [busy, setBusy] = useState(false)
  const retry = useRef<{ identity: string; submissionId: string; uncertain: boolean } | null>(null)

  async function submit(event: FormEvent, challenge: Challenge) {
    event.preventDefault()
    setError('')
    setStale(false)
    try {
      const response = format === 'strategy' ? { strategy: { order, tie } } : {
        answers: answer.trim().split(/\n/).map(parseIntegers),
      }
      if ('answers' in response && response.answers?.length !== challenge.cases?.length) {
        throw new Error('Enter one line of sorted values for each public case.')
      }
      const identity = JSON.stringify([challenge.publication_id, response])
      const previous = retry.current
      const submissionId = previous?.identity === identity && previous.uncertain ? previous.submissionId : crypto.randomUUID()
      retry.current = { identity, submissionId, uncertain: true }
      setBusy(true)
      const saved = await request<Receipt>(actor, '/challenges/' + encodeURIComponent(id) + '/attempts', 'POST', {
        submission_id: submissionId, publication_id: challenge.publication_id, ...response,
      })
      retry.current.uncertain = false
      setReceipt(saved)
    } catch (failure) {
      if (failure instanceof RequestError && failure.status < 500 && retry.current) retry.current.uncertain = false
      setStale(failure instanceof RequestError && failure.status === 409)
      setError(failure instanceof Error ? failure.message : 'Try submitting again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Result {...result}>{challenge => (
      <>
        <p className="challenge-meta">Local practice · Revision {challenge.version}</p>
        <h1>{challenge.title}</h1><p className="challenge-note">{challenge.description}</p>
        <div className="challenge-columns">
          <section className="challenge-card">
            <h2>Examples</h2>
            {challenge.cases?.map((entry, index) => <p key={index}><code>[{entry.input.join(', ')}]</code> → <code>[{entry.expected.join(', ')}]</code></p>)}
            <a className="text-action" href="/lessons/merge-sort">Review Merge Sort <ArrowRight size={16} aria-hidden="true" /></a>
          </section>
          <form className="challenge-card challenge-form" onSubmit={event => void submit(event, challenge)}>
            <h2>Your answer</h2>
            <label className="challenge-field">Answer format
              <select value={format} onChange={event => setFormat(event.target.value === 'examples' ? 'examples' : 'strategy')}>
                <option value="strategy">Choose a merge strategy</option>
                <option value="examples">Sort the public examples</option>
              </select>
            </label>
            {format === 'strategy' ? <>
              <label className="challenge-field">Sort order
                <select value={order} onChange={event => setOrder(event.target.value === 'descending' ? 'descending' : 'ascending')}>
                  <option value="ascending">Smallest to largest</option><option value="descending">Largest to smallest</option>
                </select>
              </label>
              <label className="challenge-field">When two values are equal, take the one from
                <select value={tie} onChange={event => setTie(event.target.value === 'right' ? 'right' : 'left')}>
                  <option value="left">The left half</option><option value="right">The right half</option>
                </select>
              </label>
              <p>The checker runs your choices on several arrays, including hidden cases. It checks ascending order and whether equal values keep their original order.</p>
            </> : <>
              <label className="challenge-field">Sorted values
                <textarea required value={answer} onChange={event => {
                  setAnswer(event.target.value)
                  localStorage.setItem(storage, event.target.value)
                }} aria-describedby="answer-help" />
              </label>
              <p id="answer-help">Use commas between values and one line per case. Your draft is saved in this browser.</p>
            </>}
            <button className="practice-action" disabled={busy}> {busy ? 'Submitting…' : 'Submit answer'}</button>
            {error && <p className="challenge-error" role="alert">{error}</p>}
            {stale && <button type="button" className="text-action" onClick={() => { setRefresh(refresh + 1); setStale(false); setError('') }}>Load the current revision</button>}
            {receipt && <div role="status"><strong>{receipt.status === 'scored' ? 'Local practice score: ' + receipt.score + '%' : 'Evaluation could not finish.'}</strong><p>Attempt {receipt.submission_id}</p><a href={'/practice/history/' + receipt.submission_id}>Open saved result</a></div>}
          </form>
        </div>
        <PracticeResources actor={actor} path={'/publications/' + challenge.publication_id + '/resources'} />
        <ChallengeRankings actor={actor} id={challenge.id} />
      </>
    )}</Result>
  )
}

function History({ actor }: { actor: Actor }) {
  const result = useRequest<{ items: Receipt[] }>(actor, '/attempts')
  const [message, setMessage] = useState('')
  const [refresh, setRefresh] = useState(0)
  const roleRequests = useRequest<{ items: { status: string }[] }>(actor, '/role-requests', refresh)
  const profile = useRequest<Profile>(actor, '/me')
  async function requestRole() {
    try {
      await request(actor, '/role-requests', 'POST', { role: 'ta', reason: 'I would like to help review practice challenges.' })
      setMessage('TA request sent.')
      setRefresh(value => value + 1)
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Try again.') }
  }
  return (
    <>
      <h1>Attempt history</h1>
      <Result {...result}>{({ items }) => items.length ? (
        <ul className="challenge-stack">{items.map(receipt => (
          <li className="challenge-card" key={receipt.submission_id}>
            <strong>{receipt.status === 'scored' ? 'Score: ' + receipt.score : 'Evaluation could not finish'}</strong>
            <p>Attempt {receipt.submission_id}</p>
            <a href={'/practice/history/' + receipt.submission_id}>View result</a>
          </li>
        ))}</ul>
      ) : <p>Your submitted answers will appear here.</p>}</Result>
      {profile.data?.roles.includes('student') && <section className="challenge-card"><h2>Teaching access</h2>
        <Result {...roleRequests}>{({ items }) => items.length > 0 ? <p>Latest request: {items.at(-1)?.status}</p> : <p>Request TA access to help with practice challenges.</p>}</Result>
        {!profile.data.roles.includes('ta') && <button className="text-action" onClick={() => void requestRole()}>Request TA access</button>}
        {message && <p role="status">{message}</p>}
      </section>}
      <PracticeAchievements actor={actor} />
    </>
  )
}

function AttemptDetail({ actor, id }: { actor: Actor; id: string }) {
  const result = useRequest<Receipt>(actor, '/attempts/' + encodeURIComponent(id))
  return <Result {...result}>{receipt => <>
    <h1>Attempt result</h1>
    <p className="challenge-meta">Local practice · Publication {receipt.publication_id}</p>
    <h2>{receipt.status === 'scored' ? 'Score ' + receipt.score + '%' : 'Evaluation could not finish'}</h2>
    {receipt.total_cases !== undefined && <p>Scored {receipt.scored_cases} of {receipt.total_cases} grading cases.</p>}
    <p><a href={'/challenges/' + receipt.challenge_id}>View the current challenge</a></p>
    <StudentFeedback actor={actor} id={id} />
    <PracticeResources actor={actor} path={'/attempts/' + encodeURIComponent(id) + '/resources'} upload />
  </>}</Result>
}

type EditableCase = { input: string; expected: string; public: boolean }
function toEditable(entry: Case): EditableCase {
  return { input: entry.input.join(', '), expected: entry.expected.join(', '), public: entry.public }
}

function Teaching({ actor }: { actor: Actor }) {
  const [refresh, setRefresh] = useState(0)
  const result = useRequest<{ items: Draft[] }>(actor, '/staff/challenges', refresh)
  const [selected, setSelected] = useState<Draft>()
  return (
    <>
      <h1>Teaching</h1>
      <p className="challenge-note">Save a draft, preview its public examples and publish a revision when it is ready.</p>
      <div className="challenge-columns">
        <section className="challenge-card"><h2>Drafts</h2>
          <button className="text-action" onClick={() => setSelected(undefined)}>New draft</button>
          <Result {...result}>{({ items }) => items.length ? <ul>{items.map(draft => (
            <li key={draft.id}><button className="text-action" onClick={() => setSelected(draft)}>{draft.title}</button></li>
          ))}</ul> : <p>No drafts yet.</p>}</Result>
        </section>
        <DraftEditor key={selected?.id ?? 'new'} actor={actor} draft={selected} onChange={updated => {
          setSelected(updated)
          setRefresh(value => value + 1)
        }} />
      </div>
      <TeachingFeedback actor={actor} />
    </>
  )
}

function DraftEditor({ actor, draft, onChange }: { actor: Actor; draft?: Draft; onChange: (draft: Draft) => void }) {
  const [title, setTitle] = useState(draft?.title ?? '')
  const [description, setDescription] = useState(draft?.description ?? '')
  const [cases, setCases] = useState<EditableCase[]>(draft?.cases.map(toEditable) ?? [{ input: '', expected: '', public: true }])
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [dirty, setDirty] = useState(!draft)
  const [preview, setPreview] = useState(false)
  const [publicationId, setPublicationId] = useState<number>()

  async function save(event: FormEvent) {
    event.preventDefault()
    setError('')
    setFeedback('')
    setBusy(true)
    try {
      const validCases = cases.map(entry => ({ input: parseIntegers(entry.input), expected: parseIntegers(entry.expected), public: entry.public }))
      if (!validCases.some(entry => entry.public)) throw new Error('Add at least one public example.')
      const updated = await request<Draft>(actor, '/staff/challenges' + (draft ? '/' + draft.id : ''), draft ? 'PUT' : 'POST', {
        title, description, template: 'merge-sort', cases: validCases, revision: draft?.revision,
      })
      onChange(updated)
      setDirty(false)
      setFeedback('Draft saved.')
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not save.') }
    finally { setBusy(false) }
  }

  async function publish() {
    if (!draft || !window.confirm('Publish this revision for students?')) return
    setError('')
    setFeedback('')
    setBusy(true)
    try {
      const result = await request<{ version: number; publication_id: number }>(actor, '/staff/challenges/' + draft.id + '/publish', 'POST', { revision: draft.revision })
      setPublicationId(result.publication_id)
      const updated = await request<Draft>(actor, '/staff/challenges/' + draft.id)
      onChange(updated)
      setFeedback('Published revision ' + result.version + '.')
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not publish.') }
    finally { setBusy(false) }
  }

  return (
    <div>
    <form className="challenge-card challenge-form" onSubmit={event => void save(event)} onChange={() => setDirty(true)}>
      <h2>{draft ? 'Edit draft' : 'New draft'}</h2>
      {draft?.published_version && <p>Published revision {draft.published_version}</p>}
      <label className="challenge-field">Title<input required value={title} onChange={event => setTitle(event.target.value)} /></label>
      <label className="challenge-field">Instructions<textarea required value={description} onChange={event => setDescription(event.target.value)} /></label>
      {cases.map((entry, index) => (
        <fieldset key={index}>
          <legend>Case {index + 1}</legend>
          <label className="challenge-field">Unsorted values<input required value={entry.input} onChange={event => setCases(cases.map((item, position) => position === index ? { ...item, input: event.target.value } : item))} /></label>
          <label className="challenge-field">Expected order<input required value={entry.expected} onChange={event => setCases(cases.map((item, position) => position === index ? { ...item, expected: event.target.value } : item))} /></label>
          <label><input type="checkbox" checked={entry.public} onChange={event => setCases(cases.map((item, position) => position === index ? { ...item, public: event.target.checked } : item))} /> Visible to students</label>
        </fieldset>
      ))}
      <div className="practice-actions">
        <button type="button" className="text-action" onClick={() => { setCases([...cases, { input: '', expected: '', public: false }]); setDirty(true) }}>Add case</button>
        <button type="submit" className="practice-action" disabled={busy}>Save draft</button>
        <button type="button" className="text-action" onClick={() => setPreview(!preview)}>{preview ? 'Close preview' : 'Preview'}</button>
        <button type="button" className="practice-action" disabled={!draft || dirty || busy} onClick={() => void publish()}>Publish</button>
      </div>
      {preview && <section aria-label="Student preview"><h3>{title || 'Untitled challenge'}</h3><p>{description}</p>{cases.filter(entry => entry.public).map((entry, index) => <p key={index}>{entry.input} → {entry.expected}</p>)}</section>}
      {error && <p className="challenge-error" role="alert">{error}</p>}
      {feedback && <p role="status">{feedback}</p>}
    </form>
    {publicationId !== undefined && <PracticeResources actor={actor} path={'/publications/' + publicationId + '/resources'} upload />}
    </div>
  )
}

type RoleRequest = { id: string; user_id?: string; status: string; reason?: string }
function Access({ actor }: { actor: Actor }) {
  const [refresh, setRefresh] = useState(0)
  const result = useRequest<{ items: RoleRequest[] }>(actor, '/role-requests', refresh)
  const [feedback, setFeedback] = useState('')
  const [busy, setBusy] = useState(false)
  const [user, setUser] = useState<Actor>('student')
  const [role, setRole] = useState<'ta' | 'professor'>('ta')
  async function changeRole(method: 'POST' | 'DELETE') {
    if (!window.confirm((method === 'POST' ? 'Grant ' : 'Remove ') + role + ' access for ' + user + '?')) return
    setBusy(true)
    try {
      await request(actor, '/users/' + user + '/roles/' + role, method)
      setFeedback(method === 'POST' ? 'Teaching access granted.' : 'Teaching access removed.')
    } catch (failure) { setFeedback(failure instanceof Error ? failure.message : 'Could not change access.') }
    finally { setBusy(false) }
  }
  async function decide(id: string, decision: string) {
    if (!window.confirm('Confirm this role decision?')) return
    setBusy(true)
    try {
      await request(actor, '/role-requests/' + id + '/' + decision, 'POST')
      setRefresh(value => value + 1)
      setFeedback('Request updated.')
    } catch (failure) { setFeedback(failure instanceof Error ? failure.message : 'Could not update request.') }
    finally { setBusy(false) }
  }
  return (
    <>
      <h1>Access</h1>
      <section className="challenge-card"><h2>TA requests</h2>
        <Result {...result}>{({ items }) => items.length ? <ul>{items.map(entry => (
          <li key={entry.id}><strong>{entry.user_id ?? entry.id}</strong><p>{entry.reason} · {entry.status}</p>
            {entry.status === 'pending' && <div className="practice-actions">
              <button className="practice-action" disabled={busy} onClick={() => void decide(entry.id, 'approve')}>Approve</button>
              <button className="text-action" disabled={busy} onClick={() => void decide(entry.id, 'decline')}>Decline</button>
            </div>}
          </li>
        ))}</ul> : <p>No role requests.</p>}</Result>
      </section>
      <section className="challenge-card practice-extra">
        <h2>Teaching roles</h2>
        <div className="practice-actions">
          <label className="challenge-field">Fixture user
            <select value={user} onChange={event => {
              const next = fixtureActors.find(value => value === event.target.value)
              if (next) setUser(next)
            }}>{fixtureActors.map(value => <option key={value}>{value}</option>)}</select>
          </label>
          <label className="challenge-field">Role
            <select value={role} onChange={event => setRole(event.target.value === 'professor' ? 'professor' : 'ta')}>
              <option value="ta">TA</option><option value="professor">Professor</option>
            </select>
          </label>
          <button className="practice-action" disabled={busy} onClick={() => void changeRole('POST')}>Grant role</button>
          <button className="text-action" disabled={busy} onClick={() => void changeRole('DELETE')}>Remove role</button>
        </div>
        {feedback && <p role="status">{feedback}</p>}
      </section>
    </>
  )
}
