import { CEFR_LEVELS, SKILLS, type CEFRLevel, type Skill } from '../types'

export { CEFR_LEVELS, SKILLS }

export interface LevelInfo {
  code: CEFRLevel
  name: string
  /** Short descriptor of what a learner at this level can do */
  canDo: string
}

export const LEVEL_INFO: Record<CEFRLevel, LevelInfo> = {
  A1: { code: 'A1', name: 'Breakthrough', canDo: 'Simple words and everyday phrases' },
  A2: { code: 'A2', name: 'Waystage', canDo: 'Routine exchanges on familiar topics' },
  B1: { code: 'B1', name: 'Threshold', canDo: 'Main points on familiar matters and simple explanations' },
  B2: { code: 'B2', name: 'Vantage', canDo: 'Fluent discussion and clear, detailed writing' },
  C1: { code: 'C1', name: 'Advanced', canDo: 'Flexible, effective language for academic and professional life' },
  C2: { code: 'C2', name: 'Mastery', canDo: 'Precise, natural expression in virtually every context' },
}

export const LEVEL_LABELS: Record<CEFRLevel, string> = Object.fromEntries(
  CEFR_LEVELS.map((level) => [level, `${level} · ${LEVEL_INFO[level].name}`]),
) as Record<CEFRLevel, string>

export function levelIndex(level: CEFRLevel): number {
  return CEFR_LEVELS.indexOf(level)
}

export function nextLevel(level: CEFRLevel): CEFRLevel | null {
  const idx = levelIndex(level)
  return idx >= 0 && idx < CEFR_LEVELS.length - 1 ? CEFR_LEVELS[idx + 1] : null
}

/** 1-based step count for meters (A1 = 1 … C2 = 6) */
export function levelStep(level: CEFRLevel): number {
  return Math.max(1, levelIndex(level) + 1)
}

export interface SkillMeta {
  label: Skill
  short: string
  /** What a quick micro-assessment in this skill usually checks */
  focus: string
  /** Example task used as a form placeholder */
  example: string
}

export const SKILL_META: Record<Skill, SkillMeta> = {
  Listening: {
    label: 'Listening',
    short: 'Listening',
    focus: 'Gist, detail, and inference from short spoken texts',
    example: 'Short talk: campus announcements',
  },
  Speaking: {
    label: 'Speaking',
    short: 'Speaking',
    focus: 'Fluency, pronunciation, and interaction',
    example: 'Role-play: ordering at a café',
  },
  Reading: {
    label: 'Reading',
    short: 'Reading',
    focus: 'Skimming, scanning, and understanding purpose',
    example: 'Short article: slow living',
  },
  Writing: {
    label: 'Writing',
    short: 'Writing',
    focus: 'Task fulfilment, organisation, and accuracy',
    example: 'Email: reschedule a meeting',
  },
  Vocabulary: {
    label: 'Vocabulary',
    short: 'Vocabulary',
    focus: 'Range, word families, and collocation',
    example: 'Collocation matching: make / do',
  },
  Grammar: {
    label: 'Grammar',
    short: 'Grammar',
    focus: 'Control of target structures in use',
    example: 'Past simple vs. present perfect',
  },
}

export type ScoreBandKey = 'low' | 'developing' | 'secure' | 'strong'

export interface ScoreBand {
  key: ScoreBandKey
  label: string
  /** Short coaching note shown alongside the band */
  note: string
}

export function getScoreBand(score: number): ScoreBand {
  if (score < 50) return { key: 'low', label: 'Needs support', note: 'Revisit the core target before moving on.' }
  if (score < 65) return { key: 'developing', label: 'Developing', note: 'Emerging control — plan a short follow-up task.' }
  if (score < 80) return { key: 'secure', label: 'Secure', note: 'Solid performance at this level.' }
  return { key: 'strong', label: 'Strong', note: 'Ready for a stretch task or the next level.' }
}

export const BAND_CLASS: Record<ScoreBandKey, string> = {
  low: 'band-low',
  developing: 'band-developing',
  secure: 'band-secure',
  strong: 'band-strong',
}

export function formatBand(score: number): string {
  return getScoreBand(score).label
}
