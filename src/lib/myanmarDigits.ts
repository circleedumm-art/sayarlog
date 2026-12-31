const MYANMAR_DIGITS = ['၀', '၁', '၂', '၃', '၄', '၅', '၆', '၇', '၈', '၉'] as const

/**
 * Convert ASCII digits (0–9) in a number or string to Myanmar numerals (၀–၉).
 * Non-digit characters (spaces, punctuation, Latin letters, student codes)
 * are preserved. Display-only: never use on form input values or stored data.
 */
export function toMyanmarDigits(value: number | string): string {
  return String(value).replace(/[0-9]/g, (digit) => MYANMAR_DIGITS[Number(digit)])
}

/** Format a display-only metric using Myanmar numerals when the preference is on. */
export function formatNumber(value: number | string, myanmarNumerals: boolean): string {
  return myanmarNumerals ? toMyanmarDigits(value) : String(value)
}
