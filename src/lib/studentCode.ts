/**
 * Readable, unambiguous learner IDs shared with SayarCheck.
 * Format: `SL-XXXXXX`, using 6 chars from a 32-character alphabet that avoids
 * ambiguous characters (no O/0, no I/1).
 */
export const STUDENT_CODE_PREFIX = 'SL-'
export const STUDENT_CODE_LENGTH = 6
export const STUDENT_CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'

export function normalizeStudentCode(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  return trimmed || undefined
}

function randomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length)
  const cryptoObj = globalThis.crypto
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    cryptoObj.getRandomValues(bytes)
    return bytes
  }
  for (let index = 0; index < length; index += 1) {
    bytes[index] = Math.floor(Math.random() * 256)
  }
  return bytes
}

function generateCodeFromUsed(usedUpper: Set<string>): string {
  for (let attempt = 0; attempt < 2000; attempt += 1) {
    const bytes = randomBytes(STUDENT_CODE_LENGTH)
    let suffix = ''
    for (let index = 0; index < bytes.length; index += 1) {
      // The alphabet has exactly 32 chars, so the low 5 bits are uniform.
      suffix += STUDENT_CODE_ALPHABET[bytes[index] & 31]
    }
    const candidate = `${STUDENT_CODE_PREFIX}${suffix}`
    if (!usedUpper.has(candidate)) return candidate
  }
  throw new Error('Could not generate a unique student code.')
}

/** Generates a new `SL-XXXXXX` code not present in the supplied existing codes. */
export function generateStudentCode(existingCodes: Iterable<string | undefined> = []): string {
  const usedUpper = new Set<string>()
  for (const raw of existingCodes) {
    const code = normalizeStudentCode(raw)
    if (code) usedUpper.add(code.toUpperCase())
  }
  return generateCodeFromUsed(usedUpper)
}

export interface StudentCodeBackfillResult<T extends { id: string; studentCode?: string }> {
  students: T[]
  assigned: Array<{ id: string; studentCode: string }>
}

/**
 * Safely assigns codes only to records that are missing/blank. Existing codes
 * are preserved exactly; generated codes avoid every existing code.
 */
export function backfillStudentCodes<T extends { id: string; studentCode?: string }>(
  students: readonly T[],
): StudentCodeBackfillResult<T> {
  const usedUpper = new Set<string>()
  for (const student of students) {
    const code = normalizeStudentCode(student.studentCode)
    if (code) usedUpper.add(code.toUpperCase())
  }

  const assigned: Array<{ id: string; studentCode: string }> = []
  const next = students.map((student) => {
    if (normalizeStudentCode(student.studentCode)) return student
    const studentCode = generateCodeFromUsed(usedUpper)
    usedUpper.add(studentCode)
    assigned.push({ id: student.id, studentCode })
    return { ...student, studentCode }
  })

  return {
    students: assigned.length > 0 ? next : [...students],
    assigned,
  }
}
