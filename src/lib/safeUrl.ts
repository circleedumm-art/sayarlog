/**
 * Normalizes user-entered URLs for external links (Slides, Exam links).
 * - Allows `https://` and `http://` (upgrades bare `example.com/...` to `https://...`).
 * - Blocks `javascript:`, `data:`, `vbscript:`, `file:`, and protocol-relative `//...` URLs.
 */
export function normalizeSafeUrl(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  if (trimmed.startsWith('//')) return null

  const lower = trimmed.toLowerCase()
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('file:')
  ) {
    return null
  }

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  try {
    const parsed = new URL(candidate)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null
    return parsed.toString()
  } catch {
    return null
  }
}
