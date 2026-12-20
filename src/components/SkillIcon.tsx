import {
  BookOpen,
  Brain,
  Headphones,
  Mic,
  PenLine,
  SpellCheck,
  type LucideIcon,
} from 'lucide-react'
import type { Skill } from '../types'

const SKILL_ICONS: Record<Skill, LucideIcon> = {
  Listening: Headphones,
  Speaking: Mic,
  Reading: BookOpen,
  Writing: PenLine,
  Vocabulary: Brain,
  Grammar: SpellCheck,
}

interface SkillIconProps {
  skill: Skill
  size?: number
  strokeWidth?: number
  className?: string
}

export function SkillIcon({ skill, size = 16, strokeWidth = 1.8, className }: SkillIconProps) {
  const Icon = SKILL_ICONS[skill]
  return <Icon size={size} strokeWidth={strokeWidth} className={className} aria-hidden="true" />
}
