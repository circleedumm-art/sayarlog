import type { FestivalId, FestivalPreference } from '../types'

export interface FestivalDefinition {
  id: FestivalId
  label: string
  tagline: string
  dateRule: string
  /** Two-character symbol used for the Settings preview chip */
  symbol: string
}

export const FESTIVAL_DEFINITIONS: Record<FestivalId, FestivalDefinition> = {
  christmas: {
    id: 'christmas',
    label: 'Christmas',
    tagline: 'Soft snow and evergreen warmth',
    dateRule: 'Dec 24–26 · 3 days',
    symbol: '❄',
  },
  newyear: {
    id: 'newyear',
    label: 'New Year',
    tagline: 'Golden confetti and fresh starts',
    dateRule: 'Dec 31–Jan 2 · 3 days',
    symbol: '✦',
  },
  valentine: {
    id: 'valentine',
    label: "Valentine's Day",
    tagline: 'Floating hearts and gentle rose light',
    dateRule: 'Feb 13–15 · 3 days',
    symbol: '♥',
  },
  thadingyut: {
    id: 'thadingyut',
    label: 'Thadingyut',
    tagline: 'Lantern glow for the end of Buddhist Lent',
    // Full moon of Thadingyut (ME month 7, 15th waxing) computed below.
    dateRule: 'Lunar full moon ±1 day',
    symbol: '✦',
  },
  thingyan: {
    id: 'thingyan',
    label: 'Thingyan',
    tagline: 'Cool water drops for the Myanmar New Year',
    dateRule: 'Apr 13–17 · 5 days',
    symbol: '❖',
  },
  teachersday: {
    id: 'teachersday',
    label: "Teachers' Day",
    tagline: 'A quiet thank-you to teachers everywhere',
    // Documented fallback: Myanmar Teachers' Day is commonly listed on
    // October 5; an exact lunar rule is not consistently published, so this
    // fixed date plus the Settings manual preview covers it.
    dateRule: 'Oct 4–6 · 3 days',
    symbol: '✎',
  },
}

export const FESTIVAL_LIST: FestivalDefinition[] = [
  FESTIVAL_DEFINITIONS.christmas,
  FESTIVAL_DEFINITIONS.newyear,
  FESTIVAL_DEFINITIONS.valentine,
  FESTIVAL_DEFINITIONS.thadingyut,
  FESTIVAL_DEFINITIONS.thingyan,
  FESTIVAL_DEFINITIONS.teachersday,
]

/* -------------------- Myanmar lunar calendar (Thadingyut) ---------------- */
/**
 * Compact modern-era Myanmar calendrical calculation for the full moon day
 * of Thadingyut (ME month 7). Based on the Makaranta/Thandeikta constants
 * used by Myanmar calendar libraries (works for modern years, ME ≥ 1312).
 */
const MY_SOLAR_YEAR = 1577917828 / 4320000
const MY_LUNAR_MONTH = 1577917828 / 53433336
const MY_EPOCH = 1954168.050623
const MODERN_ERA = {
  WO: -0.5,
  NM: 8,
  fme: [[1377, 1]] as Array<[number, number]>,
  wte: [
    [1344, 1],
    [1345, 0],
  ] as Array<[number, number]>,
}

function exceptionFor(list: Array<[number, number]>, my: number): number | null {
  const found = list.find(([year]) => year === my)
  return found ? found[1] : null
}

function checkWatat(my: number): { fm: number; watat: number } {
  const { NM, WO, fme, wte } = MODERN_ERA
  const threshold = (MY_SOLAR_YEAR / 12 - MY_LUNAR_MONTH) * (12 - NM)
  let excess = (MY_SOLAR_YEAR * (my + 3739)) % MY_LUNAR_MONTH
  if (excess < threshold) excess += MY_LUNAR_MONTH
  let fm = Math.round(
    MY_SOLAR_YEAR * my + MY_EPOCH - excess + 4.5 * MY_LUNAR_MONTH + WO,
  )
  const watatThreshold = MY_LUNAR_MONTH - (MY_SOLAR_YEAR / 12 - MY_LUNAR_MONTH) * NM
  let watat = excess >= watatThreshold ? 1 : 0
  const watatException = exceptionFor(wte, my)
  if (watatException !== null) watat = watatException
  if (watat) {
    const fmException = exceptionFor(fme, my)
    if (fmException !== null) fm += fmException
  }
  return { fm, watat }
}

function checkMyanmarYear(my: number): { myt: number; tg1: number } {
  const y2 = checkWatat(my)
  let myt = y2.watat
  let yd = 1
  let y1 = checkWatat(my - yd)
  while (y1.watat === 0 && yd < 3) {
    yd += 1
    y1 = checkWatat(my - yd)
  }
  if (myt) {
    const nd = (y2.fm - y1.fm) % 354
    myt = Math.floor(nd / 31) + 1
  }
  return { myt, tg1: y1.fm + 354 * yd - 102 }
}

function myanmarToJdn(my: number, mm: number, mp: number, fd: number): number {
  const yo = checkMyanmarYear(my)
  const b = Math.floor(yo.myt / 2)
  const c = yo.myt === 0 ? 1 : 0
  let mml = 30 - (mm % 2)
  if (mm === 3) mml += b
  const m1 = mp % 2
  const m2 = Math.floor(mp / 2)
  const md = m1 * (15 + m2 * (mml - 15)) + (1 - m1) * (fd + 15 * m2)
  let adjusted = mm
  adjusted += 4 - Math.floor((adjusted + 15) / 16) * 4 + Math.floor((adjusted + 12) / 16)
  let dd =
    md +
    Math.floor(29.544 * adjusted - 29.26) -
    c * Math.floor((adjusted + 11) / 16) * 30 +
    b * Math.floor((adjusted + 12) / 16)
  return dd + yo.tg1 - 1
}

/** Convert a Julian day number to a Gregorian YYYY-MM-DD string. */
function jdnToIso(jdn: number): string {
  const a = jdn + 32044
  const b = Math.floor((4 * a + 3) / 146097)
  const c = a - Math.floor((146097 * b) / 4)
  const d = Math.floor((4 * c + 3) / 1461)
  const e = c - Math.floor((1461 * d) / 4)
  const m = Math.floor((5 * e + 2) / 153)
  const day = e - Math.floor((153 * m + 2) / 5) + 1
  const month = m + 3 - 12 * Math.floor(m / 10)
  const year = 100 * b + d - 4800 + Math.floor(m / 10)
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/** Gregorian date of the full moon day of Thadingyut for a Gregorian year. */
export function thadingyutDate(year: number): string {
  // Myanmar year for October/November of `year` is year - 638.
  const my = year - 638
  return jdnToIso(myanmarToJdn(my, 7, 1, 15))
}

function isoFromDate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** Convert a YYYY-MM-DD local date into an integer day index (UTC-safe). */
function isoDayNumber(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number)
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000)
}

/** True when `iso` falls within `[startIso, endIso]` inclusive (lexicographic ISO order). */
function isoWithin(iso: string, startIso: string, endIso: string): boolean {
  return iso >= startIso && iso <= endIso
}

/** True when `iso` is within ±radius days of the anchor local date. */
function isoNear(iso: string, anchorIso: string, radius: number): boolean {
  return Math.abs(isoDayNumber(iso) - isoDayNumber(anchorIso)) <= radius
}

/** All festival ids active on a local YYYY-MM-DD calendar date. */
export function festivalsOnDate(iso: string): FestivalId[] {
  const [yearText, monthText, dayText] = iso.split('-')
  const year = Number(yearText)
  const month = Number(monthText)
  const day = Number(dayText)
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return []
  const active: FestivalId[] = []

  // Christmas: Dec 24–26 (3 local days)
  if (month === 12 && day >= 24 && day <= 26) active.push('christmas')

  // New Year: Dec 31 – Jan 2 (3 local days across the year boundary)
  if ((month === 12 && day === 31) || (month === 1 && day >= 1 && day <= 2)) {
    active.push('newyear')
  }

  // Valentine's Day: Feb 13–15 (3 local days)
  if (month === 2 && day >= 13 && day <= 15) active.push('valentine')

  // Thingyan: Apr 13–17 (5 local days)
  if (month === 4 && day >= 13 && day <= 17) active.push('thingyan')

  // Teachers' Day: Oct 4–6 (3 local days)
  if (month === 10 && day >= 4 && day <= 6) active.push('teachersday')

  // Thadingyut: full moon day ±1 local day (3 days). Check neighbouring
  // Gregorian years too so the window stays robust around year edges.
  const nearFullMoon = [year - 1, year, year + 1].some((y) =>
    isoNear(iso, thadingyutDate(y), 1),
  )
  if (nearFullMoon) active.push('thadingyut')

  return active
}

/**
 * Resolve which festival overlay should show for a preference/date pair.
 * `auto` uses the calendar date; a specific id previews/overrides it; `off`
 * disables overlays completely.
 */
export function resolveActiveFestival(
  mode: FestivalPreference,
  date: Date = new Date(),
): FestivalId | null {
  if (mode === 'off') return null
  if (mode !== 'auto') return mode
  return festivalsOnDate(isoFromDate(date))[0] ?? null
}

/** Shift an ISO local date by a whole number of days. */
function shiftIso(iso: string, deltaDays: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  date.setDate(date.getDate() + deltaDays)
  return isoFromDate(date)
}

/** Fixed multi-day windows: start ISO for a given Gregorian year. */
function fixedWindowStart(id: Exclude<FestivalId, 'thadingyut'>, year: number): string | null {
  switch (id) {
    case 'christmas':
      return `${year}-12-24`
    case 'newyear':
      return `${year}-12-31`
    case 'valentine':
      return `${year}-02-13`
    case 'thingyan':
      return `${year}-04-13`
    case 'teachersday':
      return `${year}-10-04`
  }
}

/**
 * Next occurrence (window start) of each festival, used by the Settings
 * preview. Multi-day windows return the first active local day; if the
 * current date already sits inside the window, today is returned.
 */
export function nextFestivalDate(id: FestivalId, from: Date = new Date()): string {
  const year = from.getFullYear()
  const todayIso = isoFromDate(from)

  if (id === 'thadingyut') {
    const windows = [year - 1, year, year + 1].map((y) => ({
      start: shiftIso(thadingyutDate(y), -1),
      end: shiftIso(thadingyutDate(y), 1),
    }))
    const active = windows.find((w) => isoWithin(todayIso, w.start, w.end))
    if (active) return todayIso
    const upcoming = windows.find((w) => w.start >= todayIso)
    return upcoming ? upcoming.start : shiftIso(thadingyutDate(year + 2), -1)
  }

  // Check the previous, current and next year's windows: Jan 1–2 belongs to
  // the window that started Dec 31 of the previous year.
  const windows = [year - 1, year, year + 1]
    .map((candidateYear) => {
      const start = fixedWindowStart(id, candidateYear)
      return start ? { start, end: shiftIso(start, id === 'thingyan' ? 4 : 2) } : null
    })
    .filter((w): w is { start: string; end: string } => w !== null)
  const active = windows.find((w) => isoWithin(todayIso, w.start, w.end))
  if (active) return todayIso
  const upcoming = windows.find((w) => w.start >= todayIso)
  return upcoming?.start ?? fixedWindowStart(id, year + 2) ?? todayIso
}
