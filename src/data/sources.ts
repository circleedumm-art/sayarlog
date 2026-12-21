import {
  DEFAULT_SCHOOL_TAG,
  DEFAULT_SCHOOL_TAGS,
  type ClassSource,
  type School,
  type SchoolTag,
  type Student,
} from '../types'

export const DEFAULT_FOCUS_SKILLS = ['Speaking', 'Grammar'] as const

/** Legacy class-source codes mapped to the default school tags. */
export const LEGACY_SOURCE_TAG_MAP: Record<string, string> = {
  SLM: 'private',
  'Self Study MM': 'centre',
  N2LS: 'club',
  General: 'school',
  Cohort: 'school',
  Workshop: 'centre',
  Private: 'private',
  School: 'school',
  Centre: 'centre',
  Center: 'centre',
  Club: 'club',
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** Human-friendly fallback label for an unknown tag id. */
export function prettifyTagLabel(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return 'School tag'
  if (LEGACY_SOURCE_TAG_MAP[trimmed]) {
    const mapped = DEFAULT_SCHOOL_TAGS.find((tag) => tag.id === LEGACY_SOURCE_TAG_MAP[trimmed])
    if (mapped) return mapped.label
  }
  return trimmed
    .replace(/^custom-/, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase())
}

/**
 * Normalize any stored school-tag value (legacy code, default label, custom id)
 * into a tag id. Unknown values are preserved so custom tags never disappear.
 */
export function normalizeClassSource(
  value: unknown,
  fallback: ClassSource = DEFAULT_SCHOOL_TAG,
): ClassSource {
  if (typeof value !== 'string') return fallback
  const trimmed = value.trim()
  if (!trimmed) return fallback
  if (LEGACY_SOURCE_TAG_MAP[trimmed]) return LEGACY_SOURCE_TAG_MAP[trimmed]
  const lower = trimmed.toLowerCase()
  const match = DEFAULT_SCHOOL_TAGS.find(
    (tag) => tag.id === lower || tag.label.toLowerCase() === lower,
  )
  if (match) return match.id
  if (LEGACY_SOURCE_TAG_MAP[lower]) return LEGACY_SOURCE_TAG_MAP[lower]
  return trimmed
}

/** Find a tag definition for a stored value, falling back to a neutral badge. */
export function resolveSchoolTag(source: unknown, tags: readonly SchoolTag[]): SchoolTag {
  const raw = typeof source === 'string' ? source.trim() : ''
  const id = normalizeClassSource(raw || DEFAULT_SCHOOL_TAG)
  const direct = tags.find((tag) => tag.id === id)
  if (direct) return direct
  const byLabel = tags.find(
    (tag) =>
      tag.label.toLowerCase() === raw.toLowerCase() ||
      tag.label.toLowerCase() === id.toLowerCase(),
  )
  if (byLabel) return byLabel
  return {
    id,
    label: prettifyTagLabel(raw || id),
    emoji: '🏷️',
    hint: 'Custom school tag',
  }
}

export function sourceHint(
  source: ClassSource,
  tags: readonly SchoolTag[] = DEFAULT_SCHOOL_TAGS,
): string {
  return resolveSchoolTag(source, tags).hint ?? 'School tag'
}

/** Unique list of default tag ids + custom tag ids + any tag ids present in data. */
export function collectSources(
  ...items: Array<
    | { source?: string | null }
    | string
    | null
    | undefined
    | readonly SchoolTag[]
  >
): ClassSource[] {
  const present = new Set<ClassSource>(DEFAULT_SCHOOL_TAGS.map((tag) => tag.id))
  items.forEach((item) => {
    if (!item) return
    if (typeof item === 'string') {
      if (item.trim()) present.add(normalizeClassSource(item))
      return
    }
    if (Array.isArray(item)) {
      ;(item as readonly SchoolTag[]).forEach((tag) => {
        if (tag && typeof tag.id === 'string' && tag.id.trim()) present.add(tag.id)
      })
      return
    }
    const value = (item as { source?: string | null }).source
    if (typeof value === 'string' && value.trim()) present.add(normalizeClassSource(value))
  })
  return [...present]
}

export function effectiveStudentSource(
  student?: Student | null,
  school?: School | null,
): ClassSource {
  return normalizeClassSource(
    student?.source,
    normalizeClassSource(school?.source, DEFAULT_SCHOOL_TAG),
  )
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

/** Generate a stable, unique custom tag id from its label. */
export function makeSchoolTagId(label: string, existing: readonly SchoolTag[]): string {
  const base = slugify(label) || 'tag'
  const taken = new Set(existing.map((tag) => tag.id))
  if (!taken.has(base)) return base
  let suffix = 2
  while (taken.has(`${base}-${suffix}`)) suffix += 1
  return `${base}-${suffix}`
}
