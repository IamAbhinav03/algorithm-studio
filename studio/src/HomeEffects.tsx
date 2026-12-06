import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import './home-effects.css'

const MicroSlats = lazy(() => import('./vendor/react-bits/MicroSlats'))

function useMotionPreference(query: string) {
  const [enabled, setEnabled] = useState(() => matchMedia(query).matches)
  useEffect(() => {
    const preference = matchMedia(query)
    const refresh = () => setEnabled(preference.matches)
    refresh()
    preference.addEventListener('change', refresh)
    return () => preference.removeEventListener('change', refresh)
  }, [query])
  return enabled
}

export function HeroSlats() {
  const enabled = useMotionPreference('(prefers-reduced-motion: no-preference)')
  const band = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  const [finished, setFinished] = useState(false)
  useEffect(() => {
    if (!enabled || !band.current || finished) return
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.25 })
    observer.observe(band.current)
    return () => observer.disconnect()
  }, [enabled, finished])

  return (
    <div ref={band} className="home-hero-slats" aria-hidden="true">
      {enabled && visible && <Suspense fallback={null}>
        <SlatsPreview onFinished={() => setFinished(true)} />
      </Suspense>}
    </div>
  )
}

function SlatsPreview({ onFinished }: { onFinished: () => void }) {
  const [paused, setPaused] = useState(false)
  const finish = useRef(onFinished)
  useEffect(() => {
    const timer = window.setTimeout(() => { setPaused(true); finish.current() }, 4000)
    return () => window.clearTimeout(timer)
  }, [])

  return <MicroSlats preset="tide" color="#a8b9ed" glintColor="#fffaf0" backgroundColor="#fffaf0"
    speed={0.6} direction={250} slatWidth={7} slatHeight={2.5} gap={6} contrast={0.85}
    perspective={0.52} glint={0.24} fog={0.36} interactive={false} intro={false} paused={paused} />
}
