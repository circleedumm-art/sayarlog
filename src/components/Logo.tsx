import { useState } from 'react'
import { usePreferences } from '../lib/preferences'
import { classNames } from '../lib/utils'

interface LogoMarkProps {
  className?: string
  /** Accessible name for the brand mark image. */
  alt?: string
}

/** Cream + sage framing shared by the custom logo and the default brand mark. */
export const BRAND_MARK_FRAME =
  'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[28%] border border-sage/40 bg-[#f2eee2] shadow-soft'

/**
 * Brand mark with a clean custom-logo slot.
 * - When a custom logo is set in Settings → Branding (uploaded image, URL or
 *   a `public/logo.*` path) it renders in place of the default mark.
 * - With no logo (or if the image fails to load) the SayarLog mark from
 *   `public/icon.svg` — the same cream-and-sage artwork as the PWA icons — is
 *   shown inside the matching cream/sage frame.
 */
export function LogoMark({ className, alt = 'SayarLog' }: LogoMarkProps) {
  const { logoUrl } = usePreferences()
  const [failedUrl, setFailedUrl] = useState<string | null>(null)

  // Storing the failed URL (rather than a boolean) means a newly entered logo
  // retries automatically without needing a reset effect.
  const showImage = Boolean(logoUrl) && failedUrl !== logoUrl

  if (showImage) {
    return (
      <span
        className={classNames(
          BRAND_MARK_FRAME,
          'bg-sage-soft',
          className,
        )}
      >
        <img
          src={logoUrl}
          alt={alt}
          className="h-full w-full object-cover"
          draggable={false}
          onError={() => setFailedUrl(logoUrl)}
        />
      </span>
    )
  }

  return (
    <span className={classNames(BRAND_MARK_FRAME, className)}>
      <img
        src="/icon.svg"
        alt={alt}
        className="h-full w-full object-contain"
        draggable={false}
        decoding="async"
      />
    </span>
  )
}
