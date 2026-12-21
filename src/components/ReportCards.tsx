import { forwardRef, type CSSProperties, type ReactNode } from 'react'
import { REPORT_COPY, skillLabel, type ShareLang } from '../lib/i18n'
import type { AttendanceStatus, Skill, Student, SchoolTag } from '../types'

export const REPORT_SKILL_COLORS: Record<Skill, string> = {
  Speaking: '#b4604e',
  Grammar: '#5d6db8',
  Vocabulary: '#b07f35',
  Reading: '#5e8c64',
  Listening: '#46828f',
  Writing: '#8e5e9b',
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
  averageScore: number | null
  sessionsCount: number
  attendanceRate: number | null
  assessedSkills: Array<{ skill: Skill; average: number }>
  strongest: { skill: Skill; average: number } | null
  trend: Array<{ label: string; score: number }>
  strengths: string[]
  target: string | null
  notes?: string
  flaggedErrors: string[]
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
  nextClassCue?: string
  nextLessonTopic?: string
  notes?: string
  flaggedErrors: string[]
}

export type ReportCardProps = OverallReportCardProps | DailyReportCardProps

const cardShell: CSSProperties = {
  width: 760,
  margin: '0 auto',
  padding: 44,
  boxSizing: 'border-box',
  borderRadius: 34,
  position: 'relative',
  overflow: 'hidden',
  background:
    'radial-gradient(460px 280px at 0% 0%, rgba(154,184,156,0.30), transparent 64%), radial-gradient(460px 280px at 100% 4%, rgba(236,178,164,0.26), transparent 62%), radial-gradient(480px 300px at 52% 100%, rgba(186,166,226,0.24), transparent 64%), linear-gradient(135deg, #fbf8f2 0%, #f2f6f0 52%, #f6f0f7 100%)',
  color: '#2b3038',
  border: '1px solid rgba(255,255,255,0.72)',
  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.85)',
}

const matteCard: CSSProperties = {
  borderRadius: 20,
  border: '1px solid rgba(70,76,68,0.12)',
  background: 'rgba(255,253,248,0.72)',
  padding: '15px 18px',
}

const eyebrowStyle: CSSProperties = {
  margin: 0,
  fontSize: 10.5,
  fontWeight: 700,
  letterSpacing: '0.14em',
  textTransform: 'uppercase',
  color: '#7b8378',
}

function Pill({
  children,
  bg,
  color,
}: {
  children: ReactNode
  bg: string
  color: string
}) {
  return (
    <span
      style={{
        borderRadius: 999,
        padding: '5px 11px',
        background: bg,
        color,
        fontSize: 11.5,
        fontWeight: 600,
        lineHeight: 1.2,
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
        <span style={{ color: '#333a36' }}>{skillLabel(skill, lang)}</span>
        <span style={{ color, fontWeight: 700 }}>{value}%</span>
      </div>
      <div
        style={{
          marginTop: 6,
          height: 8,
          borderRadius: 999,
          background: 'rgba(70,76,68,0.10)',
          overflow: 'hidden',
          border: '1px solid rgba(70,76,68,0.06)',
        }}
      >
        <div
          style={{
            width: `${Math.max(0, Math.min(100, value))}%`,
            height: '100%',
            borderRadius: 999,
            background: `linear-gradient(90deg, ${color} 0%, ${color}cc 100%)`,
          }}
        />
      </div>
    </div>
  )
}

function CardFooter({
  copy,
  teacherName,
  includeNotes,
  includeFlags,
}: {
  copy: (typeof REPORT_COPY)[ShareLang]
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
      <span style={{ maxWidth: 300, lineHeight: 1.5 }}>{copy.footerLeft}</span>
      <div style={{ textAlign: 'right', lineHeight: 1.55 }}>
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
}: {
  copy: (typeof REPORT_COPY)[ShareLang]
  title: string
  badge: string
  dateLabel: string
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
            borderRadius: 15,
            background: 'linear-gradient(135deg, #8cae89 0%, #547653 100%)',
            color: '#fbfdf9',
            fontWeight: 800,
            fontSize: 15,
            letterSpacing: '-0.02em',
            boxShadow: '0 6px 16px rgba(84,118,83,0.24)',
          }}
        >
          SL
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
            }}
          >
            SayarLog · {copy.brandSubtitle}
          </p>
          <p style={{ margin: '3px 0 0', fontSize: 18, fontWeight: 700, letterSpacing: '-0.01em' }}>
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
          }}
        >
          {badge}
        </span>
        <span style={{ fontSize: 11, color: '#7b8378' }}>{dateLabel}</span>
      </div>
    </div>
  )
}

function StudentIdentity({
  student,
  groupName,
  tag,
  copy,
}: {
  student: Student
  groupName?: string
  tag: SchoolTag
  copy: (typeof REPORT_COPY)[ShareLang]
}) {
  return (
    <div style={{ marginTop: 24 }}>
      <p
        style={{
          margin: 0,
          fontSize: 31,
          lineHeight: 1.12,
          fontWeight: 700,
          letterSpacing: '-0.02em',
          color: '#262b33',
        }}
      >
        {student.name}
      </p>
      {student.nameMy ? (
        <p
          lang="my"
          style={{ margin: '7px 0 0', fontSize: 16, color: '#6c746a', fontFamily: 'inherit' }}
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
        <Pill bg="#dfe9d8" color="#445a3d">
          {copy.cefr(student.level)}
        </Pill>
        <Pill bg="#f4e4dc" color="#8b4f3f">
          {copy.target(student.targetLevel)}
        </Pill>
        <Pill bg="#e7e2f2" color="#53467c">
          {copy.groupLabel}: {groupName ?? copy.unassignedGroup}
        </Pill>
        <Pill bg="#f6edd8" color="#7a602c">
          {tag.emoji} {tag.label}
        </Pill>
      </div>
    </div>
  )
}

function NotesAndFlags({
  copy,
  includeNotes,
  notes,
  includeFlags,
  flaggedErrors,
  accent = false,
}: {
  copy: (typeof REPORT_COPY)[ShareLang]
  includeNotes: boolean
  notes?: string
  includeFlags: boolean
  flaggedErrors: string[]
  accent?: boolean
}) {
  const showNotes = includeNotes && Boolean(notes)
  if (!showNotes && !includeFlags) return null
  return (
    <div style={{ marginTop: 14, display: 'grid', gap: 12 }}>
      {showNotes ? (
        <div style={{ ...matteCard, background: accent ? 'rgba(223,233,216,0.5)' : matteCard.background }}>
          <p style={eyebrowStyle}>{copy.notesTitle}</p>
          <p
            style={{
              margin: '7px 0 0',
              fontSize: 12.5,
              lineHeight: 1.6,
              color: '#4b534b',
              whiteSpace: 'pre-wrap',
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
          <p style={{ ...eyebrowStyle, color: '#8b4f3f' }}>{copy.errorFlagsTitle}</p>
          {flaggedErrors.length > 0 ? (
            <div style={{ marginTop: 9, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {flaggedErrors.map((flag) => (
                <span
                  key={flag}
                  style={{
                    borderRadius: 999,
                    border: '1px solid rgba(181,113,95,0.32)',
                    background: 'rgba(255,253,248,0.75)',
                    padding: '4px 9px',
                    fontSize: 11.5,
                    color: '#7c4032',
                  }}
                >
                  {flag}
                </span>
              ))}
            </div>
          ) : (
            <p style={{ margin: '7px 0 0', fontSize: 12, color: '#7b8378' }}>
              {copy.noErrorFlags}
            </p>
          )}
        </div>
      ) : null}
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
          gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
          gap: 10,
        }}
      >
        {[
          {
            label: copy.overallAverage,
            value: props.averageScore === null ? '—' : `${props.averageScore}%`,
          },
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
            <p style={eyebrowStyle}>{item.label}</p>
            <p
              style={{
                margin: '7px 0 0',
                fontSize: 20,
                fontWeight: 700,
                lineHeight: 1.15,
                color: '#2b3038',
              }}
            >
              {item.value}
            </p>
          </div>
        ))}
      </div>

      <div style={{ ...matteCard, marginTop: 14, padding: '16px 18px 14px' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
          <p style={{ ...eyebrowStyle, color: '#587756' }}>{copy.progressTrend}</p>
          <span style={{ fontSize: 11, color: '#7b8378' }}>{copy.trendNote(trend.length)}</span>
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
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      color: isLatest ? '#3f5a3d' : '#6b7280',
                    }}
                  >
                    {point.score}%
                  </span>
                  <div
                    style={{
                      width: '100%',
                      height: 86,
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
                        background: isLatest
                          ? 'linear-gradient(180deg, #86a683 0%, #547653 100%)'
                          : 'linear-gradient(180deg, #c3d4c1 0%, #a9bfa6 100%)',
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
          <p style={{ margin: '10px 0 0', fontSize: 12, color: '#7b8378' }}>{copy.noTrend}</p>
        )}
      </div>

      <div style={{ marginTop: 18 }}>
        <p style={{ ...eyebrowStyle, color: '#587756', marginBottom: 10 }}>{copy.assessedSkills}</p>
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
          <p style={{ ...eyebrowStyle, color: '#566b50' }}>{copy.keyStrengths}</p>
          {props.strengths.length > 0 ? (
            <div style={{ marginTop: 9, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {props.strengths.map((win) => (
                <span
                  key={win}
                  style={{
                    borderRadius: 999,
                    border: '1px solid rgba(111,139,99,0.32)',
                    background: 'rgba(255,255,252,0.75)',
                    padding: '4px 9px',
                    fontSize: 11.5,
                    color: '#3f4f3a',
                  }}
                >
                  {win}
                </span>
              ))}
            </div>
          ) : (
            <p style={{ margin: '8px 0 0', fontSize: 12, color: '#6a7467' }}>{copy.noStrengths}</p>
          )}
        </div>
        <div
          style={{
            ...matteCard,
            border: '1px solid rgba(181,113,95,0.26)',
            background: 'rgba(244,228,220,0.48)',
          }}
        >
          <p style={{ ...eyebrowStyle, color: '#8b4f3f' }}>{copy.targetTitle}</p>
          <p
            style={{
              margin: '8px 0 0',
              fontSize: 14.5,
              fontWeight: 600,
              lineHeight: 1.4,
              color: '#3a2f2b',
            }}
          >
            {props.target || copy.targetFallback}
          </p>
        </div>
      </div>

      <NotesAndFlags
        copy={copy}
        includeNotes={props.includeNotes}
        notes={props.notes}
        includeFlags={props.includeFlags}
        flaggedErrors={props.flaggedErrors}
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
            <p style={eyebrowStyle}>{item.label}</p>
            <p
              style={{
                margin: '7px 0 0',
                fontSize: 17,
                fontWeight: 700,
                lineHeight: 1.2,
                color: '#2b3038',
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
        <p style={{ ...eyebrowStyle, color: '#566b50' }}>{copy.daily.lessonTopic}</p>
        <p
          style={{
            margin: '6px 0 0',
            fontSize: 20,
            fontWeight: 700,
            lineHeight: 1.3,
            letterSpacing: '-0.01em',
            color: '#263024',
          }}
        >
          {props.lessonTopic || copy.daily.noTopic}
        </p>
      </div>

      <div style={{ marginTop: 18 }}>
        <p style={{ ...eyebrowStyle, color: '#587756', marginBottom: 10 }}>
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
            }}
          >
            {copy.daily.noSkills}
          </p>
        )}
      </div>

      <div style={{ ...matteCard, marginTop: 16, background: 'rgba(223,233,216,0.45)' }}>
        <p style={{ ...eyebrowStyle, color: '#566b50' }}>{copy.daily.winsTitle}</p>
        {props.wins.length > 0 ? (
          <div style={{ marginTop: 9, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {props.wins.map((win) => (
              <span
                key={win}
                style={{
                  borderRadius: 999,
                  border: '1px solid rgba(111,139,99,0.32)',
                  background: 'rgba(255,255,252,0.78)',
                  padding: '4px 9px',
                  fontSize: 11.5,
                  color: '#3f4f3a',
                }}
              >
                {win}
              </span>
            ))}
          </div>
        ) : (
          <p style={{ margin: '8px 0 0', fontSize: 12, color: '#6a7467' }}>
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
          <p style={{ ...eyebrowStyle, color: '#7a602c' }}>{copy.daily.homework}</p>
          <p
            style={{
              margin: '8px 0 0',
              fontSize: 13,
              lineHeight: 1.5,
              fontWeight: 500,
              color: '#4c4230',
            }}
          >
            {props.homework || copy.daily.noHomework}
          </p>
        </div>
        <div style={{ ...matteCard, border: '1px solid rgba(94,109,184,0.24)', background: 'rgba(231,226,242,0.4)' }}>
          <p style={{ ...eyebrowStyle, color: '#53467c' }}>{copy.daily.nextCue}</p>
          <p
            style={{
              margin: '8px 0 0',
              fontSize: 13,
              lineHeight: 1.5,
              fontWeight: 500,
              color: '#3b3550',
            }}
          >
            {props.nextClassCue || copy.daily.noCue}
          </p>
          <p
            style={{
              margin: '10px 0 0',
              paddingTop: 9,
              borderTop: '1px solid rgba(94,109,184,0.16)',
              fontSize: 11.5,
              lineHeight: 1.5,
              color: '#5c5578',
            }}
          >
            <span style={{ fontWeight: 700 }}>{copy.daily.nextLesson}: </span>
            {props.nextLessonTopic || copy.daily.noNextLesson}
          </p>
        </div>
      </div>

      <NotesAndFlags
        copy={copy}
        includeNotes={props.includeNotes}
        notes={props.notes}
        includeFlags={props.includeFlags}
        flaggedErrors={props.flaggedErrors}
        accent
      />
    </>
  )
}

/** Matte-glassmorphic PNG report card (Overall Progress or Daily Session). */
export const ReportCard = forwardRef<HTMLDivElement, ReportCardProps>(function ReportCard(props, ref) {
  const copy = REPORT_COPY[props.lang]
  return (
    <div ref={ref} style={{ ...cardShell, fontFamily: props.fontFamily }}>
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          width: 220,
          height: 220,
          borderRadius: 999,
          right: -70,
          top: -90,
          background: 'rgba(154,184,156,0.20)',
          filter: 'blur(6px)',
        }}
      />
      <div style={{ position: 'relative' }}>
        <ReportHeader
          copy={copy}
          title={props.variant === 'overall' ? copy.overallTitle : copy.dailyTitle}
          badge={props.variant === 'overall' ? copy.overallBadge : copy.dailyBadge}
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
        />
        {props.variant === 'overall' ? (
          <OverallBody {...props} />
        ) : (
          <DailyBody {...props} />
        )}
        <CardFooter
          copy={copy}
          teacherName={props.teacherName}
          includeNotes={props.includeNotes}
          includeFlags={props.includeFlags}
        />
      </div>
    </div>
  )
})
