import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { ArrowRight } from 'lucide-react'
import { fixtureActors, parseIntegers, request, RequestError, type Actor, type AuthMethods, type FixtureActor, type Case, type Challenge, type Draft, type Profile, type Receipt } from './challenge-api'
import { ChallengeRankings, PracticeAchievements, PracticeResources, TeachingFeedback, StudentFeedback } from './PracticeExtras'
import { readStrategy, runPublicExample, starterCode } from './challenge-program'
import './challenges.css'

function useRequest<T>(actor: Actor, path: string, refresh = 0) {
  const [data, setData] = useState<T>()
  const [error, setError] = useState('')
  const [status, setStatus] = useState<number>()
  useEffect(() => {
    let current = true
    setData(undefined)
    setError('')
    setStatus(undefined)
    request<T>(actor, path).then(value => {
      if (current) setData(value)
    }, failure => {
      if (current) {
        setError(failure.message)
        setStatus(failure instanceof RequestError ? failure.status : undefined)
      }
    })
    return () => { current = false }
  }, [actor, path, refresh])
  return { data, error, status }
}

function Result<T>({ data, error, children }: { data: T | undefined; error: string; children: (data: T) => ReactNode }) {
  if (error) return <p className="challenge-error" role="alert">{error}</p>
  if (data === undefined) return <p role="status">Loading…</p>
  return children(data)
}

export function ChallengeWorkspace({ path }: { path: string }) {
  const [selectedFixture, setActor] = useState<FixtureActor>(() => {
    const saved = sessionStorage.getItem('studio.practice-actor')
    return fixtureActors.find(option => option === saved) ?? 'student'
  })
  const methods = useRequest<AuthMethods>(null, '/auth/methods')
  const actor = methods.data?.fixtures ? selectedFixture : null
  const profile = useRequest<Profile>(actor, '/me')
  const canTeach = profile.data?.roles.some(role => ['ta', 'professor', 'admin'].includes(role))
  const isAdmin = profile.data?.roles.includes('admin')
  const signInHref = '/sign-in?' + new URLSearchParams({ next: path })
  const challengeId = path.match(/^\/challenges\/([^/]+)$/)?.[1]
  const attemptId = path.match(/^\/practice\/history\/([^/]+)$/)?.[1]

  return (
    <div className="shell challenge-workspace">
      <div className="practice-bar">
        <nav aria-label="Practice workspace">
          <a href="/challenges">Challenges</a>
          {profile.data && <a href="/practice/history">Attempt history</a>}
          {canTeach && <a href="/practice/teaching">Teaching</a>}
          {isAdmin && <a href="/practice/access">Access</a>}
        </nav>
        {methods.data?.fixtures && (!profile.data || profile.data.fixture) && <label>Local test role
          <select value={selectedFixture} onChange={event => {
            const selected = fixtureActors.find(option => option === event.target.value)
            if (selected) {
              sessionStorage.setItem('studio.practice-actor', selected)
              setActor(selected)
            }
          }}>
            {fixtureActors.map(option => <option key={option}>{option}</option>)}
          </select>
        </label>}
      </div>
      {profile.error && profile.status !== 401 && <p role="status" className="challenge-note">The practice service is unavailable.</p>}
      {path === '/challenges' && <ChallengeList key={actor} actor={actor} />}
      {challengeId && <ChallengeDetail key={(profile.data?.id ?? actor ?? 'visitor') + challengeId} actor={actor} id={challengeId} profile={profile.data} signInHref={signInHref} />}
      {path === '/practice/history' && (profile.data ? <History key={profile.data.id} actor={actor} /> : profile.status === 401 && <a href={signInHref}>Sign in to view your attempts</a>)}
      {attemptId && (profile.data ? <AttemptDetail key={profile.data.id + attemptId} actor={actor} id={attemptId} /> : profile.status === 401 && <a href={signInHref}>Sign in to view this attempt</a>)}
      {path === '/practice/teaching' && (canTeach ? <Teaching key={actor} actor={actor} /> : <p>Teaching access is required.</p>)}
      {path === '/practice/access' && (isAdmin ? <Access key={actor} actor={actor} fixture={!!profile.data?.fixture} /> : <p>Administrator access is required.</p>)}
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

function ChallengeDetail({ actor, id, profile, signInHref }: { actor: Actor; id: string; profile?: Profile; signInHref: string }) {
  const [refresh, setRefresh] = useState(0)
  const result = useRequest<Challenge>(actor, '/challenges/' + encodeURIComponent(id), refresh)
  const storage = 'studio.answer.' + (profile?.id ?? actor ?? 'visitor') + '.' + id
  const [answer, setAnswer] = useState(() => localStorage.getItem(storage) ?? '')
  const [format, setFormat] = useState<'strategy' | 'examples'>('strategy')
  const [code, setCode] = useState(() => localStorage.getItem(storage + '.code') ?? starterCode)
  const [examples, setExamples] = useState<ReturnType<typeof runPublicExample>[]>()
  const codeLines = useRef<HTMLPreElement>(null)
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
      const response = format === 'strategy' ? { strategy: readStrategy(code) } : {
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

  function runExamples(challenge: Challenge) {
    setError('')
    setExamples(undefined)
    try {
      const strategy = readStrategy(code)
      setExamples((challenge.cases ?? []).map(entry => runPublicExample(entry.input, entry.expected, strategy)))
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Check the comparison.')
    }
  }

  return (
    <Result {...result}>{challenge => (
      <>
        <header className="problem-heading">
          <a className="text-action" href="/challenges">All challenges</a>
          <p className="challenge-meta">Merge sort · Local practice · Revision {challenge.version}</p>
          <h1>{challenge.title}</h1>
        </header>
        <div className="problem-workspace">
          <section className="problem-panel" aria-labelledby="problem-description">
            <h2 id="problem-description">Problem</h2>
            <div className="problem-panel-body">
              <p className="problem-description">{challenge.description}</p>
              <p>Complete the comparison used during a merge. Given the front value from each sorted half, return true to take the left value and false to take the right. The finished array should be in ascending order and keep the original order of equal values.</p>
              <h3>Examples</h3>
              {challenge.cases?.map((entry, index) => (
                <section className="problem-example" key={index} aria-label={'Example ' + (index + 1)}>
                  <h4>Example {index + 1}</h4>
                  <dl><div><dt>Input</dt><dd><code>[{entry.input.join(', ')}]</code></dd></div>
                    <div><dt>Output</dt><dd><code>[{entry.expected.join(', ')}]</code></dd></div></dl>
                  {new Set(entry.input).size < entry.input.length && <p>Equal values appear in the same order they appeared in the input.</p>}
                </section>
              ))}
              <h3>Editor contract</h3>
              <ul><li>Each test array has up to 100 integers. <code>left</code> and <code>right</code> are the values being compared.</li>
                <li>Return a single comparison of the form <code>left OP right</code>.</li>
                <li>The checker supplies the split and merge and tests the comparison on whole arrays.</li></ul>
              <a className="text-action" href="/lessons/merge-sort#lesson-guide">Review Merge Sort <ArrowRight size={16} aria-hidden="true" /></a>
            </div>
          </section>

          <form className="problem-editor" onSubmit={event => void submit(event, challenge)}>
            <div className="problem-editor-header">
              <h2>Your solution</h2>
              <label>Answer format
                <select value={format} onChange={event => {
                  setFormat(event.target.value === 'examples' ? 'examples' : 'strategy')
                  setError('')
                }}>
                  <option value="strategy">Merge comparison</option>
                  <option value="examples">Public examples</option>
                </select>
              </label>
            </div>
            {format === 'strategy' ? <>
              <div className="problem-code-label"><label htmlFor="merge-code">JavaScript comparison</label>
                <button type="button" className="text-action" onClick={() => {
                  setCode(starterCode); setError(''); setExamples(undefined)
                  localStorage.setItem(storage + '.code', starterCode)
                }}>Reset code</button>
              </div>
              <div className="problem-code">
                <pre ref={codeLines} aria-hidden="true">{code.split('\n').map((_, index) => index + 1).join('\n')}</pre>
                <textarea id="merge-code" value={code} maxLength={2000} spellCheck={false} autoCapitalize="off" autoComplete="off" wrap="off"
                  aria-describedby="code-help" onScroll={event => { if (codeLines.current) codeLines.current.scrollTop = event.currentTarget.scrollTop }}
                  onChange={event => {
                    setCode(event.target.value)
                    setError('')
                    setExamples(undefined)
                    localStorage.setItem(storage + '.code', event.target.value)
                  }} />
              </div>
              <p className="problem-editor-note" id="code-help">Edit the return expression. Run public examples here, then submit to check hidden cases. Drafts are saved in this browser.</p>
            </> : <div className="problem-manual">
              <label className="challenge-field">Sorted values
                <textarea required value={answer} onChange={event => {
                  setAnswer(event.target.value)
                  localStorage.setItem(storage, event.target.value)
                }} aria-describedby="answer-help" />
              </label>
              <p id="answer-help">Use one line per public case and separate values with commas.</p>
            </div>}
            <div className="problem-actions">
              {format === 'strategy' && <button type="button" className="problem-run" disabled={busy} onClick={() => runExamples(challenge)}>Run examples</button>}
              {profile?.roles.includes('student') ?
                <button className="practice-action" disabled={busy}>{busy ? 'Submitting…' : 'Submit answer'}</button> :
                !profile ? <a className="text-action" href={signInHref}>Sign in to submit</a> :
                <p className="challenge-note">A student role is required to submit answers.</p>}
            </div>
            <div className="problem-output" aria-label="Test results">
              <h3>Test results</h3>
              {error && <p className="challenge-error" role="alert">{error}</p>}
              {stale && <button type="button" className="text-action" onClick={() => { setRefresh(refresh + 1); setStale(false); setError('') }}>Load the current revision</button>}
              {format === 'strategy' && examples && <ol aria-live="polite">{examples.map((example, index) => (
                <li key={index}><strong>Example {index + 1} · {example.matches && example.stable ? 'Passed' : 'Needs work'}</strong>
                  <p>Returned <code>[{example.values.join(', ')}]</code>{!example.stable ? ' · Equal values changed order.' : ''}</p></li>
              ))}</ol>}
              {receipt && <div role="status"><strong>{receipt.status === 'scored' ? 'Local practice score: ' + receipt.score + '%' : 'Evaluation could not finish.'}</strong><p>Attempt {receipt.submission_id}</p><a href={'/practice/history/' + receipt.submission_id}>Open saved result</a></div>}
              {!receipt && !examples && !error && <p>Run the examples or submit an answer to see results here.</p>}
            </div>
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

type RoleRequest = { id: string; user_id?: string; user_name?: string; status: string; reason?: string }
function Access({ actor, fixture }: { actor: Actor; fixture: boolean }) {
  const [refresh, setRefresh] = useState(0)
  const result = useRequest<{ items: RoleRequest[] }>(actor, '/role-requests', refresh)
  const [feedback, setFeedback] = useState('')
  const [busy, setBusy] = useState(false)
  const [user, setUser] = useState(fixture ? 'student' : '')
  const [query, setQuery] = useState('')
  const accounts = useRequest<{ items: { id: string; name: string; email: string }[] }>(actor, '/admin/accounts?' + new URLSearchParams({ q: query }))
  const accountOptions = fixture ? fixtureActors.map(id => ({ id, name: id, email: '' })) : accounts.data?.items ?? []
  const [role, setRole] = useState<'ta' | 'professor'>('ta')
  async function changeRole(method: 'POST' | 'DELETE') {
    if (!user || !window.confirm((method === 'POST' ? 'Grant ' : 'Remove ') + role + ' access for ' + user + '?')) return
    setBusy(true)
    try {
      await request(actor, '/users/' + encodeURIComponent(user) + '/roles/' + role, method)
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
          <li key={entry.id}><strong>{entry.user_name ?? entry.user_id ?? entry.id}</strong><p>{entry.reason} · {entry.status}</p>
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
          {!fixture && <label className="challenge-field">Find registered users
            <input type="search" value={query} onChange={event => { setQuery(event.target.value); setUser('') }} />
          </label>}
          <label className="challenge-field">{fixture ? 'Fixture user' : 'Registered user'}
            <select value={user} onChange={event => setUser(event.target.value)}>
              {!fixture && <option value="">Choose an account</option>}
              {accountOptions.map(account => <option key={account.id} value={account.id}>{account.name}{account.email ? ' (' + account.email + ')' : ''}</option>)}
            </select>
          </label>
          <label className="challenge-field">Role
            <select value={role} onChange={event => setRole(event.target.value === 'professor' ? 'professor' : 'ta')}>
              <option value="ta">TA</option><option value="professor">Professor</option>
            </select>
          </label>
          <button className="practice-action" disabled={busy || !user} onClick={() => void changeRole('POST')}>Grant role</button>
          <button className="text-action" disabled={busy || !user} onClick={() => void changeRole('DELETE')}>Remove role</button>
        </div>
        {feedback && <p role="status">{feedback}</p>}
      </section>
    </>
  )
}
