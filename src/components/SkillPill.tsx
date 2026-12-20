import type { ReactNode } from 'react'
import type { Skill } from '../types'
import { skillStyle } from '../data/skills'
import { classNames } from '../lib/utils'
import { SkillIcon } from './SkillIcon'

interface SkillPillProps {
  skill: Skill
  children?: ReactNode
  icon?: boolean
  className?: string
}

/** Compact pill tinted with the skill's muted matte accent. */
export function SkillPill({ skill, children, icon = true, className }: SkillPillProps) {
  return (
    <span
      className={classNames('skill-chip', className)}
      data-skill={skill}
      style={skillStyle(skill)}
      title={skill}
    >
      {icon ? <SkillIcon skill={skill} size={11} /> : null}
      {children ?? skill}
    </span>
  )
}
