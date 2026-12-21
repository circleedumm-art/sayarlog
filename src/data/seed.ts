import {
  SKILLS,
  type AttendanceStatus,
  type CEFRLevel,
  type ClassSource,
  type School,
  type SessionLog,
  type Skill,
  type Student,
  type SubskillCheck,
  type TrafficLight,
} from '../types'
import {
  FLAG_ERROR_TAGS,
  SUBSKILL_CHECKLISTS,
  buildSkillPercentages,
  calculateOverallPercentage,
} from './subskillChecklists'
import { clamp, toDateInput } from '../lib/utils'

/* ----------------------------- helpers ----------------------------- */

/** Small deterministic PRNG so sample data is stable across reloads. */
function mulberry32(seed: number): () => number {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function dateDaysAgo(daysAgo: number): Date {
  const date = new Date()
  date.setHours(12, 0, 0, 0)
  date.setDate(date.getDate() - daysAgo)
  return date
}

function alternateSource(source: ClassSource): ClassSource {
  switch (source) {
    case 'private':
      return 'school'
    case 'school':
      return 'private'
    case 'club':
      return 'centre'
    case 'centre':
      return 'club'
    default:
      return 'school'
  }
}

/* ----------------------------- fixtures ----------------------------- */

interface SchoolSeed {
  id: string
  name: string
  description: string
  level: CEFRLevel
  schedule: string
  timezone: string
  source: ClassSource
  focusSkills: Skill[]
  createdDaysAgo: number
}

// IDs keep the legacy `grp-*` prefix so existing students' `groupId` records
// keep linking to the same group after migration.
const SCHOOL_SEEDS: SchoolSeed[] = [
  {
    id: 'grp-northbridge',
    name: 'Intermediate Skills Group',
    description: 'Adults building confident speaking, grammar control and academic reading.',
    level: 'B1.1',
    schedule: 'Mon & Wed · 9:00 AM',
    timezone: 'Asia/Yangon',
    source: 'school',
    focusSkills: ['Speaking', 'Grammar', 'Reading'],
    createdDaysAgo: 210,
  },
  {
    id: 'grp-harbor',
    name: 'Conversation Club',
    description: 'Everyday communication foundations with plenty of guided speaking practice.',
    level: 'A2.2',
    schedule: 'Tue & Thu · 4:30 PM',
    timezone: 'Asia/Yangon',
    source: 'club',
    focusSkills: ['Speaking', 'Listening', 'Vocabulary'],
    createdDaysAgo: 165,
  },
  {
    id: 'grp-riverside',
    name: 'Academic Writing Group',
    description: 'University-focused skills for clear essays, grammar accuracy and reading.',
    level: 'B2.1',
    schedule: 'Sat · 10:00 AM',
    timezone: 'Asia/Yangon',
    source: 'centre',
    focusSkills: ['Writing', 'Grammar', 'Reading'],
    createdDaysAgo: 128,
  },
]

interface StudentSeed {
  id: string
  name: string
  nameMy: string
  schoolId: string
  level: CEFRLevel
  targetLevel: CEFRLevel
  source: ClassSource
  age: number
  occupation: string
  learningGoal: string
  focusSkills: Skill[]
  schedule?: string
  joinedDaysAgo: number
  notes: string
  /** Starting point of the sample score trend */
  baseline: number
  trend: number
}

const STUDENT_SEEDS: StudentSeed[] = [
  {
    id: 'st-aungkyaw',
    name: 'Aung Kyaw',
    nameMy: 'အောင်ကျော်',
    schoolId: 'grp-northbridge',
    level: 'B1.1',
    targetLevel: 'B2.1',
    source: 'school',
    age: 24,
    occupation: 'Marketing assistant',
    learningGoal: 'Speak confidently in team meetings and client calls.',
    focusSkills: ['Speaking', 'Grammar', 'Reading'],
    joinedDaysAgo: 186,
    notes: 'Confident speaker; building academic reading stamina.',
    baseline: 69,
    trend: 10,
  },
  {
    id: 'st-kozin',
    name: 'Ko Zin',
    nameMy: 'ကိုဇင်',
    schoolId: 'grp-northbridge',
    level: 'B1.2',
    targetLevel: 'B2.1',
    source: 'school',
    age: 22,
    occupation: 'University student (Economics)',
    learningGoal: 'Write clearer essays and use precise academic vocabulary.',
    focusSkills: ['Writing', 'Grammar', 'Vocabulary'],
    schedule: 'Fri · 5:00 PM',
    joinedDaysAgo: 162,
    notes: 'Strong vocabulary; encourage fuller written answers.',
    baseline: 71,
    trend: 7,
  },
  {
    id: 'st-myathandar',
    name: 'Mya Thandar',
    nameMy: 'မြသန္တာ',
    schoolId: 'grp-northbridge',
    level: 'B1.1',
    targetLevel: 'B2.1',
    source: 'private',
    age: 26,
    occupation: 'Nurse',
    learningGoal: 'Handle workplace small talk and explain procedures clearly.',
    focusSkills: ['Speaking', 'Grammar'],
    joinedDaysAgo: 143,
    notes: 'Quiet in group work; shines in one-to-one tasks.',
    baseline: 64,
    trend: 11,
  },
  {
    id: 'st-hninwai',
    name: 'Hnin Wai',
    nameMy: 'နှင်းဝေ',
    schoolId: 'grp-harbor',
    level: 'A2.2',
    targetLevel: 'B1.1',
    source: 'club',
    age: 20,
    occupation: 'University student (Computer Science)',
    learningGoal: 'Speak more fluently in everyday conversations and tutorials.',
    focusSkills: ['Speaking', 'Listening', 'Vocabulary'],
    joinedDaysAgo: 121,
    notes: 'Regular attendance; pronunciation improving steadily.',
    baseline: 59,
    trend: 9,
  },
  {
    id: 'st-zawlin',
    name: 'Zaw Lin',
    nameMy: 'ဇော်လင်း',
    schoolId: 'grp-harbor',
    level: 'A2.1',
    targetLevel: 'B1.1',
    source: 'centre',
    age: 23,
    occupation: 'Junior accountant',
    learningGoal: 'Improve grammar accuracy for emails and short reports.',
    focusSkills: ['Grammar', 'Writing', 'Vocabulary'],
    schedule: 'Sat · 1:00 PM',
    joinedDaysAgo: 108,
    notes: 'Needs short, frequent grammar reviews.',
    baseline: 55,
    trend: 8,
  },
  {
    id: 'st-sumon',
    name: 'Su Mon',
    nameMy: 'စုမွန်',
    schoolId: 'grp-harbor',
    level: 'A2.2',
    targetLevel: 'B1.1',
    source: 'club',
    age: 21,
    occupation: 'University student (Architecture)',
    learningGoal: 'Listen to lectures more easily and join class discussions.',
    focusSkills: ['Speaking', 'Listening'],
    joinedDaysAgo: 96,
    notes: 'Enthusiastic reader; watch spelling accuracy.',
    baseline: 62,
    trend: 7,
  },
  {
    id: 'st-kyawthiha',
    name: 'Kyaw Thiha',
    nameMy: 'ကျော်သီဟ',
    schoolId: 'grp-riverside',
    level: 'B2.1',
    targetLevel: 'C1.1',
    source: 'school',
    age: 27,
    occupation: 'Project coordinator',
    learningGoal: 'Write polished reports and present ideas to senior stakeholders.',
    focusSkills: ['Writing', 'Grammar', 'Reading'],
    joinedDaysAgo: 201,
    notes: 'Ready for C1 writing tasks by next term.',
    baseline: 77,
    trend: 8,
  },
  {
    id: 'st-eieiphyu',
    name: 'Ei Ei Phyu',
    nameMy: 'အေးအေးဖြူ',
    schoolId: 'grp-riverside',
    level: 'B2.1',
    targetLevel: 'C1.1',
    source: 'centre',
    age: 25,
    occupation: 'Research assistant',
    learningGoal: 'Use advanced collocations naturally in academic writing and seminars.',
    focusSkills: ['Speaking', 'Reading', 'Vocabulary'],
    joinedDaysAgo: 173,
    notes: 'Consistent across skills; focus on advanced collocations.',
    baseline: 79,
    trend: 6,
  },
]

const TASK_BANK: Record<Skill, string[]> = {
  Listening: [
    'Short talk: campus announcements',
    'Dialogue: making weekend plans',
    'Podcast clip: city transport',
    'Listening for gist: weather report',
  ],
  Speaking: [
    'Role-play: ordering at a café',
    'One-minute opinion: remote work',
    'Picture description: market scene',
    'Mini-presentation: a place I love',
  ],
  Reading: [
    'Short article: slow living',
    'Notice and sign matching',
    'Story excerpt: the gardener',
    'Scanning task: train timetable',
  ],
  Writing: [
    'Email: reschedule a meeting',
    'Paragraph: my learning routine',
    'Review: favourite street food',
    'Short report: class survey results',
  ],
  Vocabulary: [
    'Word families: environment',
    'Collocation matching: make / do',
    'Topic set: travel and transport',
    'Paraphrase relay: everyday verbs',
  ],
  Grammar: [
    'Past simple vs. present perfect',
    'Conditionals: first and second',
    'Articles and quantifiers',
    'Reported speech: mini-dialogues',
  ],
}

const LESSON_TOPIC_BANK: Record<Skill, string[]> = {
  Listening: [
    'Campus life announcements',
    'Weekend plans & invitations',
    'Getting around the city',
    'Weather and travel updates',
  ],
  Speaking: [
    'Ordering food & café role-plays',
    'Remote work: for and against',
    'Describing a busy market',
    'A place that matters to me',
  ],
  Reading: [
    'Slow living in modern cities',
    'Reading signs and notices',
    'Short story: the gardener',
    'Train timetables and schedules',
  ],
  Writing: [
    'Rescheduling a meeting by email',
    'My learning routine paragraph',
    'Reviewing street food',
    'Reporting class survey results',
  ],
  Vocabulary: [
    'Environment word families',
    'Make or do collocations',
    'Travel and transport set',
    'Paraphrasing everyday verbs',
  ],
  Grammar: [
    'Past simple vs. present perfect',
    'First and second conditionals',
    'Articles and quantifiers',
    'Reported speech in dialogues',
  ],
}

const NEXT_TOPIC_BANK: Record<Skill, string[]> = {
  Listening: [
    'Listening for attitude and tone',
    'Following multi-step instructions',
    'Numbers, dates and times',
    'Note-taking from a short lecture',
  ],
  Speaking: [
    'Supporting opinions with examples',
    'Asking for clarification politely',
    'Telling a short story in the past',
    'Comparing two pictures',
  ],
  Reading: [
    'Inference from short articles',
    'Scanning for specific detail',
    'Guessing unknown words in context',
    'Reading aloud with phrasing',
  ],
  Writing: [
    'Linking ideas with because / so / but',
    'Writing a clear topic sentence',
    'Proofreading for tense consistency',
    'Short formal email structure',
  ],
  Vocabulary: [
    'Word families: work and study',
    'Collocations with take and get',
    'Describing feelings precisely',
    'Everyday phrasal verbs',
  ],
  Grammar: [
    'Question formation review',
    'Third conditional introduction',
    'Relative clauses in descriptions',
    'Passive voice in short reports',
  ],
}

const NOTE_BANK: string[] = [
  'အသံထွက် ပိုရှင်းလင်းလာသည်။ ဝါကျ အရှည်ကို နောက်တစ်ပတ် လေ့ကျင့်ရန်။',
  'စကားလုံးအသစ်များ မှတ်မိလာသည်။ ဖတ်နှုန်း မြှင့်ရန် လိုသည်။',
  'ယုံကြည်မှုရှိစွာ ပြောဆိုနိုင်သည်။ နားထောင်ရာတွင် အဓိကအချက်များ ဖမ်းယူနိုင်သည်။',
  'Strong topic sentences; watch verb tense consistency in longer answers.',
  'Answered quickly and accurately — try a stretch task next session.',
  'နောက်ထပ် လေ့ကျင့်ခန်းများအတွက် ပိုမိုအားစိုက်ရန် လိုအပ်သည်။',
  'Good recovery after a small prompt; build a little more detail into answers.',
  'Accuracy is solid in familiar contexts; less certain with new vocabulary.',
  'Homework completed regularly — noticeable progress in fluency this month.',
]

const HOMEWORK_BANK: string[] = [
  'Practise five "Did you…?" questions aloud with a partner.',
  'Review the eight collocations from today’s board.',
  'Write three sentences using the target structure.',
  'Listen to a two-minute clip and note three key details.',
  'Retell today’s topic in one minute without notes.',
  'Record a short voice note using three new words.',
]

const NEXT_CUE_BANK: string[] = [
  'Warm-up: one-minute retell of today’s topic.',
  'Revisit final consonants with a minimal-pairs drill.',
  'Start with a quick review of last week’s collocations.',
  'Use a short picture prompt to check target forms.',
  'Ask for a longer answer and check linking words.',
  'Begin with a two-question comprehension check.',
]

/* ----------------------------- generator ----------------------------- */

export interface SeedData {
  schools: School[]
  students: Student[]
  sessions: SessionLog[]
}

export function createSeedData(): SeedData {
  const schools: School[] = SCHOOL_SEEDS.map((seed) => {
    const created = dateDaysAgo(seed.createdDaysAgo)
    return {
      id: seed.id,
      name: seed.name,
      description: seed.description,
      level: seed.level,
      schedule: seed.schedule,
      timezone: seed.timezone,
      source: seed.source,
      focusSkills: seed.focusSkills,
      createdAt: created.toISOString(),
    }
  })

  const students: Student[] = STUDENT_SEEDS.map((seed) => {
    const joined = dateDaysAgo(seed.joinedDaysAgo)
    return {
      id: seed.id,
      name: seed.name,
      nameMy: seed.nameMy,
      schoolId: seed.schoolId,
      level: seed.level,
      targetLevel: seed.targetLevel,
      source: seed.source,
      age: seed.age,
      occupation: seed.occupation,
      learningGoal: seed.learningGoal,
      focusSkills: seed.focusSkills,
      ...(seed.schedule ? { schedule: seed.schedule, scheduleTimezone: 'Asia/Yangon' } : {}),
      joinedAt: toDateInput(joined),
      notes: seed.notes,
      createdAt: joined.toISOString(),
    }
  })

  const sessions: SessionLog[] = []

  STUDENT_SEEDS.forEach((seed, studentIndex) => {
    const rng = mulberry32(7919 + studentIndex * 131)
    const extra = (rng() < 0.7 ? 1 : 0) + (rng() < 0.4 ? 1 : 0)
    const count = 6 + extra
    const noteOffset = Math.floor(rng() * NOTE_BANK.length)
    const focus = seed.focusSkills.length > 0 ? seed.focusSkills : [...SKILLS]
    const school = schools.find((entry) => entry.id === seed.schoolId)
    let lastNextTopic = ''

    for (let i = 0; i < count; i += 1) {
      const taught = count > 1 ? i / (count - 1) : 1
      // Spread sessions across roughly the last six weeks, with the newest
      // entries landing today / yesterday so streaks and recent counts work.
      const daysAgo = Math.max(0, Math.round((1 - taught) * 44 + (rng() - 0.45) * 4))
      const date = dateDaysAgo(daysAgo)

      // Target performance grows with `taught`, then traffic lights are sampled
      // around it so trends and red/yellow flags both appear naturally.
      const target = clamp(
        Math.round(
          seed.baseline - seed.trend * 0.55 + taught * seed.trend + (rng() - 0.5) * 11,
        ),
        38,
        97,
      )
      const greenProb = clamp((target - 38) / 64, 0.12, 0.9)
      const redProb = clamp((72 - target) / 110, 0.03, 0.32)

      // Rotate through 1–3 focus skills so each session logs a focused subset
      // in a single entry instead of duplicating sessions per skill.
      const skillCount = Math.min(focus.length, 1 + (i % Math.min(3, focus.length)))
      const picked = new Set<Skill>()
      for (let k = 0; k < skillCount; k += 1) {
        const skill = focus[(i + k) % focus.length]
        if (skill) picked.add(skill)
      }
      const selectedSkills = SKILLS.filter((skill) => picked.has(skill))
      const primarySkill = selectedSkills[0] ?? 'Speaking'

      const randomRating = (): TrafficLight => {
        const roll = rng()
        if (roll < greenProb) return 'green'
        if (roll > 1 - redProb) return 'red'
        return 'yellow'
      }

      const checks: SubskillCheck[] = []
      selectedSkills.forEach((skill) => {
        // Sample from the short core portion so seed sessions stay realistic.
        const templates = SUBSKILL_CHECKLISTS[skill].slice(0, 6)
        templates.forEach((template) => {
          if (rng() > 0.7) return // some sub-skills are left unchecked this session
          checks.push({
            id: template.id,
            skill,
            label: template.label,
            prompt: template.prompt,
            rating: randomRating(),
          })
        })
        const included = checks.filter((check) => check.skill === skill)
        if (included.length < 2) {
          templates
            .filter((template) => !included.some((check) => check.id === template.id))
            .slice(0, 2 - included.length)
            .forEach((template) => {
              checks.push({
                id: template.id,
                skill,
                label: template.label,
                prompt: template.prompt,
                rating: randomRating(),
              })
            })
        }
      })

      const skillPercentages = buildSkillPercentages(checks)
      const overallPercentage = calculateOverallPercentage(checks) ?? 0

      const durationOptions = [10, 15, 15, 20, 20, 25, 30]
      const durationMin = durationOptions[Math.floor(rng() * durationOptions.length)] ?? 15
      const taskBank = TASK_BANK[primarySkill]
      const task = taskBank[Math.floor(rng() * taskBank.length)] ?? 'Micro-assessment task'
      const topicBank = LESSON_TOPIC_BANK[primarySkill]
      const lessonTopic = topicBank[(i + studentIndex) % topicBank.length] ?? 'Everyday English'
      const nextBank = NEXT_TOPIC_BANK[primarySkill]
      const nextLessonTopic =
        nextBank[(i + studentIndex + 1) % nextBank.length] ?? 'Review and extension task'
      lastNextTopic = nextLessonTopic
      const notes = rng() < 0.68 ? NOTE_BANK[(noteOffset + i) % NOTE_BANK.length] : undefined
      const homeworkNote =
        rng() < 0.45 ? HOMEWORK_BANK[Math.floor(rng() * HOMEWORK_BANK.length)] : undefined
      const nextClassCue =
        rng() < 0.58 ? NEXT_CUE_BANK[Math.floor(rng() * NEXT_CUE_BANK.length)] : undefined
      const attendance: AttendanceStatus = rng() < 0.1 ? 'late' : 'present'

      const flaggedErrors: string[] = []
      const weakCount = checks.filter((check) => check.rating !== 'green').length
      const flagCount =
        weakCount === 0 ? (rng() < 0.25 ? 1 : 0) : 1 + (rng() < 0.45 ? 1 : 0)
      for (let k = 0; k < flagCount; k += 1) {
        const tag = FLAG_ERROR_TAGS[Math.floor(rng() * FLAG_ERROR_TAGS.length)]
        if (tag && !flaggedErrors.includes(tag)) flaggedErrors.push(tag)
      }

      // A few sessions intentionally use another class origin so source
      // filtering on the profile has something meaningful to separate.
      const alternate =
        (i === 2 && studentIndex % 2 === 0) || (i === 4 && studentIndex % 3 === 1)
      const source: ClassSource = alternate ? alternateSource(seed.source) : seed.source

      const created = new Date(date)
      created.setHours(9, 20 + i * 4, 0, 0)

      sessions.push({
        id: `seed-${seed.id}-${String(i + 1).padStart(2, '0')}`,
        studentId: seed.id,
        schoolId: seed.schoolId,
        date: toDateInput(date),
        skill: primarySkill,
        skills: selectedSkills,
        task,
        lessonTopic,
        nextLessonTopic,
        attendance,
        score: overallPercentage,
        durationMin,
        level: seed.level,
        source,
        subskillChecks: checks,
        skillPercentages,
        overallPercentage,
        ratings: { ...skillPercentages },
        notes,
        homeworkNote,
        nextClassCue,
        flaggedErrors: flaggedErrors.length > 0 ? flaggedErrors : undefined,
        createdAt: created.toISOString(),
      })
    }

    // A couple of attendance-only register entries (absent / excused) so the
    // profile attendance history shows every status without skewing averages.
    const registerCount = studentIndex % 3 === 0 ? 2 : 1
    for (let k = 0; k < registerCount; k += 1) {
      const daysAgo = 5 + studentIndex * 2 + k * 16
      const date = dateDaysAgo(daysAgo)
      const created = new Date(date)
      created.setHours(9, 0, 0, 0)
      const status: AttendanceStatus = k === 0 ? 'excused' : 'absent'
      const primarySkill = focus[0] ?? 'Speaking'
      sessions.push({
        id: `seed-${seed.id}-att-${k + 1}`,
        studentId: seed.id,
        schoolId: seed.schoolId,
        date: toDateInput(date),
        skill: primarySkill,
        skills: [primarySkill],
        lessonTopic: 'Class register · review session',
        attendance: status,
        attendanceOnly: true,
        score: 0,
        durationMin: 15,
        level: seed.level,
        source: seed.source,
        subskillChecks: [],
        skillPercentages: {},
        overallPercentage: 0,
        ratings: {},
        notes:
          status === 'absent'
            ? 'Absent — no assessment recorded. Follow up before the next class.'
            : 'Excused absence — family appointment shared in advance.',
        createdAt: created.toISOString(),
      })
    }

    const student = students.find((entry) => entry.id === seed.id)
    if (student) {
      student.nextLessonTopic =
        lastNextTopic || `Next ${focus[0]?.toLowerCase() ?? 'speaking'} focus from ${school?.name ?? 'the school'}`
    }
  })

  sessions.sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
  )

  return { schools, students, sessions }
}
