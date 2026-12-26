import type { SessionReflection, VibeStamp } from '../types'

/** Ordered vibe stamps used by the post-class reflection deck. */
export const VIBE_STAMP_IDS: readonly VibeStamp[] = [
  'in-the-zone',
  'breakthrough',
  'gentle-reset',
  'high-energy',
  'deep-drill',
]

/** Ordered prompt keys for the three reflection cards. */
export const REFLECTION_PROMPT_KEYS = [
  'biggestWin',
  'surprisingMoment',
  'nextClassHook',
] as const

export type ReflectionPromptKey = (typeof REFLECTION_PROMPT_KEYS)[number]

export function isVibeStamp(value: unknown): value is VibeStamp {
  return typeof value === 'string' && (VIBE_STAMP_IDS as readonly string[]).includes(value)
}

const MAX_REFLECTION_TEXT = 800

function cleanText(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.replace(/\r\n/g, '\n').trim().slice(0, MAX_REFLECTION_TEXT)
  return trimmed.length > 0 ? trimmed : undefined
}

/** Validate + trim a persisted/raw reflection payload; returns undefined when empty. */
export function normalizeReflection(raw: unknown): SessionReflection | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const source = raw as Record<string, unknown>
  const vibe = isVibeStamp(source.vibe) ? source.vibe : undefined
  const biggestWin = cleanText(source.biggestWin)
  const surprisingMoment = cleanText(source.surprisingMoment)
  const nextClassHook = cleanText(source.nextClassHook)
  if (!vibe && !biggestWin && !surprisingMoment && !nextClassHook) return undefined
  const updatedAt = typeof source.updatedAt === 'string' ? source.updatedAt : undefined
  return {
    ...(vibe ? { vibe } : {}),
    ...(biggestWin ? { biggestWin } : {}),
    ...(surprisingMoment ? { surprisingMoment } : {}),
    ...(nextClassHook ? { nextClassHook } : {}),
    ...(updatedAt ? { updatedAt } : {}),
  }
}
