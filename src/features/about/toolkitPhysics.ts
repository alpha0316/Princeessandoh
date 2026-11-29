import { EDGES, FLOW_CELLS, TOOLS } from './toolkitData'

export type Mode = 'free' | 'tidy' | 'flow'
type Body = { x: number; y: number; vx: number; vy: number; r: number; vr: number; heading: number; hx: number; hy: number }
type Drag = { i: number; id: number; sx: number; sy: number; bx: number; by: number; trail: { x: number; y: number; t: number }[]; seen: number }

// Pixel values are for the full-size 543px card and scale with it.
const THROW = 600 // an ordinary throw, px/s
const CRUISE = THROW * 0.05 // resting drift: 5% of that
const MAX_SPEED = 2200
const FRICTION = 1.7
const BOUNCE = 0.78
const SPRING = 95 // pull towards home in Tidy up / Workflow
const DAMPING = 13
const DOT_GAP = 20
const DOT_REACH = 95

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const rand = (a: number, b: number) => a + Math.random() * (b - a)

/** Runs the board imperatively: positions go straight to the DOM, and the
 * loop sleeps when nothing is moving (never in free mode, which drifts). */
export function createToolkit(board: HTMLElement, onMode: (m: Mode) => void) {
  const tiles = Array.from(board.querySelectorAll<HTMLElement>('.toolkit-tile'))
  const edges = Array.from(board.querySelectorAll<SVGGElement>('.toolkit-edge'))
  const canvas = board.querySelector<HTMLCanvasElement>('.toolkit-dots')!
  const ctx = canvas.getContext('2d')
  const card = board.closest<HTMLElement>('.tilt-card')
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const bodies: Body[] = tiles.map(() => ({ x: 0, y: 0, vx: 0, vy: 0, r: 0, vr: 0, heading: rand(0, Math.PI * 2), hx: 0, hy: 0 }))

  let mode: Mode = 'free'
  let w = 0, h = 0, size = 0, k = 1
  let frame = 0, last = 0, zTop = 1
  let drag: Drag | null = null
  let lastWheel = 0, lastScroll = window.scrollY
  const cursor = { x: 0, y: 0, tx: 0, ty: 0, on: 0, target: 0 }
  // Leaning shoves the tools, then its baseline catches up so they drift on.
  const lean = { x: 0, y: 0, bx: 0, by: 0 }
  const phone = { x: 0, y: 0, bx: 0, by: 0, ready: false }

  // Layout size, not the rendered box: the card is tilted and animated.
  const measure = () => {
    w = board.clientWidth
    h = board.clientHeight
    size = tiles[0].offsetWidth
    k = w / 543
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0)
  }
  const bounds = () => ({ l: 6, t: 44 * Math.max(k, 0.8), r: Math.max(7, w - size - 6), b: Math.max(60, h - size - 62) })
  const toBoard = (e: { clientX: number; clientY: number }) => {
    const r = board.getBoundingClientRect()
    return { x: ((e.clientX - r.left) / r.width) * w, y: ((e.clientY - r.top) / r.height) * h }
  }

  const drawDots = () => {
    if (!ctx) return
    ctx.clearRect(0, 0, w, h)
    ctx.fillStyle = '#000'
    const reach = DOT_REACH * Math.max(k, 0.75)
    for (let y = DOT_GAP / 2; y < h; y += DOT_GAP) {
      for (let x = DOT_GAP / 2; x < w; x += DOT_GAP) {
        const dx = x - cursor.x
        const dy = y - cursor.y
        const d = Math.hypot(dx, dy) || 1
        const near = cursor.on * Math.max(0, 1 - d / reach)
        const f = near * near * (3 - 2 * near)
        // Near the cursor: pushed aside, up to 20% bigger, 20% more opaque.
        ctx.globalAlpha = 0.14 + 0.2 * f
        ctx.beginPath()
        ctx.arc(x + (dx / d) * 11 * f, y + (dy / d) * 11 * f, 1.1 * (1 + 0.2 * f), 0, Math.PI * 2)
        ctx.fill()
      }
    }
    ctx.globalAlpha = 1
  }

  const paint = () => {
    bodies.forEach((b, i) => { tiles[i].style.transform = `translate(${b.x}px, ${b.y}px) rotate(${b.r}deg)` })
    if (mode !== 'flow') return
    edges.forEach((g, n) => {
      const a = bodies[TOOLS.indexOf(EDGES[n].from)]
      const b = bodies[TOOLS.indexOf(EDGES[n].to)]
      const half = size / 2
      const gap = 9 * Math.max(k, 0.7)
      const dx = b.x - a.x
      const dy = b.y - a.y
      const flat = Math.abs(dx) > Math.abs(dy) * 0.8
      let x1 = a.x + half, y1 = a.y + half, x2 = b.x + half, y2 = b.y + half
      let d: string
      let side = 0
      if (flat) {
        x1 += Math.sign(dx) * half
        x2 -= Math.sign(dx) * (half + gap)
        const mx = (x1 + x2) / 2
        d = `M${x1} ${y1} C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}`
      } else if (k < 0.8) {
        // Phones: no room under the name, so go round the side instead.
        side = FLOW_CELLS[EDGES[n].from][0] === 2 ? 1 : -1
        x1 += side * half
        x2 += side * (half + gap * 0.8)
        const out = side * 17
        d = `M${x1} ${y1} C${x1 + out} ${y1} ${x2 + out} ${y2} ${x2} ${y2}`
      } else {
        // Leave below the tool's name.
        y1 += dy > 0 ? half + 18 * Math.max(k, 0.75) : -half
        y2 -= Math.sign(dy) * (half + gap * 0.6)
        const my = (y1 + y2) / 2
        d = `M${x1} ${y1} C${x1} ${my} ${x2} ${my} ${x2} ${y2}`
      }
      g.querySelectorAll('.toolkit-line, .toolkit-pulse').forEach((p) => p.setAttribute('d', d))
      // Vertical hops are short: the label sits beside the line, not on it.
      const aside = flat ? 0 : (EDGES[n].label.length * 6.1 + 16) / 2 + 9
      const angle = side ? (side > 0 ? 180 : 0) : flat ? (dx > 0 ? 0 : 180) : dy > 0 ? 90 : -90
      g.querySelector('.toolkit-arrow')?.setAttribute('transform', `translate(${x2} ${y2}) rotate(${angle}) scale(${Math.max(k, 0.75)})`)
      g.querySelector('.toolkit-chip')?.setAttribute('transform', `translate(${(x1 + x2) / 2 + aside} ${(y1 + y2) / 2})`)
    })
  }

  const collide = () => {
    const reach = size * 1.07
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i]
        const b = bodies[j]
        const dx = b.x - a.x
        const dy = b.y - a.y
        const d = Math.hypot(dx, dy) || 0.01
        if (d >= reach) continue
        const nx = dx / d
        const ny = dy / d
        // A held tile shoves others but isn't pushed back.
        const ma = drag?.i === i ? 0 : 1
        const mb = drag?.i === j ? 0 : 1
        const push = (reach - d) / (ma + mb || 1)
        a.x -= nx * push * ma
        a.y -= ny * push * ma
        b.x += nx * push * mb
        b.y += ny * push * mb
        const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny
        if (closing <= 0) continue
        const impulse = (closing * (1 + BOUNCE)) / (ma + mb || 1)
        a.vx -= impulse * nx * ma
        a.vy -= impulse * ny * ma
        b.vx += impulse * nx * mb
        b.vy += impulse * ny * mb
        const spin = clamp(closing * 0.14, 0, 150)
        a.vr -= spin * ma
        b.vr += spin * mb
      }
    }
  }
  const keepIn = (b: Body) => {
    const e = bounds()
    if (b.x < e.l || b.x > e.r) { b.vx = (b.x < e.l ? 1 : -1) * Math.abs(b.vx) * BOUNCE; b.vr += b.vy * 0.05 }
    if (b.y < e.t || b.y > e.b) { b.vy = (b.y < e.t ? 1 : -1) * Math.abs(b.vy) * BOUNCE; b.vr += b.vx * 0.05 }
    b.x = clamp(b.x, e.l, e.r)
    b.y = clamp(b.y, e.t, e.b)
  }

  const step = (now: number) => {
    const dt = Math.min((now - last) / 1000, 1 / 30)
    last = now
    let moving = drag !== null || (mode === 'free' && !still)

    if (card && !still) {
      lean.x = parseFloat(card.style.getPropertyValue('--tilt-y')) || 0
      lean.y = -parseFloat(card.style.getPropertyValue('--tilt-x')) || 0
      const c = 1 - Math.exp(-dt / 0.9)
      lean.bx += (lean.x - lean.bx) * c
      lean.by += (lean.y - lean.by) * c
      if (Math.abs(lean.x - lean.bx) + Math.abs(lean.y - lean.by) > 0.05) moving = true
    }
    const settle = 1 - Math.exp(-dt / 5)
    phone.bx += (phone.x - phone.bx) * settle
    phone.by += (phone.y - phone.by) * settle
    const ax = ((lean.x - lean.bx) * 95 + (phone.x - phone.bx) * 34) * k
    const ay = ((lean.y - lean.by) * 95 + (phone.y - phone.by) * 34) * k
    const cruise = CRUISE * k
    const loss = Math.exp(-FRICTION * dt)

    bodies.forEach((b, i) => {
      if (drag?.i === i) {
        // Held motionless: no leftover speed to shove neighbours with.
        if (now - drag.seen > 120) b.vx = b.vy = 0
        return
      }
      b.vx += ax * dt
      b.vy += ay * dt
      if (mode === 'free') {
        const speed = Math.hypot(b.vx, b.vy)
        if (speed > 2) b.heading = Math.atan2(b.vy, b.vx)
        b.heading += rand(-0.5, 0.5) * dt
        const next = still ? speed * loss : speed > cruise ? cruise + (speed - cruise) * loss : speed + (cruise - speed) * (1 - Math.exp(-1.4 * dt))
        b.vx = Math.cos(b.heading) * Math.min(next, MAX_SPEED)
        b.vy = Math.sin(b.heading) * Math.min(next, MAX_SPEED)
        b.vr *= Math.exp(-1.3 * dt)
        b.vr -= (((b.r + 180) % 360 + 360) % 360 - 180) * 0.5 * dt // ease back upright
      } else {
        b.vx += ((b.hx - b.x) * SPRING - b.vx * DAMPING) * dt
        b.vy += ((b.hy - b.y) * SPRING - b.vy * DAMPING) * dt
        b.vr += ((((-b.r % 360) + 540) % 360 - 180) * SPRING - b.vr * DAMPING) * dt
        if (Math.hypot(b.vx, b.vy) + Math.hypot(b.hx - b.x, b.hy - b.y) + Math.abs(b.vr) > 0.6) moving = true
        else Object.assign(b, { x: b.hx, y: b.hy, r: 0, vx: 0, vy: 0, vr: 0 })
      }
      b.x += b.vx * dt
      b.y += b.vy * dt
      b.r += b.vr * dt
    })
    if (mode === 'free') {
      collide()
      bodies.forEach((b, i) => { if (drag?.i !== i) keepIn(b) })
      // Once more, so a tile squeezed against an edge doesn't end up overlapping.
      collide()
      bodies.forEach((b) => { const e = bounds(); b.x = clamp(b.x, e.l, e.r); b.y = clamp(b.y, e.t, e.b) })
    }
    paint()

    const dotsActive = cursor.on > 0.005 || cursor.target > 0
    if (dotsActive) {
      const c = 1 - Math.exp(-11 * dt)
      cursor.x += (cursor.tx - cursor.x) * c
      cursor.y += (cursor.ty - cursor.y) * c
      cursor.on += (cursor.target - cursor.on) * c
      if (cursor.target === 0 && cursor.on < 0.01) cursor.on = 0
      drawDots()
      if (Math.abs(cursor.tx - cursor.x) + Math.abs(cursor.ty - cursor.y) + Math.abs(cursor.target - cursor.on) > 0.1) moving = true
    }
    frame = moving ? requestAnimationFrame(step) : 0
  }
  const wake = () => {
    if (frame) return
    last = performance.now()
    frame = requestAnimationFrame(step)
  }

  const setMode = (m: Mode) => { mode = m; onMode(m) }
  const place = () => {
    const e = bounds()
    if (mode === 'tidy') {
      const cols = 4
      const cw = Math.min((w - 12) / cols, size * 1.72)
      const ch = Math.min((e.b + size - e.t) / 3, size * 1.95)
      const y0 = e.t + (e.b + size - e.t - ch * 3) / 2
      bodies.forEach((b, i) => {
        b.hx = w / 2 + ((i % cols) - 1.5) * cw - size / 2
        b.hy = y0 + ch * (Math.floor(i / cols) + 0.5) - size / 2 - 8
      })
    } else {
      // Room at the bottom for the story caption above the toolbar.
      const top = 54 * Math.max(k, 0.62)
      const ch = (h - top - 64 - 40 * Math.max(k, 0.8)) / 4
      TOOLS.forEach((t, i) => {
        const [c, r] = FLOW_CELLS[t]
        bodies[i].hx = w / 2 + (c - 1) * w * 0.335 - size / 2
        bodies[i].hy = top + ch * r
      })
    }
    if (still) bodies.forEach((b) => Object.assign(b, { x: b.hx, y: b.hy, r: 0, vx: 0, vy: 0, vr: 0 }))
  }
  const arrange = (m: 'tidy' | 'flow') => {
    setMode(m)
    place()
    paint()
    wake()
  }
  const scatter = () => {
    setMode('free')
    const e = bounds()
    if (still) {
      bodies.forEach((b) => Object.assign(b, { x: rand(e.l, e.r), y: rand(e.t, e.b), r: rand(-12, 12) }))
      for (let n = 0; n < 60; n++) { collide(); bodies.forEach(keepIn) }
      bodies.forEach((b) => Object.assign(b, { vx: 0, vy: 0, vr: 0 }))
      paint()
    } else {
      bodies.forEach((b) => {
        const a = rand(0, Math.PI * 2)
        const v = rand(0.9, 2) * THROW * k
        Object.assign(b, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, vr: rand(-160, 160) })
      })
    }
    wake()
  }
  /** One sideways/vertical shove for every tile, each slightly different. */
  const shove = (x: number, y: number, spread = 0.35) => {
    if (still) return
    bodies.forEach((b, i) => {
      if (drag?.i === i) return
      const m = rand(1 - spread, 1 + spread)
      b.vx = clamp(b.vx + (x * m + y * rand(-0.2, 0.2)) * k, -MAX_SPEED, MAX_SPEED)
      b.vy = clamp(b.vy + (y * m + x * rand(-0.2, 0.2)) * k, -MAX_SPEED, MAX_SPEED)
      b.vr += rand(-0.12, 0.12) * Math.hypot(x, y)
    })
    wake()
  }
  const shake = (force: number) => {
    if (still) return
    if (mode === 'tidy') setMode('free')
    bodies.forEach((b, i) => {
      if (drag?.i === i) return
      const a = rand(0, Math.PI * 2)
      b.vx += Math.cos(a) * force * k
      b.vy += Math.sin(a) * force * k
      b.vr += rand(-120, 120)
    })
    wake()
  }
  /** Phone orientation in degrees: x = right edge down, y = bottom edge down. */
  const setPhone = (x: number, y: number) => {
    if (still) return
    phone.x = clamp(x, -45, 45)
    phone.y = clamp(y, -90, 90)
    if (!phone.ready) Object.assign(phone, { bx: phone.x, by: phone.y, ready: true })
    if (Math.hypot(phone.x - phone.bx, phone.y - phone.by) > 1.5) wake()
  }

  const onDown = (e: PointerEvent) => {
    const el = (e.target as Element).closest<HTMLElement>('.toolkit-tile')
    if (!el || drag || e.button !== 0) return
    const i = tiles.indexOf(el)
    const p = toBoard(e)
    Object.assign(bodies[i], { vx: 0, vy: 0, vr: 0 })
    drag = { i, id: e.pointerId, sx: p.x, sy: p.y, bx: bodies[i].x, by: bodies[i].y, trail: [{ ...p, t: e.timeStamp }], seen: performance.now() }
    el.setPointerCapture(e.pointerId)
    el.classList.add('is-held')
    el.style.zIndex = String(++zTop)
    wake()
  }
  const onMove = (e: PointerEvent) => {
    const p = toBoard(e)
    if (!still) {
      if (cursor.target === 0 && cursor.on < 0.05) Object.assign(cursor, { x: p.x, y: p.y })
      Object.assign(cursor, { tx: p.x, ty: p.y, target: 1 })
      wake()
    }
    if (!drag || e.pointerId !== drag.id) return
    const b = bodies[drag.i]
    const edge = bounds()
    if (mode === 'tidy' && Math.hypot(p.x - drag.sx, p.y - drag.sy) > 3) setMode('free')
    // Event timestamps (not the clock): on a busy device handlers run late,
    // which would make a quick flick look slow or held still.
    drag.trail.push({ ...p, t: e.timeStamp })
    while (drag.trail.length > 2 && e.timeStamp - drag.trail[0].t > 100) drag.trail.shift()
    const from = drag.trail[0]
    const dt = Math.max((e.timeStamp - from.t) / 1000, 0.008)
    b.vx = clamp((p.x - from.x) / dt, -MAX_SPEED, MAX_SPEED)
    b.vy = clamp((p.y - from.y) / dt, -MAX_SPEED, MAX_SPEED)
    b.x = clamp(drag.bx + p.x - drag.sx, edge.l, edge.r)
    b.y = clamp(drag.by + p.y - drag.sy, edge.t, edge.b)
    drag.seen = performance.now()
    wake()
  }
  const onUp = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') cursor.target = 0
    if (!drag || e.pointerId !== drag.id) return
    const b = bodies[drag.i]
    tiles[drag.i].classList.remove('is-held')
    if (still || e.timeStamp - drag.trail[drag.trail.length - 1].t > 120) b.vx = b.vy = 0
    else b.vr = clamp(b.vx * 0.08, -220, 220)
    drag = null
    wake()
  }
  const onLeave = () => { cursor.target = 0; wake() }
  const onKey = (e: KeyboardEvent) => {
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    const i = tiles.indexOf(e.target as HTMLElement)
    if (!dir || i < 0) return
    e.preventDefault()
    if (mode === 'tidy') setMode('free')
    const b = bodies[i]
    if (still) {
      b.x += dir[0] * 24
      b.y += dir[1] * 24
      keepIn(b)
      paint()
    } else {
      b.vx += dir[0] * 420 * k
      b.vy += dir[1] * 420 * k
    }
    wake()
  }
  // Scrolling anywhere while the card is open sloshes the tools the way the
  // page would move. Wheel covers trackpads; scroll covers touch and keys.
  const onWheel = (e: WheelEvent) => {
    lastWheel = performance.now()
    shove(clamp(-e.deltaX, -80, 80) * 2.4, clamp(-e.deltaY, -80, 80) * 2.4)
  }
  const onScroll = () => {
    const dy = window.scrollY - lastScroll
    lastScroll = window.scrollY
    if (performance.now() - lastWheel > 250) shove(0, clamp(-dy, -60, 60) * 5)
  }
  // A finger dragging outside the tiles scrolls the tools too.
  let touchY: number | null = null
  const onTouchStart = (e: TouchEvent) => { touchY = (e.target as Element).closest('.toolkit-tile') ? null : e.touches[0].clientY }
  const onTouchMove = (e: TouchEvent) => {
    if (touchY === null) return
    const y = e.touches[0].clientY
    shove(0, clamp(y - touchY, -40, 40) * 6)
    touchY = y
  }

  measure()
  {
    // Start huddled in the middle, then burst outwards.
    bodies.forEach((b, i) => Object.assign(b, { x: w / 2 - size / 2 + ((i % 4) - 1.5) * size * 0.6, y: h / 2 - size / 2 + (Math.floor(i / 4) - 1) * size * 0.6 }))
  }
  drawDots()
  scatter()

  const ro = new ResizeObserver(() => {
    if (board.clientWidth === w && board.clientHeight === h) return
    const fx = board.clientWidth / (w || 1)
    const fy = board.clientHeight / (h || 1)
    measure()
    bodies.forEach((b) => { b.x *= fx; b.y *= fy; keepIn(b) })
    if (mode !== 'free') place()
    drawDots()
    paint()
    wake()
  })
  ro.observe(board)
  const off = new AbortController()
  const on = { signal: off.signal }
  const quiet = { signal: off.signal, passive: true }
  board.addEventListener('pointerdown', onDown, on)
  board.addEventListener('pointermove', onMove, on)
  board.addEventListener('pointerup', onUp, on)
  board.addEventListener('pointercancel', onUp, on)
  board.addEventListener('pointerleave', onLeave, on)
  board.addEventListener('keydown', onKey, on)
  window.addEventListener('wheel', onWheel, quiet)
  window.addEventListener('scroll', onScroll, quiet)
  window.addEventListener('touchstart', onTouchStart, quiet)
  window.addEventListener('touchmove', onTouchMove, quiet)
  card?.addEventListener('mousemove', wake, on)
  card?.addEventListener('mouseleave', wake, on)

  return {
    still,
    tidy: () => arrange('tidy'),
    flow: () => arrange('flow'),
    scatter,
    shake,
    setPhone,
    destroy: () => {
      cancelAnimationFrame(frame)
      ro.disconnect()
      off.abort()
    },
  }
}

export type Toolkit = ReturnType<typeof createToolkit>
