import { MY_COPY } from '../lib/copy/my'
import {
  ASSESSMENT_SUBSKILLS,
  getAssessmentSubskill,
  legacySubskillIdToAssessmentId,
} from '../lib/assessmentChecklist'
import {
  SKILLS,
  TRAFFIC_LIGHTS,
  type CEFRLevel,
  type Skill,
  type SubskillCheck,
  type TrafficLight,
} from '../types'

/* ----------------------------- CEFR guidance ----------------------------- */

export const SUB_LEVEL_BANDS = ['Pre-A1/A1', 'A2/B1', 'B2/C2'] as const
export type SubskillBand = (typeof SUB_LEVEL_BANDS)[number]

/** Map a unified CEFR level (or legacy sub-level) onto a checklist band. */
export function bandForLevel(
  level?: CEFRLevel | string | null,
  subLevel?: string | null,
): SubskillBand {
  const code = (subLevel || level || 'A1.1').trim()
  if (code === 'Pre-A1' || code.startsWith('A1')) return 'Pre-A1/A1'
  if (code.startsWith('A2') || code.startsWith('B1')) return 'A2/B1'
  return 'B2/C2'
}

/* --------------------------- traffic-light scale ------------------------- */

export const TRAFFIC_LIGHT_VALUES: Record<TrafficLight, number> = {
  red: 0,
  yellow: 0.5,
  green: 1,
}

export interface TrafficLightInfo {
  key: TrafficLight
  label: string
  short: string
  value: number
  percent: number
  description: string
}

export const TRAFFIC_LIGHT_META: Record<TrafficLight, TrafficLightInfo> = {
  red: {
    key: 'red',
    label: 'Needs re-teaching',
    short: 'Red',
    value: 0,
    percent: 0,
    description: 'Cannot do yet — needs re-teaching',
  },
  yellow: {
    key: 'yellow',
    label: 'Developing',
    short: 'Yellow',
    value: 0.5,
    percent: 50,
    description: 'Developing — needs prompting or L1 scaffolding',
  },
  green: {
    key: 'green',
    label: 'Solid',
    short: 'Green',
    value: 1,
    percent: 100,
    description: 'Solid — independent and consistent',
  },
}

export const TRAFFIC_LIGHT_ORDER: readonly TrafficLight[] = TRAFFIC_LIGHTS

/* --------------------------- L1 interference tags ------------------------ */

export interface FlagErrorGroup {
  id: 'pronunciation' | 'grammar' | 'pragmatics'
  label: string
  short: string
  tags: readonly string[]
}

/**
 * Categorised L1-interference / error tags for Burmese-speaking adult and
 * university learners. These stay internal to teacher notes and are omitted
 * from student-facing reports unless the teacher explicitly opts in.
 */
export const FLAG_ERROR_GROUPS: readonly FlagErrorGroup[] = [
  {
    id: 'pronunciation',
    label: 'Pronunciation & phonology',
    short: 'Pronunciation',
    tags: [
      'Final consonant drop',
      'Final consonant cluster reduction',
      'K/P/T/Th aspiration',
      'Vowel length confusion',
      'Vowel quality (ship / sheep)',
      'Connected speech blur',
      'Word stress shift',
      'Flat or falling intonation',
      'Missing syllable ending (-s, -ed)',
    ],
  },
  {
    id: 'grammar',
    label: 'Grammar & L1 transfer',
    short: 'Grammar',
    tags: [
      "Missing 'be' verb",
      'Article omission',
      'Article overuse',
      'Tense shift',
      'Aspect mismatch (past / present perfect)',
      'Direct Burmese word order',
      'S-V agreement',
      'Relative clause omission',
      'Preposition choice',
      'Double tense marker',
      'Question word order',
      'Plural -s omission',
    ],
  },
  {
    id: 'pragmatics',
    label: 'Pragmatics & discourse',
    short: 'Pragmatics',
    tags: [
      'Burmese-to-English thought-pattern translation',
      'Collocation mismatch',
      'Phrasal verb word order',
      'Limited self-correction',
      'Turn-taking overlap',
      'Too direct / missing softener',
      'Literal idiom translation',
      'Listener repair not signalled',
      'Topic-comment structure',
    ],
  },
]

export const FLAG_ERROR_TAGS: readonly string[] = FLAG_ERROR_GROUPS.flatMap((group) => group.tags)

/** Plain-language lesson reflection starters shown beside teacher notes. */
export const LESSON_REFLECTION_TEMPLATES: readonly string[] = [
  'What went well today?',
  'Which L1 pattern still needs a quick drill?',
  'What should the next warm-up revisit?',
  'Which sub-skill moved from red / yellow to green?',
  'Where did the learner need the most prompting?',
  'What will we recycle in the next lesson?',
  // Burmese starters come from the central copy slot (`src/lib/copy/my.ts`).
  ...MY_COPY.lessonReflectionTemplates,
]

/* ----------------------------- checklist data ---------------------------- */

export interface SubskillTemplate {
  id: string
  label: string
  /** Short "Can the student…?" prompt */
  prompt: string
  /** CEFR-band guidance shown beside the prompt */
  guidance: Record<SubskillBand, string>
  /** Included in the short default checklist for every session (2–3 per skill) */
  core?: boolean
}

/**
 * Default sub-skill checklists for each of the six core skills, with prompts
 * and CEFR-band guidance (Pre-A1/A1, A2/B1, B2/C2).
 */
/**
 * Default sub-skill checklists for each of the six core skills. The checklist
 * is generated from the 3-tier Cambridge assessment model in
 * `src/lib/assessmentChecklist.ts` so Tier 2 always shows the same 5
 * sub-skills per skill. Guidance stays keyed by the existing CEFR bands.
 */
export const SUBSKILL_CHECKLISTS: Record<Skill, SubskillTemplate[]> = Object.fromEntries(
  SKILLS.map((skill) => [
    skill,
    ASSESSMENT_SUBSKILLS[skill].map((subskill) => ({
      id: subskill.id,
      label: subskill.labelEn,
      prompt: subskill.prompt,
      guidance: subskill.guidance,
      // New Tier 2 sub-skills start unselected; rating one selects it.
      core: false,
    })),
  ]),
) as Record<Skill, SubskillTemplate[]>

/* --------------------- Teaching objectives & quick notes ------------------ */

export interface SkillTeachingGuide {
  skill: Skill
  /** Practical lesson objectives a teacher can target in one session */
  objectives: string[]
  /** L1 transfer checks specific to Burmese-speaking learners */
  l1Checks: string[]
  /** One-tap quick teacher note chips for the single-entry logger */
  quickNotes: string[]
}

export const SKILL_TEACHING_GUIDES: Record<Skill, SkillTeachingGuide> = {
  Speaking: {
    skill: 'Speaking',
    objectives: [
      'Build a 60–90 second turn with linked ideas and clear discourse markers.',
      'Use English thought order (S-V-O) instead of translating sentences from Burmese.',
      'Drill final consonants, K/P/T/Th aspiration, vowel length and word linking in context.',
      'Mark meaning with word stress and intonation (questions, lists, contrast, emphasis).',
      'Practise a situational role-play (ordering, directions, phone call) with polite repair phrases.',
      'Notice and self-correct slips without losing the flow of the turn.',
    ],
    l1Checks: [
      'Word order: adjectives before nouns; no Burmese final particles or topic-comment order.',
      '“Be” verb: remind learners that English needs am / is / are (He is a teacher).',
      'Articles: a / an / the are required where Burmese has none; avoid overuse too.',
      'Final consonants: check -s, -t, -k, -d endings and consonant clusters are not dropped.',
      'K/P/T/Th aspiration: pin/bin, coat/goat, thin/tin and clear release of aspirated sounds.',
      'Vowel length/quality: ship/sheep, live/leave, full/fool, and clear short/long contrasts.',
      'Connected speech: linking, weak forms, contractions and natural phrasing.',
      'Stress & intonation: stress the key word and use rising/falling pitch for meaning.',
      'Tense consistency: keep past/present markers consistent across a retell.',
      'Pragmatics: soften requests, take turns, back-channel and signal repair when needed.',
    ],
    quickNotes: [
      'Final consonants drill',
      'K/P/T/Th aspiration',
      'Vowel length (ship/sheep)',
      'Vowel length/quality',
      'Stress & intonation',
      'Link words smoothly',
      'Use discourse markers',
      'Retell in English order',
      'Collocations in speech',
      'Phrasal verbs in context',
      'Self-correct a slip',
      'Role-play the dialogue',
      'Turn-taking practice',
      'Burmese pattern → English frame',
    ],
  },
  Grammar: {
    skill: 'Grammar',
    objectives: [
      'Notice the English “be” verb where Burmese omits it and use it in descriptions.',
      'Use articles a / an / the and quantifiers accurately with countable and uncountable nouns.',
      'Keep tense and aspect consistent across a short past or present retell.',
      'Form questions and negatives with correct auxiliary and word order.',
      'Add detail with relative clauses (who / which / that / where) and dependent prepositions.',
      'Use the target grammar inside a short functional dialogue or real-life request.',
    ],
    l1Checks: [
      '“Be” verb omission: “She teacher” → “She is a teacher”; “They happy” → “They are happy”.',
      'Articles & determiners: check a / an / the, some / any, plural -s — omission and overuse.',
      'Word order: questions need auxiliary before subject; adjectives before nouns.',
      'Tense consistency: look for tense shifts when time markers appear.',
      'Aspect: past simple vs. present perfect vs. continuous meaning (finished time vs. result).',
      'Subject–verb agreement: third-person -s in present simple; plural agreement.',
      'Relative clauses: who / which / that / where, and avoid repeating the noun.',
      'Prepositions: depend on, good at, interested in and time/place phrases.',
      'Pragmatics: choose direct or softened forms appropriately for the listener.',
    ],
    quickNotes: [
      'Model the “be” verb',
      'Articles a / an / the',
      'Article omission & overuse',
      'Keep tense consistent',
      'Past vs present perfect',
      'Question word order',
      'S-V agreement check',
      'Relative clauses practice',
      'Preposition pairs',
      'L1 transfer check',
      'Target form in dialogue',
      'Burmese word order → English',
    ],
  },
  Vocabulary: {
    skill: 'Vocabulary',
    objectives: [
      'Recycle 8–10 topic words from the previous class in new sentences.',
      'Learn nouns together with their collocations and dependent prepositions.',
      'Use everyday phrasal verbs accurately in spoken and written sentences.',
      'Connect ideas with discourse markers (however, therefore, by the way).',
      'Retrieve functional chunks for real situations (apologising, requesting, small talk).',
      'Notice Burmese-to-English thought-pattern differences in common expressions.',
    ],
    l1Checks: [
      'Burmese-to-English thought-pattern recall: use whole English chunks, not word-for-word translation.',
      'Collocations: make / do / take / get partnerships and dependent prepositions.',
      'Articles with abstract nouns (the environment, a decision).',
      'Phrasal verb word order: turn on the light / turn it on.',
      'False friends and literal translations from Burmese.',
      'Register: informal phrasal verbs vs. formal single-word alternatives.',
      'Self-correction: paraphrase when the exact word does not come.',
    ],
    quickNotes: [
      'Collocations match',
      'Phrasal verbs in context',
      'Recycle last lesson words',
      'Discourse markers',
      'Word families',
      'Functional chunks',
      'Burmese thought-pattern recall',
      'Paraphrase a word',
      'Register shift',
      'Academic word pairs',
      'Dependent prepositions',
    ],
  },
  Reading: {
    skill: 'Reading',
    objectives: [
      'Find the main idea first, then support it with details from the text.',
      'Track pronouns, reference words and discourse markers across sentences.',
      'Guess unknown words from context without translating every word.',
      'Read aloud with phrasing, stress and attention to final consonants.',
      'Give an opinion or response supported by evidence from the text.',
      'Recognise English clause and article clues instead of word-for-word translation.',
    ],
    l1Checks: [
      'English word order in complex sentences: who did what to whom.',
      'Relative clauses and prepositions as meaning clues in longer sentences.',
      'Articles and tense as meaning clues (a / the, past vs. present).',
      'Discourse markers: however, therefore, although change the meaning.',
      'Final consonants, vowel length and -ed endings when reading aloud.',
      'Avoid word-for-word translation; read in chunks and use context.',
    ],
    quickNotes: [
      'Scan for detail',
      'Track reference words',
      'Guess from context',
      'Spot discourse markers',
      'Read aloud phrasing',
      'Find text evidence',
      'Main idea first',
      'Relative clauses in text',
      'Article clues',
      'Final sounds aloud',
    ],
  },
  Listening: {
    skill: 'Listening',
    objectives: [
      'Listen for gist first, then listen again for specific detail.',
      'Hear K/P/T/Th aspiration, final consonants and minimal-pair contrasts.',
      'Recognise connected speech, weak forms and contractions at natural speed.',
      'Follow a situational dialogue and choose an appropriate response.',
      'Take brief notes using discourse markers as signposts.',
      'Notice tone, stress and intonation as clues to attitude and intent.',
    ],
    l1Checks: [
      'Final consonants often dropped in speech: cap/cab, ten/tend, like/light.',
      'K/P/T/Th aspiration pairs: pin/bin, thin/tin, coat/goat.',
      'Vowel length and quality: ship/sheep, live/leave in fast speech.',
      'Tense markers (-ed endings) and plural -s can be hard to hear.',
      'Connected speech: want to → wanna, did you → didja, weak forms.',
      'Stress and intonation signal emphasis, questions and attitude.',
      'Discourse markers signal contrast, sequence and conclusion.',
    ],
    quickNotes: [
      'Listen for gist',
      'Final consonants',
      'K/P/T/Th pairs',
      'Vowel length contrast',
      'Connected speech',
      'Stress & intonation',
      'Situational dialogue',
      'Take key notes',
      'Attitude & tone',
      'Signpost markers',
    ],
  },
  Writing: {
    skill: 'Writing',
    objectives: [
      'Plan a short paragraph with a topic sentence and supporting details.',
      'Check articles, tense consistency and English word order before submitting.',
      'Link ideas with discourse markers (first, however, therefore, in addition).',
      'Write a functional message or email with greeting, purpose and closing.',
      'Proofread for final consonants, plurals, third-person -s and -ed endings.',
      'Use relative clauses and prepositions to combine short sentences precisely.',
    ],
    l1Checks: [
      'Articles: a / an / the and plural -s where Burmese has none; watch overuse.',
      'Missing “be” verb and subject–verb agreement in descriptions.',
      'Tense consistency: keep past/present markers stable across paragraphs; avoid aspect shifts.',
      'Word order: adjective + noun, S-V-O, auxiliary + subject in questions.',
      'Relative clauses and prepositions: who/which/that/where, depend on, good at.',
      'Phrasal verb word order and particle placement with pronouns.',
      'Final consonants in spelling (-s, -ed, -t, -k) and K/P/T/Th sound-to-spelling links.',
      'Burmese-to-English thought-pattern recall: draft in English frames, not translated sentences.',
      'Self-correction: reread for collocations, articles and verb forms.',
    ],
    quickNotes: [
      'Articles check',
      'Be-verb check',
      'Tense consistency',
      'Word order check',
      'S-V agreement',
      'Relative clause join',
      'Preposition check',
      'Link with markers',
      'Paragraph frame',
      'Proofread together',
      'Self-correction pass',
    ],
  },
}

/** Band-specific rubric descriptors for the three-point traffic-light scale. */
export const RUBRIC_BAND_DESCRIPTORS: Record<
  SubskillBand,
  Record<TrafficLight, string>
> = {
  'Pre-A1/A1': {
    red: 'Not yet — needs modelling and L1 support',
    yellow: 'Emerging — succeeds with prompts or a model',
    green: 'Secure — uses it independently in familiar tasks',
  },
  'A2/B1': {
    red: 'Needs re-teaching — errors block meaning',
    yellow: 'Developing — accurate in controlled tasks, slips under pressure',
    green: 'Solid — accurate and independent in familiar contexts',
  },
  'B2/C2': {
    red: 'Not yet — needs focused reteaching and practice',
    yellow: 'Developing — mostly accurate; slips in complex or spontaneous use',
    green: 'Strong — accurate, flexible and natural in varied contexts',
  },
}

/* ----------------------- extra CEFR band suggestions --------------------- */

export interface CefrSuggestion {
  id: string
  label: string
  prompt: string
}

function suggestion(
  skill: Skill,
  band: SubskillBand,
  index: number,
  label: string,
  prompt: string,
): CefrSuggestion {
  const slug = band.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  return { id: `cefr-${skill.toLowerCase()}-${slug}-${index}`, label, prompt }
}

/**
 * Band-specific prompts a teacher can swap into a skill's checklist for one
 * session without changing the default checklist for future sessions.
 */
export const CEFR_SUGGESTIONS: Record<Skill, Record<SubskillBand, CefrSuggestion[]>> = {
  Speaking: {
    'Pre-A1/A1': [
      suggestion('Speaking', 'Pre-A1/A1', 1, 'Answer with Words', 'Can the student answer simple questions with one or two words?'),
      suggestion('Speaking', 'Pre-A1/A1', 2, 'Repeat After Model', 'Can the student repeat a model sentence with clear wording?'),
    ],
    'A2/B1': [
      suggestion('Speaking', 'A2/B1', 1, 'Ask for Clarification', 'Can the student ask the listener to repeat or explain?'),
      suggestion('Speaking', 'A2/B1', 2, 'Describe a Picture', 'Can the student describe a picture in three or four connected sentences?'),
    ],
    'B2/C2': [
      suggestion('Speaking', 'B2/C2', 1, 'Support an Opinion', 'Can the student support an opinion with reasons and examples?'),
      suggestion('Speaking', 'B2/C2', 2, 'Repair Breakdowns', 'Can the student rephrase an idea when communication breaks down?'),
    ],
  },
  Grammar: {
    'Pre-A1/A1': [
      suggestion('Grammar', 'Pre-A1/A1', 1, 'Use of “Be”', "Can the student use 'am / is / are' to describe people and things?"),
      suggestion('Grammar', 'Pre-A1/A1', 2, 'Plural Forms', 'Can the student form and use regular plural nouns?'),
    ],
    'A2/B1': [
      suggestion('Grammar', 'A2/B1', 1, 'Past Simple Endings', 'Can the student use past simple regular and common irregular verbs accurately?'),
      suggestion('Grammar', 'A2/B1', 2, 'Question Formation', 'Can the student form questions with the correct auxiliary and word order?'),
    ],
    'B2/C2': [
      suggestion('Grammar', 'B2/C2', 1, 'Conditionals', 'Can the student choose the right conditional form for real and unreal situations?'),
      suggestion('Grammar', 'B2/C2', 2, 'Passive Voice', 'Can the student use passive structures accurately when the focus is on the action?'),
    ],
  },
  Vocabulary: {
    'Pre-A1/A1': [
      suggestion('Vocabulary', 'Pre-A1/A1', 1, 'Classroom Words', 'Can the student recognise and name common classroom objects?'),
      suggestion('Vocabulary', 'Pre-A1/A1', 2, 'Word Recognition', 'Can the student match spoken words to pictures without help?'),
    ],
    'A2/B1': [
      suggestion('Vocabulary', 'A2/B1', 1, 'Word Families', 'Can the student use the noun, verb and adjective forms of familiar words?'),
      suggestion('Vocabulary', 'A2/B1', 2, 'Paraphrase a Word', 'Can the student describe a word when they cannot recall it?'),
    ],
    'B2/C2': [
      suggestion('Vocabulary', 'B2/C2', 1, 'Academic Word Pairs', 'Can the student use precise academic vocabulary and collocations?'),
      suggestion('Vocabulary', 'B2/C2', 2, 'Register Shift', 'Can the student choose formal or informal vocabulary for the situation?'),
    ],
  },
  Reading: {
    'Pre-A1/A1': [
      suggestion('Reading', 'Pre-A1/A1', 1, 'Sight Words', 'Can the student recognise high-frequency words on sight?'),
      suggestion('Reading', 'Pre-A1/A1', 2, 'Signs & Labels', 'Can the student understand simple signs and labels in context?'),
    ],
    'A2/B1': [
      suggestion('Reading', 'A2/B1', 1, 'Scanning for Detail', 'Can the student scan a short text for a specific fact?'),
      suggestion('Reading', 'A2/B1', 2, 'Reference Words', 'Can the student work out what pronouns like “it” and “they” refer to?'),
    ],
    'B2/C2': [
      suggestion('Reading', 'B2/C2', 1, 'Writer’s Purpose', 'Can the student identify why the writer chose particular words or examples?'),
      suggestion('Reading', 'B2/C2', 2, 'Summarise a Paragraph', 'Can the student summarise the main point of a paragraph in one sentence?'),
    ],
  },
  Listening: {
    'Pre-A1/A1': [
      suggestion('Listening', 'Pre-A1/A1', 1, 'Numbers & Dates', 'Can the student catch numbers and dates in slow, clear speech?'),
      suggestion('Listening', 'Pre-A1/A1', 2, 'Follow Instructions', 'Can the student follow a two-step classroom instruction?'),
    ],
    'A2/B1': [
      suggestion('Listening', 'A2/B1', 1, 'Listen for Gist', 'Can the student say what a short conversation is mainly about?'),
      suggestion('Listening', 'A2/B1', 2, 'Check Understanding', 'Can the student confirm details by asking a follow-up question?'),
    ],
    'B2/C2': [
      suggestion('Listening', 'B2/C2', 1, 'Take Structured Notes', 'Can the student take structured notes while listening at natural speed?'),
      suggestion('Listening', 'B2/C2', 2, 'Notice Attitude', 'Can the student tell whether the speaker agrees, doubts or is being ironic?'),
    ],
  },
  Writing: {
    'Pre-A1/A1': [
      suggestion('Writing', 'Pre-A1/A1', 1, 'Complete the Sentence', 'Can the student complete a short sentence with a word bank?'),
      suggestion('Writing', 'Pre-A1/A1', 2, 'Copy Accurately', 'Can the student copy a short sentence with correct spacing and capitals?'),
    ],
    'A2/B1': [
      suggestion('Writing', 'A2/B1', 1, 'Short Message', 'Can the student write a short message with a greeting, purpose and closing?'),
      suggestion('Writing', 'A2/B1', 2, 'Link Ideas', 'Can the student join ideas with because, so, but and then?'),
    ],
    'B2/C2': [
      suggestion('Writing', 'B2/C2', 1, 'Paragraph Cohesion', 'Can the student link paragraphs with clear topic sentences and referencing?'),
      suggestion('Writing', 'B2/C2', 2, 'Edit for Accuracy', 'Can the student proofread and correct their own errors independently?'),
    ],
  },
}

/* ------------------------------ draft shape ------------------------------ */

export type SubskillSource = 'core' | 'cefr' | 'custom'

export interface SubskillDraftItem {
  id: string
  label: string
  prompt: string
  guidance: string
  /** Included in this session's checklist (toggled on/off) */
  checked: boolean
  /** Traffic-light rating; null means not yet rated (excluded from percentages) */
  rating: TrafficLight | null
  origin: SubskillSource
}

export function createSubskillDraft(skill: Skill, band: SubskillBand): SubskillDraftItem[] {
  const templates = SUBSKILL_CHECKLISTS[skill]
  const hasCoreFlags = templates.some((template) => template.core)
  return templates.map((template) => ({
    id: template.id,
    label: template.label,
    prompt: template.prompt,
    guidance: template.guidance[band],
    checked: hasCoreFlags ? template.core === true : false,
    rating: null,
    origin: 'core',
  }))
}

export function createAllSkillDrafts(band: SubskillBand): Record<Skill, SubskillDraftItem[]> {
  return Object.fromEntries(
    SKILLS.map((skill) => [skill, createSubskillDraft(skill, band)]),
  ) as Record<Skill, SubskillDraftItem[]>
}

/** Update CEFR guidance text on core items when the session band changes. */
export function refreshDraftGuidance(
  draft: Record<Skill, SubskillDraftItem[]>,
  band: SubskillBand,
): Record<Skill, SubskillDraftItem[]> {
  return Object.fromEntries(
    SKILLS.map((skill) => {
      const templates = new Map(SUBSKILL_CHECKLISTS[skill].map((template) => [template.id, template]))
      return [
        skill,
        draft[skill].map((item) => {
          const template =
            templates.get(item.id) ??
            (() => {
              const canonical = legacySubskillIdToAssessmentId(item.id)
              return canonical ? templates.get(canonical) : undefined
            })()
          return template ? { ...item, guidance: template.guidance[band] } : item
        }),
      ]
    }),
  ) as Record<Skill, SubskillDraftItem[]>
}

/**
 * Upgrade a restored draft to the 5-sub-skill Tier 2 checklist while keeping
 * legacy ratings/checks (mapped via the legacy id helper) and custom extras.
 */
export function normalizeDraftToAssessment(
  skill: Skill,
  items: SubskillDraftItem[],
  band: SubskillBand,
): SubskillDraftItem[] {
  const base = createSubskillDraft(skill, band)
  if (items.length === 0) return base
  const baseById = new Map(base.map((item) => [item.id, item]))
  const merged = new Map<string, SubskillDraftItem>()
  const extras: SubskillDraftItem[] = []

  items.forEach((item) => {
    const canonicalId = legacySubskillIdToAssessmentId(item.id)
    if (canonicalId && baseById.has(canonicalId)) {
      const previous = merged.get(canonicalId) ?? baseById.get(canonicalId)!
      const rating = item.rating ?? previous.rating
      merged.set(canonicalId, {
        ...previous,
        checked: previous.checked || item.checked || rating !== null,
        rating,
      })
      return
    }
    if (item.origin !== 'core') extras.push(item)
  })

  return [...base.map((item) => merged.get(item.id) ?? item), ...extras]
}

/** Ids of checked (selected) Tier 2 sub-skills across the selected skills. */
export function collectSelectedSubskillIds(
  draft: Record<Skill, SubskillDraftItem[]>,
  selectedSkills: Skill[],
): string[] {
  const seen = new Set<string>()
  const ids: string[] = []
  selectedSkills.forEach((skill) => {
    ;(draft[skill] ?? []).forEach((item) => {
      if (!item.checked) return
      const id = legacySubskillIdToAssessmentId(item.id) ?? item.id
      if (seen.has(id)) return
      seen.add(id)
      ids.push(id)
    })
  })
  return ids
}

/** Resolve draft/sub-skill ids into their canonical assessment sub-skill data. */
export function resolveDraftSubskill(item: Pick<SubskillDraftItem, 'id'>) {
  return getAssessmentSubskill(item.id)
}

export function createSuggestionDraft(suggestion: CefrSuggestion): SubskillDraftItem {
  return {
    id: suggestion.id,
    label: suggestion.label,
    prompt: suggestion.prompt,
    guidance: 'CEFR band suggestion — swapped in for this session.',
    checked: true,
    rating: null,
    origin: 'cefr',
  }
}

function truncateLabel(value: string, max = 44): string {
  const clean = value.replace(/\s+/g, ' ').trim()
  if (clean.length <= max) return clean
  return `${clean.slice(0, max - 1).trimEnd()}…`
}

/** Build a custom sub-skill item from a teacher's prompt text. */
export function createCustomDraftItem(skill: Skill, input: string): SubskillDraftItem | null {
  const raw = input.replace(/\s+/g, ' ').trim()
  if (!raw) return null
  const question = /^(can|does|do|is|are|has|have|did|will|would|could|should)\b/i.test(raw)
  const prompt = question
    ? /[.?!]$/.test(raw)
      ? raw
      : `${raw}?`
    : `Can the student ${raw.charAt(0).toLowerCase()}${raw.slice(1)}${/[.?!]$/.test(raw) ? '' : '?'}`
  const stripped = prompt.replace(/^Can the student\s+/i, '').replace(/[?.!]+$/, '')
  const label = truncateLabel(stripped.charAt(0).toUpperCase() + stripped.slice(1))
  return {
    id: `custom-${skill.toLowerCase()}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    label,
    prompt,
    guidance: 'Custom prompt added for this session.',
    checked: true,
    rating: null,
    origin: 'custom',
  }
}

/** Build a draft sub-skill from a school preset line (keeps presets editable). */
export function createPresetDraftItem(
  skill: Skill,
  label: string,
  presetId: string,
  index: number,
): SubskillDraftItem | null {
  const raw = label.replace(/\s+/g, ' ').trim()
  if (!raw) return null
  const question = /^(can|does|do|is|are|has|have|did|will|would|could|should)\b/i.test(raw)
  const prompt = question
    ? /[.?!]$/.test(raw)
      ? raw
      : `${raw}?`
    : `Can the student ${raw.charAt(0).toLowerCase()}${raw.slice(1)}${/[.?!]$/.test(raw) ? '' : '?'}`
  const stripped = prompt.replace(/^Can the student\s+/i, '').replace(/[?.!]+$/, '')
  return {
    id: `preset-${presetId}-${skill.toLowerCase()}-${index}`,
    label: truncateLabel(stripped.charAt(0).toUpperCase() + stripped.slice(1)),
    prompt,
    guidance: 'From a school sub-skill preset.',
    checked: true,
    rating: null,
    origin: 'custom',
  }
}

/* ----------------------------- calculations ------------------------------ */

/** Keep only included + rated drafts for the selected skills as stored checks. */
export function collectSubskillChecks(
  draft: Record<Skill, SubskillDraftItem[]>,
  selectedSkills: Skill[],
): SubskillCheck[] {
  return selectedSkills.flatMap((skill) =>
    (draft[skill] ?? [])
      .filter((item) => item.checked && item.rating !== null)
      .map((item) => ({
        id: item.id,
        skill,
        label: item.label,
        prompt: item.prompt,
        rating: item.rating as TrafficLight,
      })),
  )
}

/**
 * Per-skill % = (sum of weights of counted sub-skills / count) * 100, rounded.
 * Returns null when no sub-skill in the skill is checked & rated.
 */
export function calculateSkillPercentage(checks: SubskillCheck[]): number | null {
  const rated = checks.filter((check) => check.rating in TRAFFIC_LIGHT_VALUES)
  if (rated.length === 0) return null
  const sum = rated.reduce((total, check) => total + TRAFFIC_LIGHT_VALUES[check.rating], 0)
  return Math.round((sum / rated.length) * 100)
}

/**
 * Overall session % = average across checked sub-skills in selected skills only.
 * Returns null when no checked & rated sub-skill exists.
 */
export function calculateOverallPercentage(checks: SubskillCheck[]): number | null {
  return calculateSkillPercentage(checks)
}

/** Per-skill percentages for assessed skills only (unassessed skills omitted). */
export function buildSkillPercentages(checks: SubskillCheck[]): Partial<Record<Skill, number>> {
  const result: Partial<Record<Skill, number>> = {}
  SKILLS.forEach((skill) => {
    const percentage = calculateSkillPercentage(checks.filter((check) => check.skill === skill))
    if (percentage !== null) result[skill] = percentage
  })
  return result
}

export interface LightCounts {
  red: number
  yellow: number
  green: number
  total: number
}

export function countTrafficLights(checks: SubskillCheck[]): LightCounts {
  const counts: LightCounts = { red: 0, yellow: 0, green: 0, total: 0 }
  checks.forEach((check) => {
    if (check.rating === 'red' || check.rating === 'yellow' || check.rating === 'green') {
      counts[check.rating] += 1
      counts.total += 1
    }
  })
  return counts
}

/** Red first (needs re-teaching), then yellow (developing). */
export function checksNeedingImprovement(checks: SubskillCheck[]): SubskillCheck[] {
  const order = { red: 0, yellow: 1, green: 2 } as const
  return checks
    .filter((check) => check.rating === 'red' || check.rating === 'yellow')
    .sort((a, b) => order[a.rating] - order[b.rating])
}

/** Counts for items included/rated in a draft skill checklist. */
export function draftSkillSummary(items: SubskillDraftItem[]): {
  checkedCount: number
  ratedCount: number
  counts: LightCounts
} {
  const counted = items.filter((item) => item.checked && item.rating !== null)
  const counts: LightCounts = { red: 0, yellow: 0, green: 0, total: counted.length }
  counted.forEach((item) => {
    if (item.rating) counts[item.rating] += 1
  })
  return {
    checkedCount: items.filter((item) => item.checked).length,
    ratedCount: counted.length,
    counts,
  }
}
