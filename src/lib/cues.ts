import type { SessionLog, SubskillCheck } from '../types'
import {
  RECAP_LABELS,
  TELEGRAM_RECAP_LABELS,
  subskillLabel,
  type ShareLang,
} from './i18n'

/**
 * Rule-based next-class cue from the red / yellow traffic lights rated in a
 * session. No AI call — deterministic, teacher-controlled wording.
 */
export function buildNextClassCue(checks: SubskillCheck[]): string | null {
  const red = checks.filter((check) => check.rating === 'red')
  const yellow = checks.filter((check) => check.rating === 'yellow')
  if (red.length === 0 && yellow.length === 0) return null

  const primary = red[0] ?? yellow[0]
  const secondary = (red.length > 1 ? red[1] : yellow.length > 1 ? yellow[1] : null) ?? null

  const opening =
    red.length > 0
      ? `Warm-up: re-teach “${primary.label}” with a short model, then one quick check.`
      : `Warm-up: a quick “${primary.label}” drill, then ask for one example in context.`

  if (!secondary) return opening
  return `${opening} Follow with “${secondary.label}”.`
}

/** Labels of sub-skills rated green in a session (newest wins first). */
export function greenWins(checks: SubskillCheck[], limit = 3): string[] {
  const seen = new Set<string>()
  const wins: string[] = []
  checks.forEach((check) => {
    if (check.rating !== 'green') return
    const key = check.label.trim()
    if (!key || seen.has(key)) return
    seen.add(key)
    wins.push(key)
  })
  return wins.slice(0, limit)
}

/** One-line focus suggestion for recap / share cards. */
export function nextFocusFromChecks(checks: SubskillCheck[]): string | null {
  const red = checks.find((check) => check.rating === 'red')
  if (red) return red.label
  const yellow = checks.find((check) => check.rating === 'yellow')
  if (yellow) return yellow.label
  return null
}

/** Same as greenWins, but localised (Burmese uses the known sub-skill id map). */
export function greenWinChecks(
  checks: SubskillCheck[],
  lang: ShareLang,
  limit = 3,
): Array<{ id: string; label: string; display: string }> {
  const seen = new Set<string>()
  const wins: Array<{ id: string; label: string; display: string }> = []
  checks.forEach((check) => {
    if (check.rating !== 'green') return
    const key = check.label.trim()
    if (!key || seen.has(key)) return
    seen.add(key)
    wins.push({ id: check.id, label: check.label, display: subskillLabel(check, lang) })
  })
  return wins.slice(0, limit)
}

/** Compact recap text ready for the clipboard. */
export function buildSessionRecap(
  session: SessionLog,
  studentName?: string,
  lang: ShareLang = 'en',
): string {
  const labels = RECAP_LABELS[lang]
  const checks = session.subskillChecks ?? []
  const englishTopic = session.lessonTopic || session.task || labels.sessionFallback
  const topic = lang === 'my' && !session.lessonTopic && !session.task ? labels.sessionFallback : englishTopic
  const wins = greenWinChecks(checks, lang)

  let focusSource: string | null = session.nextLessonTopic || null
  if (!focusSource) {
    const red = checks.find((check) => check.rating === 'red')
    const yellow = checks.find((check) => check.rating === 'yellow')
    const focusCheck = red ?? yellow
    focusSource = focusCheck ? subskillLabel(focusCheck, lang) : null
  }
  if (!focusSource) {
    focusSource = session.nextClassCue || labels.continueFocus
  }

  const lines = [
    `${studentName ? `${studentName} — ` : ''}${topic}`,
    `${labels.greenWins}: ${wins.length > 0 ? wins.map((win) => win.display).join(', ') : labels.noGreen}`,
    `${labels.nextFocus}: ${focusSource}`,
  ]
  if (session.nextClassCue) lines.push(`${labels.cue}: ${session.nextClassCue}`)
  return lines.join('\n')
}

export interface TelegramRecapInput {
  studentName?: string | null
  topic?: string | null
  wins: string[]
  nextFocus?: string | null
  lang?: ShareLang
}

/** Clean 3-line Telegram summary: Topic, Wins, Next Focus. */
export function buildTelegramRecap({
  studentName,
  topic,
  wins,
  nextFocus,
  lang = 'en',
}: TelegramRecapInput): string {
  const labels = TELEGRAM_RECAP_LABELS[lang]
  const topicText = [studentName, topic].filter(Boolean).join(' — ') || labels.defaultTopic
  const winText = wins.length > 0 ? wins.slice(0, 3).join(', ') : labels.defaultWins
  return [
    `${labels.topic}: ${topicText}`,
    `${labels.wins}: ${winText}`,
    `${labels.nextFocus}: ${nextFocus || labels.defaultFocus}`,
  ].join('\n')
}
