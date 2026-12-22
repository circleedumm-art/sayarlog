export function classNames(
  ...inputs: Array<string | false | null | undefined>
): string {
  return inputs.filter(Boolean).join(' ')
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function average(values: number[]): number {
  if (values.length === 0) return 0
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

/* ----------------------------- dates ----------------------------- */

/** Local YYYY-MM-DD (not UTC, so evening sessions stay on the right day). */
export function toDateInput(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function todayInputValue(): string {
  return toDateInput(new Date())
}

export function parseISODate(date: string): Date {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(year, (month ?? 1) - 1, day ?? 1)
}

/** Shift a YYYY-MM-DD date by a number of calendar days. */
export function addDaysInput(dateISO: string, days: number): string {
  const date = parseISODate(dateISO)
  date.setDate(date.getDate() + days)
  return toDateInput(date)
}

const DATE_FMT: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }
const SHORT_FMT: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }

export function formatDate(date: string, options: Intl.DateTimeFormatOptions = DATE_FMT): string {
  return parseISODate(date).toLocaleDateString('en-GB', options)
}

export function formatShortDate(date: string): string {
  return formatDate(date, SHORT_FMT)
}

export function formatRelativeDate(date: string): string {
  const target = parseISODate(date)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const diffDays = Math.round((today.getTime() - target.getTime()) / 86_400_000)
  if (diffDays === 0) return 'Today'
  if (diffDays === 1) return 'Yesterday'
  if (diffDays > 1 && diffDays < 7) return `${diffDays} days ago`
  return formatDate(date)
}

/* ----------------------------- strings ----------------------------- */

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  return parts
    .slice(0, 2)
    .map((part) => Array.from(part)[0]?.toUpperCase() ?? '')
    .join('')
}

export function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

/** Drop keys whose value is undefined — Firestore rejects undefined fields. */
export function compact<T extends object>(value: T): T {
  return Object.fromEntries(
    Object.entries(value).filter(([, entry]) => entry !== undefined),
  ) as T
}
