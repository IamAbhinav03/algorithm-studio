import { ArrowRight, ArrowUpRight } from 'lucide-react'
import './signin.css'

export function SignIn({ onDemo }: { onDemo: () => void }) {
  return (
    <div className="sign-in-page">
      <div className="sign-in-content">
        <div className="sign-in-intro">
          <h1>Sign in<span>.</span></h1>
          <p className="sign-in-lead">For Ashoka students and teaching staff. The merge sort lesson is open to everyone.</p>
        </div>

        <section className="sign-in-panel" aria-labelledby="signin-title">
          <h2 id="signin-title">Ashoka Google Workspace</h2>
          <p>Institutional sign-in will use your Ashoka account.</p>
          <div className="sign-in-demo-note">
            <strong>Demo access</strong>
            <span>Google sign-in is still in development. You can try the student view without entering any account details.</span>
          </div>
          <button type="button" className="sign-in-demo-button" onClick={onDemo}>
            Continue as a demo student <ArrowRight size={19} aria-hidden="true" />
          </button>
          <a href="/lessons/merge-sort" className="sign-in-lesson-link">
            Browse without signing in <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        </section>
      </div>

    </div>
  )
}
