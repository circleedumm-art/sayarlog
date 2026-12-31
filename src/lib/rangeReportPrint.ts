import type {
  AttendanceStatus,
  CustomDiagnosticCheck,
  Skill,
  Student,
  TeacherHonorific,
} from '../types'
import {
  FEATURE_COPY,
  REPORT_COPY,
  assessmentSubskillLabel,
  diagnosticLabel,
  skillLabel,
  type ShareLang,
} from './i18n'
import { getTeacherHonorific, stripLeadingHonorific } from './honorific'
import { formatNumber } from './myanmarDigits'
import { hasMyanmarScript } from './vocab'
import { todayInputValue } from './utils'

export interface RangeReportPrintSession {
  id: string
  dateLabel: string
  topic: string
  durationMin: number
  attendance: AttendanceStatus
  isExam?: boolean
  examTitle?: string
  skills: Array<{ skill: Skill; percentage: number | null }>
}

export interface RangeReportPrintInput {
  student: Student
  groupName?: string
  tagLabel?: string
  lang: ShareLang
  teacherName: string
  honorific?: TeacherHonorific
  myanmarNumerals?: boolean
  dateLabel: string
  sessionsCount: number
  totalMinutes: number
  attendanceRate: number | null
  assessedSkills: Array<{ skill: Skill; average: number }>
  strongest: { skill: Skill; average: number } | null
  trend: Array<{ label: string; score: number }>
  strengths: string[]
  target: string | null
  sessions: RangeReportPrintSession[]
  vocabulary: Array<{ term: string; meaning: string; example?: string }>
  homeworkNotes: Array<{ id: string; dateLabel: string; note: string }>
  notes?: string
  flaggedErrors: string[]
  selectedSubskills: string[]
  flaggedDiagnosticIds: string[]
  customDiagnostics?: CustomDiagnosticCheck[]
  includeNotes: boolean
  includeFlags: boolean
  origin: string
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function scriptSafe(value: string): string {
  const escaped = escapeHtml(value)
  return hasMyanmarScript(value)
    ? `<span lang="my" class="my">${escaped}</span>`
    : escaped
}

function renderSection(title: string, body: string): string {
  return `<section><h2>${scriptSafe(title)}</h2>${body}</section>`
}

/** Build a standalone, print-ready HTML document for the session-range PDF. */
export function buildRangeReportPrintHtml(input: RangeReportPrintInput): string {
  const copy = REPORT_COPY[input.lang]
  const fieldCopy = FEATURE_COPY[input.lang].vocabulary.manager.fields
  const lang = input.lang
  const num = (value: number | string) =>
    formatNumber(value, input.myanmarNumerals === true)
  const honorific = getTeacherHonorific(input.honorific)
  const rawTeacherName = (input.teacherName || 'Sayar Peter').trim()
  const teacherName = stripLeadingHonorific(rawTeacherName) || rawTeacherName
  const identityParts = [
    `${scriptSafe(copy.levelLabel)}: ${escapeHtml(input.student.level)}`,
    `${scriptSafe(copy.targetLabel)}: ${escapeHtml(input.student.targetLevel)}`,
    input.groupName
      ? `${scriptSafe(copy.groupLabel)}: ${scriptSafe(input.groupName)}`
      : `${scriptSafe(copy.groupLabel)}: ${scriptSafe(copy.unassignedGroup)}`,
    input.tagLabel ? scriptSafe(input.tagLabel) : '',
  ].filter(Boolean)

  const summary = `<div class="stats">
    <div class="stat"><span>${scriptSafe(copy.range.sessionsInRange)}</span><strong>${num(input.sessionsCount)}</strong></div>
    <div class="stat"><span>${scriptSafe(copy.range.durationLabel)}</span><strong>${escapeHtml(num(copy.daily.minutes(input.totalMinutes)))}</strong></div>
    <div class="stat"><span>${scriptSafe(copy.attendance)}</span><strong>${
      input.attendanceRate === null ? '—' : `${num(input.attendanceRate)}%`
    }</strong></div>
  </div>`

  const skillsBody =
    input.assessedSkills.length > 0
      ? `<div class="grid">${input.assessedSkills
          .map(
            (stat) =>
              `<div class="meter"><span>${scriptSafe(skillLabel(stat.skill, lang))}</span><strong>${num(stat.average)}%</strong></div>`,
          )
          .join('')}</div>`
      : `<p class="muted">${scriptSafe(copy.noSkills)}</p>`

  const trendBody =
    input.trend.length > 0
      ? `<div class="trend">${input.trend
          .map(
            (point) =>
              `<div class="bar"><i style="height:${Math.max(6, Math.min(100, point.score))}%"></i><span>${escapeHtml(point.label)}</span><b>${num(point.score)}%</b></div>`,
          )
          .join('')}</div>`
      : `<p class="muted">${scriptSafe(copy.noTrend)}</p>`

  const strengthsBody =
    input.strengths.length > 0
      ? `<ul class="chips">${input.strengths
          .map((win) => `<li>${scriptSafe(win)}</li>`)
          .join('')}</ul>`
      : `<p class="muted">${scriptSafe(copy.noStrengths)}</p>`

  const focusBody = `<p class="focus">${scriptSafe(input.target || copy.range.noFocus)}</p>`

  const sessionsBody =
    input.sessions.length > 0
      ? `<table><thead><tr>
          <th>${scriptSafe(copy.range.dateColumn)}</th>
          <th>${scriptSafe(copy.daily.lessonTopic)}</th>
          <th>${scriptSafe(copy.daily.skillsTitle)}</th>
          <th>${scriptSafe(copy.daily.duration)}</th>
          <th>${scriptSafe(copy.attendance)}</th>
        </tr></thead><tbody>${input.sessions
          .map((session) => {
            const skillText =
              session.skills.length > 0
                ? session.skills
                    .map(
                      (item) =>
                        `${skillLabel(item.skill, lang)}${
                          item.percentage === null ? '' : ` ${num(item.percentage)}%`
                        }`,
                    )
                    .join(' · ')
                : '—'
            const examBadge = session.isExam
              ? `<span class="badge">${scriptSafe(session.examTitle || copy.examLabel)}</span>`
              : ''
            return `<tr>
              <td class="nowrap">${escapeHtml(session.dateLabel)}</td>
              <td>${scriptSafe(session.topic || '—')} ${examBadge}</td>
              <td>${scriptSafe(skillText)}</td>
              <td class="nowrap">${escapeHtml(num(copy.daily.minutes(session.durationMin)))}</td>
              <td class="nowrap">${scriptSafe(copy.attendanceStatus[session.attendance])}</td>
            </tr>`
          })
          .join('')}</tbody></table>`
      : `<p class="muted">${scriptSafe(copy.range.noSessions)}</p>`

  const vocabularyBody =
    input.vocabulary.length > 0
      ? `<table><thead><tr>
          <th>${scriptSafe(fieldCopy.term)}</th>
          <th>${scriptSafe(fieldCopy.meaning)}</th>
          <th>${scriptSafe(fieldCopy.example)}</th>
        </tr></thead><tbody>${input.vocabulary
          .map(
            (item) =>
              `<tr><td class="term">${scriptSafe(item.term)}</td><td>${scriptSafe(
                item.meaning || '—',
              )}</td><td class="muted">${scriptSafe(item.example || '')}</td></tr>`,
          )
          .join('')}</tbody></table>`
      : `<p class="muted">${scriptSafe(copy.range.noVocabulary)}</p>`

  const homeworkBody =
    input.homeworkNotes.length > 0
      ? `<table><thead><tr>
          <th>${scriptSafe(copy.range.dateColumn)}</th>
          <th>${scriptSafe(copy.daily.homework)}</th>
        </tr></thead><tbody>${input.homeworkNotes
          .map(
            (item) =>
              `<tr><td class="nowrap">${escapeHtml(item.dateLabel)}</td><td>${scriptSafe(item.note)}</td></tr>`,
          )
          .join('')}</tbody></table>`
      : `<p class="muted">${scriptSafe(copy.range.noHomework)}</p>`

  const subskillsBody =
    input.selectedSubskills.length > 0
      ? `<ul class="chips">${input.selectedSubskills
          .map((id) => `<li>${scriptSafe(assessmentSubskillLabel(id, lang))}</li>`)
          .join('')}</ul>`
      : `<p class="muted">${scriptSafe(copy.noSelectedSubskills)}</p>`

  const diagnosticsBody =
    input.flaggedDiagnosticIds.length > 0
      ? `<ul class="chips">${input.flaggedDiagnosticIds
          .map(
            (id) =>
              `<li>${scriptSafe(
                diagnosticLabel(id, lang, input.customDiagnostics),
              )}</li>`,
          )
          .join('')}</ul>`
      : `<p class="muted">${scriptSafe(copy.noFlaggedDiagnostics)}</p>`

  const notesBlock =
    input.includeNotes && input.notes?.trim()
      ? renderSection(copy.notesTitle, `<p class="notes">${scriptSafe(input.notes)}</p>`)
      : ''

  const flagsBlock = input.includeFlags
    ? renderSection(
        copy.errorFlagsTitle,
        input.flaggedErrors.length > 0
          ? `<ul class="chips danger">${input.flaggedErrors
              .map((flag) => `<li>${scriptSafe(flag)}</li>`)
              .join('')}</ul>`
          : `<p class="muted">${scriptSafe(copy.noErrorFlags)}</p>`,
      )
    : ''

  const flagsDiagnosticsBlock = input.includeFlags
    ? renderSection(copy.flaggedDiagnosticsTitle, diagnosticsBody)
    : ''

  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(copy.rangeTitle)} — ${escapeHtml(input.student.name)}</title>
<style>
  @font-face {
    font-family: "Ovelion Regular";
    src: url("${input.origin}/fonts/Ovelion%20Regular.woff2") format("woff2");
    font-weight: 400;
    font-style: normal;
    font-display: swap;
  }
  @font-face {
    font-family: "MyanmarSanpya";
    src: url("${input.origin}/fonts/MyanmarSanpya.woff2") format("woff2");
    font-weight: 400;
    font-style: normal;
    font-display: swap;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 26px 30px;
    color: #1f2933;
    background: #ffffff;
    font-family: "Ovelion Regular", "MyanmarSanpya", ui-sans-serif, system-ui, sans-serif;
    line-height: 1.5;
    font-size: 12px;
  }
  .my {
    font-family: "MyanmarSanpya", "Noto Sans Myanmar", "Padauk", "Myanmar Text", sans-serif;
    line-height: 1.95;
    padding: 0 0.1em;
    display: inline-block;
  }
  header { display: flex; justify-content: space-between; gap: 16px; border-bottom: 1.5px solid #cbd2d9; padding-bottom: 12px; }
  .brand { color: #52606d; font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.1em; }
  h1 { margin: 4px 0 0; font-size: 22px; font-weight: 600; }
  .identity { margin-top: 5px; color: #52606d; font-size: 11px; }
  .range { text-align: right; color: #52606d; font-size: 11px; white-space: nowrap; }
  .range strong { display: block; color: #1f2933; font-size: 13px; margin-top: 3px; }
  .kanote { width: 150px; height: 12px; margin-top: 5px; color: #6E2430; opacity: 0.35; }
  .stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; margin-top: 14px; }
  .stat { border: 1px solid #d9dee5; border-radius: 10px; padding: 10px 12px; background: #faf9f5; }
  .stat span { display: block; color: #52606d; font-size: 9.5px; text-transform: uppercase; letter-spacing: 0.08em; }
  .stat strong { display: block; margin-top: 4px; font-size: 16px; }
  section { margin-top: 14px; break-inside: avoid; page-break-inside: avoid; }
  h2 { margin: 0 0 8px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.09em; color: #52606d; }
  .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px 18px; }
  .meter { display: flex; justify-content: space-between; gap: 8px; border-bottom: 1px solid #e4e7eb; padding: 4px 0; }
  .trend { display: flex; align-items: flex-end; gap: 8px; height: 92px; padding: 4px 0; }
  .bar { flex: 1 1 0; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 3px; min-width: 0; }
  .bar i { display: block; width: 60%; max-width: 44px; min-height: 4px; border-radius: 5px 5px 2px 2px; background: #547653; }
  .bar span { font-size: 8.5px; color: #52606d; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
  .bar b { font-size: 9px; color: #52606d; }
  .chips { display: flex; flex-wrap: wrap; gap: 5px; list-style: none; padding: 0; margin: 0; }
  .chips li { border: 1px solid #cbd2d9; border-radius: 999px; padding: 2px 8px; font-size: 10.5px; background: #f7f9f7; }
  .chips.danger li { border-color: #d9b4a8; background: #faf0ec; color: #7f4537; }
  .focus { margin: 0; font-size: 13px; font-weight: 600; }
  .notes { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
  .muted { color: #52606d; margin: 0; }
  table { width: 100%; border-collapse: collapse; font-size: 11px; }
  th { text-align: left; padding: 6px 8px; border-bottom: 1.5px solid #cbd2d9; font-size: 9.5px; text-transform: uppercase; letter-spacing: 0.07em; color: #52606d; }
  td { padding: 6px 8px; border-bottom: 1px solid #e4e7eb; vertical-align: top; overflow-wrap: anywhere; }
  td.term { font-weight: 600; }
  td.nowrap { white-space: nowrap; }
  .badge { display: inline-block; border: 1px solid #c7a76b; border-radius: 999px; padding: 1px 6px; font-size: 9px; color: #7a602c; background: #f8f0dd; margin-left: 4px; }
  footer { margin-top: 16px; border-top: 1px solid #e4e7eb; padding-top: 8px; color: #52606d; font-size: 10px; display: flex; justify-content: space-between; gap: 12px; }
  tr { break-inside: avoid; page-break-inside: avoid; }
  @media print {
    body { padding: 10mm 12mm; }
    @page { size: A4; margin: 0; }
  }
</style>
</head>
<body>
  <header>
    <div>
      <div class="brand">SayarLog · ${scriptSafe(copy.brandSubtitle)} · ${scriptSafe(copy.rangeBadge)}</div>
      <svg class="kanote" viewBox="0 0 240 18" fill="none" aria-hidden="true">
        <g stroke="currentColor" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round">
          <path d="M2 9 H86" opacity="0.4" />
          <path d="M154 9 H238" opacity="0.4" />
          <path d="M88 9 C94 5 99 4 104 6 C100 8 98 9 94 10" opacity="0.65" />
          <path d="M152 9 C146 5 141 4 136 6 C140 8 142 9 146 10" opacity="0.65" />
          <path d="M100 9 C108 3 114 3 120 9 C114 15 108 15 100 9 Z" />
          <path d="M140 9 C132 3 126 3 120 9 C126 15 132 15 140 9 Z" />
          <path d="M120 2.5 C123.5 6 123.5 12 120 15.5 C116.5 12 116.5 6 120 2.5 Z" opacity="0.75" />
          <path d="M113 9 H127" opacity="0.55" />
          <circle cx="120" cy="9" r="1.9" fill="currentColor" stroke="none" />
        </g>
      </svg>
      <h1>${scriptSafe(input.student.name)}</h1>
      <div class="identity">${identityParts.join(' · ')}</div>
    </div>
    <div class="range">
      ${scriptSafe(copy.rangeTitle)}
      <strong>${scriptSafe(input.dateLabel)}</strong>
      ${scriptSafe(copy.preparedBy)}: ${escapeHtml(honorific.en)} / <span lang="my" class="my">${escapeHtml(honorific.my)}</span> ${scriptSafe(teacherName)}<br />
      ${scriptSafe(todayInputValue())}
    </div>
  </header>
  ${summary}
  ${renderSection(copy.progressTrend, trendBody)}
  ${renderSection(copy.assessedSkills, skillsBody)}
  ${renderSection(copy.keyStrengths, strengthsBody)}
  ${renderSection(copy.range.focusTitle, focusBody)}
  ${renderSection(copy.range.sessionsTitle, sessionsBody)}
  ${renderSection(copy.range.vocabularyTitle, vocabularyBody)}
  ${renderSection(copy.range.homeworkTitle, homeworkBody)}
  ${renderSection(copy.selectedSubskillsTitle, subskillsBody)}
  ${notesBlock}
  ${flagsBlock}
  ${flagsDiagnosticsBlock}
  <footer>
    <span>${scriptSafe(copy.footerLeft)}</span>
    <span>${scriptSafe(input.includeNotes ? copy.footerNotesIncluded : copy.footerNotesOmitted)} · ${scriptSafe(
      input.includeFlags ? copy.footerFlagsIncluded : copy.footerFlagsHidden,
    )}</span>
  </footer>
</body>
</html>`
}

/** Open the browser print dialog for the session-range PDF report. */
export function openRangeReportPrintView(input: RangeReportPrintInput): void {
  const html = buildRangeReportPrintHtml(input)
  const win = window.open('', '_blank')
  if (!win) throw new Error('Pop-up blocked.')
  win.document.open()
  win.document.write(html)
  win.document.close()
  const trigger = () => {
    win.focus()
    win.print()
  }
  if (win.document.fonts) {
    void win.document.fonts.ready.then(() => window.setTimeout(trigger, 150))
  } else {
    window.setTimeout(trigger, 350)
  }
}

