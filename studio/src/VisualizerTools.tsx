import { useEffect, useRef, useState } from 'react'
import { Maximize2, Minimize2 } from 'lucide-react'
import './visualizer-tools.css'

export function VisualizerTools() {
  const button = useRef<HTMLButtonElement>(null)
  const restore = useRef<(() => void) | null>(null)
  const native = useRef(false)
  const [expanded, setExpanded] = useState(false)

  useEffect(() => {
    function syncFullscreen() {
      const target = button.current?.closest('#lesson-visualizer')
      const fullscreen = document.fullscreenElement === target && !!target
      if (native.current && !fullscreen) button.current?.focus({ preventScroll: true })
      native.current = fullscreen
      setExpanded(fullscreen || !!restore.current)
    }
    document.addEventListener('fullscreenchange', syncFullscreen)
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreen)
      restore.current?.()
    }
  }, [])

  async function toggle() {
    if (restore.current) {
      restore.current()
      return
    }
    const target = button.current?.closest<HTMLElement>('#lesson-visualizer')
    if (!target) return
    if (document.fullscreenElement === target) {
      await document.exitFullscreen()
      button.current?.focus({ preventScroll: true })
      return
    }
    if (document.fullscreenEnabled && target.requestFullscreen) {
      try {
        await target.requestFullscreen()
        return
      } catch {
        if (!target.isConnected) return
      }
    }
    // The same DOM stays mounted so the current step and edited input survive.
    const locked: HTMLElement[] = []
    for (let child: HTMLElement | null = target; child?.parentElement && child !== document.body; child = child.parentElement) {
      for (const sibling of Array.from(child.parentElement.children)) {
        if (sibling !== child && sibling instanceof HTMLElement && !sibling.inert) {
          sibling.inert = true
          locked.push(sibling)
        }
      }
    }
    const previousRole = target.getAttribute('role')
    const previousLabel = target.getAttribute('aria-label')
    target.setAttribute('role', 'dialog')
    target.setAttribute('aria-label', 'Full-screen visualizer')
    target.setAttribute('aria-modal', 'true')
    target.classList.add('visualizer-overlay')
    document.body.classList.add('visualizer-overlay-open')
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') restore.current?.()
    }
    document.addEventListener('keydown', closeOnEscape)
    restore.current = () => {
      restore.current = null
      document.removeEventListener('keydown', closeOnEscape)
      target.classList.remove('visualizer-overlay')
      document.body.classList.remove('visualizer-overlay-open')
      if (previousRole) target.setAttribute('role', previousRole)
      else target.removeAttribute('role')
      if (previousLabel) target.setAttribute('aria-label', previousLabel)
      else target.removeAttribute('aria-label')
      target.removeAttribute('aria-modal')
      for (const element of locked) element.inert = false
      setExpanded(false)
      button.current?.focus({ preventScroll: true })
    }
    setExpanded(true)
    button.current?.focus({ preventScroll: true })
  }

  return (
    <div className="visualizer-toolbar">
      <span className="visualizer-stage">02 · Interactive visualizer</span>
      <button type="button" ref={button} onClick={() => void toggle()}>
        {expanded ? <Minimize2 size={16} aria-hidden="true" /> : <Maximize2 size={16} aria-hidden="true" />}
        {expanded ? 'Exit full screen' : 'Full screen'}
      </button>
    </div>
  )
}
