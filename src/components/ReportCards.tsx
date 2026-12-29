import { forwardRef, type CSSProperties, type ReactNode } from 'react'
import { formatBand } from '../data/cefr'
import { getDiagnosticCheck } from '../lib/assessmentChecklist'
import {
  REPORT_COPY,
  assessmentSubskillLabel,
  diagnosticLabel,
  skillLabel,
  type ShareLang,
} from '../lib/i18n'
import type {
  AttendanceStatus,
  CustomDiagnosticCheck,
  HomeworkStatus,
  Skill,
  Student,
  SchoolTag,
} from '../types'

export const REPORT_SKILL_COLORS: Record<Skill, string> = {
  Speaking: '#b4604e',
  Grammar: '#5d6db8',
  Vocabulary: '#b07f35',
  Reading: '#5e8c64',
  Listening: '#46828f',
  Writing: '#8e5e9b',
}

export interface ReportHomeworkItem {
  id: string
  title: string
  dueDate?: string
  status: HomeworkStatus
  feedback?: string
}

export interface OverallReportCardProps {
  variant: 'overall'
  student: Student
  groupName?: string
  tag: SchoolTag
  lang: ShareLang
  teacherName: string
  fontFamily: string
  includeNotes: boolean
  includeFlags: boolean
  updatedLabel: string
  sessionsCount: number
  attendanceRate: number | null
  assessedSkills: Array<{ skill: Skill; average: number }>
  strongest: { skill: Skill; average: number } | null
  trend: Array<{ label: string; score: number }>
  strengths: string[]
  target: string | null
  includeHomework?: boolean
  homeworkItems?: ReportHomeworkItem[]
  notes?: string
  flaggedErrors: string[]
  /** Tier 2 sub-skill ids selected across the report's sessions */
  selectedSubskills?: string[]
  /** Tier 3 diagnostic check ids flagged across the report's sessions */
  flaggedDiagnosticIds?: string[]
  /** Teacher-authored Tier 3 checks used to resolve labels/focus */
  customDiagnostics?: CustomDiagnosticCheck[]
}

export interface DailyReportCardProps {
  variant: 'daily'
  student: Student
  groupName?: string
  tag: SchoolTag
  lang: ShareLang
  teacherName: string
  fontFamily: string
  includeNotes: boolean
  includeFlags: boolean
  dateLabel: string
  durationMin: number
  lessonTopic: string
  attendance: AttendanceStatus
  assessedSkills: Array<{ skill: Skill; percentage: number }>
  wins: string[]
  homework?: string
  homeworkItems?: ReportHomeworkItem[]
  nextClassCue?: string
  notes?: string
  flaggedErrors: string[]
  /** Tier 2 sub-skill ids selected for this session */
  selectedSubskills?: string[]
  /** Tier 3 diagnostic check ids flagged for this session */
  flaggedDiagnosticIds?: string[]
  /** Teacher-authored Tier 3 checks used to resolve labels/focus */
  customDiagnostics?: CustomDiagnosticCheck[]
}

export interface RangeReportCardProps {
  variant: 'range'
  student: Student
  groupName?: string
  tag: SchoolTag
  lang: ShareLang
  teacherName: string
  fontFamily: string
  includeNotes: boolean
  includeFlags: boolean
  /** Formatted date range shown in the header, e.g. 1 Jan → 31 Jan */
  dateLabel: string
  sessionsCount: number
  totalMinutes: number
  attendanceRate: number | null
  assessedSkills: Array<{ skill: Skill; average: number }>
  strongest: { skill: Skill; average: number } | null
  trend: Array<{ label: string; score: number }>
  strengths: string[]
  target: string | null
  sessions: Array<{
    id: string
    dateLabel: string
    topic: string
    durationMin: number
    attendance: AttendanceStatus
    isExam?: boolean
    examTitle?: string
  }>
  vocabulary: Array<{ term: string; meaning: string; example?: string }>
  homeworkNotes: Array<{ id: string; dateLabel: string; note: string }>
  notes?: string
  flaggedErrors: string[]
  /** Tier 2 sub-skill ids selected across the range */
  selectedSubskills?: string[]
  /** Tier 3 diagnostic check ids flagged across the range */
  flaggedDiagnosticIds?: string[]
  /** Teacher-authored Tier 3 checks used to resolve labels/focus */
  customDiagnostics?: CustomDiagnosticCheck[]
}

export type ReportCardProps =
  | OverallReportCardProps
  | DailyReportCardProps
  | RangeReportCardProps

/**
 * Safe Burmese (Myanmar Unicode) typography for the exported PNG cards.
 * Stacked diacritics and vowel signs need extra line-box height plus a little
 * block padding so glyphs never clip or collide with neighbouring content.
 * English keeps the tight editorial rhythm it was designed with.
 */
function safeType(
  lang: ShareLang,
  lineHeight: number,
  paddingBlock: number | string = '0.08em',
): CSSProperties {
  if (lang !== 'my') return { lineHeight }
  return {
    lineHeight: Math.max(lineHeight, 1.72),
    paddingBlock,
    overflowWrap: 'anywhere',
  }
}

const cardShell: CSSProperties = {
  width: 760,
  margin: '0 auto',
  padding: 44,
  boxSizing: 'border-box',
  borderRadius: 24,
  position: 'relative',
  overflow: 'hidden',
  background: '#faf9f5',
  color: '#2b3038',
  border: '1px solid rgba(70,76,68,0.16)',
}

const matteCard: CSSProperties = {
  borderRadius: 14,
  border: '1px solid rgba(70,76,68,0.13)',
  background: '#fdfcf9',
  padding: '14px 16px',
}

const eyebrowStyle: CSSProperties = {
  margin: 0,
  fontSize: 10,
  fontWeight: 700,
  letterSpacing: '0.14em',
  textTransform: 'uppercase',
  color: '#7b8378',
}

function Pill({
  children,
  bg,
  color,
  lang = 'en',
}: {
  children: ReactNode
  bg: string
  color: string
  lang?: ShareLang
}) {
  return (
    <span
      style={{
        borderRadius: 999,
        padding: lang === 'my' ? '6px 12px' : '5px 11px',
        background: bg,
        color,
        fontSize: 11.5,
        fontWeight: 600,
        ...safeType(lang, 1.2, lang === 'my' ? '0.06em' : 0),
      }}
    >
      {children}
    </span>
  )
}

function SkillMeter({
  skill,
  value,
  lang,
}: {
  skill: Skill
  value: number
  lang: ShareLang
}) {
  const color = REPORT_SKILL_COLORS[skill]
  const bandLabel = formatBand(value)
  return (
    <div>
      <div
        style={{
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          gap: 8,
          fontSize: 12.5,
          fontWeight: 600,
        }}
      >
        <span style={{ color: '#333a36', ...safeType(lang, 1.3, '0.06em') }}>
          {skillLabel(skill, lang)}
        </span>
        <span style={{ color, fontWeight: 600, ...safeType(lang, 1.3, '0.06em') }}>
          {bandLabel}
        </span>
      </div>
      <div
        style={{
          marginTop: 6,
          height: 5,
          borderRadius: 999,
          background: 'rgba(70,76,68,0.10)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            width: `${Math.max(12, Math.min(100, value))}%`,
            height: '100%',
            borderRadius: 999,
            background: color,
          }}
        />
      </div>
    </div>
  )
}

function CardFooter({
  copy,
  lang,
  teacherName,
  includeNotes,
  includeFlags,
}: {
  copy: (typeof REPORT_COPY)[ShareLang]
  lang: ShareLang
  teacherName: string
  includeNotes: boolean
  includeFlags: boolean
}) {
  return (
    <div
      style={{
        marginTop: 22,
        borderTop: '1px solid rgba(70,76,68,0.14)',
        paddingTop: 14,
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        gap: 16,
        fontSize: 10.5,
        color: '#7b8378',
      }}
    >
      <span style={{ maxWidth: 300, ...safeType(lang, 1.5, '0.1em') }}>{copy.footerLeft}</span>
      <div style={{ textAlign: 'right', ...safeType(lang, 1.55, '0.08em') }}>
        <div style={{ color: '#4a544a', fontWeight: 700, fontSize: 11.5 }}>
          {copy.preparedBy} {teacherName}
        </div>
        <div>
          {includeNotes ? copy.footerNotesIncluded : copy.footerNotesOmitted} ·{' '}
          {includeFlags ? copy.footerFlagsIncluded : copy.footerFlagsHidden}
        </div>
      </div>
    </div>
  )
}

function ReportHeader({
  copy,
  title,
  badge,
  dateLabel,
  lang,
}: {
  copy: (typeof REPORT_COPY)[ShareLang]
  title: string
  badge: string
  dateLabel: string
  lang: ShareLang
}) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 44,
            height: 44,
            flexShrink: 0,
            borderRadius: 15,
            overflow: 'hidden',
            background: '#f2eee2',
            border: '1px solid rgba(84,118,83,0.22)',
          }}
        >
          {/* Same cream-and-sage SayarLog mark as the app header (PWA icon file
              keeps PNG export fast and reliable inside html-to-image). */}
          <img
            src="/icons/icon-192.png"
            alt="SayarLog"
            width={44}
            height={44}
            style={{
              display: 'block',
              width: '100%',
              height: '100%',
              objectFit: 'contain',
            }}
          />
        </span>
        <div>
          <p
            style={{
              margin: 0,
              fontSize: 10.5,
              letterSpacing: '0.16em',
              textTransform: 'uppercase',
              color: '#587756',
              fontWeight: 700,
              ...safeType(lang, 1.35, '0.05em'),
            }}
          >
            SayarLog · {copy.brandSubtitle}
          </p>
          <p
            style={{
              margin: '3px 0 0',
              fontSize: 17,
              fontWeight: 700,
              letterSpacing: '-0.01em',
              ...safeType(lang, 1.25, '0.06em'),
            }}
          >
            {title}
          </p>
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
        <span
          style={{
            borderRadius: 999,
            border: '1px solid rgba(70,76,68,0.14)',
            background: 'rgba(255,253,248,0.76)',
            padding: '5px 11px',
            fontSize: 10.5,
            fontWeight: 700,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            color: '#5e665c',
            ...safeType(lang, 1.3, '0.06em'),
          }}
        >
          {badge}
        </span>
        <span style={{ fontSize: 11, color: '#7b8378', ...safeType(lang, 1.4, '0.06em') }}>
          {dateLabel}
        </span>
      </div>
    </div>
  )
}

function StudentIdentity({
  student,
  groupName,
  tag,
  copy,
  lang,
}: {
  student: Student
  groupName?: string
  tag: SchoolTag
  copy: (typeof REPORT_COPY)[ShareLang]
  lang: ShareLang
}) {
  return (
    <div style={{ marginTop: 24 }}>
      <p
        style={{
          margin: 0,
          fontSize: 29,
          fontWeight: 700,
          letterSpacing: '-0.02em',
          color: '#262b33',
          ...safeType('en', 1.12, '0.04em'),
        }}
      >
        {student.name}
      </p>
      {student.nameMy ? (
        <p
          lang="my"
          style={{
            margin: '7px 0 0',
            fontSize: 16,
            color: '#6c746a',
            fontFamily: 'inherit',
            ...safeType('my', 1.7, '0.12em'),
          }}
        >
          {student.nameMy}
        </p>
      ) : null}
      <div
        style={{
          marginTop: 13,
          display: 'flex',
          flexWrap: 'wrap',
          gap: 7,
        }}
      >
        <Pill bg="#dfe9d8" color="#445a3d" lang={lang}>
          {copy.cefr(student.level)}
        </Pill>
        <Pill bg="#f4e4dc" color="#8b4f3f" lang={lang}>
          {copy.target(student.targetLevel)}
        </Pill>
        <Pill bg="#e7e2f2" color="#53467c" lang={lang}>
          {copy.groupLabel}: {groupName ?? copy.unassignedGroup}
        </Pill>
        <Pill bg="#f6edd8" color="#7a602c" lang={lang}>
          {tag.emoji} {tag.label}
        </Pill>
      </div>
    </div>
  )
}

function SelectedSubskillsCard({
  copy,
  lang,
  ids,
}: {
  copy: (typeof REPORT_COPY)[ShareLang]
  lang: ShareLang
  ids?: string[]
}) {
  if (!ids || ids.length === 0) return null
  return (
    <div style={{ ...matteCard, marginTop: 14, background: 'rgba(231,236,244,0.38)' }}>
      <p style={{ ...eyebrowStyle, color: '#4d5f73', ...safeType(lang, 1.35, '0.05em') }}>
        {copy.selectedSubskillsTitle}
      </p>
      <div style={{ marginTop: 9, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {ids.map((id) => (
          <span
            key={id}
            style={{
              borderRadius: 999,
              border: '1px solid rgba(77,95,115,0.24)',
              background: 'rgba(255,255,252,0.78)',
              padding: lang === 'my' ? '5px 11px' : '4px 9px',
              fontSize: 11.5,
              color: '#3f4d5c',
              ...safeType(lang, 1.25, '0.04em'),
            }}
          >
            {assessmentSubskillLabel(id, lang)}
          </span>
        ))}
      </div>
    </div>
  )
}

function NotesAndFlags({
  copy,
  lang,
  includeNotes,
  notes,
  includeFlags,
  flaggedErrors,
  flaggedDiagnosticIds = [],
  customDiagnostics = [],
  accent = false,
}: {
  copy: (typeof REPORT_COPY)[ShareLang]
  lang: ShareLang
  includeNotes: boolean
  notes?: string
  includeFlags: boolean
  flaggedErrors: string[]
  flaggedDiagnosticIds?: string[]
  customDiagnostics?: CustomDiagnosticCheck[]
  accent?: boolean
}) {
  const showNotes = includeNotes && Boolean(notes)
  if (!showNotes && !includeFlags) return null
  return (
    <div style={{ marginTop: 14, display: 'grid', gap: 12 }}>
      {showNotes ? (
        <div style={{ ...matteCard, background: accent ? 'rgba(223,233,216,0.5)' : matteCard.background }}>
          <p style={{ ...eyebrowStyle, ...safeType(lang, 1.35, '0.05em') }}>{copy.notesTitle}</p>
          <p
            style={{
              margin: '7px 0 0',
              fontSize: 12.5,
              color: '#4b534b',
              whiteSpace: 'pre-wrap',
              overflowWrap: 'anywhere',
              ...safeType(lang, 1.6, lang === 'my' ? '0.1em' : 0),
            }}
          >
            {notes}
          </p>
        </div>
      ) : null}
      {includeFlags ? (
        <div
          style={{
            ...matteCard,
            border: '1px solid rgba(181,113,95,0.28)',
            background: 'rgba(244,228,220,0.42)',
          }}
        >
          <p style={{ ...eyebrowStyle, color: '#8b4f3f', ...safeType(lang, 1.35, '0.05em') }}>
            {copy.errorFlagsTitle}
          </p>
          {flaggedErrors.length > 0 ? (
            <div style={{ marginTop: 9, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {flaggedErrors.map((flag) => (
                <span
                  key={flag}
                  style={{
                    borderRadius: 999,
                    border: '1px solid rgba(181,113,95,0.32)',
                    background: 'rgba(255,253,248,0.75)',
                    padding: lang === 'my' ? '5px 11px' : '4px 9px',
                    fontSize: 11.5,
                    color: '#7c4032',
                    ...safeType(lang, 1.25, '0.04em'),
                  }}
                >
                  {flag}
                </span>
              ))}
            </div>
          ) : (
            <p
              style={{
                margin: '7px 0 0',
                fontSize: 12,
                color: '#7b8378',
                ...safeType(lang, 1.5, '0.06em'),
              }}
            >
              {copy.noErrorFlags}
            </p>
          )}
          <div
            style={{
              marginTop: 11,
              paddingTop: 10,
              borderTop: '1px solid rgba(181,113,95,0.18)',
            }}
          >
            <p
              style={{
                ...eyebrowStyle,
                fontSize: 9.5,
                color: '#8b4f3f',
                ...safeType(lang, 1.35, '0.05em'),
              }}
            >
              {copy.flaggedDiagnosticsTitle}
            </p>
            {flaggedDiagnosticIds.length > 0 ? (
              <div style={{ marginTop: 7, display: 'grid', gap: 5 }}>
                {flaggedDiagnosticIds.map((id) => {
                  const entry = getDiagnosticCheck(id)
                  const custom = customDiagnostics.find(
                    (item) => item.id === id && !item.deleted,
                  )
                  const focusKey = entry?.check.cambridgeFocus ?? custom?.cambridgeFocus
                  const focus = focusKey ? copy.focusLabels[focusKey] : null
                  return (
                    <div
                      key={id}
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        gap: 6,
                        fontSize: 11.5,
                        color: '#5e3f35',
                        ...safeType(lang, 1.4, '0.04em'),
                      }}
                    >
                      <span
                        style={{
                          width: 5,
                          height: 5,
                          borderRadius: 999,
                          background: '#b5715f',
                          flexShrink: 0,
                        }}
                      />
                      <span>{diagnosticLabel(id, lang, customDiagnostics)}</span>
                      {focus ? (
                        <span
                          style={{
                            borderRadius: 999,
                            border: '1px solid rgba(181,113,95,0.25)',
                            background: 'rgba(255,253,248,0.7)',
                            padding: '2px 7px',
                            fontSize: 9.5,
                            color: '#8b4f3f',
                          }}
                        >
                          {focus}
                        </span>
                      ) : null}
                    </div>
                  )
                })}
              </div>
            ) : (
              <p
                style={{
                  margin: '6px 0 0',
                  fontSize: 11.5,
                  color: '#7b8378',
                  ...safeType(lang, 1.5, '0.06em'),
                }}
              >
                {copy.noFlaggedDiagnostics}
              </p>
            )}
          </div>
        </div>
      ) : null}
    </div>
  )
}

const REPORT_HOMEWORK_STYLE: Record<
  HomeworkStatus,
  { bg: string; color: string; border: string }
> = {
  assigned: { bg: 'rgba(118,129,196,0.14)', color: '#4b568f', border: 'rgba(118,129,196,0.32)' },
  submitted: { bg: 'rgba(211,156,76,0.16)', color: '#7a602c', border: 'rgba(211,156,76,0.36)' },
  reviewed: { bg: 'rgba(111,139,99,0.16)', color: '#3f5a3a', border: 'rgba(111,139,99,0.34)' },
  overdue: { bg: 'rgba(179,85,77,0.14)', color: '#8b3f38', border: 'rgba(179,85,77,0.36)' },
}

function ReportHomeworkList({
  items,
  copy,
  lang,
  limit = 3,
}: {
  items: ReportHomeworkItem[]
  copy: (typeof REPORT_COPY)[ShareLang]
  lang: ShareLang
  limit?: number
}) {
  if (items.length === 0) return null
  return (
    <div
      style={{
        marginTop: 10,
        display: 'grid',
        gap: 7,
        paddingTop: 9,
        borderTop: '1px solid rgba(177,141,75,0.22)',
      }}
    >
      {items.slice(0, limit).map((item) => {
        const statusStyle = REPORT_HOMEWORK_STYLE[item.status]
        return (
          <div key={item.id}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: '#3c3528',
                  ...safeType(lang, 1.35, '0.05em'),
                }}
              >
                {item.title}
              </span>
              <span
                style={{
                  borderRadius: 999,
                  border: `1px solid ${statusStyle.border}`,
                  background: statusStyle.bg,
                  color: statusStyle.color,
                  padding: lang === 'my' ? '2px 8px' : '1px 7px',
                  fontSize: 10,
                  fontWeight: 700,
                  ...safeType(lang, 1.25, '0.04em'),
                }}
              >
                {copy.homeworkStatus[item.status]}
              </span>
              {item.dueDate ? (
                <span
                  style={{
                    fontSize: 10.5,
                    color: '#7b8378',
                    ...safeType(lang, 1.35, '0.04em'),
                  }}
                >
                  {copy.homeworkDueLabel} {item.dueDate}
                </span>
              ) : null}
            </div>
            {item.feedback ? (
              <p
                style={{
                  margin: '3px 0 0',
                  fontSize: 11,
                  color: '#5f665b',
                  ...safeType(lang, 1.5, '0.05em'),
                }}
              >
                <span style={{ fontWeight: 700 }}>{copy.homeworkFeedbackLabel}: </span>
                {item.feedback}
              </p>
            ) : (
              <p
                style={{
                  margin: '3px 0 0',
                  fontSize: 10.5,
                  color: '#8a9086',
                  ...safeType(lang, 1.45, '0.05em'),
                }}
              >
                {copy.noHomeworkFeedback}
              </p>
            )}
          </div>
        )
      })}
    </div>
  )
}

function OverallBody(props: OverallReportCardProps) {
  const copy = REPORT_COPY[props.lang]
  const { assessedSkills, trend } = props
  return (
    <>
      <div
        style={{
          marginTop: 22,
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: 10,
        }}
      >
        {[
          { label: copy.sessionsLogged, value: String(props.sessionsCount) },
          {
            label: copy.keyStrengths,
            value: props.strongest ? skillLabel(props.strongest.skill, props.lang) : '—',
          },
          {
            label: copy.attendance,
            value: props.attendanceRate === null ? '—' : `${props.attendanceRate}%`,
          },
        ].map((item) => (
          <div key={item.label} style={{ ...matteCard, padding: '13px 14px' }}>
            <p style={{ ...eyebrowStyle, ...safeType(props.lang, 1.35, '0.04em') }}>{item.label}</p>
            <p
              style={{
                margin: '7px 0 0',
                fontSize: 18,
                fontWeight: 700,
                color: '#2b3038',
                ...safeType(props.lang, 1.15, '0.04em'),
              }}
            >
              {item.value}
            </p>
          </div>
        ))}
      </div>

      <div style={{ ...matteCard, marginTop: 14, padding: '16px 18px 14px' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
          <p style={{ ...eyebrowStyle, color: '#587756', ...safeType(props.lang, 1.35, '0.05em') }}>
            {copy.progressTrend}
          </p>
          <span
            style={{
              fontSize: 11,
              color: '#7b8378',
              textAlign: 'right',
              ...safeType(props.lang, 1.45, '0.04em'),
            }}
          >
            {copy.trendNote(trend.length)}
          </span>
        </div>
        {trend.length > 0 ? (
          <div
            style={{
              marginTop: 12,
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'space-around',
              gap: 10,
              height: 132,
            }}
          >
            {trend.map((point, index) => {
              const isLatest = index === trend.length - 1
              return (
                <div
                  key={`${point.label}-${index}`}
                  style={{
                    flex: '1 1 0',
                    maxWidth: 68,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 5,
                    height: '100%',
                    justifyContent: 'flex-end',
                  }}
                >
                  <div
                    style={{
                      width: '100%',
                      height: 110,
                      display: 'flex',
                      alignItems: 'flex-end',
                      justifyContent: 'center',
                    }}
                  >
                    <div
                      style={{
                        width: '62%',
                        minWidth: 18,
                        height: `${Math.max(7, Math.min(100, point.score))}%`,
                        borderRadius: '9px 9px 4px 4px',
                        background: isLatest ? '#547653' : '#c3d4c1',
                      }}
                    />
                  </div>
                  <span style={{ fontSize: 9.5, color: '#7b8378', whiteSpace: 'nowrap' }}>
                    {point.label}
                  </span>
                </div>
              )
            })}
          </div>
        ) : (
          <p
            style={{
              margin: '10px 0 0',
              fontSize: 12,
              color: '#7b8378',
              ...safeType(props.lang, 1.5, '0.06em'),
            }}
          >
            {copy.noTrend}
          </p>
        )}
      </div>

      <div style={{ marginTop: 18 }}>
        <p
          style={{
            ...eyebrowStyle,
            color: '#587756',
            marginBottom: 10,
            ...safeType(props.lang, 1.35, '0.05em'),
          }}
        >
          {copy.assessedSkills}
        </p>
        {assessedSkills.length > 0 ? (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: '11px 24px',
            }}
          >
            {assessedSkills.map((stat) => (
              <SkillMeter
                key={stat.skill}
                skill={stat.skill}
                value={stat.average}
                lang={props.lang}
              />
            ))}
          </div>
        ) : (
          <p
            style={{
              margin: 0,
              borderRadius: 16,
              border: '1px dashed rgba(70,76,68,0.2)',
              padding: '12px 14px',
              fontSize: 12,
              color: '#7b8378',
              ...safeType(props.lang, 1.5, '0.06em'),
            }}
          >
            {copy.noSkills}
          </p>
        )}
      </div>

      <div
        style={{
          marginTop: 18,
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: 12,
        }}
      >
        <div
          style={{
            ...matteCard,
            border: '1px solid rgba(111,139,99,0.28)',
            background: 'rgba(223,233,216,0.5)',
          }}
        >
          <p style={{ ...eyebrowStyle, color: '#566b50', ...safeType(props.lang, 1.35, '0.05em') }}>
            {copy.keyStrengths}
          </p>
          {props.strengths.length > 0 ? (
            <div style={{ marginTop: 9, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {props.strengths.map((win) => (
                <span
                  key={win}
                  style={{
                    borderRadius: 999,
                    border: '1px solid rgba(111,139,99,0.32)',
                    background: 'rgba(255,255,252,0.75)',
                    padding: props.lang === 'my' ? '5px 11px' : '4px 9px',
                    fontSize: 11.5,
                    color: '#3f4f3a',
                    ...safeType(props.lang, 1.25, '0.04em'),
                  }}
                >
                  {win}
                </span>
              ))}
            </div>
          ) : (
            <p
              style={{
                margin: '8px 0 0',
                fontSize: 12,
                color: '#6a7467',
                ...safeType(props.lang, 1.5, '0.06em'),
              }}
            >
              {copy.noStrengths}
            </p>
          )}
        </div>
        <div
          style={{
            ...matteCard,
            border: '1px solid rgba(181,113,95,0.26)',
            background: 'rgba(244,228,220,0.48)',
          }}
        >
          <p style={{ ...eyebrowStyle, color: '#8b4f3f', ...safeType(props.lang, 1.35, '0.05em') }}>
            {copy.targetTitle}
          </p>
          <p
            style={{
              margin: '8px 0 0',
              fontSize: 14.5,
              fontWeight: 600,
              color: '#3a2f2b',
              ...safeType(props.lang, 1.4, '0.06em'),
            }}
          >
            {props.target || copy.targetFallback}
          </p>
        </div>
      </div>

      {props.includeHomework ? (
        <div
          style={{
            ...matteCard,
            marginTop: 14,
            border: '1px solid rgba(177,141,75,0.26)',
            background: 'rgba(246,237,216,0.36)',
          }}
        >
          <p
            style={{
              ...eyebrowStyle,
              color: '#7a602c',
              ...safeType(props.lang, 1.35, '0.05em'),
            }}
          >
            {copy.homeworkSection}
          </p>
          {props.homeworkItems && props.homeworkItems.length > 0 ? (
            <ReportHomeworkList
              items={props.homeworkItems}
              copy={copy}
              lang={props.lang}
            />
          ) : (
            <p
              style={{
                margin: '6px 0 0',
                fontSize: 12,
                color: '#6a7467',
                ...safeType(props.lang, 1.5, '0.06em'),
              }}
            >
              {copy.noPendingHomework}
            </p>
          )}
        </div>
      ) : null}

      <SelectedSubskillsCard
        copy={copy}
        lang={props.lang}
        ids={props.selectedSubskills}
      />

      <NotesAndFlags
        copy={copy}
        lang={props.lang}
        includeNotes={props.includeNotes}
        notes={props.notes}
        includeFlags={props.includeFlags}
        flaggedErrors={props.flaggedErrors}
        flaggedDiagnosticIds={props.flaggedDiagnosticIds}
        customDiagnostics={props.customDiagnostics}
      />
    </>
  )
}

function DailyBody(props: DailyReportCardProps) {
  const copy = REPORT_COPY[props.lang]
  return (
    <>
      <div
        style={{
          marginTop: 20,
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: 10,
        }}
      >
        {[
          {
            label: copy.updatedOn,
            value: props.dateLabel,
          },
          {
            label: copy.daily.duration,
            value: copy.daily.minutes(props.durationMin),
          },
          {
            label: copy.daily.attendanceLabel,
            value: copy.attendanceStatus[props.attendance],
          },
        ].map((item) => (
          <div key={item.label} style={{ ...matteCard, padding: '13px 14px' }}>
            <p style={{ ...eyebrowStyle, ...safeType(props.lang, 1.35, '0.04em') }}>{item.label}</p>
            <p
              style={{
                margin: '7px 0 0',
                fontSize: 16,
                fontWeight: 700,
                color: '#2b3038',
                ...safeType(props.lang, 1.2, '0.04em'),
              }}
            >
              {item.value}
            </p>
          </div>
        ))}
      </div>

      <div
        style={{
          ...matteCard,
          marginTop: 12,
          border: '1px solid rgba(111,139,99,0.26)',
          background: 'rgba(223,233,216,0.38)',
        }}
      >
        <p style={{ ...eyebrowStyle, color: '#566b50', ...safeType(props.lang, 1.35, '0.05em') }}>
          {copy.daily.lessonTopic}
        </p>
        <p
          style={{
            margin: '6px 0 0',
            fontSize: 18,
            fontWeight: 700,
            letterSpacing: '-0.015em',
            color: '#263024',
            ...safeType(props.lang, 1.3, '0.06em'),
          }}
        >
          {props.lessonTopic || copy.daily.noTopic}
        </p>
      </div>

      <div style={{ marginTop: 18 }}>
        <p
          style={{
            ...eyebrowStyle,
            color: '#587756',
            marginBottom: 10,
            ...safeType(props.lang, 1.35, '0.05em'),
          }}
        >
          {copy.daily.skillsTitle}
        </p>
        {props.assessedSkills.length > 0 ? (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: '11px 24px',
            }}
          >
            {props.assessedSkills.map((stat) => (
              <SkillMeter
                key={stat.skill}
                skill={stat.skill}
                value={stat.percentage}
                lang={props.lang}
              />
            ))}
          </div>
        ) : (
          <p
            style={{
              margin: 0,
              borderRadius: 16,
              border: '1px dashed rgba(70,76,68,0.2)',
              padding: '12px 14px',
              fontSize: 12,
              color: '#7b8378',
              ...safeType(props.lang, 1.5, '0.06em'),
            }}
          >
            {copy.daily.noSkills}
          </p>
        )}
      </div>

      <div style={{ ...matteCard, marginTop: 16, background: 'rgba(223,233,216,0.45)' }}>
        <p style={{ ...eyebrowStyle, color: '#566b50', ...safeType(props.lang, 1.35, '0.05em') }}>
          {copy.daily.winsTitle}
        </p>
        {props.wins.length > 0 ? (
          <div style={{ marginTop: 9, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {props.wins.map((win) => (
              <span
                key={win}
                style={{
                  borderRadius: 999,
                  border: '1px solid rgba(111,139,99,0.32)',
                  background: 'rgba(255,255,252,0.78)',
                  padding: props.lang === 'my' ? '5px 11px' : '4px 9px',
                  fontSize: 11.5,
                  color: '#3f4f3a',
                  ...safeType(props.lang, 1.25, '0.04em'),
                }}
              >
                {win}
              </span>
            ))}
          </div>
        ) : (
          <p
            style={{
              margin: '8px 0 0',
              fontSize: 12,
              color: '#6a7467',
              ...safeType(props.lang, 1.5, '0.06em'),
            }}
          >
            {copy.daily.noWins}
          </p>
        )}
      </div>

      <div
        style={{
          marginTop: 12,
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: 12,
        }}
      >
        <div style={{ ...matteCard, border: '1px solid rgba(177,141,75,0.26)', background: 'rgba(246,237,216,0.42)' }}>
          <p style={{ ...eyebrowStyle, color: '#7a602c', ...safeType(props.lang, 1.35, '0.05em') }}>
            {copy.daily.homework}
          </p>
          <p
            style={{
              margin: '8px 0 0',
              fontSize: 13,
              fontWeight: 500,
              color: '#4c4230',
              ...safeType(props.lang, 1.5, '0.06em'),
            }}
          >
            {props.homework || copy.daily.noHomework}
          </p>
          {props.homeworkItems && props.homeworkItems.length > 0 ? (
            <ReportHomeworkList
              items={props.homeworkItems}
              copy={copy}
              lang={props.lang}
              limit={2}
            />
          ) : null}
        </div>
        <div style={{ ...matteCard, border: '1px solid rgba(94,109,184,0.24)', background: 'rgba(231,226,242,0.4)' }}>
          <p style={{ ...eyebrowStyle, color: '#53467c', ...safeType(props.lang, 1.35, '0.05em') }}>
            {copy.daily.nextCue}
          </p>
          <p
            style={{
              margin: '8px 0 0',
              fontSize: 13,
              fontWeight: 500,
              color: '#3b3550',
              ...safeType(props.lang, 1.5, '0.06em'),
            }}
          >
            {props.nextClassCue || copy.daily.noCue}
          </p>
        </div>
      </div>

      <SelectedSubskillsCard
        copy={copy}
        lang={props.lang}
        ids={props.selectedSubskills}
      />

      <NotesAndFlags
        copy={copy}
        lang={props.lang}
        includeNotes={props.includeNotes}
        notes={props.notes}
        includeFlags={props.includeFlags}
        flaggedErrors={props.flaggedErrors}
        flaggedDiagnosticIds={props.flaggedDiagnosticIds}
        customDiagnostics={props.customDiagnostics}
        accent
      />
    </>
  )
}


function RangeBody(props: RangeReportCardProps) {
  const copy = REPORT_COPY[props.lang]
  const displaySessions = props.sessions.slice(0, 24)
  const hiddenSessions = props.sessions.length - displaySessions.length
  const displayWords = props.vocabulary.slice(0, 40)
  const hiddenWords = props.vocabulary.length - displayWords.length
  const displayHomework = props.homeworkNotes.slice(0, 12)
  const hiddenHomework = props.homeworkNotes.length - displayHomework.length
  return (
    <>
      <div
        style={{
          marginTop: 22,
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: 10,
        }}
      >
        {[
          { label: copy.range.sessionsInRange, value: String(props.sessionsCount) },
          { label: copy.range.durationLabel, value: copy.daily.minutes(props.totalMinutes) },
          {
            label: copy.attendance,
            value: props.attendanceRate === null ? '—' : `${props.attendanceRate}%`,
          },
        ].map((item) => (
          <div key={item.label} style={{ ...matteCard, padding: '13px 14px' }}>
            <p style={{ ...eyebrowStyle, ...safeType(props.lang, 1.35, '0.04em') }}>{item.label}</p>
            <p
              style={{
                margin: '7px 0 0',
                fontSize: 17,
                fontWeight: 700,
                color: '#2b3038',
                ...safeType(props.lang, 1.2, '0.04em'),
              }}
            >
              {item.value}
            </p>
          </div>
        ))}
      </div>

      <div style={{ ...matteCard, marginTop: 14, padding: '16px 18px 14px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <p style={{ ...eyebrowStyle, color: '#587756', ...safeType(props.lang, 1.35, '0.05em') }}>
            {copy.progressTrend}
          </p>
          <span
            style={{
              fontSize: 11,
              color: '#7b8378',
              textAlign: 'right',
              ...safeType(props.lang, 1.45, '0.04em'),
            }}
          >
            {copy.trendNote(props.trend.length)}
          </span>
        </div>
        {props.trend.length > 0 ? (
          <div
            style={{
              marginTop: 12,
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'space-around',
              gap: 8,
              height: 116,
            }}
          >
            {props.trend.map((point, index) => {
              const isLatest = index === props.trend.length - 1
              return (
                <div
                  key={`${point.label}-${index}`}
                  style={{
                    flex: '1 1 0',
                    maxWidth: 60,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 5,
                    height: '100%',
                    justifyContent: 'flex-end',
                  }}
                >
                  <div
                    style={{
                      width: '100%',
                      height: 94,
                      display: 'flex',
                      alignItems: 'flex-end',
                      justifyContent: 'center',
                    }}
                  >
                    <div
                      style={{
                        width: '62%',
                        minWidth: 16,
                        height: `${Math.max(7, Math.min(100, point.score))}%`,
                        borderRadius: '9px 9px 4px 4px',
                        background: isLatest ? '#547653' : '#c3d4c1',
                      }}
                    />
                  </div>
                  <span style={{ fontSize: 9, color: '#7b8378', whiteSpace: 'nowrap' }}>
                    {point.label}
                  </span>
                </div>
              )
            })}
          </div>
        ) : (
          <p
            style={{
              margin: '10px 0 0',
              fontSize: 12,
              color: '#7b8378',
              ...safeType(props.lang, 1.5, '0.06em'),
            }}
          >
            {copy.noTrend}
          </p>
        )}
      </div>

      <div style={{ marginTop: 18 }}>
        <p
          style={{
            ...eyebrowStyle,
            color: '#587756',
            marginBottom: 10,
            ...safeType(props.lang, 1.35, '0.05em'),
          }}
        >
          {copy.assessedSkills}
        </p>
        {props.assessedSkills.length > 0 ? (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: '11px 24px',
            }}
          >
            {props.assessedSkills.map((stat) => (
              <SkillMeter
                key={stat.skill}
                skill={stat.skill}
                value={stat.average}
                lang={props.lang}
              />
            ))}
          </div>
        ) : (
          <p
            style={{
              margin: 0,
              borderRadius: 16,
              border: '1px dashed rgba(70,76,68,0.2)',
              padding: '12px 14px',
              fontSize: 12,
              color: '#7b8378',
              ...safeType(props.lang, 1.5, '0.06em'),
            }}
          >
            {copy.noSkills}
          </p>
        )}
      </div>

      <div
        style={{
          marginTop: 16,
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: 12,
        }}
      >
        <div
          style={{
            ...matteCard,
            border: '1px solid rgba(111,139,99,0.28)',
            background: 'rgba(223,233,216,0.5)',
          }}
        >
          <p style={{ ...eyebrowStyle, color: '#566b50', ...safeType(props.lang, 1.35, '0.05em') }}>
            {copy.keyStrengths}
          </p>
          {props.strengths.length > 0 ? (
            <div style={{ marginTop: 9, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {props.strengths.map((win) => (
                <span
                  key={win}
                  style={{
                    borderRadius: 999,
                    border: '1px solid rgba(111,139,99,0.32)',
                    background: 'rgba(255,255,252,0.75)',
                    padding: props.lang === 'my' ? '5px 11px' : '4px 9px',
                    fontSize: 11.5,
                    color: '#3f4f3a',
                    ...safeType(props.lang, 1.25, '0.04em'),
                  }}
                >
                  {win}
                </span>
              ))}
            </div>
          ) : (
            <p
              style={{
                margin: '8px 0 0',
                fontSize: 12,
                color: '#6a7467',
                ...safeType(props.lang, 1.5, '0.06em'),
              }}
            >
              {copy.noStrengths}
            </p>
          )}
        </div>
        <div
          style={{
            ...matteCard,
            border: '1px solid rgba(181,113,95,0.26)',
            background: 'rgba(244,228,220,0.48)',
          }}
        >
          <p style={{ ...eyebrowStyle, color: '#8b4f3f', ...safeType(props.lang, 1.35, '0.05em') }}>
            {copy.range.focusTitle}
          </p>
          <p
            style={{
              margin: '8px 0 0',
              fontSize: 14.5,
              fontWeight: 600,
              color: '#3a2f2b',
              ...safeType(props.lang, 1.4, '0.06em'),
            }}
          >
            {props.target || copy.range.noFocus}
          </p>
        </div>
      </div>

      <div style={{ ...matteCard, marginTop: 14 }}>
        <p style={{ ...eyebrowStyle, color: '#587756', ...safeType(props.lang, 1.35, '0.05em') }}>
          {copy.range.sessionsTitle}
        </p>
        {displaySessions.length > 0 ? (
          <div style={{ marginTop: 8, display: 'grid', gap: 6 }}>
            {displaySessions.map((session) => (
              <div
                key={session.id}
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'baseline',
                  gap: 6,
                  fontSize: 11.5,
                  ...safeType(props.lang, 1.4, '0.04em'),
                }}
              >
                <span style={{ fontWeight: 700, color: '#4a544a', whiteSpace: 'nowrap' }}>
                  {session.dateLabel}
                </span>
                <span style={{ flex: '1 1 180px', color: '#4b534b' }}>{session.topic || '—'}</span>
                {session.isExam ? (
                  <span
                    style={{
                      borderRadius: 999,
                      border: '1px solid rgba(177,141,75,0.35)',
                      background: 'rgba(246,237,216,0.55)',
                      color: '#7a602c',
                      padding: '1px 7px',
                      fontSize: 9.5,
                      fontWeight: 700,
                      ...safeType(props.lang, 1.2, '0.04em'),
                    }}
                  >
                    {session.examTitle || copy.examLabel}
                  </span>
                ) : null}
                <span style={{ color: '#7b8378', whiteSpace: 'nowrap' }}>
                  {copy.daily.minutes(session.durationMin)} ·{' '}
                  {copy.attendanceStatus[session.attendance]}
                </span>
              </div>
            ))}
            {hiddenSessions > 0 ? (
              <p
                style={{
                  margin: '3px 0 0',
                  fontSize: 10.5,
                  color: '#7b8378',
                  ...safeType(props.lang, 1.4, '0.04em'),
                }}
              >
                {copy.range.moreSessions(hiddenSessions)}
              </p>
            ) : null}
          </div>
        ) : (
          <p
            style={{
              margin: '7px 0 0',
              fontSize: 12,
              color: '#7b8378',
              ...safeType(props.lang, 1.5, '0.06em'),
            }}
          >
            {copy.range.noSessions}
          </p>
        )}
      </div>

      <div
        style={{
          ...matteCard,
          marginTop: 14,
          border: '1px solid rgba(94,109,184,0.24)',
          background: 'rgba(231,226,242,0.32)',
        }}
      >
        <p style={{ ...eyebrowStyle, color: '#53467c', ...safeType(props.lang, 1.35, '0.05em') }}>
          {copy.range.vocabularyTitle}
        </p>
        {displayWords.length > 0 ? (
          <div style={{ marginTop: 8, display: 'grid', gap: 6 }}>
            {displayWords.map((item, index) => (
              <div
                key={`${item.term}-${index}`}
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'baseline',
                  gap: 6,
                  fontSize: 11.5,
                  ...safeType(props.lang, 1.4, '0.04em'),
                }}
              >
                <span style={{ fontWeight: 700, color: '#3b3550' }}>{item.term}</span>
                <span style={{ color: '#4b534b' }}>{item.meaning || '—'}</span>
                {item.example ? (
                  <span style={{ color: '#7b8378', fontStyle: 'italic' }}>{item.example}</span>
                ) : null}
              </div>
            ))}
            {hiddenWords > 0 ? (
              <p
                style={{
                  margin: '3px 0 0',
                  fontSize: 10.5,
                  color: '#7b8378',
                  ...safeType(props.lang, 1.4, '0.04em'),
                }}
              >
                {copy.range.moreWords(hiddenWords)}
              </p>
            ) : null}
          </div>
        ) : (
          <p
            style={{
              margin: '7px 0 0',
              fontSize: 12,
              color: '#7b8378',
              ...safeType(props.lang, 1.5, '0.06em'),
            }}
          >
            {copy.range.noVocabulary}
          </p>
        )}
      </div>

      <div
        style={{
          ...matteCard,
          marginTop: 14,
          border: '1px solid rgba(177,141,75,0.26)',
          background: 'rgba(246,237,216,0.34)',
        }}
      >
        <p style={{ ...eyebrowStyle, color: '#7a602c', ...safeType(props.lang, 1.35, '0.05em') }}>
          {copy.range.homeworkTitle}
        </p>
        {displayHomework.length > 0 ? (
          <div style={{ marginTop: 8, display: 'grid', gap: 5 }}>
            {displayHomework.map((item) => (
              <div
                key={item.id}
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'baseline',
                  gap: 6,
                  fontSize: 11.5,
                  ...safeType(props.lang, 1.4, '0.04em'),
                }}
              >
                <span style={{ fontWeight: 700, color: '#4c4230', whiteSpace: 'nowrap' }}>
                  {item.dateLabel}
                </span>
                <span style={{ color: '#4c4230' }}>{item.note}</span>
              </div>
            ))}
            {hiddenHomework > 0 ? (
              <p
                style={{
                  margin: '3px 0 0',
                  fontSize: 10.5,
                  color: '#7b8378',
                  ...safeType(props.lang, 1.4, '0.04em'),
                }}
              >
                {copy.range.moreHomework(hiddenHomework)}
              </p>
            ) : null}
          </div>
        ) : (
          <p
            style={{
              margin: '7px 0 0',
              fontSize: 12,
              color: '#6a7467',
              ...safeType(props.lang, 1.5, '0.06em'),
            }}
          >
            {copy.range.noHomework}
          </p>
        )}
      </div>

      <SelectedSubskillsCard
        copy={copy}
        lang={props.lang}
        ids={props.selectedSubskills}
      />

      <NotesAndFlags
        copy={copy}
        lang={props.lang}
        includeNotes={props.includeNotes}
        notes={props.notes}
        includeFlags={props.includeFlags}
        flaggedErrors={props.flaggedErrors}
        flaggedDiagnosticIds={props.flaggedDiagnosticIds}
        customDiagnostics={props.customDiagnostics}
      />
    </>
  )
}

/** Matte-glassmorphic PNG report card (Overall Progress, Daily Session or Session Range). */
export const ReportCard = forwardRef<HTMLDivElement, ReportCardProps>(function ReportCard(props, ref) {
  const copy = REPORT_COPY[props.lang]
  return (
    <div ref={ref} lang={props.lang} style={{ ...cardShell, fontFamily: props.fontFamily }}>
      <div style={{ position: 'relative' }}>
        <ReportHeader
          copy={copy}
          title={
            props.variant === 'overall'
              ? copy.overallTitle
              : props.variant === 'daily'
                ? copy.dailyTitle
                : copy.rangeTitle
          }
          badge={
            props.variant === 'overall'
              ? copy.overallBadge
              : props.variant === 'daily'
                ? copy.dailyBadge
                : copy.rangeBadge
          }
          lang={props.lang}
          dateLabel={
            props.variant === 'overall'
              ? `${copy.updatedOn} ${props.updatedLabel}`
              : props.dateLabel
          }
        />
        <StudentIdentity
          student={props.student}
          groupName={props.groupName}
          tag={props.tag}
          copy={copy}
          lang={props.lang}
        />
        {props.variant === 'overall' ? (
          <OverallBody {...props} />
        ) : props.variant === 'daily' ? (
          <DailyBody {...props} />
        ) : (
          <RangeBody {...props} />
        )}
        <CardFooter
          copy={copy}
          lang={props.lang}
          teacherName={props.teacherName}
          includeNotes={props.includeNotes}
          includeFlags={props.includeFlags}
        />
      </div>
    </div>
  )
})
