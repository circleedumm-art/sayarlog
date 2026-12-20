import { classNames, initials } from '../lib/utils'

const SIZE_CLASSES = {
  xs: 'h-8 w-8 text-[11px]',
  sm: 'h-9 w-9 text-xs',
  md: 'h-11 w-11 text-sm',
  lg: 'h-16 w-16 text-lg',
  xl: 'h-20 w-20 text-2xl sm:h-24 sm:w-24 sm:text-3xl',
} as const

export type AvatarSize = keyof typeof SIZE_CLASSES

interface AvatarProps {
  name: string
  size?: AvatarSize
  className?: string
}

export function Avatar({ name, size = 'md', className }: AvatarProps) {
  return (
    <span
      aria-hidden="true"
      className={classNames('avatar', SIZE_CLASSES[size], className)}
    >
      {initials(name)}
    </span>
  )
}
