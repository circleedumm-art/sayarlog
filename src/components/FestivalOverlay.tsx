import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { FESTIVAL_DEFINITIONS, resolveActiveFestival } from '../lib/festivals'
import { usePreferences } from '../lib/preferences'
import type { FestivalId } from '../types'

const PARTICLE_COUNT = 16

const GLYPHS: Record<FestivalId, string[]> = {
  christmas: ['❄', '✦', '❅'],
  newyear: ['✦', '✧', '◇'],
  valentine: ['♥', '♡'],
  thadingyut: ['✦', '✧'],
  thingyan: ['◆', '❖'],
  teachersday: ['✿', '✦', '✎'],
}

const FALLING: ReadonlySet<FestivalId> = new Set(['christmas', 'newyear', 'thingyan'])

function seeded(index: number, salt: number): number {
  const value = Math.sin((index + 1) * 12.9898 + salt * 78.233) * 43758.5453
  return value - Math.floor(value)
}

interface ParticleSeed {
  index: number
  left: number
  size: number
  delay: number
  duration: number
  drift: number
  rotate: number
  glyph: string
  opacity: number
}

/**
 * Seasonal ambient overlay. It returns null unless motion is enabled AND a
 * festival resolves for the current date/preference, so turning motion off
 * removes every festival effect completely.
 */
export function FestivalOverlay() {
  const { motionEnabled, festivalMode } = usePreferences()
  const [dayKey, setDayKey] = useState(() => new Date().toDateString())

  useEffect(() => {
    const timer = window.setInterval(() => {
      const next = new Date().toDateString()
      setDayKey((previous) => (previous === next ? previous : next))
    }, 60_000)
    return () => window.clearInterval(timer)
  }, [])

  const festival = useMemo(
    () => resolveActiveFestival(festivalMode, new Date()),
    [festivalMode, dayKey],
  )

  if (!motionEnabled || festivalMode === 'off' || !festival) return null

  const definition = FESTIVAL_DEFINITIONS[festival]
  const glyphs = GLYPHS[festival]
  const falling = FALLING.has(festival)
  const particles: ParticleSeed[] = Array.from({ length: PARTICLE_COUNT }, (_, index) => {
    const sizeBase = festival === 'thingyan' ? 11 : festival === 'thadingyut' ? 12 : 10
    return {
      index,
      left: Math.round(seeded(index, 1) * 96) + 2,
      size: Math.round(sizeBase + seeded(index, 2) * (festival === 'valentine' ? 16 : 11)),
      delay: seeded(index, 3) * 6,
      duration: 9 + seeded(index, 4) * 8,
      drift: (seeded(index, 5) - 0.5) * 80,
      rotate: (seeded(index, 6) - 0.5) * 180,
      glyph: glyphs[index % glyphs.length],
      opacity: 0.28 + seeded(index, 7) * 0.38,
    }
  })

  return (
    <div
      aria-hidden="true"
      className={`festival-overlay festival-overlay-${festival}`}
      data-festival={festival}
    >
      {particles.map((particle) => (
        <motion.span
          key={`${festival}-${particle.index}`}
          className="festival-particle"
          style={{
            left: `${particle.left}%`,
            fontSize: particle.size,
            color: `var(--festival-particle-${festival}, var(--festival-accent))`,
          }}
          initial={{
            y: falling ? '-16vh' : '116vh',
            x: 0,
            opacity: 0,
            rotate: 0,
          }}
          animate={{
            y: falling ? '116vh' : '-16vh',
            x: [0, particle.drift * 0.5, particle.drift],
            opacity: [0, particle.opacity, particle.opacity, 0],
            rotate: [0, particle.rotate],
          }}
          transition={{
            duration: particle.duration,
            delay: particle.delay,
            repeat: Infinity,
            ease: 'linear',
            times: [0, 0.14, 0.82, 1],
          }}
        >
          {particle.glyph}
        </motion.span>
      ))}
      <motion.div
        className="festival-badge"
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 0.92, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
      >
        <span className="festival-badge-symbol">{definition.symbol}</span>
        <span>{definition.label}</span>
      </motion.div>
    </div>
  )
}
