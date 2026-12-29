import type { SessionVocabItem, VocabEntry } from '../types'

/** Canonical dedupe key for a vocabulary term. */
export function normalizeVocabKey(term: string): string {
  return term.replace(/\s+/g, ' ').trim().toLowerCase()
}

/**
 * Parse one vocabulary line. Supports `term = meaning`, `term: meaning`,
 * `term - meaning`, `term — meaning`, tab-separated, and bullet prefixes.
 * A line with only a term is accepted with an empty meaning.
 */
export function parseVocabLine(line: string): SessionVocabItem | null {
  const cleaned = line
    .replace(/^\s*(?:[-*•]+|\d+[.)])\s*/, '')
    .replace(/\s+$/, '')
  if (!cleaned.trim()) return null
  const match = cleaned.match(/^(.*?)(?:\t|\s+(?:=>|->|=|—|–|-)\s+|\s*[:=]\s*)(.*)$/)
  const term = (match ? match[1] : cleaned).replace(/\s+/g, ' ').trim()
  const meaning = (match ? match[2] : '').replace(/\s+/g, ' ').trim()
  if (!term) return null
  return meaning ? { term, meaning } : { term, meaning: '' }
}

/** Parse a multi-line textarea into vocabulary items. */
export function parseVocabLines(text: string): SessionVocabItem[] {
  const items: SessionVocabItem[] = []
  const seen = new Set<string>()
  text.split(/\r?\n/).forEach((line) => {
    const parsed = parseVocabLine(line)
    if (!parsed) return
    const key = normalizeVocabKey(parsed.term)
    if (!key || seen.has(key)) return
    seen.add(key)
    items.push(parsed)
  })
  return items
}

/** Active vocabulary entries deduped by normalizedKey (newest wins). */
export function dedupeVocabEntries(entries: readonly VocabEntry[]): VocabEntry[] {
  const byKey = new Map<string, VocabEntry>()
  entries
    .filter((entry) => entry.deleted !== true)
    .slice()
    .sort((a, b) => (a.updatedAt ?? a.createdAt ?? '').localeCompare(b.updatedAt ?? b.createdAt ?? ''))
    .forEach((entry) => {
      const key = entry.normalizedKey || normalizeVocabKey(entry.term)
      if (!key) return
      const previous = byKey.get(key)
      if (!previous) {
        byKey.set(key, { ...entry, studentIds: [...new Set(entry.studentIds ?? [])] })
        return
      }
      const latest = { ...previous, ...entry }
      latest.studentIds = [...new Set([...(previous.studentIds ?? []), ...(entry.studentIds ?? [])])]
      latest.sessionIds = [
        ...new Set([...(previous.sessionIds ?? []), ...(entry.sessionIds ?? [])]),
      ]
      if (!latest.createdAt && previous.createdAt) latest.createdAt = previous.createdAt
      byKey.set(key, latest)
    })
  return [...byKey.values()]
}

/** True when text contains Myanmar Unicode script (for font-safe rendering). */
export function hasMyanmarScript(text: string): boolean {
  return /[\u1000-\u109F\uAA60-\uAA7F]/.test(text)
}
