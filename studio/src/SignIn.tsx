import { useEffect, useState, type FormEvent } from 'react'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { request, type AuthMethods } from './challenge-api'
import './signin.css'

export function SignIn() {
  const [methods, setMethods] = useState<AuthMethods>()
  const query = new URLSearchParams(window.location.search)
  const next = query.get('next') ?? ''
  const signInError = query.get('error')
  const [error, setError] = useState(signInError === 'admin'
    ? 'Administrator sign-in could not be completed. Use the designated Google account.'
    : signInError === 'workspace' ? 'Sign-in could not be completed. Try again with your Ashoka Workspace account.' : '')
  const [pending, setPending] = useState(false)
  const [serviceError, setServiceError] = useState(false)
  useEffect(() => {
    let active = true
    request<AuthMethods>(null, '/auth/methods').then(
      value => { if (active) setMethods(value) },
      () => { if (active) setServiceError(true) },
    )
    return () => { active = false }
  }, [])

  async function signInTestAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setError('')
    setPending(true)
    try {
      const result = await request<{ destination: string }>(null, '/auth/test-login', 'POST', {
        email: data.get('email'), password: data.get('password'), next,
      })
      window.location.assign(result.destination)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Unable to sign in.')
      setPending(false)
    }
  }

  return (
    <div className="sign-in-page">
      <div className="sign-in-content">
        <div className="sign-in-intro">
          <h1>Sign in<span>.</span></h1>
          <p className="sign-in-lead">Use your Ashoka account to save challenge attempts. Anyone can browse the lessons.</p>
        </div>
        <section className="sign-in-panel" aria-labelledby="signin-title">
          <h2 id="signin-title">Ashoka Google Workspace</h2>
          {serviceError ? <p role="status">The sign-in service is unavailable. You can still browse the lessons.</p> :
            !methods ? <p role="status">Checking sign-in options…</p> : methods.google ? <>
              <p>Continue using your verified university account.</p>
              <a className="sign-in-demo-button" href={'/api/auth/google?' + new URLSearchParams({ next })}>
                Continue with Google <ArrowRight size={19} aria-hidden="true" />
              </a>
            </> : <p>Institutional sign-in is awaiting configuration.</p>}
          {methods?.google_admin && (
            <a className="sign-in-lesson-link" href="/api/auth/google?account=admin&amp;next=%2Fprofile">
              Administrator sign-in <ArrowRight size={16} aria-hidden="true" />
            </a>
          )}
          {methods?.test_login && (
            <form className="sign-in-test-form" onSubmit={event => void signInTestAccount(event)}>
              <h3>Local test account</h3>
              <label>Email<input type="email" name="email" autoComplete="username" required /></label>
              <label>Password<input type="password" name="password" autoComplete="current-password" required /></label>
              <button className="sign-in-demo-button" disabled={pending}>{pending ? 'Signing in…' : 'Sign in with test account'}</button>
            </form>
          )}
          {error && <p className="sign-in-error" role="alert">{error}</p>}
          <a href="/lessons" className="sign-in-lesson-link">
            Browse without signing in <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        </section>
      </div>
    </div>
  )
}
