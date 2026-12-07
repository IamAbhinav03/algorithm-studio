import { useEffect, useRef, useState, type FormEvent } from 'react'
import { request, type Actor, type Profile } from './challenge-api'

type Case = { stdin: string; expected: string; public: boolean }
type Entry = { id: string; title: string; revision: number; published_revision: number | null }
type Draft = Entry & { statement: string; draft_code: string; cases: Case[] }
type Challenge = Omit<Draft, 'cases'> & { examples: Case[]; sample: boolean }
type RunMode = 'examples' | 'submit'
type Submission = { id: string; revision: number; status: string; score: number | null; mode: RunMode;
  example_results: { status: string; output: string }[] | null }

const publicRoot = '/challenges/python'
const staffRoot = '/practice/teaching/python'
const labels: Record<string, string> = {
  queued: 'Queued', running: 'Running tests', accepted: 'Accepted', wrong_answer: 'Wrong answer',
  time_limit: 'Time limit exceeded', memory_limit: 'Memory limit exceeded', runtime_error: 'Runtime error',
  input_ended: 'Input ended early (EOFError)', output_limit: 'Output limit exceeded', judge_error: 'The judge could not run this submission',
}

function useResource<T>(actor: Actor, url: string | null) {
  const [result, setResult] = useState<{ data?: T; error?: string }>({})
  useEffect(() => {
    if (!url) return
    let active = true
    request<T>(actor, url).then(data => { if (active) setResult({ data }) },
      error => { if (active) setResult({ error: error.message }) })
    return () => { active = false }
  }, [actor, url])
  return result
}

export function PythonChallenges({ path, actor, account }: { path: string; actor: Actor; account?: Profile }) {
  const staff = path.startsWith(staffRoot)
  const suffix = path === '/challenges' ? '' : path.slice((staff ? staffRoot : publicRoot).length + 1)
  const allowed = account?.roles.some(role => ['ta', 'professor', 'admin'].includes(role))
  const availability = useResource<{ available: boolean }>(null, '/python/status')
  if (availability.error) return <section className="shell challenge-workspace"><h1>Python challenges</h1><p>{availability.error}</p><a href="/lessons">Back to lessons</a></section>
  if (!availability.data) return <p className="shell" role="status">Loading Python challenges…</p>
  return <section className="shell challenge-workspace">
    <nav className="authoring-crumb" aria-label="Python challenge navigation">
      <a href={staff ? staffRoot : '/challenges'}>{staff ? 'Manage challenges' : 'Challenges'}</a>
      {staff && <a href="/challenges">Student view</a>}
      <a href="/practice/history">Comparison exercise history</a>
    </nav>
    {staff ? allowed ? suffix ? <Author actor={actor} id={suffix === 'new' ? undefined : suffix} /> : <Directory actor={actor} staff />
      : <><h1>Python authoring</h1><p>Teaching access is required.</p></>
      : suffix ? <Solve actor={actor} id={suffix} account={account} available={availability.data.available} /> : <Directory actor={actor} />}
  </section>
}

function Directory({ actor, staff = false }: { actor: Actor; staff?: boolean }) {
  const { data, error } = useResource<{ items: Entry[] }>(actor, staff ? '/staff/python' : '/python/challenges')
  return <>
    <header className="authoring-heading"><div><h1>Python challenges</h1><p>Read the problem, check an example, and submit a Python 3.12 program.</p></div>
      {staff && <a className="practice-action" href={staffRoot + '/new'}>New Python challenge</a>}
    </header>
    {error ? <p role="alert">{error}</p> : !data ? <p role="status">Loading…</p> : data.items.length
      ? <ul className="challenge-stack">{data.items.map(item => <li className="challenge-card" key={item.id}>
        <a href={(staff ? staffRoot : publicRoot) + '/' + item.id}>{item.title}</a>
        {staff && <p>{item.published_revision ? 'Published revision ' + item.published_revision : 'Draft'}</p>}
      </li>)}</ul> : <p>{staff ? 'Create your first Python challenge.' : 'No Python challenges have been published.'}</p>}
  </>
}

function Author({ actor, id }: { actor: Actor; id?: string }) {
  const { data, error } = useResource<Draft>(actor, id ? '/staff/python/' + encodeURIComponent(id) : null)
  if (id && !data) return error ? <p role="alert">{error}</p> : <p role="status">Loading draft…</p>
  return <EditDraft actor={actor} initial={data} />
}

function EditDraft({ actor, initial }: { actor: Actor; initial?: Draft }) {
  const [saved, setSaved] = useState(initial)
  const [title, setTitle] = useState(initial?.title ?? '')
  const [statement, setStatement] = useState(initial?.statement ?? '')
  const [starter, setStarter] = useState(initial?.draft_code ?? '')
  const [cases, setCases] = useState<Case[]>(initial?.cases ?? [{ stdin: '', expected: '', public: true }, { stdin: '', expected: '', public: false }])
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const dirty = !saved || saved.title !== title || saved.statement !== statement || saved.draft_code !== starter || JSON.stringify(saved.cases) !== JSON.stringify(cases)

  async function save(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setNotice('')
    try {
      const result = await request<Draft>(actor, '/staff/python' + (saved ? '/' + saved.id : ''), saved ? 'PUT' : 'POST',
        { title, statement, draft_code: starter, cases, revision: saved?.revision })
      if (!saved) { window.location.assign(staffRoot + '/' + result.id); return }
      setSaved(result)
      setNotice('Draft saved.')
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Could not save draft.') }
    finally { setBusy(false) }
  }

  async function publish() {
    if (!saved || dirty) return
    setBusy(true)
    setNotice('')
    try {
      const result = await request<Draft>(actor, '/staff/python/' + saved.id + '/publish', 'POST', { revision: saved.revision })
      setSaved(result)
      setNotice('Published revision ' + result.published_revision + '.')
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Could not publish draft.') }
    finally { setBusy(false) }
  }

  function updateCase(index: number, update: Partial<Case>) {
    setCases(previous => previous.map((entry, position) => position === index ? { ...entry, ...update } : entry))
  }

  return <>
    <h1>{saved ? 'Edit Python challenge' : 'New Python challenge'}</h1>
    <form className="challenge-card python-authoring" onSubmit={save}>
      <label className="challenge-field">Title<input value={title} required maxLength={120} onChange={event => setTitle(event.target.value)} /></label>
      <label className="challenge-field">Problem statement
        <textarea value={statement} rows={6} required maxLength={8000} onChange={event => setStatement(event.target.value)} />
      </label>
      <p className="challenge-note">Describe what the program should read, what it should print, and the input limits.</p>
      <label className="challenge-field">Starter Python (optional)<textarea className="python-code" value={starter} rows={5} maxLength={2000} onChange={event => setStarter(event.target.value)} /></label>
      <h2>Test cases</h2>
      <p>Include at least one public example and one hidden test. Check that every expected output is correct.</p>
      {cases.map((entry, index) => <fieldset key={index} className="python-case">
        <legend>Case {index + 1}</legend>
        <label><input type="checkbox" checked={entry.public} onChange={event => updateCase(index, { public: event.target.checked })} /> Show as a public example</label>
        <label className="challenge-field">Standard input<textarea value={entry.stdin} maxLength={4096} onChange={event => updateCase(index, { stdin: event.target.value })} /></label>
        <label className="challenge-field">Expected output<textarea value={entry.expected} maxLength={4096} onChange={event => updateCase(index, { expected: event.target.value })} /></label>
        <button type="button" className="text-action" disabled={cases.length === 1} onClick={() => setCases(previous => previous.filter((_, i) => i !== index))}>Remove case {index + 1}</button>
      </fieldset>)}
      <div className="practice-actions">
        <button type="button" className="text-action" disabled={cases.length >= 12} onClick={() => setCases(previous => [...previous, { stdin: '', expected: '', public: false }])}>Add test case</button>
        <button type="submit" className="practice-action" disabled={busy || !dirty}>Save draft</button>
        <button type="button" className="practice-action" disabled={busy || dirty} onClick={() => void publish()}>Publish saved draft</button>
        {saved?.published_revision && <a href={publicRoot + '/' + saved.id}>Open published challenge</a>}
      </div>
      {notice && <p role="status">{notice}</p>}
    </form>
  </>
}

function Solve({ actor, id, account, available }: { actor: Actor; id: string; account?: Profile; available: boolean }) {
  const { data, error } = useResource<Challenge>(actor, '/python/challenges/' + encodeURIComponent(id))
  if (!data) return error ? <p role="alert">{error}</p> : <p role="status">Loading problem…</p>
  return <SubmissionWorkspace actor={actor} problem={data} eligible={!!account && (data.sample || account.roles.includes('student'))} available={available} userId={account?.id} />
}

function SubmissionWorkspace({ actor, problem, eligible, available, userId }: { actor: Actor; problem: Challenge; eligible: boolean; available: boolean; userId?: string }) {
  const endpoint = '/python/challenges/' + problem.id + '/submissions'
  const history = useResource<{ items: Submission[] }>(actor, eligible ? endpoint : null)
  const storage = 'studio.python.' + userId + '.' + problem.id
  const [source, setSource] = useState(() => localStorage.getItem(storage) ?? problem.draft_code)
  const [result, setResult] = useState<Submission>()
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const retry = useRef<{ id: string; source: string; mode: RunMode } | null>(null)
  const active = result?.status === 'queued' || result?.status === 'running'
  const activeId = active ? result.id : undefined

  useEffect(() => {
    if (!activeId) return
    let live = true
    let timer: number | undefined
    async function poll() {
      try {
        const update = await request<Submission>(actor, '/python/submissions/' + activeId)
        if (!live) return
        setResult(update)
        setError('')
        if (update.status !== 'queued' && update.status !== 'running') return
      } catch {
        if (!live) return
        setError('The judge status is temporarily unavailable. Checking again.')
      }
      timer = window.setTimeout(poll, 1800)
    }
    void poll()
    return () => { live = false; clearTimeout(timer) }
  }, [activeId, actor])

  async function queue(mode: RunMode) {
    if (!available || !eligible || sending || active || !source.trim()) return
    setSending(true)
    setError('')
    if (retry.current?.source !== source || retry.current.mode !== mode) retry.current = { id: crypto.randomUUID(), source, mode }
    try {
      const receipt = await request<Submission>(actor, endpoint, 'POST', { ...retry.current, revision: problem.revision })
      setResult(receipt)
      retry.current = null
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not submit.') }
    finally { setSending(false) }
  }

  return <>
    <h1>{problem.title}</h1>
    <div className="python-workspace">
      <section className="challenge-card">
        <h2>Problem</h2><p className="python-statement">{problem.statement}</p>
        <h2>Examples</h2>
        {problem.examples.map((example, index) => <section key={index} className="python-example">
          <h3>Example {index + 1}</h3>
          <p>Input</p><pre>{example.stdin || '(empty)'}</pre>
          <p>Expected output</p><pre>{example.expected || '(empty)'}</pre>
        </section>)}
      </section>
      <section className="challenge-card">
        <div className="python-editor-heading">
          <h2>Python 3.12</h2>
          <button type="button" className="text-action" disabled={sending || active || source === problem.draft_code}
            onClick={() => {
              if (!window.confirm('Replace your local draft with the starter code?')) return
              localStorage.removeItem(storage)
              setSource(problem.draft_code)
              setResult(undefined)
              setError('')
            }}>Reset starter code</button>
        </div>
        <form onSubmit={event => { event.preventDefault(); void queue('submit') }}>
          <label className="challenge-field">Your solution<textarea className="python-code" value={source}
            rows={16} readOnly={sending || active} onChange={event => {
              setSource(event.target.value)
              localStorage.setItem(storage, event.target.value)
            }} maxLength={8192} spellCheck={false} required /></label>
          <p className="challenge-note">Read from standard input and print to standard output. The judge allows 4 seconds and 64 MiB per case.</p>
          {!available ? <p role="status">Code execution is offline. You can read the problem and save a draft in this browser.</p> :
            !eligible ? <p>A student account is required to submit this challenge.</p> :
            <div className="practice-actions">
              <button type="button" className="problem-run" disabled={sending || active || !source.trim()} onClick={() => void queue('examples')}>Run examples</button>
              <button className="practice-action" disabled={sending || active || !source.trim()}>Submit solution</button>
            </div>}
        </form>
        {result && <p role="status">{labels[result.status] ?? result.status}{result.score === null || result.mode === 'examples' ? '' : ' · ' + result.score + '%'}</p>}
        {result?.example_results?.map((example, index) => <section className="python-example" key={index}>
          <h3>Example {index + 1} · {labels[example.status] ?? example.status}</h3>
          {example.status === 'input_ended' && <p>Your program called <code>input()</code> after it had read every line. Check for repeated input-reading blocks.</p>}
          {problem.sample && example.status === 'wrong_answer' && /^\[.*\]$/s.test(example.output.trim()) &&
            <p>Print the values with <code>print(*result)</code>. Printing the list itself adds brackets and commas.</p>}
          <p>Your output</p><pre>{example.output || '(no output)'}</pre>
          <p>Expected output</p><pre>{problem.examples[index]?.expected || '(empty)'}</pre>
        </section>)}
        {error && <p role="alert">{error}</p>}
        {!!history.data?.items.length && <section><h3>Recent submissions</h3><ul>
          {history.data.items.map(item => <li key={item.id}>
            <button type="button" className="text-action" disabled={active} onClick={() => setResult(item)}>
              {labels[item.status] ?? item.status} · revision {item.revision}{item.score === null ? '' : ' · ' + item.score + '%'}
            </button>
          </li>)}
        </ul></section>}
      </section>
    </div>
  </>
}
