import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { DeviceMobile, FlowArrow, Shuffle, SquaresFour } from '@phosphor-icons/react'
import { EDGES, STORY, TOOLS, stepOf } from './toolkitData'
import { createToolkit, type Mode, type Toolkit } from './toolkitPhysics'
import './toolkit-playground.css'

const STEP_MS = 2100
const LAST = STORY.length - 1

// iOS only hands over motion data after a tap-triggered permission prompt.
type AskablePermission = { requestPermission?: () => Promise<'granted' | 'denied'> }
type Motion = 'none' | 'ask' | 'on' | 'denied'

const initialMotion = (): Motion => {
  if (!window.matchMedia('(pointer: coarse)').matches || typeof DeviceOrientationEvent === 'undefined') return 'none'
  return (DeviceOrientationEvent as unknown as AskablePermission).requestPermission ? 'ask' : 'on'
}

/** The opened Tools paper: tool tiles that drift, collide and can be thrown,
 * tidied into a grid, or laid out as the story of how they work together. */
export default function ToolkitPlayground() {
  const boardRef = useRef<HTMLDivElement>(null)
  const kit = useRef<Toolkit | null>(null)
  const [mode, setMode] = useState<Mode>('free')
  const [step, setStep] = useState(0)
  const [motion, setMotion] = useState<Motion>(initialMotion)
  const flowing = mode === 'flow'

  useEffect(() => {
    if (!boardRef.current) return
    const toolkit = createToolkit(boardRef.current, setMode)
    kit.current = toolkit
    return () => {
      toolkit.destroy()
      kit.current = null
    }
  }, [])

  // The story advances by itself until it's fully told.
  useEffect(() => {
    if (!flowing || step >= LAST) return
    const id = window.setTimeout(() => setStep((s) => Math.min(s + 1, LAST)), STEP_MS)
    return () => window.clearTimeout(id)
  }, [flowing, step])

  useEffect(() => {
    if (motion !== 'on') return
    let lastShake = 0
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.beta === null || e.gamma === null) return
      // Sensor axes are fixed to the phone; turn them with the screen.
      const a = ((screen.orientation?.angle ?? 0) * Math.PI) / 180
      kit.current?.setPhone(e.gamma * Math.cos(a) + e.beta * Math.sin(a), e.beta * Math.cos(a) - e.gamma * Math.sin(a))
    }
    const onMotion = (e: DeviceMotionEvent) => {
      const a = e.acceleration
      if (!a) return
      const force = Math.hypot(a.x ?? 0, a.y ?? 0, a.z ?? 0)
      const now = performance.now()
      if (force < 13 || now - lastShake < 140) return
      lastShake = now
      kit.current?.shake(Math.min(force * 34, 1300))
    }
    window.addEventListener('deviceorientation', onTilt)
    window.addEventListener('devicemotion', onMotion)
    return () => {
      window.removeEventListener('deviceorientation', onTilt)
      window.removeEventListener('devicemotion', onMotion)
    }
  }, [motion])

  const askMotion = async () => {
    try {
      // Both prompts must start inside the tap; iOS shows a single dialog.
      const asks = [DeviceOrientationEvent, typeof DeviceMotionEvent === 'undefined' ? undefined : DeviceMotionEvent]
        .map((E) => (E as unknown as AskablePermission | undefined)?.requestPermission?.())
      setMotion((await Promise.all(asks)).includes('denied') ? 'denied' : 'on')
    } catch {
      setMotion('denied')
    }
  }
  const startFlow = () => {
    setStep(kit.current?.still ? LAST : 0)
    kit.current?.flow()
  }

  return (
    <section ref={boardRef} className={`toolkit-board is-${mode}`} aria-label="Design engineering toolkit">
      <canvas className="toolkit-dots" aria-hidden="true" />
      <svg className="toolkit-edges" aria-hidden="true">
        {EDGES.map((edge) => {
          const shown = flowing && step >= Math.max(stepOf(edge.from), stepOf(edge.to))
          const width = edge.label.length * 6.1 + 16
          return (
            <g key={edge.from + edge.to} className={`toolkit-edge${shown ? ' is-shown' : ''}`}>
              <path className="toolkit-line" pathLength={100} />
              <path className="toolkit-pulse" pathLength={100} />
              <path className="toolkit-arrow" d="M-7 -5L0 0L-7 5" />
              <g className="toolkit-chip">
                <rect x={-width / 2} y={-9} width={width} height={18} rx={9} />
                <text y={3.5} textAnchor="middle">{edge.label}</text>
              </g>
            </g>
          )
        })}
      </svg>
      <p className="toolkit-hint">
        <strong>Design Engineering Toolkit</strong>
        <span>{flowing ? 'How I work' : 'Grab one and throw it'}</span>
      </p>
      {TOOLS.map((name, i) => (
        <button
          key={name}
          type="button"
          className={`toolkit-tile${flowing && step < stepOf(name) ? ' is-waiting' : ''}${flowing && step === stepOf(name) ? ' is-now' : ''}`}
          aria-label={name}
          style={{ '--i': i } as CSSProperties}
        >
          <span className="toolkit-tile-face" />
          <span className="toolkit-tile-name" aria-hidden="true">{name}</span>
        </button>
      ))}
      {flowing && (
        <div className="toolkit-story">
          <p key={step} aria-live="polite">{STORY[step].text}</p>
          <div className="toolkit-steps">
            {STORY.map((s, i) => (
              <button key={s.text} type="button" aria-label={`Step ${i + 1}: ${s.text}`} aria-current={i === step ? 'step' : undefined} className={i <= step ? 'is-done' : ''} onClick={() => setStep(i)} />
            ))}
          </div>
        </div>
      )}
      <div className="toolkit-bar">
        <button type="button" aria-pressed={mode === 'tidy'} onClick={() => kit.current?.tidy()}><SquaresFour size={15} /> Tidy up</button>
        <button type="button" onClick={() => kit.current?.scatter()}><Shuffle size={15} /> Scatter</button>
        <button type="button" aria-pressed={flowing} onClick={startFlow}><FlowArrow size={15} /> Workflow</button>
      </div>
      {(motion === 'ask' || motion === 'denied') && (
        <button type="button" className="toolkit-motion" disabled={motion === 'denied'} onClick={askMotion}>
          <DeviceMobile size={14} /> {motion === 'ask' ? 'Tilt & shake' : 'Motion off'}
        </button>
      )}
    </section>
  )
}
