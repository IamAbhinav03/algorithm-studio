import { useEffect, useState, type FormEvent } from 'react'
import { authHeaders, request, RequestError, type Actor, type Receipt } from './challenge-api'

type Resource = { id: string; filename: string; size: number }
type Feedback = { id: number; text: string; author_id: string }

function useItems<T>(actor: Actor, path: string, revision = 0) {
  const [items, setItems] = useState<T[]>()
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    setItems(undefined)
    setError('')
    request<{ items: T[] }>(actor, path).then(data => {
      if (active) setItems(data.items)
    }, failure => {
      if (active && !(failure instanceof RequestError && failure.status === 404)) setError(failure.message)
    })
    return () => { active = false }
  }, [actor, path, revision])
  return { items, error }
}

export function PracticeResources({ actor, path, upload = false }: { actor: Actor; path: string; upload?: boolean }) {
  const [revision, setRevision] = useState(0)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const resources = useItems<Resource>(actor, path, revision)
  if (!upload && !resources.items?.length) return null

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const file = new FormData(form).get('pdf')
    if (!(file instanceof File) || !file.size) return
    setError('')
    setMessage('')
    setBusy(true)
    try {
      const headers = authHeaders(actor, 'POST')
      headers.set('Content-Type', 'application/pdf')
      const response = await fetch('/api' + path, { method: 'POST', body: file, headers })
      if (!response.ok) throw new Error((await response.json().catch(() => null))?.detail ?? 'The upload failed.')
      form.reset()
      setRevision(value => value + 1)
      setMessage('PDF attached.')
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'The upload failed.') }
    finally { setBusy(false) }
  }

  async function download(resource: Resource) {
    setError('')
    try {
      const response = await fetch('/api/resources/' + resource.id, { headers: authHeaders(actor) })
      if (!response.ok) throw new Error('This PDF could not be opened.')
      const url = URL.createObjectURL(await response.blob())
      const link = document.createElement('a')
      link.href = url
      link.download = resource.filename
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'This PDF could not be opened.') }
  }

  return <section className="challenge-card practice-extra">
    <h2>Resources</h2>
    {resources.items?.length ? <ul>{resources.items.map(resource => <li key={resource.id}>
      <button className="text-action" onClick={() => void download(resource)}>Download {resource.filename}</button>
    </li>)}</ul> : <p>No PDFs attached.</p>}
    {upload && <form className="practice-actions" onSubmit={event => void send(event)}>
      <label>Attach a PDF <input type="file" name="pdf" accept="application/pdf" required /></label>
      <button className="practice-action" disabled={busy}>{busy ? 'Uploading…' : 'Upload PDF'}</button>
    </form>}
    {(error || resources.error) && <p className="challenge-error" role="alert">{error || resources.error}</p>}
    {message && <p role="status">{message}</p>}
  </section>
}

export function StudentFeedback({ actor, id }: { actor: Actor; id: string }) {
  const result = useItems<Feedback>(actor, '/attempts/' + encodeURIComponent(id) + '/feedback')
  return <section className="challenge-card practice-extra">
    <h2>Teaching feedback</h2>
    {result.error && <p className="challenge-error" role="alert">{result.error}</p>}
    {result.items?.length ? <ul>{result.items.map(item => <li key={item.id}>{item.text} · {item.author_id}</li>)}</ul> : <p>No feedback yet.</p>}
  </section>
}

type StaffReceipt = Receipt & { student_id: string }
export function TeachingFeedback({ actor }: { actor: Actor }) {
  const { items, error } = useItems<StaffReceipt>(actor, '/staff/attempts')
  const [selected, setSelected] = useState<StaffReceipt>()
  const [text, setText] = useState('')
  const [message, setMessage] = useState('')
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!selected) return
    try {
      await request(actor, '/staff/attempts/' + selected.student_id + '/' + selected.submission_id + '/feedback', 'POST', { text })
      setText('')
      setMessage('Feedback saved.')
    } catch (failure) { setMessage(failure instanceof Error ? failure.message : 'Could not save feedback.') }
  }
  return <section className="challenge-card practice-extra">
    <h2>Review attempts</h2>
    {error && <p className="challenge-error" role="alert">{error}</p>}
    {items?.length ? <ul>{items.map(receipt => <li key={receipt.student_id + receipt.submission_id}>
      <button className="text-action" onClick={() => { setSelected(receipt); setText(''); setMessage('') }}>{receipt.student_id} · {receipt.score ?? receipt.status}</button>
    </li>)}</ul> : <p>No attempts to review.</p>}
    {selected && <form className="challenge-form" onSubmit={event => void submit(event)}>
      <label className="challenge-field">Feedback for {selected.student_id}<textarea required value={text} onChange={event => setText(event.target.value)} /></label>
      <button className="practice-action">Save feedback</button>
    </form>}
    {message && <p role="status">{message}</p>}
  </section>
}

type Ranking = { student_id?: string; display_name?: string; score: number; rank: number }
export function ChallengeRankings({ actor, id }: { actor: Actor; id: string }) {
  const result = useItems<Ranking>(actor, '/challenges/' + id + '/rankings')
  if (!result.items) return null
  return <section className="challenge-card practice-extra">
    <h2>Local practice rankings</h2>
    <p>Best score per opted-in student for the current revision.</p>
    {result.items.length ? <ol>{result.items.map(item =>
      <li key={item.rank}>{item.display_name ?? item.student_id} · {item.score}%</li>
    )}</ol> : <p>No scores have been shared for this revision.</p>}
  </section>
}

type Award = { publication_id: number; challenge_id: number; achievement: string }
export function PracticeAchievements({ actor }: { actor: Actor }) {
  const result = useItems<Award>(actor, '/achievements')
  const [visible, setVisible] = useState(false)
  const [displayName, setDisplayName] = useState('')
  const [message, setMessage] = useState('')
  if (!result.items) return null
  async function save(event: FormEvent) {
    event.preventDefault()
    try {
      await request(actor, '/me/rewards', 'PUT', { visible, display_name: displayName.trim() || actor })
      setMessage('Ranking preference saved.')
    } catch (failure) { setMessage(failure instanceof Error ? failure.message : 'Could not save the preference.') }
  }
  return <section className="challenge-card practice-extra">
    <h2>Practice achievements</h2>
    {result.items.length ? <ul>{result.items.map(item => <li key={item.publication_id + item.achievement}>
      <a href={'/challenges/' + item.challenge_id}>{item.achievement}</a>
    </li>)}</ul> : <p>No achievements yet.</p>}
    <form className="challenge-form" onSubmit={event => void save(event)}>
      <label><input type="checkbox" checked={visible} onChange={event => setVisible(event.target.checked)} /> Share my scores in local rankings</label>
      <label className="challenge-field">Display name<input value={displayName} onChange={event => setDisplayName(event.target.value)} /></label>
      <button className="practice-action">Save ranking preference</button>
    </form>
    {message && <p role="status">{message}</p>}
  </section>
}
