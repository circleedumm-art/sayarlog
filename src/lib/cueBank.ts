/**
 * Reusable next-class cue bank.
 * Built-in warm-up/reminder starters plus the most recent custom cues saved
 * on this device. Student-specific past cues are merged in by the Log screen.
 */

const STORAGE_KEY = 'sayarlog:cue-bank:v1'
const MAX_RECENT = 8
const MAX_BANK = 12

export const DEFAULT_CUE_BANK: readonly string[] = [
  'Warm-up: 1-minute retell of today’s topic.',
  'Quick drill: three past-tense questions.',
  'Recycle five new words in a short speaking game.',
  'Start with a 2-minute listening for gist.',
  'Mini whiteboard check: write two correct sentences.',
  'Explain the target pattern, then give two examples.',
]

export function readCueBank(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((entry): entry is string => typeof entry === 'string')
      .map((entry) => entry.trim())
      .filter(Boolean)
      .slice(0, MAX_RECENT)
  } catch {
    return []
  }
}

/** Remember a custom cue (most recent first) so it is one tap away next time. */
export function rememberCue(cue: string): string[] {
  const cleaned = cue.trim()
  if (!cleaned) return readCueBank()
  const next = [
    cleaned,
    ...readCueBank().filter((entry) => entry.toLowerCase() !== cleaned.toLowerCase()),
  ].slice(0, MAX_RECENT)
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // Storage may be unavailable — the cue still works for this session.
  }
  return next
}

/** Merge saved cues, this student's past cues and built-ins without duplicates. */
export function mergeCueBank(
  savedCues: readonly string[],
  studentCues: readonly string[] = [],
): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  const add = (value: string) => {
    const cleaned = value.trim()
    if (!cleaned) return
    const key = cleaned.toLowerCase()
    if (seen.has(key) || result.length >= MAX_BANK) return
    seen.add(key)
    result.push(cleaned)
  }
  savedCues.forEach(add)
  studentCues.forEach(add)
  DEFAULT_CUE_BANK.forEach(add)
  return result
}
