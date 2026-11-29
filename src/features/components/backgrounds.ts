import { componentEntries } from './data'

const STORAGE_KEY = 'components-backgrounds'
// Cards closer than this (side by side, stacked or diagonal in the
// two-column grid) never share a background.
const MIN_GAP = 4

function shuffle<T>(list: T[]): T[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

function readPrevious(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    return Array.isArray(saved) ? saved.map(String) : []
  } catch {
    return []
  }
}

function pick(): string[] {
  const pool = [...new Set(componentEntries.map((e) => e.background))]
  const previous = readPrevious()
  let result: string[] = []
  // Whole shuffled rounds keep the mix even; retry until no card repeats its
  // last background and no neighbours match (the last try is kept regardless).
  for (let attempt = 0; attempt < 500; attempt++) {
    result = []
    while (result.length < componentEntries.length) result.push(...shuffle(pool))
    result.length = componentEntries.length
    const ok = result.every((bg, i) => bg !== previous[i] && !result.slice(Math.max(0, i - MIN_GAP + 1), i).includes(bg))
    if (ok) break
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(result))
  } catch {
    // Storage blocked (private mode): still random, just without memory.
  }
  return result
}

/** One background per component card, re-rolled on every page load and
 * stable for the rest of the visit. */
export const cardBackgrounds = pick()
