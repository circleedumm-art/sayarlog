import {
  DEFAULT_CLASS_SOURCE,
  STANDARD_CLASS_SOURCES,
  type ClassSource,
  type School,
  type Student,
} from '../types'

export const CLASS_SOURCES: readonly ClassSource[] = STANDARD_CLASS_SOURCES
export const DEFAULT_FOCUS_SKILLS = ['Speaking', 'Grammar'] as const

export interface SourceInfo {
  label: string
  hint: string
}

export const SOURCE_INFO: Record<string, SourceInfo> = {
  SLM: {
    label: 'SLM',
    hint: '1-on-1 school track — grammar and speaking',
  },
  'Self Study MM': {
    label: 'Self Study MM',
    hint: 'Myanmar self-study programme',
  },
  N2LS: {
    label: 'N2LS',
    hint: 'Community school sessions',
  },
  Private: {
    label: 'Private',
    hint: 'Private tuition',
  },
}

export function sourceHint(source: ClassSource): string {
  return SOURCE_INFO[source]?.hint ?? 'Custom class source'
}

export function normalizeClassSource(
  value: unknown,
  fallback: ClassSource = DEFAULT_CLASS_SOURCE,
): ClassSource {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : fallback
}

/** Unique list of standard sources plus any custom sources present in data. */
export function collectSources(
  ...items: Array<{ source?: string | null } | string | null | undefined>
): ClassSource[] {
  const present = new Set<ClassSource>(STANDARD_CLASS_SOURCES)
  items.forEach((item) => {
    const value = typeof item === 'string' ? item : item?.source
    if (typeof value === 'string' && value.trim()) present.add(value.trim())
  })
  return [
    ...STANDARD_CLASS_SOURCES,
    ...[...present].filter((source) => !(STANDARD_CLASS_SOURCES as readonly string[]).includes(source)),
  ]
}

export function effectiveStudentSource(student?: Student | null, school?: School | null): ClassSource {
  return normalizeClassSource(student?.source, normalizeClassSource(school?.source, DEFAULT_CLASS_SOURCE))
}

export function sessionSourceFallback(
  studentId: string,
  students: Student[],
  schools: School[],
): ClassSource {
  const student = students.find((item) => item.id === studentId)
  const school = student ? schools.find((item) => item.id === student.schoolId) : undefined
  return effectiveStudentSource(student, school)
}
