import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { ArrowRight } from 'lucide-react'
import { canTeach, fixtureActors, parseIntegers, request, RequestError, type Actor, type FixtureActor, type Case, type Challenge, type Draft, type Profile, type Receipt } from './challenge-api'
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

export function ChallengeWorkspace({ path, actor, profile, onFixtureChange }: {
  path: string; actor: Actor; profile: Profile; onFixtureChange: (actor: FixtureActor) => void
}) {
  const pythonJudge = useRequest<{ available: boolean }>(null, '/python/status')
  const teaching = canTeach(profile)
  const isAdmin = profile.roles.includes('admin')
  const challengeId = path.match(/^\/challenges\/([^/]+)$/)?.[1]
  const attemptId = path.match(/^\/practice\/history\/([^/]+)$/)?.[1]

  return (
    <div className="shell challenge-workspace">
      <div className="practice-bar">
        <nav aria-label="Practice workspace">
          <a href="/challenges">Challenges</a>
          {pythonJudge.data?.available && <a href="/challenges/python">Python challenges</a>}
          {teaching && pythonJudge.data?.available && <a href="/practice/teaching/python">Python authoring</a>}
          <a href="/practice/history">Attempt history</a>
          {teaching && <a href="/practice/teaching">Teaching</a>}
          {isAdmin && <a href="/practice/access">TA/TF requests</a>}
        </nav>
        {profile.fixture && actor && <label>Local test role
          <select value={actor} onChange={event => {
            const selected = fixtureActors.find(option => option === event.target.value)
            if (selected) onFixtureChange(selected)
          }}>
            {fixtureActors.map(option => <option key={option}>{option}</option>)}
          </select>
        </label>}
      </div>
      {path === '/challenges' && <ChallengeList key={actor} actor={actor} />}
      {challengeId && <ChallengeDetail key={profile.id + challengeId} actor={actor} id={challengeId} profile={profile} />}
      {path === '/practice/history' && <History key={profile.id} actor={actor} />}
      {attemptId && <AttemptDetail key={profile.id + attemptId} actor={actor} id={attemptId} />}
      {path.startsWith('/practice/teaching') && (teaching ? <Teaching key={path} actor={actor} path={path} /> : <p>Teaching access is required.</p>)}
      {path === '/practice/access' && (isAdmin ? <Access key={actor} actor={actor} fixture={profile.fixture} /> : <p>Administrator access is required.</p>)}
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
              <span className="challenge-meta">Merge sort · {challenge.sample ? 'Sample challenge' : 'Revision ' + challenge.version}</span>
              <h2>{challenge.title}</h2><p>{challenge.description}</p>
              <a className="text-action" href={'/challenges/' + challenge.id}>Open challenge <ArrowRight size={16} aria-hidden="true" /></a>
            </li>)}
          </ul>
        )
      }}</Result>
    </>
  )
}

function ChallengeDetail({ actor, id, profile }: { actor: Actor; id: string; profile: Profile }) {
  const [refresh, setRefresh] = useState(0)
  const result = useRequest<Challenge>(actor, '/challenges/' + encodeURIComponent(id), refresh)
  const storage = 'studio.answer.' + profile.id + '.' + id
  const [answer, setAnswer] = useState(() => localStorage.getItem(storage) ?? '')
  const [tie, setTie] = useState<'left' | 'right'>()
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
      if (challenge.sample && !tie) return
      const response = challenge.sample ? { strategy: { order: 'ascending', tie } } :
        format === 'strategy' ? { strategy: readStrategy(code) } : {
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
          <p className="challenge-meta">Merge sort · {challenge.sample ? 'Sample challenge' : 'Revision ' + challenge.version}</p>
          <h1>{challenge.title}</h1>
        </header>
        {challenge.sample ? (
          <div className="sample-merge">
            <section className="challenge-card" aria-labelledby="sample-merge-example">
              <h2 id="sample-merge-example">How a merge works</h2>
              <p>Merge sort joins two already sorted lists. Compare the first unused number in each list and move the smaller number to the output.</p>
              <p>For example, with <code>[3, 8]</code> on the left and <code>[5, 9]</code> on the right, compare <strong>3</strong> and <strong>5</strong>. Move <strong>3</strong> first. The next comparison is <strong>8</strong> against <strong>5</strong>.</p>
            </section>
            <form className="challenge-card" onSubmit={event => void submit(event, challenge)}>
              <fieldset className="sample-merge-question" disabled={busy}>
                <legend>Which 2 should go first?</legend>
                <dl className="sample-merge-lists">
                  <div><dt>Left list</dt><dd><code>[<strong>2</strong>, 4]</code></dd></div>
                  <div><dt>Right list</dt><dd><code>[<strong>2</strong>, 7]</code></dd></div>
                </dl>
                <p>Both lists start with 2. In the original array, the left 2 appeared before the right 2. Your merge should keep equal values in their original order.</p>
                {(['left', 'right'] as const).map(side => (
                  <label className="sample-merge-option" key={side}>
                    <input type="radio" name="merge-tie" required checked={tie === side} onChange={() => {
                      setTie(side)
                      setReceipt(undefined)
                      setError('')
                    }} /> Take the 2 from the {side} list
                  </label>
                ))}
              </fieldset>
              <div className="sample-merge-actions">
                <button className="practice-action" disabled={busy}>{busy ? 'Submitting…' : 'Submit answer'}</button>
                {error && <p className="challenge-error" role="alert">{error}</p>}
                {stale && <button type="button" className="text-action" onClick={() => { setRefresh(refresh + 1); setStale(false) }}>Load the current revision</button>}
                {receipt && <div role="status">
                  <p>{receipt.score === 100
                    ? 'Correct. Taking the left 2 first keeps the two equal values in their original order.'
                    : 'Try again. Taking the right 2 first would reverse the order of the two equal values.'}</p>
                  <a href={'/practice/history/' + receipt.submission_id}>View saved result</a>
                </div>}
              </div>
            </form>
            <a className="text-action" href="/lessons/merge-sort#lesson-guide">Review the merge sort lesson <ArrowRight size={16} aria-hidden="true" /></a>
          </div>
        ) : <div className="problem-workspace">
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
              {profile.roles.includes('student') ?
                <button className="practice-action" disabled={busy}>{busy ? 'Submitting…' : 'Submit answer'}</button> :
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
              {receipt && <div role="status"><strong>{receipt.status === 'scored' ? (profile?.fixture ? 'Local practice score: ' : 'Score: ') + receipt.score + '%' : 'Evaluation could not finish.'}</strong><p>Attempt {receipt.submission_id}</p><a href={'/practice/history/' + receipt.submission_id}>Open saved result</a></div>}
              {!receipt && !examples && !error && <p>Run the examples or submit an answer to see results here.</p>}
            </div>
          </form>
        </div>}
        <PracticeResources actor={actor} path={'/publications/' + challenge.publication_id + '/resources'} />
        <ChallengeRankings actor={actor} id={challenge.id} />
      </>
    )}</Result>
  )
}

function History({ actor }: { actor: Actor }) {
  const result = useRequest<{ items: Receipt[] }>(actor, '/attempts')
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
      <a href="/profile">View my profile and request teaching access</a>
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

function Teaching({ actor, path }: { actor: Actor; path: string }) {
  const [refresh, setRefresh] = useState(0)
  const result = useRequest<{ items: Draft[] }>(actor, '/staff/challenges', refresh)
  const editId = path.match(/^\/practice\/teaching\/challenges\/([^/]+)\/edit$/)?.[1]
  const reviewId = path.match(/^\/practice\/teaching\/challenges\/([^/]+)\/review$/)?.[1]
  const isNew = path === '/practice/teaching/new'
  const selectedId = editId ?? reviewId
  return (
    <>
      <nav className="authoring-crumb" aria-label="Teaching navigation"><a href="/practice/teaching">Teaching</a>{selectedId && <><span aria-hidden="true">/</span><span>{reviewId ? 'Publication review' : 'Edit challenge'}</span></>}</nav>
      {!selectedId && !isNew && <TeachingDashboard {...result} />}
      {isNew && <DraftEditor actor={actor} onSaved={() => setRefresh(value => value + 1)} />}
      {editId && <DraftRoute key={editId} actor={actor} id={editId} mode="edit" onSaved={() => setRefresh(value => value + 1)} />}
      {reviewId && <DraftRoute key={reviewId} actor={actor} id={reviewId} mode="review" onSaved={() => setRefresh(value => value + 1)} />}
      {!selectedId && !isNew && <TeachingFeedback actor={actor} />}
    </>
  )
}

function TeachingDashboard({ data, error }: { data: { items: Draft[] } | undefined; error: string }) {
  return <>
    <header className="authoring-heading"><div><p className="challenge-meta">STAFF WORKSPACE</p><h1>Teaching</h1><p className="challenge-note">Create a challenge, check its examples, then publish a version for students.</p></div><a className="practice-action" href="/practice/teaching/new">New challenge</a></header>
    <Result data={data} error={error}>{({ items }) => {
      const drafts = items.filter(item => item.published_version === null)
      const published = items.filter(item => item.published_version !== null)
      return <div className="authoring-lists">
        <section className="challenge-card"><h2>Drafts</h2><p className="challenge-note">Continue editing or review a draft before publishing.</p>
          {drafts.length ? <ul className="authoring-list">{drafts.map(item => <li key={item.id}><div><strong>{item.title || 'Untitled challenge'}</strong><span>Merge Sort · Draft</span></div><a className="text-action" href={`/practice/teaching/challenges/${item.id}/edit`}>Continue editing <ArrowRight size={16} aria-hidden="true" /></a></li>)}</ul> : <p>No drafts yet. Start with a title and a worked example.</p>}
        </section>
        <section className="challenge-card"><h2>Published challenges</h2><p className="challenge-note">Published versions stay fixed. Editing creates a new draft for the next revision.</p>
          {published.length ? <ul className="authoring-list">{published.map(item => <li key={item.id}><div><strong>{item.title}</strong><span>Merge Sort · Current revision {item.published_version}</span></div><a className="text-action" href={`/practice/teaching/challenges/${item.id}/edit`}>Edit next revision <ArrowRight size={16} aria-hidden="true" /></a></li>)}</ul> : <p>No challenges have been published.</p>}
        </section>
      </div>
    }}</Result>
  </>
}

function DraftRoute({ actor, id, mode, onSaved }: { actor: Actor; id: string; mode: 'edit' | 'review'; onSaved: () => void }) {
  const result = useRequest<Draft>(actor, '/staff/challenges/' + encodeURIComponent(id))
  return <Result {...result}>{draft => mode === 'review'
    ? <PublicationReview actor={actor} draft={draft} onSaved={onSaved} />
    : <DraftEditor actor={actor} draft={draft} onSaved={onSaved} />}</Result>
}

function DraftEditor({ actor, draft, onSaved }: { actor: Actor; draft?: Draft; onSaved: () => void }) {
  const [savedDraft, setSavedDraft] = useState(draft)
  const [title, setTitle] = useState(savedDraft?.title ?? '')
  const [description, setDescription] = useState(savedDraft?.description ?? '')
  const [cases, setCases] = useState<EditableCase[]>(savedDraft?.cases.map(toEditable) ?? [{ input: '', expected: '', public: true }])
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [dirty, setDirty] = useState(!draft)
  const [validation, setValidation] = useState<string[]>()
  const [preview, setPreview] = useState(false)

  async function save(event: FormEvent) {
    event.preventDefault()
    setError('')
    setFeedback('')
    setBusy(true)
    try {
      const validCases = cases.map(entry => ({ input: parseIntegers(entry.input), expected: parseIntegers(entry.expected), public: entry.public }))
      if (!title.trim()) throw new Error('Add a title.')
      if (!description.trim()) throw new Error('Add instructions for students.')
      if (validCases.length < 2) throw new Error('Add at least two cases: one public example and one hidden test.')
      if (!validCases.some(entry => entry.public)) throw new Error('Mark at least one example as visible to students.')
      if (!validCases.some(entry => !entry.public)) throw new Error('Keep at least one hidden test for checking submissions.')
      if (validCases.some(entry => JSON.stringify(entry.expected) !== JSON.stringify([...entry.input].sort((a, b) => a - b)))) throw new Error('Each expected order must contain the same values in ascending order as its input.')
      const updated = await request<Draft>(actor, '/staff/challenges' + (savedDraft ? '/' + savedDraft.id : ''), savedDraft ? 'PUT' : 'POST', {
        title, description, template: 'merge-sort', cases: validCases, revision: savedDraft?.revision,
      })
      if (!savedDraft) window.location.assign(`/practice/teaching/challenges/${updated.id}/edit`)
      setSavedDraft(updated)
      onSaved()
      setDirty(false)
      setValidation(undefined)
      setFeedback('Draft saved.')
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not save.') }
    finally { setBusy(false) }
  }

  function validate() {
    const issues: string[] = []
    if (!title.trim()) issues.push('Add a title.')
    if (!description.trim()) issues.push('Add instructions for students.')
    if (cases.length < 2) issues.push('Add at least two cases.')
    let parsed: Case[] = []
    try { parsed = cases.map(entry => ({ input: parseIntegers(entry.input), expected: parseIntegers(entry.expected), public: entry.public })) }
    catch (failure) { issues.push(failure instanceof Error ? failure.message : 'Check the case values.') }
    if (parsed.length === cases.length && !parsed.some(entry => entry.public)) issues.push('Mark at least one example visible to students.')
    if (parsed.length === cases.length && !parsed.some(entry => !entry.public)) issues.push('Add at least one hidden test.')
    if (parsed.some(entry => JSON.stringify(entry.expected) !== JSON.stringify([...entry.input].sort((a, b) => a - b))) && !issues.some(item => item.includes('values'))) issues.push('Expected output must be the input values sorted in ascending order.')
    setValidation(issues)
    setError('')
    setFeedback(issues.length ? 'Fix the items below before continuing.' : 'All checks passed. Save the draft, then review the student view before publishing.')
  }

  return (
    <>
      <header className="authoring-heading"><div><p className="challenge-meta">{savedDraft ? 'EDIT CHALLENGE' : 'NEW CHALLENGE'} · MERGE SORT</p><h1>{savedDraft ? 'Challenge draft' : 'Create a challenge'}</h1><p className="challenge-note">Write the prompt, add examples and hidden tests, then check the student view.</p></div></header>
      <ol className="authoring-steps" aria-label="Challenge creation steps"><li aria-current="step">1 <span>Write</span></li><li>2 <span>Check</span></li><li>3 <span>Publish</span></li></ol>
      <div className="challenge-columns authoring-editor-layout">
        <form className="challenge-card challenge-form" onSubmit={event => void save(event)} onChange={() => setDirty(true)}>
          <section className="authoring-section"><p className="challenge-meta">01 · THE PROBLEM</p><h2>What will students solve?</h2>
            <label className="challenge-field">Challenge title<input required maxLength={120} value={title} onChange={event => setTitle(event.target.value)} placeholder="For example, Sort a small array" /></label>
            <label className="challenge-field">Instructions<textarea required maxLength={4000} value={description} onChange={event => setDescription(event.target.value)} placeholder="Tell students what they need to do and what result to return." /></label>
          </section>
          <section className="authoring-section"><p className="challenge-meta">02 · CASES</p><h2>Give students something to try</h2><p>Every input needs its sorted output. Public examples are shown on the challenge. Hidden tests are used for checking and stay private.</p>
            {cases.map((entry, index) => (
              <fieldset className="authoring-case" key={index}><legend>{entry.public ? 'Public example' : 'Hidden test'} {index + 1}</legend>
                <label className="challenge-field">Input values<input required inputMode="numeric" value={entry.input} onChange={event => setCases(cases.map((item, position) => position === index ? { ...item, input: event.target.value } : item))} placeholder="4, 2, 7, 2" /></label>
                <label className="challenge-field">Expected sorted values<input required inputMode="numeric" value={entry.expected} onChange={event => setCases(cases.map((item, position) => position === index ? { ...item, expected: event.target.value } : item))} placeholder="2, 2, 4, 7" /></label>
                <div className="authoring-case-actions"><label><input type="checkbox" checked={entry.public} onChange={event => setCases(cases.map((item, position) => position === index ? { ...item, public: event.target.checked } : item))} /> Show this case to students</label>
                  {cases.length > 1 && <button type="button" className="text-action" onClick={() => setCases(cases.filter((_, position) => position !== index))}>Remove case</button>}</div>
              </fieldset>
            ))}
            <button type="button" className="text-action" onClick={() => setCases([...cases, { input: '', expected: '', public: false }])}>+ Add another case</button>
          </section>
          <div className="authoring-actions"><button type="button" className="problem-run" onClick={validate}>Validate draft</button><button type="submit" className="practice-action" disabled={busy}>{busy ? 'Saving…' : 'Save draft'}</button>{savedDraft && <a className={`text-action ${dirty ? 'is-disabled' : ''}`} aria-disabled={dirty} href={dirty ? undefined : `/practice/teaching/challenges/${savedDraft.id}/review`}>Review publication <ArrowRight size={16} aria-hidden="true" /></a>}<a className="text-action" href="/practice/teaching">Cancel</a></div>
          {validation && <div className={`authoring-validation ${validation.length ? 'has-issues' : 'is-valid'}`} role="status"><h3>{validation.length ? 'Needs attention' : 'Ready to review'}</h3>{validation.length ? <ul>{validation.map((item, index) => <li key={index}>{item}</li>)}</ul> : <p>Inputs and expected outputs match. Save the draft to open publication review.</p>}</div>}
          {error && <p className="challenge-error" role="alert">{error}</p>}{feedback && <p role="status">{feedback}</p>}
        </form>
        <aside className="challenge-card authoring-preview"><p className="challenge-meta">STUDENT VIEW</p><h2>Preview</h2><p>This is how the challenge prompt and public examples will read.</p>
          <button type="button" className="text-action" aria-expanded={preview} onClick={() => setPreview(!preview)}>{preview ? 'Hide preview' : 'Show preview'}</button>
          {preview && <section className="student-preview"><span>Merge Sort · Practice</span><h3>{title || 'Challenge title'}</h3><p>{description || 'Your instructions will appear here.'}</p><h4>Examples</h4>{cases.filter(entry => entry.public).map((entry, index) => <div className="preview-example" key={index}><strong>Example {index + 1}</strong><p>Input <code>[{entry.input || '…'}]</code></p><p>Output <code>[{entry.expected || '…'}]</code></p></div>)}{!cases.some(entry => entry.public) && <p>No public examples yet.</p>}</section>}
          <div className="authoring-template"><strong>Template</strong><p>Merge Sort</p><span>Other algorithm templates will appear here when their challenge checkers are available.</span></div>
        </aside>
      </div>
    </>
  )
}

function PublicationReview({ actor, draft, onSaved }: { actor: Actor; draft: Draft; onSaved: () => void }) {
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')
  const [busy, setBusy] = useState(false)
  const [publicationId, setPublicationId] = useState<number>()
  const issues = publicationIssues(draft)
  async function publish() {
    setBusy(true); setError(''); setFeedback('')
    try {
      const result = await request<{ version: number; publication_id: number }>(actor, `/staff/challenges/${draft.id}/publish`, 'POST', { revision: draft.revision })
      setPublicationId(result.publication_id)
      setFeedback(`Revision ${result.version} is now published. Students will see this version.`)
      onSaved()
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not publish this revision.') }
    finally { setBusy(false) }
  }
  return <>
    <header className="authoring-heading"><div><p className="challenge-meta">PUBLICATION REVIEW · MERGE SORT</p><h1>Review before publishing</h1><p className="challenge-note">Check what students will see and confirm the version change.</p></div></header>
    <ol className="authoring-steps" aria-label="Challenge creation steps"><li>1 <span>Write</span></li><li aria-current="step">2 <span>Check</span></li><li>3 <span>Publish</span></li></ol>
    <div className="challenge-columns authoring-review-layout"><section className="challenge-card"><p className="challenge-meta">STUDENT VIEW</p><h2>{draft.title}</h2><p className="problem-description">{draft.description}</p><h3>Public examples</h3>{draft.cases.filter(item => item.public).map((item, index) => <div className="preview-example" key={index}><strong>Example {index + 1}</strong><p>Input <code>[{item.input.join(', ')}]</code></p><p>Output <code>[{item.expected.join(', ')}]</code></p></div>)}
      <h3>Protected tests</h3><p>{draft.cases.filter(item => !item.public).length} hidden {draft.cases.filter(item => !item.public).length === 1 ? 'test' : 'tests'} will be used to check answers. Students will not see their inputs or expected outputs.</p>
      </section><aside className="challenge-card"><p className="challenge-meta">VERSION CHANGE</p><h2>{draft.published_version ? `Revision ${draft.published_version} → ${draft.published_version + 1}` : 'First publication'}</h2><p>Publishing saves an immutable version. Existing student attempts stay attached to the version they answered.</p>
        {issues.length ? <div className="authoring-validation has-issues"><h3>Resolve before publishing</h3><ul>{issues.map(item => <li key={item}>{item}</li>)}</ul></div> : <p className="authoring-validation is-valid">Draft checks passed.</p>}
        {error && <p className="challenge-error" role="alert">{error}</p>}{feedback && <p role="status">{feedback}</p>}
        {!feedback && <div className="authoring-actions"><a className="problem-run" href={`/practice/teaching/challenges/${draft.id}/edit`}>Back to edit</a><button className="practice-action" disabled={busy || issues.length > 0} onClick={() => void publish()}>{busy ? 'Publishing…' : 'Publish revision'}</button></div>}
      </aside></div>
    {publicationId !== undefined && <PracticeResources actor={actor} path={'/publications/' + publicationId + '/resources'} upload />}
    <p><a className="text-action" href="/practice/teaching">Back to teaching dashboard</a></p>
  </>
}

function publicationIssues(draft: Draft): string[] {
  const issues: string[] = []
  if (!draft.title.trim()) issues.push('Add a challenge title.')
  if (!draft.description.trim()) issues.push('Add student instructions.')
  if (!draft.cases.some(item => item.public)) issues.push('Add at least one public example.')
  if (!draft.cases.some(item => !item.public)) issues.push('Add at least one hidden test.')
  if (draft.cases.some(item => JSON.stringify(item.expected) !== JSON.stringify([...item.input].sort((a, b) => a - b)))) issues.push('Expected outputs must be the input values in ascending order.')
  return issues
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
      <section className="challenge-card"><h2>TA/TF requests</h2>
        <Result {...result}>{({ items }) => items.length ? <ul>{items.map(entry => (
          <li key={entry.id}><strong>{entry.user_name ?? entry.user_id ?? entry.id}</strong><p>{entry.reason ?? "No reason recorded"} · {entry.status}</p>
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
              <option value="ta">TA/TF</option><option value="professor">Professor</option>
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
