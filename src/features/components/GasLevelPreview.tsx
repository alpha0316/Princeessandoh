import { useEffect, useRef, useState } from 'react'
import MobileStatusBar from './MobileStatusBar'

const PHONE_WIDTH = 390

/** The real Gas Level app, running live. It is a separate build (three.js and
 * all) in public/gas-level, loaded only once the card is about a screen away.
 * To update it, run this in the gas-level project:
 *   npx vite build --emptyOutDir --outDir <this repo>/public/gas-level */
export default function GasLevelPreview() {
  const ref = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [scale, setScale] = useState(0)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const nearby = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: '100% 0px' })
    // Always laid out as a 390pt phone, then scaled to whatever the card gives it.
    const size = new ResizeObserver(() => setScale(el.clientWidth / PHONE_WIDTH))
    nearby.observe(el)
    size.observe(el)
    return () => {
      nearby.disconnect()
      size.disconnect()
    }
  }, [])

  return (
    <div ref={ref} className="gas-level-preview">
      {near && (
        <iframe
          src="/gas-level/index.html?embed"
          title="Gas Level, interactive. Drag sideways to tilt the gas."
          allow="accelerometer; gyroscope"
          onLoad={() => setLoaded(true)}
          style={{ transform: `scale(${scale})`, opacity: loaded ? 1 : 0 }}
        />
      )}
      <MobileStatusBar />
    </div>
  )
}
