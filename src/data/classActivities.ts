import type { CEFRLevel, Skill } from '../types'

export type CefrBand = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2'

export interface SuggestedClassActivity {
  id: string
  title: string
  focus: string
  notes: string
  skill: Skill
  band: CefrBand
}

export function cefrBandForLevel(level: CEFRLevel): CefrBand {
  if (level === 'Pre-A1' || level === 'A1.1' || level === 'A1.2') return 'A1'
  if (level === 'A2.1' || level === 'A2.2') return 'A2'
  if (level === 'B1.1' || level === 'B1.2') return 'B1'
  if (level === 'B2.1' || level === 'B2.2') return 'B2'
  if (level === 'C1.1' || level === 'C1.2') return 'C1'
  return 'C2'
}

export const SUGGESTED_ACTIVITIES: readonly SuggestedClassActivity[] = [
  {
    id: 'act-a1-speaking-mingle',
    title: 'Find Someone Who mingle',
    focus: 'Ask and answer simple personal questions',
    notes: 'Give each learner 5 prompts. Model one exchange first, then drill question intonation.',
    skill: 'Speaking',
    band: 'A1',
  },
  {
    id: 'act-a1-vocab-picture',
    title: 'Picture vocabulary sort',
    focus: 'Match everyday words to pictures',
    notes: 'Sort into categories, then say each word with the correct final sound.',
    skill: 'Vocabulary',
    band: 'A1',
  },
  {
    id: 'act-a1-listening-bingo',
    title: 'Sound bingo',
    focus: 'Hear and mark target words',
    notes: 'Read words slowly, then at natural speed. Ask learners to repeat the winning words.',
    skill: 'Listening',
    band: 'A1',
  },
  {
    id: 'act-a1-grammar-line',
    title: 'Human sentence line',
    focus: 'Build a present-simple sentence in order',
    notes: 'Learners hold word cards and arrange themselves, then read the sentence aloud.',
    skill: 'Grammar',
    band: 'A1',
  },
  {
    id: 'act-a2-speaking-roleplay',
    title: 'Everyday role-play',
    focus: 'Order food / ask for directions',
    notes: 'Provide a short prompt card and two useful phrases. Swap roles once.',
    skill: 'Speaking',
    band: 'A2',
  },
  {
    id: 'act-a2-reading-scan',
    title: 'Timed scanning race',
    focus: 'Find names, dates and prices quickly',
    notes: 'Set 60 seconds for 5 questions. Check answers by pointing to the line.',
    skill: 'Reading',
    band: 'A2',
  },
  {
    id: 'act-a2-writing-postcard',
    title: 'Six-line postcard',
    focus: 'Write a short personal message',
    notes: 'Give a checklist: greeting, two activities, one feeling, closing.',
    skill: 'Writing',
    band: 'A2',
  },
  {
    id: 'act-a2-vocab-collocation',
    title: 'Collocation dominoes',
    focus: 'Pair verbs with nouns',
    notes: 'Learners match make/do/take cards, then say a full sentence for three pairs.',
    skill: 'Vocabulary',
    band: 'A2',
  },
  {
    id: 'act-b1-speaking-opinion',
    title: 'Opinion continuum',
    focus: 'Agree / disagree with reasons',
    notes: 'Read a statement, learners stand on a line, then justify their position.',
    skill: 'Speaking',
    band: 'B1',
  },
  {
    id: 'act-b1-listening-gist',
    title: 'Gist-then-detail listening',
    focus: 'Catch main idea before details',
    notes: 'Play once for gist, check in pairs, then play again for specific information.',
    skill: 'Listening',
    band: 'B1',
  },
  {
    id: 'act-b1-grammar-timeline',
    title: 'Timeline story rebuild',
    focus: 'Past simple vs past continuous',
    notes: 'Cut up a short story, order it, then retell using when/while.',
    skill: 'Grammar',
    band: 'B1',
  },
  {
    id: 'act-b1-writing-paragraph',
    title: 'Topic-sentence paragraph',
    focus: 'Clear topic sentence + two supports',
    notes: 'Model one paragraph, then learners write and underline the topic sentence.',
    skill: 'Writing',
    band: 'B1',
  },
  {
    id: 'act-b2-speaking-debate',
    title: 'Two-minute mini debate',
    focus: 'Develop an argument with examples',
    notes: 'Give each side one minute prep and require one concession phrase.',
    skill: 'Speaking',
    band: 'B2',
  },
  {
    id: 'act-b2-reading-inference',
    title: 'Inference detective',
    focus: 'Read between the lines',
    notes: 'Ask "How do you know?" after each answer; learners highlight evidence.',
    skill: 'Reading',
    band: 'B2',
  },
  {
    id: 'act-b2-vocab-paraphrase',
    title: 'Paraphrase relay',
    focus: 'Say the same idea in different words',
    notes: 'Learners rewrite headlines without key words, then compare register.',
    skill: 'Vocabulary',
    band: 'B2',
  },
  {
    id: 'act-b2-grammar-transform',
    title: 'Sentence transformation drill',
    focus: 'Active / passive and conditionals',
    notes: 'Give 6 transformations; ask learners to explain what changed.',
    skill: 'Grammar',
    band: 'B2',
  },
  {
    id: 'act-c1-speaking-seminar',
    title: 'Seminar discussion circle',
    focus: 'Build, challenge and synthesise ideas',
    notes: 'Each learner must respond to the previous speaker before adding a point.',
    skill: 'Speaking',
    band: 'C1',
  },
  {
    id: 'act-c1-writing-essay',
    title: 'PEEL paragraph upgrade',
    focus: 'Formal argument and cohesion',
    notes: 'Upgrade a basic paragraph with precise linkers and academic vocabulary.',
    skill: 'Writing',
    band: 'C1',
  },
  {
    id: 'act-c1-listening-note',
    title: 'Cornell note-taking',
    focus: 'Capture structure and stance',
    notes: 'Play a talk once; learners note main claims, then compare notes in pairs.',
    skill: 'Listening',
    band: 'C1',
  },
  {
    id: 'act-c1-vocab-register',
    title: 'Register rewrite',
    focus: 'Formal vs informal word choice',
    notes: 'Convert an informal email into a formal one, keeping the same message.',
    skill: 'Vocabulary',
    band: 'C1',
  },
  {
    id: 'act-c2-speaking-interview',
    title: 'Pressure interview',
    focus: 'Spontaneous nuanced response',
    notes: 'Ask follow-up questions for 3 minutes; track hedging and idiomatic range.',
    skill: 'Speaking',
    band: 'C2',
  },
  {
    id: 'act-c2-reading-bias',
    title: 'Bias and stance analysis',
    focus: 'Identify framing and rhetorical intent',
    notes: 'Compare two articles on one issue; annotate loaded language and omission.',
    skill: 'Reading',
    band: 'C2',
  },
  {
    id: 'act-c2-grammar-inversion',
    title: 'Rhetorical grammar workshop',
    focus: 'Inversion, clefting and ellipsis',
    notes: 'Rewrite six plain sentences with advanced emphasis structures.',
    skill: 'Grammar',
    band: 'C2',
  },
  {
    id: 'act-c2-writing-synthesis',
    title: 'Source synthesis task',
    focus: 'Integrate multiple sources concisely',
    notes: 'Synthesise three short extracts in 150 words with accurate attribution.',
    skill: 'Writing',
    band: 'C2',
  },
]

/** Activities matching a CEFR level band and (optionally) a skill. */
export function suggestedActivities(
  level: CEFRLevel,
  skill?: Skill,
): SuggestedClassActivity[] {
  const band = cefrBandForLevel(level)
  return SUGGESTED_ACTIVITIES.filter(
    (activity) => activity.band === band && (!skill || activity.skill === skill),
  )
}
