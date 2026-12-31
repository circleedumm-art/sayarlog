import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildSayarCheckMergePlans,
  buildStudentExamLink,
  dedupeSayarCheckSubmissions,
  isSayarCheckEnabled,
  isValidSyncKey,
  matchSubmissionsToStudents,
  normalizeSayarCheckConfig,
  normalizeSayarCheckSubmission,
  normalizeSayarCheckTest,
  parseSayarCheckPayload,
  sayarCheckDedupeKey,
} from '../src/services/sayarcheckBridge.ts'

test('SayarCheck config defaults off without a signed-in override and honours explicit autoSync', () => {
  const fresh = normalizeSayarCheckConfig(undefined)
  assert.equal(fresh.enabled, false)
  assert.equal(fresh.autoSync, undefined)
  assert.equal(isSayarCheckEnabled(fresh), false)

  const legacyEnabled = normalizeSayarCheckConfig({
    enabled: true,
    baseUrl: 'https://sayar-check.vercel.app',
    syncKey: '',
  })
  assert.equal(legacyEnabled.enabled, true)
  assert.equal(legacyEnabled.autoSync, undefined)
  assert.equal(isSayarCheckEnabled(legacyEnabled), true)

  const paused = normalizeSayarCheckConfig({
    enabled: false,
    autoSync: false,
    baseUrl: 'https://sayar-check.vercel.app/',
    syncKey: 'sck_live_oldkey',
  })
  assert.equal(paused.enabled, false)
  assert.equal(paused.autoSync, false)
  assert.equal(isSayarCheckEnabled(paused), false)

  const auto = normalizeSayarCheckConfig({
    enabled: true,
    autoSync: true,
    baseUrl: 'https://portal.example.com/',
    syncKey: '',
  })
  assert.equal(auto.enabled, true)
  assert.equal(auto.autoSync, true)
  assert.equal(auto.baseUrl, 'https://portal.example.com')
  assert.equal(isSayarCheckEnabled(auto), true)
})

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

test('normalizeSayarCheckTest reads live SayarCheck test documents', () => {
  const test = normalizeSayarCheckTest({
    id: 'test-vocab-quiz',
    ownerId: 'teacher-1',
    title: 'Vocabulary Quiz',
    description: 'Unit 3 travel words',
    mode: 'quiz',
    status: 'published',
    settings: { shuffleQuestions: false, showInstantFeedback: true },
    sections: [],
    shareCode: 'voc01',
    createdAt: '2026-12-18T09:00:00.000Z',
    updatedAt: '2026-12-19T09:00:00.000Z',
  })
  assert.ok(test)
  assert.equal(test.id, 'test-vocab-quiz')
  assert.equal(test.title, 'Vocabulary Quiz')
  assert.equal(test.mode, 'quiz')
  assert.equal(test.status, 'published')
  assert.equal(test.shareCode, 'VOC01')
  assert.equal(test.shareUrl, 'https://sayar-check.vercel.app/t/VOC01')
  assert.equal(test.description, 'Unit 3 travel words')

  const draft = normalizeSayarCheckTest(
    {
      id: 'test-draft',
      title: 'Draft exam',
      status: 'draft',
      shareCode: 'draft1',
    },
    'https://portal.example.com/',
  )
  assert.ok(draft)
  assert.equal(draft.status, 'draft')
  assert.equal(draft.shareUrl, 'https://portal.example.com/t/DRAFT1')

  assert.equal(normalizeSayarCheckTest({ title: 'No id or share code' }), null)
})

test('normalizeSayarCheckSubmission reads live submissions and borrows test metadata', () => {
  const test = normalizeSayarCheckTest({
    id: 'test-vocab-quiz',
    title: 'Vocabulary Quiz',
    mode: 'quiz',
    status: 'published',
    shareCode: 'VOC01',
  })
  assert.ok(test)

  const submission = normalizeSayarCheckSubmission(
    {
      id: 'sub-001',
      testId: 'test-vocab-quiz',
      ownerId: 'teacher-1',
      studentName: 'May Thu Aung',
      studentRef: 'SL-204',
      answers: { 'q-v1': 'opt-a' },
      autoScore: 8,
      manualScore: 1,
      totalPossibleScore: 10,
      percentage: 90,
      skillBreakdown: { vocabulary: { earned: 9, total: 10 } },
      status: 'auto_graded',
      startedAt: '2026-12-20T09:15:00.000Z',
      submittedAt: '2026-12-20T09:30:00.000Z',
    },
    test,
  )

  assert.ok(submission)
  assert.deepEqual(submission, {
    examId: 'test-vocab-quiz',
    shareCode: 'VOC01',
    shareUrl: 'https://sayar-check.vercel.app/t/VOC01',
    title: 'Vocabulary Quiz',
    mode: 'quiz',
    studentRef: 'SL-204',
    studentName: 'May Thu Aung',
    score: 9,
    totalPossibleScore: 10,
    percentage: 90,
    skillBreakdown: { vocabulary: { earned: 9, total: 10 } },
    status: 'graded',
    submittedAt: '2026-12-20T09:30:00.000Z',
  })

  assert.equal(
    normalizeSayarCheckSubmission({ testId: 'test-vocab-quiz' }, test),
    null,
  )
})

test('dedupeSayarCheckSubmissions dedupes by source examId + submittedAt', () => {
  const makeSubmission = (
    examId: string,
    submittedAt: string,
    studentName: string,
  ) => ({
    examId,
    shareCode: 'EXM509',
    shareUrl: 'https://sayar-check.vercel.app/t/EXM509',
    title: 'Midterm',
    mode: 'exam',
    studentRef: null,
    studentName,
    score: 40,
    totalPossibleScore: 50,
    percentage: 80,
    skillBreakdown: {},
    status: 'graded' as const,
    submittedAt,
  })

  const first = makeSubmission('exam-1', '2026-12-20T09:30:00.000Z', 'May Thu Aung')
  const duplicate = makeSubmission(
    'exam-1',
    '2026-12-20T09:30:00.000Z',
    'May Thu Aung (duplicate row)',
  )
  const later = makeSubmission('exam-1', '2026-12-20T09:31:00.000Z', 'May Thu Aung')
  const otherExam = makeSubmission(
    'exam-2',
    '2026-12-20T09:30:00.000Z',
    'May Thu Aung',
  )

  assert.equal(
    sayarCheckDedupeKey(first),
    'sayarcheck:exam-1::2026-12-20T09:30:00.000Z',
  )
  const deduped = dedupeSayarCheckSubmissions([first, duplicate, later, otherExam])
  assert.equal(deduped.length, 3)
  assert.deepEqual(
    deduped.map((entry) => `${entry.examId}@${entry.submittedAt}`),
    [
      'exam-1@2026-12-20T09:30:00.000Z',
      'exam-1@2026-12-20T09:31:00.000Z',
      'exam-2@2026-12-20T09:30:00.000Z',
    ],
  )
})

test('buildSayarCheckMergePlans matches by studentRef then name and skips duplicates', () => {
  const students = [
    { id: 'SL-204', name: 'May Thu Aung', targetLevel: 'B1', exams: [] },
    {
      id: 'SL-211',
      name: 'Kyaw Zin Htet',
      nameMy: 'ကျော်ဇင်ထက်',
      targetLevel: 'A2',
      exams: [],
    },
  ]
  const payload = parseSayarCheckPayload(
    JSON.stringify({
      examId: 'test-midterm-exam',
      shareCode: 'EXM509',
      title: 'Midterm English Proficiency Exam',
      mode: 'exam',
      results: [
        {
          studentRef: 'SL-204',
          studentName: 'Different display name',
          score: 42,
          totalPossibleScore: 50,
          percentage: 84,
          status: 'graded',
          submittedAt: '2026-12-20T09:30:00.000Z',
        },
        {
          studentRef: 'SL-204',
          studentName: 'Different display name',
          score: 42,
          totalPossibleScore: 50,
          percentage: 84,
          status: 'graded',
          submittedAt: '2026-12-20T09:30:00.000Z',
        },
        {
          studentRef: 'OLD-REF',
          studentName: '  kyaw zin htet ',
          score: 18,
          totalPossibleScore: 20,
          percentage: 90,
          status: 'pending_review',
          submittedAt: '2026-12-20T10:00:00.000Z',
        },
        {
          studentRef: null,
          studentName: 'Unknown Learner',
          score: 5,
          totalPossibleScore: 10,
          percentage: 50,
          status: 'graded',
          submittedAt: '2026-12-20T11:00:00.000Z',
        },
      ],
    }),
  )
  assert.ok(payload)

  const now = '2026-12-22T00:00:00.000Z'
  const plans = buildSayarCheckMergePlans(payload.submissions, students, { now })
  assert.equal(plans.length, 2)

  const mayPlan = plans.find((plan) => plan.student.id === 'SL-204')
  assert.ok(mayPlan)
  assert.equal(mayPlan.records.length, 1)
  assert.equal(mayPlan.nextExams.length, 1)
  assert.equal(mayPlan.records[0].source, 'sayarcheck:test-midterm-exam')
  assert.equal(
    mayPlan.records[0].sourceSubmissionKey,
    'sayarcheck:test-midterm-exam::2026-12-20T09:30:00.000Z',
  )
  assert.equal(mayPlan.records[0].score, 42)
  assert.equal(mayPlan.records[0].percentage, 84)

  const kyawPlan = plans.find((plan) => plan.student.id === 'SL-211')
  assert.ok(kyawPlan)
  assert.equal(kyawPlan.records.length, 1)
  assert.equal(kyawPlan.records[0].percentage, 90)
  assert.match(kyawPlan.records[0].feedback ?? '', /Pending teacher review/)

  const mergedStudents = students.map((student) => {
    const plan = plans.find((entry) => entry.student.id === student.id)
    return plan ? { ...student, exams: plan.nextExams } : student
  })
  const secondPass = buildSayarCheckMergePlans(
    payload.submissions,
    mergedStudents,
    { now },
  )
  assert.equal(secondPass.length, 0)
})

test('matchSubmissionsToStudents matches studentCode and student.id before name fallback', () => {
  const students = [
    { id: 'internal-1', name: 'May Thu Aung', studentCode: 'SL-A2B3C4' },
    { id: 'SL-LEGACY', name: 'Kyaw Zin Htet' },
  ]
  const payload = parseSayarCheckPayload(
    JSON.stringify({
      examId: 'exam-codes',
      title: 'Placement',
      results: [
        {
          studentRef: ' SL-A2B3C4 ',
          studentName: 'Wrong Name',
          score: 40,
          totalPossibleScore: 50,
          percentage: 80,
          status: 'graded',
          submittedAt: '2026-12-20T09:30:00.000Z',
        },
        {
          studentRef: 'SL-LEGACY',
          studentName: 'Other Name',
          score: 18,
          totalPossibleScore: 20,
          percentage: 90,
          status: 'graded',
          submittedAt: '2026-12-20T10:00:00.000Z',
        },
        {
          studentRef: 'SL-UNKNOWN',
          studentName: '  may thu aung ',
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
  assert.equal(result.matched.length, 3)
  assert.equal(result.matched[0].student.id, 'internal-1')
  assert.equal(result.matched[0].matchedBy, 'studentRef')
  assert.equal(result.matched[1].student.id, 'SL-LEGACY')
  assert.equal(result.matched[1].matchedBy, 'studentRef')
  assert.equal(result.matched[2].student.id, 'internal-1')
  assert.equal(result.matched[2].matchedBy, 'studentName')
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
