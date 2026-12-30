import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildStudentExamLink,
  isValidSyncKey,
  matchSubmissionsToStudents,
  parseSayarCheckPayload,
} from '../src/services/sayarcheckBridge.ts'

test('isValidSyncKey checks the sck_live_ prefix and minimum length', () => {
  assert.equal(isValidSyncKey('sck_live_0123456789abcdef0123456789abcdef'), true)
  assert.equal(isValidSyncKey('  sck_live_0123456789abcdef0123456789abcdef  '), true)
  assert.equal(isValidSyncKey('sck_test_0123456789abcdef0123456789abcdef'), false)
  assert.equal(isValidSyncKey('sck_live_short'), false)
  assert.equal(isValidSyncKey('sck_live_'), false)
  assert.equal(isValidSyncKey(''), false)
})

test('buildStudentExamLink extracts share codes from codes and full URLs', () => {
  assert.equal(
    buildStudentExamLink('https://sayar-check.vercel.app/', 'EXM509', 'SL-204'),
    'https://sayar-check.vercel.app/t/EXM509?studentRef=SL-204',
  )
  assert.equal(
    buildStudentExamLink(
      'https://sayar-check.vercel.app',
      'https://sayar-check.vercel.app/t/exm509?studentRef=OLD',
      'SL 204',
    ),
    'https://sayar-check.vercel.app/t/EXM509?studentRef=SL%20204',
  )
  assert.equal(
    buildStudentExamLink('portal.example.com/', 'https://portal.example.com/t/QUIZ12', 's-1'),
    'https://portal.example.com/t/QUIZ12?studentRef=s-1',
  )
  assert.equal(buildStudentExamLink('https://sayar-check.vercel.app', '', 'SL-204'), '')
  assert.equal(buildStudentExamLink('https://sayar-check.vercel.app', 'EXM509', ''), '')
})

test('parseSayarCheckPayload normalizes a full export payload', () => {
  const payload = parseSayarCheckPayload(
    JSON.stringify({
      examId: 'test-midterm-exam',
      shareCode: 'exm509',
      shareUrl: 'https://sayar-check.vercel.app/t/EXM509',
      title: 'Midterm English Proficiency Exam',
      mode: 'exam',
      results: [
        {
          studentRef: ' SL-204 ',
          studentName: 'May Thu Aung',
          score: 42,
          totalPossibleScore: 50,
          percentage: 84,
          skillBreakdown: {
            reading: { earned: 8, total: 10 },
            writing: { earned: 12, total: 20 },
          },
          status: 'pending_review',
          submittedAt: '2026-12-20T09:30:00.000Z',
        },
        {
          studentRef: null,
          studentName: 'Kyaw Zin Htet',
          score: 18,
          totalPossibleScore: 20,
          percentage: 90,
          skillBreakdown: { vocabulary: { earned: 9, total: 10 } },
          status: 'graded',
          submittedAt: '2026-12-20T10:00:00.000Z',
        },
      ],
    }),
  )

  assert.ok(payload)
  assert.equal(payload.examId, 'test-midterm-exam')
  assert.equal(payload.shareCode, 'EXM509')
  assert.equal(payload.title, 'Midterm English Proficiency Exam')
  assert.equal(payload.mode, 'exam')
  assert.equal(payload.submissions.length, 2)
  assert.deepEqual(payload.submissions[0], {
    examId: 'test-midterm-exam',
    shareCode: 'EXM509',
    shareUrl: 'https://sayar-check.vercel.app/t/EXM509',
    title: 'Midterm English Proficiency Exam',
    mode: 'exam',
    studentRef: 'SL-204',
    studentName: 'May Thu Aung',
    score: 42,
    totalPossibleScore: 50,
    percentage: 84,
    skillBreakdown: {
      reading: { earned: 8, total: 10 },
      writing: { earned: 12, total: 20 },
    },
    status: 'pending_review',
    submittedAt: '2026-12-20T09:30:00.000Z',
  })
  assert.equal(payload.submissions[1].studentRef, null)
  assert.equal(payload.submissions[1].status, 'graded')
})

test('parseSayarCheckPayload accepts a single submission record and aliases', () => {
  const payload = parseSayarCheckPayload(
    JSON.stringify({
      examId: 'quiz-1',
      shareCode: 'TRV101',
      title: 'Travel collocations',
      mode: 'quiz',
      studentRef: 'SL-211',
      studentName: 'Kyaw Zin Htet',
      autoScore: 8,
      manualScore: 1,
      totalPossibleScore: 10,
      skillBreakdown: { vocabulary: { earned: 9, total: 10 } },
      status: 'auto_graded',
      submittedAt: '2026-12-21T08:00:00.000Z',
    }),
  )

  assert.ok(payload)
  assert.equal(payload.submissions.length, 1)
  assert.equal(payload.submissions[0].score, 9)
  assert.equal(payload.submissions[0].percentage, 90)
  assert.equal(payload.submissions[0].status, 'graded')
  assert.equal(payload.shareUrl, 'https://sayar-check.vercel.app/t/TRV101')
})

test('parseSayarCheckPayload rejects invalid JSON and unusable payloads', () => {
  assert.equal(parseSayarCheckPayload('not json'), null)
  assert.equal(parseSayarCheckPayload(''), null)
  assert.equal(parseSayarCheckPayload('{}'), null)
  assert.equal(
    parseSayarCheckPayload(JSON.stringify({ results: [{ studentName: 'No score' }] })),
    null,
  )
})

test('matchSubmissionsToStudents matches studentRef first then case-insensitive name', () => {
  const students = [
    { id: 'SL-204', name: 'May Thu Aung' },
    { id: 'SL-211', name: 'Kyaw Zin Htet', nameMy: 'ကျော်ဇင်ထက်' },
  ]
  const payload = parseSayarCheckPayload(
    JSON.stringify({
      examId: 'exam-1',
      title: 'Placement',
      results: [
        {
          studentRef: 'SL-204',
          studentName: 'Different Name',
          score: 40,
          totalPossibleScore: 50,
          percentage: 80,
          status: 'graded',
          submittedAt: '2026-12-20T09:30:00.000Z',
        },
        {
          studentRef: 'OLD-REF',
          studentName: '  kyaw zin htet ',
          score: 18,
          totalPossibleScore: 20,
          percentage: 90,
          status: 'graded',
          submittedAt: '2026-12-20T10:00:00.000Z',
        },
        {
          studentRef: 'SL-999',
          studentName: 'Unknown Learner',
          score: 5,
          totalPossibleScore: 10,
          percentage: 50,
          status: 'pending_review',
          submittedAt: '2026-12-20T11:00:00.000Z',
        },
      ],
    }),
  )
  assert.ok(payload)

  const result = matchSubmissionsToStudents(payload.submissions, students)
  assert.equal(result.matched.length, 2)
  assert.equal(result.unmatched.length, 1)
  assert.equal(result.matched[0].student.id, 'SL-204')
  assert.equal(result.matched[0].matchedBy, 'studentRef')
  assert.equal(result.matched[1].student.id, 'SL-211')
  assert.equal(result.matched[1].matchedBy, 'studentName')
  assert.match(result.unmatched[0].warning, /Unknown Learner/)
  assert.match(result.unmatched[0].warning, /SL-999/)
})
