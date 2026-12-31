import test from 'node:test'
import assert from 'node:assert/strict'
import {
  applyFirstAttemptUpdate,
  buildEditExamUrl,
  buildExamCheckUrl,
  buildExamShareUrl,
  buildNewExamUrl,
  buildSayarLogReturnUrl,
  extractShareCodeOrTestId,
  findExamAssignment,
  getExamAssignmentScoreLabel,
  getExamAssignmentStatusLabel,
  hasExamAssignmentAttempt,
  matchExamTest,
  normalizeExamAssignment,
  type SayarCheckLinkContext,
} from '../src/lib/examAssignments.ts'
import type { ExamAssignment, SayarCheckTest } from '../src/types/index.ts'

const testA: SayarCheckTest = {
  id: 'test-abc-123',
  title: 'Midterm exam',
  mode: 'exam',
  status: 'published',
  shareCode: 'EXM509',
  shareUrl: 'https://sayar-check.vercel.app/t/EXM509',
}

const testB: SayarCheckTest = {
  id: 'test-travel',
  title: 'Travel quiz',
  mode: 'quiz',
  status: 'draft',
  shareCode: 'TRV101',
  shareUrl: 'https://sayar-check.vercel.app/t/TRV101',
}

test('extractShareCodeOrTestId parses bare codes, share links and builder links', () => {
  assert.deepEqual(extractShareCodeOrTestId('EXM509'), {
    kind: 'bare',
    value: 'EXM509',
  })
  assert.deepEqual(extractShareCodeOrTestId('  "EXM509"  '), {
    kind: 'bare',
    value: 'EXM509',
  })
  assert.deepEqual(
    extractShareCodeOrTestId(
      'https://sayar-check.vercel.app/t/exm509?studentRef=SL-204#top',
    ),
    { kind: 'shareCode', value: 'exm509' },
  )
  assert.deepEqual(extractShareCodeOrTestId('/t/EXM509?assign=old'), {
    kind: 'shareCode',
    value: 'EXM509',
  })
  assert.deepEqual(
    extractShareCodeOrTestId(
      'https://sayar-check.vercel.app/builder/test-abc-123?source=sayarlog&returnTo=x',
    ),
    { kind: 'testId', value: 'test-abc-123' },
  )
  assert.deepEqual(extractShareCodeOrTestId('/builder/test-abc-123/'), {
    kind: 'testId',
    value: 'test-abc-123',
  })
})

test('extractShareCodeOrTestId rejects unrelated URLs and unusable values', () => {
  assert.equal(extractShareCodeOrTestId(''), null)
  assert.equal(extractShareCodeOrTestId('   '), null)
  assert.equal(extractShareCodeOrTestId('two words'), null)
  assert.equal(extractShareCodeOrTestId('/builder/new'), null)
  assert.equal(extractShareCodeOrTestId('/results/test-abc-123'), null)
  assert.equal(
    extractShareCodeOrTestId('https://sayar-check.vercel.app/t/'),
    null,
  )
  assert.equal(extractShareCodeOrTestId('javascript:alert(1)'), null)
})

test('matchExamTest resolves codes and ids case-insensitively and reports failures', () => {
  const tests = [testA, testB]

  const byShare = matchExamTest(extractShareCodeOrTestId('exm509'), tests)
  assert.equal(byShare.ok, true)
  if (byShare.ok) {
    assert.equal(byShare.test.id, testA.id)
    assert.equal(byShare.shareCode, 'EXM509')
  }

  const byBuilder = matchExamTest(
    extractShareCodeOrTestId('https://sayar-check.vercel.app/builder/test-travel'),
    tests,
  )
  assert.equal(byBuilder.ok, true)
  if (byBuilder.ok) assert.equal(byBuilder.test.id, testB.id)

  const byBareId = matchExamTest(extractShareCodeOrTestId('test-abc-123'), tests)
  assert.equal(byBareId.ok, true)
  if (byBareId.ok) assert.equal(byBareId.test.id, testA.id)

  const missing = matchExamTest(extractShareCodeOrTestId('NOPE99'), tests)
  assert.equal(missing.ok, false)
  if (!missing.ok) {
    assert.equal(missing.reason, 'not_found')
    assert.match(missing.message, /NOPE99/)
  }

  const invalid = matchExamTest(extractShareCodeOrTestId('/results/x'), tests)
  assert.equal(invalid.ok, false)
  if (!invalid.ok) assert.equal(invalid.reason, 'invalid')
})

test('matchExamTest reports ambiguous matches and prefers a bare test id', () => {
  const duplicateCode: SayarCheckTest = { ...testB, id: 'test-duplicate', shareCode: 'EXM509' }
  const tests = [testA, duplicateCode]
  const ambiguous = matchExamTest(extractShareCodeOrTestId('EXM509'), tests)
  assert.equal(ambiguous.ok, false)
  if (!ambiguous.ok) assert.equal(ambiguous.reason, 'ambiguous')

  const idCollidesWithOtherShareCode: SayarCheckTest = {
    ...testB,
    id: 'EXM509',
    shareCode: 'OTHER',
  }
  const bare = matchExamTest(extractShareCodeOrTestId('EXM509'), [
    testA,
    idCollidesWithOtherShareCode,
  ])
  assert.equal(bare.ok, true)
  if (bare.ok) assert.equal(bare.test.id, 'EXM509')
})

test('SayarCheck links encode the student, assignment, first attempt and return URL', () => {
  const returnTo = buildSayarLogReturnUrl(
    'https://sayarlog.example/',
    'student 1',
    'session/2',
  )
  assert.equal(
    returnTo,
    'https://sayarlog.example/log?student=student+1&edit=session%2F2',
  )
  assert.equal(
    buildSayarLogReturnUrl('https://sayarlog.example', 'student-1'),
    'https://sayarlog.example/log?student=student-1',
  )

  const context: SayarCheckLinkContext = {
    baseUrl: 'https://sayar-check.vercel.app/',
    studentId: 'student 1',
    studentCode: 'SL-ABC234',
    sessionId: 'session/2',
    returnTo,
  }
  const encodedReturn = encodeURIComponent(returnTo)

  assert.equal(
    buildNewExamUrl(context),
    `https://sayar-check.vercel.app/builder/new?source=sayarlog&studentId=student+1&studentCode=SL-ABC234&sessionId=session%2F2&returnTo=${encodedReturn}`,
  )
  assert.equal(
    buildEditExamUrl(context, 'test/abc'),
    `https://sayar-check.vercel.app/builder/test%2Fabc?source=sayarlog&returnTo=${encodedReturn}`,
  )
  assert.equal(
    buildExamShareUrl(
      'https://sayar-check.vercel.app',
      'EXM509',
      'SL-ABC234',
      'assignment-1',
    ),
    'https://sayar-check.vercel.app/t/EXM509?studentRef=SL-ABC234&assign=assignment-1',
  )
  assert.equal(
    buildExamCheckUrl(context, 'test-1', 'attempt-1'),
    `https://sayar-check.vercel.app/results/test-1?submission=attempt-1&returnTo=${encodedReturn}`,
  )
  assert.equal(buildExamCheckUrl(context, 'test-1', null), '')
})

test('assignment normalization and selectors expose the linked UI state', () => {
  const pending = normalizeExamAssignment('a1', {
    ownerId: 'teacher-1',
    studentId: 's1',
    studentCode: 'SL-AAAAAA',
    sessionId: 'session-1',
    testId: 'test-1',
    shareCode: 'EXM509',
    title: 'Midterm',
    firstAttemptId: null,
    score: null,
    maxScore: null,
    percentage: null,
    status: 'pending',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  })
  assert.ok(pending)
  assert.equal(getExamAssignmentStatusLabel(pending), 'Pending')
  assert.equal(getExamAssignmentScoreLabel(pending), null)
  assert.equal(hasExamAssignmentAttempt(pending), false)

  const zero = { ...pending, score: 0, maxScore: 10, firstAttemptId: 'attempt-1', status: 'submitted' as const }
  assert.equal(getExamAssignmentStatusLabel(zero), 'Submitted')
  assert.equal(getExamAssignmentScoreLabel(zero), '0 / 10')
  assert.equal(hasExamAssignmentAttempt(zero), true)

  const checked = { ...zero, status: 'checked' as const, updatedAt: '2026-01-02T00:00:00.000Z' }
  assert.equal(getExamAssignmentStatusLabel(checked), 'Checked')
  assert.equal(
    findExamAssignment(
      [pending, checked, { ...pending, id: 'other', sessionId: 'session-2' }],
      's1',
      'session-1',
    )?.id,
    'a1',
  )
  assert.equal(findExamAssignment([pending], 's1', ''), null)
})

test('only the first attempt can set or update the synced score', () => {
  const initial: ExamAssignment = {
    id: 'a1',
    ownerId: 'teacher-1',
    studentId: 's1',
    studentCode: 'SL-AAAAAA',
    sessionId: 'session-1',
    testId: 'test-1',
    shareCode: 'EXM509',
    title: 'Midterm',
    firstAttemptId: null,
    score: null,
    maxScore: null,
    percentage: null,
    status: 'pending',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  }

  const submitted = applyFirstAttemptUpdate(initial, {
    attemptId: 'attempt-1',
    score: 7,
    maxScore: 10,
    percentage: 70,
    status: 'submitted',
    updatedAt: '2026-01-01T01:00:00.000Z',
  })
  assert.equal(submitted.applied, true)
  assert.equal(submitted.assignment.firstAttemptId, 'attempt-1')
  assert.equal(submitted.assignment.status, 'submitted')
  assert.equal(submitted.assignment.score, 7)

  const retake = applyFirstAttemptUpdate(submitted.assignment, {
    attemptId: 'attempt-2',
    score: 2,
    maxScore: 10,
    percentage: 20,
    status: 'checked',
    updatedAt: '2026-01-01T02:00:00.000Z',
  })
  assert.equal(retake.applied, false)
  assert.deepEqual(retake.assignment, submitted.assignment)

  const graded = applyFirstAttemptUpdate(submitted.assignment, {
    attemptId: 'attempt-1',
    score: 8,
    maxScore: 10,
    percentage: 80,
    status: 'checked',
    updatedAt: '2026-01-01T03:00:00.000Z',
  })
  assert.equal(graded.applied, true)
  assert.equal(graded.assignment.firstAttemptId, 'attempt-1')
  assert.equal(graded.assignment.status, 'checked')
  assert.equal(graded.assignment.score, 8)
  assert.equal(graded.assignment.updatedAt, '2026-01-01T03:00:00.000Z')

  const regression = applyFirstAttemptUpdate(graded.assignment, {
    attemptId: 'attempt-1',
    status: 'submitted',
  })
  assert.equal(regression.applied, false)
  assert.equal(regression.assignment.status, 'checked')
})
