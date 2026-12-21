import { CEFR_LEVELS, SKILLS, type CEFRLevel, type Skill } from '../types'

export { CEFR_LEVELS, SKILLS }

export type CefrBand = 'Pre-A1' | 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2'

export interface LevelInfo {
  code: CEFRLevel
  name: string
  band: CefrBand
  /** Short descriptor of what a learner at this level can do */
  canDo: string
}

const BAND_CAN_DO: Record<CefrBand, string> = {
  'Pre-A1': 'First words, letters and simple classroom phrases with support',
  A1: 'Simple words and everyday phrases for familiar routines',
  A2: 'Routine exchanges on familiar topics and everyday situations',
  B1: 'Main points on familiar matters and simple explanations',
  B2: 'Fluent discussion and clear, detailed writing on many topics',
  C1: 'Flexible, effective language for academic and professional life',
  C2: 'Precise, natural expression in virtually every context',
}

export const LEVEL_INFO: Record<CEFRLevel, LevelInfo> = {
  'Pre-A1': { code: 'Pre-A1', name: 'Starter', band: 'Pre-A1', canDo: BAND_CAN_DO['Pre-A1'] },
  'A1.1': { code: 'A1.1', name: 'Beginner 1', band: 'A1', canDo: BAND_CAN_DO.A1 },
  'A1.2': { code: 'A1.2', name: 'Beginner 2', band: 'A1', canDo: BAND_CAN_DO.A1 },
  'A2.1': { code: 'A2.1', name: 'Elementary 1', band: 'A2', canDo: BAND_CAN_DO.A2 },
  'A2.2': { code: 'A2.2', name: 'Elementary 2', band: 'A2', canDo: BAND_CAN_DO.A2 },
  'B1.1': { code: 'B1.1', name: 'Pre-Intermediate 1', band: 'B1', canDo: BAND_CAN_DO.B1 },
  'B1.2': { code: 'B1.2', name: 'Pre-Intermediate 2', band: 'B1', canDo: BAND_CAN_DO.B1 },
  'B2.1': { code: 'B2.1', name: 'Intermediate 1', band: 'B2', canDo: BAND_CAN_DO.B2 },
  'B2.2': { code: 'B2.2', name: 'Intermediate 2', band: 'B2', canDo: BAND_CAN_DO.B2 },
  'C1.1': { code: 'C1.1', name: 'Advanced 1', band: 'C1', canDo: BAND_CAN_DO.C1 },
  'C1.2': { code: 'C1.2', name: 'Advanced 2', band: 'C1', canDo: BAND_CAN_DO.C1 },
  C2: { code: 'C2', name: 'Mastery', band: 'C2', canDo: BAND_CAN_DO.C2 },
}

export const LEVEL_LABELS: Record<CEFRLevel, string> = Object.fromEntries(
  CEFR_LEVELS.map((level) => [level, `${level} · ${LEVEL_INFO[level].name}`]),
) as Record<CEFRLevel, string>

/** Six-step broad band used by the LevelBadge meter (A1 → C2). */
export const CEFR_METER_BANDS: readonly CefrBand[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']

export function bandForCode(level: CEFRLevel | string): CefrBand {
  const info = LEVEL_INFO[level as CEFRLevel]
  if (info) return info.band
  const code = String(level || '').trim()
  if (code === 'Pre-A1') return 'Pre-A1'
  if (code.startsWith('A1')) return 'A1'
  if (code.startsWith('A2')) return 'A2'
  if (code.startsWith('B1')) return 'B1'
  if (code.startsWith('B2')) return 'B2'
  if (code.startsWith('C1')) return 'C1'
  return 'C2'
}

export function levelIndex(level: CEFRLevel): number {
  return CEFR_LEVELS.indexOf(level)
}

export function nextLevel(level: CEFRLevel): CEFRLevel | null {
  const idx = levelIndex(level)
  return idx >= 0 && idx < CEFR_LEVELS.length - 1 ? CEFR_LEVELS[idx + 1] : null
}

/** 1-based broad step for meters (Pre-A1/A1 = 1 … C2 = 6). */
export function levelStep(level: CEFRLevel): number {
  const band = bandForCode(level)
  if (band === 'Pre-A1') return 1
  const index = CEFR_METER_BANDS.indexOf(band)
  return Math.max(1, index + 1)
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
