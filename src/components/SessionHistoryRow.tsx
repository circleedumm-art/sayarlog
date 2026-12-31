import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Activity,
  BatteryLow,
  CalendarDays,
  ChevronDown,
  LoaderCircle,
  Pencil,
  RotateCcw,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import type { SessionEmotion, SessionLog } from '../types'
import { BAND_CLASS, getScoreBand } from '../data/cefr'
import { FEATURE_COPY, REFLECTION_COPY } from '../lib/i18n'
import { MY_COPY } from '../lib/copy/my'
import { countTrafficLights } from '../data/subskillChecklists'
import {
  isAttendanceOnly,
  sessionAssessedSkills,
  sessionAttendance,
  sessionOverallPercentage,
  sessionSkillPercentage,
  skillsForSession,
} from '../lib/progress'
import { formatNumber } from '../lib/myanmarDigits'
import { usePreferences } from '../lib/preferences'
import { classNames, formatDate } from '../lib/utils'
import { AttendancePill } from './Attendance'
import { PostClassReflectionDeck } from './PostClassReflectionDeck'
import { SkillIcon } from './SkillIcon'
import { SourceBadge } from './SourceBadge'
import { TrafficLightCounts, TrafficLightPill } from './TrafficLight'

const EMOTION_ICONS: Record<SessionEmotion, LucideIcon> = {
  energized: Zap,
  steady: Activity,
  focused: Target,
  stretched: TrendingUp,
  tired: BatteryLow,
  reset: RotateCcw,
}

/** Expandable history entry showing attendance, topic, skills, lights & cues. */
export function SessionHistoryRow({
  session,
  onDelete,
  deleting = false,
  meta,
}: {
  session: SessionLog
  onDelete?: (session: SessionLog) => void | Promise<void>
  deleting?: boolean
  /** Optional context line (e.g. student · school on the History page) */
  meta?: string
}) {
  const { motionEnabled, myanmarNumerals } = usePreferences()
  const num = (value: number | string) => formatNumber(value, myanmarNumerals)
  const [expanded, setExpanded] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  const attendanceOnly = isAttendanceOnly(session)
  const attendance = sessionAttendance(session)
  const overall = sessionOverallPercentage(session)
  const band = getScoreBand(overall)
  const skills = skillsForSession(session)
  const skillEntries = sessionAssessedSkills(session)
  const checks = session.subskillChecks ?? []
  const counts = countTrafficLights(checks)
  const flagged = session.flaggedErrors ?? []
  const hasChecks = checks.length > 0
  const detailId = `session-detail-${session.id}`
  const topicBlocks = session.topicBlocks ?? []
  const homeworkFeedback = session.previousHomeworkFeedback ?? []
  const EmotionIcon = session.emotion ? EMOTION_ICONS[session.emotion] : null

  return (
    <motion.li
      layout={motionEnabled}
      transition={{ duration: motionEnabled ? 0.2 : 0, ease: 'easeOut' }}
      className="rounded-2xl border border-line bg-input"
    >
      <button
        type="button"
        onClick={() => setExpanded((value) => !value)}
        aria-expanded={expanded}
        aria-controls={detailId}
        className="flex w-full items-start gap-3 rounded-2xl px-4 py-3.5 text-left transition-colors duration-200 hover:bg-[var(--chip-bg)]"
      >
        {attendanceOnly ? (
          <span className="skill-tile is-muted mt-0.5 h-9 w-9 rounded-full">
            <CalendarDays size={15} aria-hidden="true" />
          </span>
        ) : (
          <span
            className="skill-tile mt-0.5 h-9 w-9 rounded-full"
            data-skill={session.skill}
          >
            <SkillIcon skill={session.skill} size={15} />
          </span>
        )}

        <div className="min-w-0 flex-1">
          {meta ? (
            <p className="mb-1 text-[11px] font-medium text-ink-mute">{meta}</p>
          ) : null}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="text-[13.5px] font-semibold leading-snug text-ink">
              {attendanceOnly ? 'Attendance only' : skills.join(' + ')}
            </p>
            <AttendancePill status={attendance} />
            <SourceBadge source={session.source} />
            {session.isExam ? (
              <span className="chip gap-1 border-[color-mix(in_srgb,var(--warm)_45%,var(--line))] bg-amber-soft px-2 py-0.5 text-[10.5px] font-medium text-[var(--warm)]">
                {FEATURE_COPY.en.exam.examBadge}
                {session.examTitle ? ` · ${session.examTitle}` : ''}
              </span>
            ) : null}
          </div>
          <p className="mt-0.5 text-[11.5px] text-ink-mute">
            {formatDate(session.date)} · {num(session.durationMin)} min · {session.level}
          </p>
          {topicBlocks.length > 0 ? (
            <p className="mt-1 text-[12.5px] leading-snug text-ink-soft">
              <span className="font-medium text-ink-mute">Lesson:</span>{' '}
              {topicBlocks
                .map((block) => block.title || block.focus)
                .filter(Boolean)
                .join(' · ')}
            </p>
          ) : session.lessonTopic ? (
            <p className="mt-1 text-[12.5px] leading-snug text-ink-soft">
              <span className="font-medium text-ink-mute">Lesson:</span> {session.lessonTopic}
            </p>
          ) : null}
          {session.task ? (
            <p className="mt-0.5 text-[12px] leading-snug text-ink-mute">{session.task}</p>
          ) : null}

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {attendanceOnly ? (
              <span className="chip border-dashed text-[10.5px]">
                Not scored · excluded from readiness
              </span>
            ) : hasChecks ? (
              <TrafficLightCounts counts={counts} showLabels />
            ) : (
              <span className="chip border-dashed text-[10.5px]">Legacy entry · no checklist</span>
            )}
            {session.emotion && EmotionIcon ? (
              <span
                className="chip gap-1 border-line bg-glass px-2 py-0.5 text-[10.5px] font-medium text-ink-soft"
                title={`${FEATURE_COPY.en.emotion.title}: ${MY_COPY.features.emotion.labels[session.emotion]}`}
              >
                <EmotionIcon size={10} aria-hidden="true" />
                {FEATURE_COPY.en.emotion.labels[session.emotion]}
              </span>
            ) : null}
            {session.reflection?.vibe ? (
              <span className="vibe-badge" data-vibe={session.reflection.vibe}>
                <Sparkles size={10} aria-hidden="true" />
                {REFLECTION_COPY.en.vibeLabels[session.reflection.vibe]}
              </span>
            ) : null}
            {flagged.slice(0, 2).map((tag) => (
              <span key={tag} className="flag-tag">
                {tag}
              </span>
            ))}
            {flagged.length > 2 ? (
              <span className="text-[10.5px] text-ink-mute">+{num(flagged.length - 2)} more</span>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-1.5">
          {attendanceOnly ? (
            <span className="text-[11px] font-medium text-ink-mute">No score</span>
          ) : (
            <span className={`band ${BAND_CLASS[band.key]}`}>{band.label}</span>
          )}
          <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-ink-mute">
            {expanded ? 'Hide details' : 'Details'}
            <ChevronDown
              size={13}
              aria-hidden="true"
              className={classNames(
                'transition-transform duration-200',
                expanded && 'rotate-180',
              )}
            />
          </span>
        </div>
      </button>

      {!expanded ? (
        <div className="-mt-1 flex justify-end px-4 pb-2.5">
          <Link
            to={`/log?edit=${session.id}`}
            className="inline-flex items-center gap-1 rounded-full border border-line bg-glass px-2.5 py-1 text-[11px] font-medium text-ink-soft transition-colors hover:border-sage hover:text-sage-strong"
            aria-label={`${FEATURE_COPY.en.edit.editSession} · ${formatDate(session.date)}`}
          >
            <Pencil size={11} aria-hidden="true" />
            {FEATURE_COPY.en.edit.editAction}
          </Link>
        </div>
      ) : null}

      <AnimatePresence initial={false}>
        {expanded ? (
          <motion.div
            id={detailId}
            initial={motionEnabled ? { height: 0, opacity: 0 } : false}
            animate={{ height: 'auto', opacity: 1 }}
            exit={motionEnabled ? { height: 0, opacity: 0 } : { opacity: 0 }}
            transition={{ duration: motionEnabled ? 0.2 : 0, ease: 'easeOut' }}
            className="overflow-hidden"
          >
            <div className="space-y-4 border-t border-line px-4 py-4">
              <dl className="grid gap-3 sm:grid-cols-2">
                <div>
                  <dt className="detail-label">Attendance</dt>
                  <dd className="mt-1.5">
                    <AttendancePill status={attendance} />
                  </dd>
                </div>
                <div>
                  <dt className="detail-label">School tag</dt>
                  <dd className="mt-1.5">
                    <SourceBadge source={session.source} />
                  </dd>
                </div>
                <div>
                  <dt className="detail-label">Lesson topics</dt>
                  <dd className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">
                    {topicBlocks.length > 0 ? (
                      <ul className="space-y-2">
                        {topicBlocks.map((block) => (
                          <li
                            key={block.id}
                            className="rounded-xl border border-line bg-[var(--chip-bg)] px-2.5 py-2"
                          >
                            <p className="font-medium text-ink">
                              {block.title || 'Untitled topic'}
                              {block.skill || block.cefr ? (
                                <span className="ml-1.5 text-[10.5px] font-normal text-ink-mute">
                                  {[block.skill, block.cefr].filter(Boolean).join(' · ')}
                                </span>
                              ) : null}
                            </p>
                            {block.focus ? (
                              <p className="mt-0.5 text-[12px] text-ink-soft">{block.focus}</p>
                            ) : null}
                            {block.notes ? (
                              <p className="mt-0.5 whitespace-pre-line text-[11.5px] text-ink-mute">
                                {block.notes}
                              </p>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    ) : session.lessonTopic ? (
                      session.lessonTopic
                    ) : (
                      <span className="text-ink-mute">Not recorded.</span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="detail-label">Next lesson topic</dt>
                  <dd className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">
                    {session.nextLessonTopic || (
                      <span className="text-ink-mute">No next topic set.</span>
                    )}
                  </dd>
                </div>
                {!attendanceOnly ? (
                  <div className="sm:col-span-2">
                    <dt className="detail-label">Selected skills</dt>
                    <dd className="mt-1.5 flex flex-wrap gap-1.5">
                      {skills.map((skill) => {
                        const percentage = sessionSkillPercentage(session, skill)
                        return (
                          <span key={skill} className="skill-chip" data-skill={skill}>
                            <SkillIcon skill={skill} size={11} />
                            {skill}
                            {percentage !== null
                              ? ` · ${getScoreBand(percentage).label}`
                              : ''}
                          </span>
                        )
                      })}
                    </dd>
                  </div>
                ) : null}
              </dl>

              {attendanceOnly ? (
                <p className="rounded-xl border border-dashed border-line px-3 py-2.5 text-[12px] leading-relaxed text-ink-mute">
                  This entry records attendance only ({(attendance === 'excused' ? 'excused' : attendance === 'absent' ? 'absent' : attendance)}). It stays in the history but is excluded from readiness trends.
                </p>
              ) : (
                <div>
                  <p className="detail-label">Overall readiness</p>
                  <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[13px] font-semibold text-ink">
                    <span className={`band ${BAND_CLASS[band.key]}`}>{band.label}</span>
                    <span className="font-normal text-ink-mute">
                      {hasChecks
                        ? `${num(counts.total)} checked sub-skill${counts.total === 1 ? '' : 's'} in the selected skills`
                        : 'Legacy entry without a sub-skill checklist'}
                    </span>
                  </p>
                </div>
              )}

              {hasChecks ? (
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="detail-label">Sub-skill traffic lights</p>
                    <TrafficLightCounts counts={counts} showLabels />
                  </div>
                  <div className="mt-2.5 space-y-3">
                    {skillEntries.map(({ skill, percentage }) => {
                      const skillChecks = checks.filter((check) => check.skill === skill)
                      return (
                        <div key={skill}>
                          <p className="text-[12px] font-semibold text-ink-soft">
                            {skill}{' '}
                            <span className="font-normal text-ink-mute">
                              · {getScoreBand(percentage).label}
                            </span>
                          </p>
                          <ul className="mt-1.5 flex flex-wrap gap-1.5">
                            {skillChecks.map((check) => (
                              <li key={`${check.skill}-${check.id}`} className="max-w-full">
                                <TrafficLightPill light={check.rating} className="max-w-full">
                                  <span className="truncate">{check.label}</span>
                                </TrafficLightPill>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )
                    })}
                  </div>
                </div>
              ) : !attendanceOnly ? (
                <p className="text-[12px] leading-relaxed text-ink-mute">
                  No sub-skill checklist was recorded for this legacy entry — its per-skill
                  readiness comes from the original score or legacy ratings.
                </p>
              ) : null}

              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <p className="detail-label">Flagged errors (L1 interference)</p>
                  {flagged.length > 0 ? (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {flagged.map((tag) => (
                        <span key={tag} className="flag-tag">
                          {tag}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-1 text-[12px] text-ink-mute">None flagged.</p>
                  )}
                </div>
                <div>
                  <p className="detail-label">Next class cue</p>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">
                    {session.nextClassCue || <span className="text-ink-mute">No cue set.</span>}
                  </p>
                </div>
                <div>
                  <p className="detail-label">Homework</p>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">
                    {session.homeworkNote || (
                      <span className="text-ink-mute">No homework note.</span>
                    )}
                  </p>
                </div>
                {session.notes ? (
                  <div>
                    <p className="detail-label">Teacher notes</p>
                    <p className="mt-1 whitespace-pre-line rounded-xl bg-[var(--chip-bg)] px-3 py-2 text-[12.5px] leading-relaxed text-ink-soft">
                      {session.notes}
                    </p>
                  </div>
                ) : null}
              </div>

              {homeworkFeedback.length > 0 ? (
                <div>
                  <p className="detail-label">{FEATURE_COPY.en.homework.feedbackLabel}</p>
                  <ul className="mt-1.5 space-y-1.5">
                    {homeworkFeedback.map((row, index) => (
                      <li
                        key={`${row.homeworkId ?? row.title}-${index}`}
                        className="rounded-xl border border-line bg-[var(--chip-bg)] px-2.5 py-2 text-[12px]"
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-medium text-ink">{row.title}</span>
                          <span className="chip px-1.5 py-0.5 text-[9.5px]">
                            {FEATURE_COPY.en.homework.outcomes[row.outcome]}
                          </span>
                          {row.grade ? (
                            <span className="text-[11px] font-medium text-ink-soft tabular-nums">
                              {row.grade}
                            </span>
                          ) : null}
                        </div>
                        {row.comment ? (
                          <p className="mt-1 whitespace-pre-line text-[11.5px] leading-relaxed text-ink-mute">
                            {row.comment}
                          </p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <PostClassReflectionDeck session={session} />

              <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3.5">
                <Link
                  to={`/log?edit=${session.id}`}
                  className="btn btn-soft px-3 py-1.5 text-[12px]"
                  aria-label={`${FEATURE_COPY.en.edit.editSession} · ${formatDate(session.date)}`}
                >
                  <Pencil size={13} aria-hidden="true" />
                  {FEATURE_COPY.en.edit.editAction}
                  <span lang="my" className="font-myanmar my-safe text-[10.5px] font-normal">
                    {MY_COPY.features.edit.editAction}
                  </span>
                </Link>
                {onDelete ? (
                  confirmingDelete ? (
                    <>
                      <p className="basis-full text-[12px] leading-relaxed text-ink-soft">
                        Delete this entry for {formatDate(session.date)}? You can undo it for a few
                        seconds after deleting.
                      </p>
                      <button
                        type="button"
                        onClick={() => void onDelete(session)}
                        disabled={deleting}
                        className="btn btn-danger px-3 py-1.5 text-[12px]"
                      >
                        {deleting ? (
                          <LoaderCircle size={13} className="animate-spin" aria-hidden="true" />
                        ) : (
                          <Trash2 size={13} aria-hidden="true" />
                        )}
                        {deleting ? 'Deleting…' : 'Yes, delete entry'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmingDelete(false)}
                        disabled={deleting}
                        className="btn btn-ghost px-3 py-1.5 text-[12px]"
                      >
                        Keep it
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmingDelete(true)}
                      className="btn btn-ghost px-3 py-1.5 text-[12px] text-danger"
                    >
                      <Trash2 size={13} aria-hidden="true" />
                      Delete entry
                    </button>
                  )
                ) : null}
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </motion.li>
  )
}
