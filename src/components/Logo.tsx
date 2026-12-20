import { useState } from 'react'
import { usePreferences } from '../lib/preferences'
import { classNames } from '../lib/utils'

interface LogoMarkProps {
  className?: string
}

/**
 * Brand mark with a clean custom-logo slot.
 * - When a custom logo is set in Settings → Branding (uploaded image, URL or
 *   a `public/logo.*` path) it renders in place of the monogram.
 * - With no logo (or if the image fails to load) the matte-sage `SL` fallback
 *   is shown, matching the PWA icons.
 */
export function LogoMark({ className }: LogoMarkProps) {
  const { logoUrl } = usePreferences()
  const [failedUrl, setFailedUrl] = useState<string | null>(null)

  // Storing the failed URL (rather than a boolean) means a newly entered logo
  // retries automatically without needing a reset effect.
  const showImage = Boolean(logoUrl) && failedUrl !== logoUrl

  if (showImage) {
    return (
      <span
        className={classNames(
          'relative inline-flex shrink-0 overflow-hidden rounded-[28%] border border-line bg-sage-soft shadow-soft',
          className,
        )}
      >
        <img
          src={logoUrl}
          alt="SayarLog"
          className="h-full w-full object-cover"
          draggable={false}
          onError={() => setFailedUrl(logoUrl)}
        />
      </span>
    )
  }

  return (
    <svg
      viewBox="0 0 32 32"
      className={classNames('shrink-0', className)}
      role="img"
      aria-label="SayarLog"
      focusable="false"
    >
      <rect x="1" y="1" width="30" height="30" rx="9" fill="var(--sage)" />
      <rect
        x="1.5"
        y="1.5"
        width="29"
        height="29"
        rx="8.5"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.2"
      />
      <text
        x="16"
        y="21.4"
        textAnchor="middle"
        fontFamily="'Plus Jakarta Sans', Inter, ui-sans-serif, system-ui, sans-serif"
        fontSize="13.5"
        fontWeight="800"
        letterSpacing="-0.4"
        fill="var(--on-sage)"
      >
        SL
      </text>
    </svg>
  )
}
