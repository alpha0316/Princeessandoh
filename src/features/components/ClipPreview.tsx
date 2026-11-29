import { useEffect, useRef, useState } from 'react'

/** A silent, looping screen recording for a component card. Downloads only
 * once it's about a screen away; plays while visible, pauses on hover. */
export default function ClipPreview({ src, poster, label, isPaused }: {
  src: string
  poster: string
  label: string
  isPaused: boolean
}) {
  const ref = useRef<HTMLVideoElement>(null)
  const [near, setNear] = useState(false)
  const [inView, setInView] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const nearby = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: '100% 0px' })
    const visible = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.25 })
    nearby.observe(el)
    visible.observe(el)
    return () => {
      nearby.disconnect()
      visible.disconnect()
    }
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!el || !near) return
    if (inView && !isPaused) el.play().catch(() => {})
    else el.pause()
  }, [near, inView, isPaused])

  return (
    <video
      ref={ref}
      className="clip-preview"
      src={near ? src : undefined}
      poster={poster}
      aria-label={label}
      preload="metadata"
      muted
      loop
      playsInline
      disablePictureInPicture
      tabIndex={-1}
    />
  )
}
