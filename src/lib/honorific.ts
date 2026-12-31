import type { TeacherHonorific } from '../types'

export interface TeacherHonorificLabels {
  en: string
  my: string
}

const LEADING_HONORIFIC = /^(?:sayar(?:ma)?|ဆရာမ?)[\s,.\-–—]+/i

/** Bilingual teacher honorific, defaulting gently to Sayar / ဆရာ. */
export function getTeacherHonorific(honorific?: TeacherHonorific): TeacherHonorificLabels {
  if (honorific === 'sayarma') {
    return { en: 'Sayarma', my: 'ဆရာမ' }
  }
  return { en: 'Sayar', my: 'ဆရာ' }
}

/** Remove a leading honorific so greetings and report headers never duplicate it. */
export function stripLeadingHonorific(name: string): string {
  return name.trim().replace(LEADING_HONORIFIC, '').trim()
}

/** First name for the Dashboard greeting, without a duplicated honorific. */
export function getTeacherFirstName(name?: string | null): string {
  const cleaned = stripLeadingHonorific(name ?? '')
  if (!cleaned) return ''
  return cleaned.split(/\s+/)[0] ?? ''
}

/** "Sayar / ဆရာ Peter" style line for report attribution. */
export function formatTeacherAttribution(
  name?: string | null,
  honorific?: TeacherHonorific,
): string {
  const labels = getTeacherHonorific(honorific)
  const rawName = (name ?? '').trim() || 'Sayar Peter'
  const cleaned = stripLeadingHonorific(rawName) || rawName
  return `${labels.en} / ${labels.my} ${cleaned}`
}
