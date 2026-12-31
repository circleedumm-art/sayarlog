import test from 'node:test'
import assert from 'node:assert/strict'
import {
  backfillStudentCodes,
  generateStudentCode,
  normalizeStudentCode,
  STUDENT_CODE_ALPHABET,
} from '../src/lib/studentCode.ts'

test('generateStudentCode creates SL-XXXXXX codes without ambiguous characters', () => {
  const codes = new Set<string>()
  for (let index = 0; index < 100; index += 1) {
    const code = generateStudentCode(codes)
    assert.match(code, /^SL-[2-9A-HJ-NP-Z]{6}$/)
    for (const character of code.slice(3)) {
      assert.ok(STUDENT_CODE_ALPHABET.includes(character))
      assert.equal(/[O0I1]/.test(character), false)
    }
    assert.equal(codes.has(code), false)
    codes.add(code)
  }
})

test('backfillStudentCodes only fills missing codes and keeps existing ones', () => {
  const existing = [
    { id: 'st-1', name: 'May', studentCode: 'SL-ABC234' },
    { id: 'st-2', name: 'Kyaw' },
    { id: 'st-3', name: 'Aung', studentCode: '   ' },
  ]
  const result = backfillStudentCodes(existing)
  assert.equal(result.assigned.length, 2)
  assert.equal(result.students[0].studentCode, 'SL-ABC234')
  assert.equal(result.students[0], existing[0])
  assert.match(result.students[1].studentCode ?? '', /^SL-[2-9A-HJ-NP-Z]{6}$/)
  assert.match(result.students[2].studentCode ?? '', /^SL-[2-9A-HJ-NP-Z]{6}$/)
  assert.notEqual(result.students[1].studentCode, result.students[2].studentCode)
  assert.equal(
    result.assigned.some((entry) => entry.studentCode === 'SL-ABC234'),
    false,
  )
})

test('normalizeStudentCode trims values and treats blanks as missing', () => {
  assert.equal(normalizeStudentCode(' SL-ABC234 '), 'SL-ABC234')
  assert.equal(normalizeStudentCode('   '), undefined)
  assert.equal(normalizeStudentCode(undefined), undefined)
  assert.equal(normalizeStudentCode(123), undefined)
})
