import type { CSSProperties } from 'react'
import type { Skill } from '../types'

/**
 * CSS custom-property tokens for each core skill. They resolve to muted,
 * matte colours that adapt to the active light/dark theme (see index.css).
 */
export const SKILL_COLOR_VAR: Record<Skill, string> = {
  Speaking: '--skill-speaking',
  Grammar: '--skill-grammar',
  Vocabulary: '--skill-vocabulary',
  Reading: '--skill-reading',
  Listening: '--skill-listening',
  Writing: '--skill-writing',
}

/** Theme-aware CSS colour value for charts and inline styles. */
export function skillColor(skill: Skill): string {
  return `var(${SKILL_COLOR_VAR[skill]})`
}

/** Pre-built style object that sets `--skill-color` for skill-tinted elements. */
export function skillStyle(skill: Skill): CSSProperties {
  return { '--skill-color': skillColor(skill) } as CSSProperties
}

/** Lowercase key used for data attributes / gradient ids. */
export function skillKey(skill: Skill): string {
  return skill.toLowerCase()
}
