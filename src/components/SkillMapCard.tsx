import { useMemo } from 'react'
import {
  Area,
  AreaChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from 'recharts'
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import type { SessionLog, Skill, TrafficLight } from '../types'
import { BAND_CLASS } from '../data/cefr'
import { skillColor, skillStyle } from '../data/skills'
import type { SkillAverage } from '../lib/progress'
import { skillSubskillMastery, skillTrendPoints } from '../lib/progress'
import { classNames, formatShortDate } from '../lib/utils'
import { SkillIcon } from './SkillIcon'
import { TrafficLightPill } from './TrafficLight'

interface SkillMapCardProps {
  skill: Skill
  sessions: SessionLog[]
  stat: SkillAverage
}

interface SparkPoint {
  label: string
  score: number
}

interface RadarPoint {
  axis: string
  fullLabel: string
  value: number
  average: number
  checks: number
}

interface TooltipEntry<P> {
  payload?: P
}

interface RadarTickProps {
  x?: number | string
  y?: number | string
  textAnchor?: 'start' | 'middle' | 'end'
  payload?: { value?: string | number }
}

function shortAxisLabel(label: string, max = 12): string {
  if (label.length <= max) return label
  return `${label.slice(0, max - 1).trimEnd()}…`
}

function SparkTooltip({
  active,
  payload,
}: {
  active?: boolean
  payload?: ReadonlyArray<TooltipEntry<SparkPoint>>
}) {
  if (!active || !payload || payload.length === 0) return null
  const point = payload[0]?.payload
  if (!point) return null
  return (
    <div className="glass-strong rounded-xl px-2.5 py-1.5 text-[11px] shadow-matte">
      <span className="font-semibold text-ink tabular-nums">{point.score}%</span>
      <span className="text-ink-mute"> · {point.label}</span>
    </div>
  )
}

function RadarTooltip({
  active,
  payload,
}: {
  active?: boolean
  payload?: ReadonlyArray<TooltipEntry<RadarPoint>>
}) {
  if (!active || !payload || payload.length === 0) return null
  const point = payload[0]?.payload
  if (!point) return null
  return (
    <div className="glass-strong max-w-[200px] rounded-xl px-2.5 py-1.5 text-[11px] shadow-matte">
      <p className="font-semibold text-ink">{point.fullLabel}</p>
      <p className="mt-0.5 text-ink-soft">
        {point.average}% mastery · {point.checks} check{point.checks === 1 ? '' : 's'}
      </p>
    </div>
  )
}

function SkillRadarTick({ x = 0, y = 0, textAnchor = 'middle', payload }: RadarTickProps) {
  const raw = String(payload?.value ?? '')
  const [label, status] = raw.split('|')
  const nx = Number(x)
  const ny = Number(y)
  return (
    <g>
      <text x={nx} y={ny} textAnchor={textAnchor} fill="var(--ink-mute)" fontSize={9}>
        {label}
      </text>
      {status ? (
        <text
          x={nx}
          y={ny + 9}
          textAnchor={textAnchor}
          fill="var(--ink-mute)"
          fontSize={7.5}
          fontStyle="italic"
        >
          {status}
        </text>
      ) : null}
    </g>
  )
}

function TrendIcon({ trend }: { trend: 'up' | 'down' | 'flat' | null }) {
  if (!trend) return null
  if (trend === 'up') {
    return (
      <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-sage-strong">
        <ArrowUpRight size={11} aria-hidden="true" />
        improving
      </span>
    )
  }
  if (trend === 'down') {
    return (
      <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-danger">
        <ArrowDownRight size={11} aria-hidden="true" />
        slipping
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-ink-mute">
      <Minus size={11} aria-hidden="true" />
      steady
    </span>
  )
}

const LIGHT_LABEL: Record<TrafficLight, string> = {
  red: 'Re-teach',
  yellow: 'Developing',
  green: 'Solid',
}

/**
 * Compact per-skill map: sparkline of skill % over time, a sub-skill radar
 * (or mini bars for 1–2 sub-skills), and a latest-light list with trends.
 * Unassessed skills stay muted and are never plotted as 0%.
 */
export function SkillMapCard({ skill, sessions, stat }: SkillMapCardProps) {
  const color = skillColor(skill)
  const points = useMemo(() => skillSubskillMastery(sessions, skill), [sessions, skill])
  const trendData = useMemo<SparkPoint[]>(
    () =>
      skillTrendPoints(sessions, skill).map((point) => ({
        label: formatShortDate(point.date),
        score: point.score,
      })),
    [sessions, skill],
  )
  const radarData = useMemo<RadarPoint[]>(
    () =>
      points.map((point) => ({
        axis: shortAxisLabel(point.label),
        fullLabel: point.label,
        value: point.average ?? 0,
        average: point.average ?? 0,
        checks: point.checks,
      })),
    [points],
  )

  const hasData = stat.average !== null && stat.latest !== null
  const headingId = `skill-map-${skill}`

  return (
    <article
      aria-labelledby={headingId}
      data-skill={skill}
      style={skillStyle(skill)}
      className={classNames(
        'glass skill-map-card card-pad-sm flex h-full flex-col rounded-[24px]',
        !hasData && 'is-unassessed',
      )}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={classNames('skill-tile h-9 w-9', !hasData && 'is-muted')}
            data-skill={skill}
          >
            <SkillIcon skill={skill} size={16} />
          </span>
          <div className="min-w-0">
            <h3 id={headingId} className="font-display text-[18px] font-medium leading-tight text-ink">
              {skill}
            </h3>
            <p className="text-[11px] text-ink-mute">
              {hasData
                ? `${stat.count} session${stat.count === 1 ? '' : 's'} · latest ${stat.latest}%`
                : 'Not assessed yet'}
            </p>
          </div>
        </div>
        {hasData && stat.band ? (
          <div className="flex shrink-0 flex-col items-end gap-1">
            <span className="font-display text-[20px] font-medium leading-none text-ink tabular-nums">
              {stat.average}%
            </span>
            <span className={`band ${BAND_CLASS[stat.band.key]}`}>{stat.band.label}</span>
          </div>
        ) : (
          <span className="unassessed-label">Unassessed</span>
        )}
      </header>

      {!hasData ? (
        <div className="mt-4 flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-line px-4 py-7 text-center">
          <p className="text-[12.5px] font-medium text-ink-soft">No rated sub-skills yet</p>
          <p className="mt-1 max-w-[220px] text-[11.5px] leading-relaxed text-ink-mute">
            {skill} stays open and muted — it is never scored as 0% until it is assessed.
          </p>
        </div>
      ) : (
        <>
          {/* Sparkline: skill percentage across scored sessions */}
          <div className="mt-3 rounded-2xl border border-line bg-input px-2 pb-1 pt-2">
            <p className="px-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-mute">
              Skill % over time
            </p>
            {trendData.length > 0 ? (
              <div className="h-[58px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendData} margin={{ top: 6, right: 6, left: 6, bottom: 2 }}>
                    <defs>
                      <linearGradient id={`spark-${skill}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={color} stopOpacity={0.3} />
                        <stop offset="100%" stopColor={color} stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="label" hide />
                    <Tooltip content={<SparkTooltip />} cursor={false} />
                    <Area
                      type="monotone"
                      dataKey="score"
                      stroke={color}
                      strokeWidth={2}
                      fill={`url(#spark-${skill})`}
                      dot={{ r: 2.3, fill: 'var(--canvas)', stroke: color, strokeWidth: 1.5 }}
                      activeDot={{ r: 4, fill: color, stroke: 'var(--canvas)', strokeWidth: 1.5 }}
                      animationDuration={700}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="px-1.5 py-3 text-[11px] text-ink-mute">
                Sub-skill lights recorded, no single-skill percentage history yet.
              </p>
            )}
          </div>

          {/* Sub-skill mastery */}
          <div className="mt-3 grid grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] items-center gap-2">
            {points.length >= 3 ? (
              <div className="h-[154px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={radarData} outerRadius="64%">
                    <PolarGrid stroke="var(--line)" />
                    <PolarAngleAxis dataKey="axis" tick={<SkillRadarTick />} />
                    <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} tickCount={4} />
                    <Tooltip content={<RadarTooltip />} />
                    <Radar
                      dataKey="value"
                      stroke={color}
                      strokeWidth={1.8}
                      fill={color}
                      fillOpacity={0.24}
                      dot={{ r: 2.3, fill: 'var(--canvas)', stroke: color, strokeWidth: 1.2 }}
                      animationDuration={700}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="space-y-2.5 rounded-2xl border border-line bg-input p-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-mute">
                  Sub-skill mastery
                </p>
                {points.map((point) => (
                  <div key={point.id}>
                    <div className="flex items-center justify-between gap-2 text-[10.5px] text-ink-soft">
                      <span className="truncate font-medium">{point.label}</span>
                      <span className="tabular-nums text-ink-mute">{point.average}%</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--range-track)]">
                      <div
                        className="skill-bar"
                        style={{ width: `${point.average ?? 0}%`, background: color }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}

            <ul className="min-w-0 space-y-1.5">
              {points.slice(0, 4).map((point) => (
                <li key={point.id} className="min-w-0">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="truncate text-[11.5px] font-medium text-ink" title={point.label}>
                      {point.label}
                    </span>
                    {point.latest ? (
                      <TrafficLightPill light={point.latest} className="shrink-0 px-1.5 py-0.5 text-[10px]">
                        {LIGHT_LABEL[point.latest]}
                      </TrafficLightPill>
                    ) : null}
                  </div>
                  <div className="mt-0.5 flex items-center justify-between gap-1.5 text-[10px] text-ink-mute">
                    <span className="tabular-nums">
                      {point.average}% avg · {point.checks} check{point.checks === 1 ? '' : 's'}
                    </span>
                    <TrendIcon trend={point.trend} />
                  </div>
                </li>
              ))}
              {points.length > 4 ? (
                <li className="text-[10px] text-ink-mute">+{points.length - 4} more sub-skills</li>
              ) : null}
              {points.length === 0 ? (
                <li className="unassessed-label">No sub-skill lights recorded</li>
              ) : null}
            </ul>
          </div>
        </>
      )}
    </article>
  )
}
