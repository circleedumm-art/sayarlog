import {
  SKILLS,
  TRAFFIC_LIGHTS,
  type CEFRLevel,
  type CEFRSubLevel,
  type Skill,
  type SubskillCheck,
  type TrafficLight,
} from '../types'

/* ----------------------------- CEFR guidance ----------------------------- */

export const SUB_LEVEL_BANDS = ['Pre-A1/A1', 'A2/B1', 'B2/C2'] as const
export type SubskillBand = (typeof SUB_LEVEL_BANDS)[number]

/** Map a CEFR level / sub-level onto one of the three checklist bands. */
export function bandForLevel(
  level?: CEFRLevel | CEFRSubLevel | string | null,
  subLevel?: CEFRSubLevel | string | null,
): SubskillBand {
  const code = (subLevel || level || 'A1').trim()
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

export const FLAG_ERROR_TAGS: readonly string[] = [
  "Missing 'be' verb",
  'Article omission',
  'Tense shift',
  'Direct Burmese word order',
  'Final consonant drop',
  'S-V agreement',
  'K/P/T/Th aspiration',
]

/* ----------------------------- checklist data ---------------------------- */

export interface SubskillTemplate {
  id: string
  label: string
  /** Short "Can the student…?" prompt */
  prompt: string
  /** CEFR-band guidance shown beside the prompt */
  guidance: Record<SubskillBand, string>
}

/**
 * Default sub-skill checklists for each of the six core skills, with prompts
 * and CEFR-band guidance (Pre-A1/A1, A2/B1, B2/C2).
 */
export const SUBSKILL_CHECKLISTS: Record<Skill, SubskillTemplate[]> = {
  Speaking: [
    {
      id: 'speaking-lexical',
      label: 'Lexical Knowledge',
      prompt: 'Can the student choose words that fit the topic and situation?',
      guidance: {
        'Pre-A1/A1': 'Uses everyday words for self, family, food and routines with picture or L1 support.',
        'A2/B1': 'Finds topic words for familiar exchanges and explains an idea when the exact word is missing.',
        'B2/C2': 'Uses precise, varied vocabulary and paraphrases naturally when a word does not come.',
      },
    },
    {
      id: 'speaking-pronunciation',
      label: 'Pronunciation',
      prompt: 'Can the student speak clearly enough to be understood, including K/P/T/Th and final sounds?',
      guidance: {
        'Pre-A1/A1': 'Produces understandable single words; watch K/P/T/Th aspiration and final consonants.',
        'A2/B1': 'Clear in familiar phrases; final consonants and Th sounds are mostly controlled.',
        'B2/C2': 'Natural stress and intonation; only occasional L1 sound influence.',
      },
    },
    {
      id: 'speaking-fluency',
      label: 'Fluency',
      prompt: 'Can the student keep going at a steady pace with limited prompting?',
      guidance: {
        'Pre-A1/A1': 'Answers in words or short chunks; needs modelling and wait time.',
        'A2/B1': 'Keeps short turns going with a few pauses and some self-repair.',
        'B2/C2': 'Speaks at length with smooth pacing, natural pauses and quick self-repair.',
      },
    },
    {
      id: 'speaking-coherence',
      label: 'Coherence',
      prompt: 'Can the student link ideas and take turns so the listener can follow?',
      guidance: {
        'Pre-A1/A1': 'Labels ideas and responds to simple questions; turn-taking is emerging.',
        'A2/B1': 'Uses basic linkers (and, but, because, so) and mostly respects turn-taking.',
        'B2/C2': 'Organises longer turns with clear signposting and responds naturally to the listener.',
      },
    },
    {
      id: 'speaking-collocations',
      label: 'Collocations',
      prompt: 'Can the student use natural word partnerships (e.g. make a decision, heavy rain)?',
      guidance: {
        'Pre-A1/A1': "Repeats high-frequency chunks such as 'get up', 'go home' and 'very good'.",
        'A2/B1': 'Uses common verb + noun and adjective + noun pairs correctly on familiar topics.',
        'B2/C2': 'Uses a wide range of natural collocations without translating from Burmese.',
      },
    },
    {
      id: 'speaking-phrasal-verbs',
      label: 'Phrasal Verbs',
      prompt: 'Can the student understand and use everyday phrasal verbs in context?',
      guidance: {
        'Pre-A1/A1': "Recognises a few classroom phrasal verbs such as 'sit down', 'stand up' and 'come in'.",
        'A2/B1': 'Uses common phrasal verbs (turn on, look for, get on) in routine exchanges.',
        'B2/C2': 'Uses a range of idiomatic phrasal verbs accurately and chooses the right register.',
      },
    },
    {
      id: 'speaking-pattern-recall',
      label: 'Burmese-to-English Pattern Recall',
      prompt: 'Can the student recall English sentence patterns without translating word-for-word from Burmese?',
      guidance: {
        'Pre-A1/A1': 'Recalls memorised question and answer frames (name, age, likes) without word-for-word translation.',
        'A2/B1': 'Builds English sentences with stable word order; occasional direct Burmese word order.',
        'B2/C2': 'Automatically uses English patterns, including questions and negatives, with little L1 interference.',
      },
    },
    {
      id: 'speaking-connected-speech',
      label: 'Connected Speech & Linking',
      prompt: 'Can the student link words smoothly (e.g. an‿apple, want to → wanna) with natural rhythm?',
      guidance: {
        'Pre-A1/A1': 'Speaks word by word; joins two-word chunks such as “thank you” with a model.',
        'A2/B1': 'Links common phrases naturally; some choppy word-by-word delivery remains.',
        'B2/C2': 'Uses linking, weak forms and contractions smoothly for natural-sounding speech.',
      },
    },
    {
      id: 'speaking-discourse-markers',
      label: 'Discourse Markers',
      prompt: 'Can the student signpost ideas with markers such as well, actually, first, however and on the other hand?',
      guidance: {
        'Pre-A1/A1': 'Uses and, then and but to join very short ideas.',
        'A2/B1': 'Uses basic markers (first, then, because, so) to organise a short turn.',
        'B2/C2': 'Uses a range of markers naturally to sequence, contrast and soften ideas.',
      },
    },
    {
      id: 'speaking-functional-dialogue',
      label: 'Functional / Situational Dialogue',
      prompt: 'Can the student handle everyday situations (ordering, directions, phone calls, apologies) with suitable phrases?',
      guidance: {
        'Pre-A1/A1': 'Uses single words or memorised phrases in a guided role-play.',
        'A2/B1': 'Completes familiar transactions with polite standard phrases and one or two prompts.',
        'B2/C2': 'Adapts register and phrasing flexibly across formal and informal situations.',
      },
    },
    {
      id: 'speaking-turn-taking',
      label: 'Turn-taking & Repair',
      prompt: 'Can the student take turns, ask for clarification and repair breakdowns politely?',
      guidance: {
        'Pre-A1/A1': 'Answers when named and repeats key words to confirm understanding.',
        'A2/B1': 'Asks “Can you repeat that?” and keeps a short exchange going.',
        'B2/C2': 'Takes turns naturally, checks understanding and rephrases without losing flow.',
      },
    },
  ],
  Grammar: [
    {
      id: 'grammar-target-form',
      label: 'Target Form Accuracy',
      prompt: "Can the student produce the lesson's target structure accurately?",
      guidance: {
        'Pre-A1/A1': 'Copies and completes the target form in short sentences with a model.',
        'A2/B1': 'Uses the target form correctly in controlled tasks; slips under pressure.',
        'B2/C2': 'Controls the target form accurately in both controlled and spontaneous use.',
      },
    },
    {
      id: 'grammar-word-order',
      label: 'Sentence Structure & Word Order',
      prompt: 'Can the student build well-ordered English sentences (S-V-O, questions, negatives)?',
      guidance: {
        'Pre-A1/A1': 'Orders basic statements with prompts; questions often need a model.',
        'A2/B1': 'Builds statements and questions in the right order; occasional direct Burmese order.',
        'B2/C2': 'Controls complex word order, including questions, negatives and adverbs.',
      },
    },
    {
      id: 'grammar-tense-aspect',
      label: 'Tense & Aspect Consistency',
      prompt: 'Can the student keep tense and aspect consistent across a longer turn or text?',
      guidance: {
        'Pre-A1/A1': "Uses present forms for routines and 'be' for descriptions with support.",
        'A2/B1': 'Keeps past and present consistent in short texts; watch tense shifts mid-sentence.',
        'B2/C2': 'Chooses tense and aspect purposefully, including perfect and continuous forms.',
      },
    },
    {
      id: 'grammar-sva',
      label: 'Subject-Verb Agreement',
      prompt: 'Can the student match the subject and verb (including third-person -s)?',
      guidance: {
        'Pre-A1/A1': "Matches 'I am / you are / he is' in familiar patterns; third-person -s is emerging.",
        'A2/B1': 'Uses third-person -s and plural agreement in simple sentences with occasional slips.',
        'B2/C2': 'Maintains agreement in complex subjects and longer stretches of speech or writing.',
      },
    },
    {
      id: 'grammar-clauses',
      label: 'Relative/Complex Clauses',
      prompt: 'Can the student combine ideas with relative or complex clauses when the task calls for it?',
      guidance: {
        'Pre-A1/A1': "Joins ideas with 'and' or 'but'; complex clauses are not yet expected.",
        'A2/B1': "Uses 'because', 'when', 'who' and 'which' to combine ideas, sometimes needing prompting.",
        'B2/C2': 'Uses relative, conditional and subordinate clauses accurately to add detail.',
      },
    },
    {
      id: 'grammar-l1-transfer',
      label: 'L1 Transfer Control',
      prompt: "Can the student avoid direct Burmese patterns such as omitted 'be' verbs or dropped articles?",
      guidance: {
        'Pre-A1/A1': 'Uses memorised English frames; direct Burmese word order is common.',
        'A2/B1': "Shows awareness of 'be' verbs and articles; L1 patterns appear under time pressure.",
        'B2/C2': 'Self-corrects L1 transfer patterns and controls articles, verb forms and word order.',
      },
    },
    {
      id: 'grammar-articles',
      label: 'Articles & Determiners',
      prompt: 'Can the student use a / an / the and quantifiers accurately? (L1 check: Burmese has no articles.)',
      guidance: {
        'Pre-A1/A1': 'Uses a / an with familiar singular nouns in memorised phrases.',
        'A2/B1': 'Uses a / an / the and some / any in familiar contexts; omissions still appear.',
        'B2/C2': 'Chooses articles and quantifiers accurately, including generic and specific reference.',
      },
    },
    {
      id: 'grammar-questions-negatives',
      label: 'Questions & Negatives',
      prompt: 'Can the student form yes/no and wh- questions and negatives with the right auxiliary order?',
      guidance: {
        'Pre-A1/A1': 'Forms simple questions with a model (Is this…? Do you like…?).',
        'A2/B1': 'Forms questions and negatives with do / does / did; occasional double tense markers.',
        'B2/C2': 'Controls question formation, tag questions and negatives across tenses.',
      },
    },
    {
      id: 'grammar-prepositions',
      label: 'Prepositions & Collocations',
      prompt: 'Can the student use dependent prepositions and common grammatical collocations (depend on, good at, in the morning)?',
      guidance: {
        'Pre-A1/A1': 'Uses high-frequency prepositions (in, on, at) in set phrases.',
        'A2/B1': 'Uses time and place prepositions well; verb + preposition pairs need prompting.',
        'B2/C2': 'Uses dependent prepositions and grammatical collocations accurately and naturally.',
      },
    },
    {
      id: 'grammar-functional-dialogue',
      label: 'Grammar in Functional Dialogues',
      prompt: 'Can the student use the target grammar in a short real-life dialogue (requesting, offering, inviting, apologising)?',
      guidance: {
        'Pre-A1/A1': 'Uses memorised functional phrases in a guided dialogue.',
        'A2/B1': 'Uses the target form in familiar polite exchanges with occasional slips.',
        'B2/C2': 'Chooses the right form and register for requests, suggestions and softeners.',
      },
    },
  ],
  Vocabulary: [
    {
      id: 'vocab-range-register',
      label: 'Range & Register',
      prompt: 'Can the student use a range of words suited to the topic and listener?',
      guidance: {
        'Pre-A1/A1': 'Names familiar objects, people and actions with picture or L1 cues.',
        'A2/B1': 'Uses topic vocabulary for everyday situations and chooses informal or formal words with prompting.',
        'B2/C2': 'Uses precise, varied vocabulary and adjusts register for the audience.',
      },
    },
    {
      id: 'vocab-context',
      label: 'Contextual Accuracy',
      prompt: 'Can the student choose the word that fits the sentence and situation?',
      guidance: {
        'Pre-A1/A1': 'Matches a known word to a picture or simple sentence.',
        'A2/B1': 'Chooses a suitable word in familiar contexts; occasional first-language guesses.',
        'B2/C2': 'Selects accurate words for subtle differences in meaning and context.',
      },
    },
    {
      id: 'vocab-collocation',
      label: 'Collocation Pairing',
      prompt: 'Can the student pair words naturally (e.g. make/do, heavy rain, take a bus)?',
      guidance: {
        'Pre-A1/A1': "Repeats common pairs such as 'good morning', 'go home' and 'very big'.",
        'A2/B1': 'Pairs common verbs and nouns correctly (make a cake, do homework, catch a bus).',
        'B2/C2': 'Uses a wide range of natural collocations, including less common academic pairs.',
      },
    },
    {
      id: 'vocab-retention',
      label: 'Active Retention from Prior Class',
      prompt: 'Can the student recall words and phrases taught in earlier classes without cues?',
      guidance: {
        'Pre-A1/A1': 'Recognises previously taught words when given the first sound or a picture.',
        'A2/B1': 'Recalls many words from recent lessons; some need a prompt or context clue.',
        'B2/C2': 'Retrieves prior vocabulary independently and reuses it in new contexts.',
      },
    },
    {
      id: 'vocab-phrasal-verbs',
      label: 'Phrasal Verbs in Context',
      prompt: 'Can the student understand and use everyday phrasal verbs (pick up, look after, give up) in sentences?',
      guidance: {
        'Pre-A1/A1': 'Recognises classroom phrasal verbs (sit down, stand up, come in).',
        'A2/B1': 'Uses common phrasal verbs (get up, turn on, look for) in everyday sentences.',
        'B2/C2': 'Uses a range of separable and non-separable phrasal verbs with correct word order.',
      },
    },
    {
      id: 'vocab-discourse-markers',
      label: 'Discourse Markers & Linking Phrases',
      prompt: 'Can the student use linking words and phrases (however, therefore, in addition, by the way) to connect ideas?',
      guidance: {
        'Pre-A1/A1': 'Uses and, but and because to link two ideas.',
        'A2/B1': 'Uses first, then, so and also to sequence and connect ideas.',
        'B2/C2': 'Uses however, therefore, although and in addition accurately in speech and writing.',
      },
    },
    {
      id: 'vocab-thought-pattern',
      label: 'Burmese-to-English Thought-Pattern Recall',
      prompt: 'Can the student retrieve English chunks directly without translating idioms or collocations word-for-word from Burmese?',
      guidance: {
        'Pre-A1/A1': 'Recalls high-frequency English chunks (how are you, thank you, I like…) as whole units.',
        'A2/B1': 'Produces collocations in English order; occasional direct translation from Burmese.',
        'B2/C2': 'Thinks in English phrasing, using natural collocations and avoiding literal translation.',
      },
    },
    {
      id: 'vocab-functional-chunks',
      label: 'Functional Chunks for Situations',
      prompt: 'Can the student retrieve set phrases for everyday situations (asking for help, apologising, ordering, small talk)?',
      guidance: {
        'Pre-A1/A1': 'Repeats key situational phrases such as “Excuse me” and “How much?”.',
        'A2/B1': 'Uses polite formulas for requests, apologies and replies in familiar settings.',
        'B2/C2': 'Selects natural, situation-appropriate phrases and softens them as needed.',
      },
    },
    {
      id: 'vocab-word-formation',
      label: 'Word Families & Word Formation',
      prompt: 'Can the student use prefixes, suffixes and word families (decide / decision / decisive)?',
      guidance: {
        'Pre-A1/A1': 'Recognises base words and a few common suffixes (-er, -ing).',
        'A2/B1': 'Forms common nouns, verbs and adjectives from familiar word families.',
        'B2/C2': 'Uses prefixes and suffixes accurately to build precise word forms.',
      },
    },
  ],
  Reading: [
    {
      id: 'reading-main-idea',
      label: 'Main Idea & Detail',
      prompt: 'Can the student find the main idea and key details in a short text?',
      guidance: {
        'Pre-A1/A1': 'Finds familiar words and one key fact in a very short, picture-supported text.',
        'A2/B1': 'Identifies the main idea and several supporting details in short everyday texts.',
        'B2/C2': 'Distinguishes main claims from supporting detail in longer, denser texts.',
      },
    },
    {
      id: 'reading-inference',
      label: 'Inference',
      prompt: 'Can the student work out meaning that is suggested but not stated?',
      guidance: {
        'Pre-A1/A1': 'Uses pictures and known words to guess what happens next.',
        'A2/B1': 'Makes simple inferences from familiar texts with some prompting.',
        'B2/C2': 'Draws well-supported inferences from tone, word choice and implied meaning.',
      },
    },
    {
      id: 'reading-lexical-guess',
      label: 'Lexical Guessing in Context',
      prompt: 'Can the student guess an unknown word from the surrounding text?',
      guidance: {
        'Pre-A1/A1': 'Uses a picture or a known word nearby to guess meaning.',
        'A2/B1': 'Uses sentence context and word families to work out new words.',
        'B2/C2': 'Uses syntax, contrast and broader context to infer unfamiliar vocabulary.',
      },
    },
    {
      id: 'reading-prosody',
      label: 'Prosody/Reading Aloud',
      prompt: 'Can the student read aloud with phrasing, stress and clear pronunciation?',
      guidance: {
        'Pre-A1/A1': 'Reads familiar words aloud; phrasing is choppy and needs a model.',
        'A2/B1': 'Reads short texts with reasonable phrasing, stress and attention to final sounds.',
        'B2/C2': 'Reads aloud smoothly with natural intonation, linking and expression.',
      },
    },
    {
      id: 'reading-discourse-markers',
      label: 'Discourse Markers & Cohesion',
      prompt: 'Can the student follow linking words, pronouns and reference words (it, they, this, however) to track meaning?',
      guidance: {
        'Pre-A1/A1': 'Follows pictures and repeated key words to track a short text.',
        'A2/B1': 'Uses and, but, because and pronouns to follow ideas across sentences.',
        'B2/C2': 'Tracks references and contrast markers across paragraphs with ease.',
      },
    },
    {
      id: 'reading-scanning',
      label: 'Scanning for Specific Detail',
      prompt: 'Can the student locate names, dates, numbers and key facts quickly without reading every word?',
      guidance: {
        'Pre-A1/A1': 'Finds a familiar word or number in a short labelled text.',
        'A2/B1': 'Scans a short notice or timetable for one or two specific facts.',
        'B2/C2': 'Scans dense texts quickly and accurately for specific data or quotations.',
      },
    },
    {
      id: 'reading-l1-transfer',
      label: 'English Word Order & Articles in Text',
      prompt: 'Can the student read English sentence patterns (articles, verb tense, word order) without translating word-for-word from Burmese?',
      guidance: {
        'Pre-A1/A1': 'Reads short sentences with a model, matching them to pictures or first-language cues.',
        'A2/B1': 'Understands sentence chunks directly; occasionally translates word-for-word.',
        'B2/C2': 'Processes long sentences directly in English, using articles and word order as clues.',
      },
    },
    {
      id: 'reading-critical',
      label: 'Evaluating & Responding',
      prompt: 'Can the student give an opinion or reaction supported by evidence from the text?',
      guidance: {
        'Pre-A1/A1': 'Shows like / dislike with a word or picture.',
        'A2/B1': 'Gives a simple opinion and points to a word or sentence that supports it.',
        'B2/C2': 'Evaluates the writer’s purpose and supports a reasoned response with evidence.',
      },
    },
  ],
  Listening: [
    {
      id: 'listening-literal',
      label: 'Literal Comprehension',
      prompt: 'Can the student catch explicit facts (who, what, when, where) in a short audio?',
      guidance: {
        'Pre-A1/A1': 'Catches key words and numbers when speech is slow and repeated.',
        'A2/B1': 'Gets the main facts in short, clear recordings; needs a replay for detail.',
        'B2/C2': 'Catches specific facts accurately in longer, natural-speed speech.',
      },
    },
    {
      id: 'listening-intent',
      label: 'Speaker Intent/Tone',
      prompt: 'Can the student tell what the speaker wants or how they feel?',
      guidance: {
        'Pre-A1/A1': 'Uses tone of voice to tell if someone is happy, upset or asking a question.',
        'A2/B1': 'Recognises common purposes (inviting, apologising, requesting) in familiar exchanges.',
        'B2/C2': 'Infers attitude, stance and implied intent from tone and word choice.',
      },
    },
    {
      id: 'listening-connected-speech',
      label: 'Connected Speech Decoding',
      prompt: 'Can the student understand linked and reduced sounds in natural speech?',
      guidance: {
        'Pre-A1/A1': 'Needs clear, slow speech with pauses between words.',
        'A2/B1': 'Understands simple linking; some fast or reduced forms cause difficulty.',
        'B2/C2': 'Follows natural linking, elision and weak forms without extra support.',
      },
    },
    {
      id: 'listening-response',
      label: 'Note/Response Accuracy',
      prompt: 'Can the student note key information or respond accurately to what they heard?',
      guidance: {
        'Pre-A1/A1': 'Points to or repeats the right word after hearing it twice.',
        'A2/B1': 'Takes simple notes and gives a relevant reply, with occasional missing detail.',
        'B2/C2': 'Takes accurate notes and responds with precise, relevant detail.',
      },
    },
    {
      id: 'listening-discourse-markers',
      label: 'Discourse Markers & Signposting',
      prompt: 'Can the student follow signposts such as first, however, in conclusion and by the way to follow the structure?',
      guidance: {
        'Pre-A1/A1': 'Follows simple sequence words (first, then, next) with slow speech.',
        'A2/B1': 'Uses because, but and so to follow a short explanation.',
        'B2/C2': 'Tracks contrast, cause and examples through markers in longer speech.',
      },
    },
    {
      id: 'listening-sound-contrasts',
      label: 'K/P/T/Th Aspiration & Final Consonants',
      prompt: 'Can the student hear the difference between K/P/T/Th sounds and final consonants (e.g. cap/cab, thin/tin)?',
      guidance: {
        'Pre-A1/A1': 'Identifies familiar words when spoken slowly and clearly.',
        'A2/B1': 'Hears final consonants in short phrases; some pairs still confuse.',
        'B2/C2': 'Distinguishes aspiration, final sounds and weak forms at natural speed.',
      },
    },
    {
      id: 'listening-functional-dialogue',
      label: 'Functional / Situational Dialogues',
      prompt: 'Can the student follow everyday dialogues (directions, shops, appointments, phone calls) and respond appropriately?',
      guidance: {
        'Pre-A1/A1': 'Catches key words in a short role-play with visual support.',
        'A2/B1': 'Follows a short transaction and picks a suitable reply from prompts.',
        'B2/C2': 'Understands implied requests and responds appropriately to the situation.',
      },
    },
    {
      id: 'listening-gist',
      label: 'Gist & Main Idea',
      prompt: 'Can the student get the main idea of a short recording without understanding every word?',
      guidance: {
        'Pre-A1/A1': 'Names the topic from pictures and key words.',
        'A2/B1': 'Identifies what a short conversation or announcement is mainly about.',
        'B2/C2': 'Summarises the speaker’s main point and purpose quickly.',
      },
    },
  ],
  Writing: [
    {
      id: 'writing-task',
      label: 'Task Completion',
      prompt: 'Can the student fully answer the task with the right length and content?',
      guidance: {
        'Pre-A1/A1': 'Completes short sentences or forms with a model; some ideas may be missing.',
        'A2/B1': 'Covers the main points in a short message or paragraph; details may be thin.',
        'B2/C2': 'Fully addresses the task with well-developed, relevant content.',
      },
    },
    {
      id: 'writing-organisation',
      label: 'Organization & Cohesion',
      prompt: 'Can the student organise ideas into clear paragraphs with linking words?',
      guidance: {
        'Pre-A1/A1': 'Writes ideas in a simple list or short sentences with a model.',
        'A2/B1': 'Groups ideas into a short paragraph and uses basic linkers (and, but, because).',
        'B2/C2': 'Uses clear paragraphing and varied cohesive devices to guide the reader.',
      },
    },
    {
      id: 'writing-mechanics',
      label: 'Mechanics & Spelling',
      prompt: 'Can the student control spelling, punctuation and capital letters?',
      guidance: {
        'Pre-A1/A1': 'Spells familiar words with support; capitals and full stops are emerging.',
        'A2/B1': 'Mostly accurate capitals and full stops; spelling errors do not block meaning.',
        'B2/C2': 'Spelling, punctuation and capitalisation are accurate; few slips.',
      },
    },
    {
      id: 'writing-target-structures',
      label: 'Accuracy of Target Structures',
      prompt: "Can the student use the lesson's grammar and vocabulary accurately in writing?",
      guidance: {
        'Pre-A1/A1': 'Copies target phrases accurately and uses them in one or two sentences.',
        'A2/B1': 'Uses target structures correctly in familiar sentences; errors appear in new contexts.',
        'B2/C2': 'Uses target structures accurately and flexibly across the text.',
      },
    },
    {
      id: 'writing-articles',
      label: 'Articles & Determiners',
      prompt: 'Can the student use a / an / the and quantifiers accurately in writing? (L1 check: Burmese has no articles.)',
      guidance: {
        'Pre-A1/A1': 'Uses a / an with familiar nouns in copied sentence frames.',
        'A2/B1': 'Uses articles in common phrases; occasional omissions or overuse.',
        'B2/C2': 'Controls articles and quantifiers accurately across the whole text.',
      },
    },
    {
      id: 'writing-tense-consistency',
      label: 'Tense Consistency',
      prompt: 'Can the student keep verb tenses consistent (past, present, future) across sentences and paragraphs?',
      guidance: {
        'Pre-A1/A1': 'Uses present forms for simple descriptions with support.',
        'A2/B1': 'Mostly keeps past or present consistent in a short text; watch mid-text tense shifts.',
        'B2/C2': 'Maintains consistent tense and uses shifts deliberately for meaning.',
      },
    },
    {
      id: 'writing-word-order',
      label: 'Word Order & L1 Transfer Control',
      prompt: 'Can the student write English sentence patterns without direct Burmese word order (adjective + noun, S-V-O, questions)?',
      guidance: {
        'Pre-A1/A1': 'Uses memorised English sentence frames with a word bank.',
        'A2/B1': 'Writes basic S-V-O sentences correctly; direct Burmese order appears in longer sentences.',
        'B2/C2': 'Controls English word order, including adverbs, questions and complex sentences.',
      },
    },
    {
      id: 'writing-discourse-markers',
      label: 'Discourse Markers & Linking',
      prompt: 'Can the student use discourse markers (however, therefore, first, in addition) to connect sentences and paragraphs?',
      guidance: {
        'Pre-A1/A1': 'Joins ideas with and and then in simple sentences.',
        'A2/B1': 'Uses because, so, but and first to link short ideas.',
        'B2/C2': 'Uses contrast, cause and addition markers accurately to guide the reader.',
      },
    },
    {
      id: 'writing-functional',
      label: 'Functional Writing for Real Situations',
      prompt: 'Can the student write a short message, email, form or note that fits the situation and reader?',
      guidance: {
        'Pre-A1/A1': 'Fills in a short form or copies a message with a model.',
        'A2/B1': 'Writes a short message with greeting, purpose and closing.',
        'B2/C2': 'Adjusts tone, layout and level of detail for the intended reader.',
      },
    },
  ],
}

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
      'Drill K/P/T/Th aspiration, final consonants and word linking in context.',
      'Practise a situational role-play (ordering, directions, phone call) with polite repair phrases.',
    ],
    l1Checks: [
      'Word order: adjectives before nouns; no Burmese final particles or topic-comment order.',
      '“Be” verb: remind learners that English needs am / is / are (He is a teacher).',
      'Articles: a / an / the are required where Burmese has none.',
      'Final consonants & K/P/T/Th aspiration: check -s, -t, -k endings and aspirated sounds.',
      'Tense consistency: keep past/present markers consistent across a retell.',
    ],
    quickNotes: [
      'Final consonants drill',
      'K/P/T/Th aspiration',
      'Link words smoothly',
      'Use discourse markers',
      'Retell in English order',
      'Role-play the dialogue',
    ],
  },
  Grammar: {
    skill: 'Grammar',
    objectives: [
      'Notice the English “be” verb where Burmese omits it and use it in descriptions.',
      'Use articles a / an / the and quantifiers accurately with countable and uncountable nouns.',
      'Keep tense and aspect consistent across a short past or present retell.',
      'Form questions and negatives with correct auxiliary and word order.',
      'Use the target grammar inside a short functional dialogue or real-life request.',
    ],
    l1Checks: [
      '“Be” verb omission: “She teacher” → “She is a teacher”.',
      'Articles & determiners: check a / an / the, some / any, plural -s.',
      'Word order: questions need auxiliary before subject; adjectives before nouns.',
      'Tense consistency: look for tense shifts when time markers appear.',
      'Subject–verb agreement: third-person -s in present simple.',
    ],
    quickNotes: [
      'Model the “be” verb',
      'Articles a / an / the',
      'Keep tense consistent',
      'Question word order',
      'L1 transfer check',
      'Target form in dialogue',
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
    ],
    l1Checks: [
      'Burmese-to-English thought-pattern recall: use whole English chunks, not word-for-word translation.',
      'Collocations: make / do / take / get partnerships and dependent prepositions.',
      'Articles with abstract nouns (the environment, a decision).',
      'Phrasal verb word order: turn on the light / turn it on.',
      'False friends and literal translations from Burmese.',
    ],
    quickNotes: [
      'Collocations match',
      'Phrasal verbs in context',
      'Recycle last lesson words',
      'Discourse markers',
      'Word families',
      'Functional chunks',
    ],
  },
  Reading: {
    skill: 'Reading',
    objectives: [
      'Find the main idea first, then support it with details from the text.',
      'Track pronouns, reference words and discourse markers across sentences.',
      'Guess unknown words from context without translating every word.',
      'Read aloud with phrasing and attention to final consonants.',
      'Give an opinion supported by evidence from the text.',
    ],
    l1Checks: [
      'English word order in complex sentences: who did what to whom.',
      'Articles and tense as meaning clues (a / the, past vs present).',
      'Discourse markers: however, therefore, although change the meaning.',
      'Final consonants and -ed endings when reading aloud.',
      'Avoid word-for-word translation; read in chunks.',
    ],
    quickNotes: [
      'Scan for detail',
      'Track reference words',
      'Guess from context',
      'Spot discourse markers',
      'Read aloud phrasing',
      'Find text evidence',
    ],
  },
  Listening: {
    skill: 'Listening',
    objectives: [
      'Listen for gist first, then listen again for specific detail.',
      'Hear K/P/T/Th aspiration, final consonants and minimal-pair contrasts.',
      'Recognise connected speech, weak forms and contractions in natural speed.',
      'Follow a situational dialogue and choose an appropriate response.',
      'Take brief notes using discourse markers as signposts.',
    ],
    l1Checks: [
      'Final consonants often dropped in speech: cap/cab, ten/tend, like/light.',
      'K/P/T/Th aspiration pairs: pin/bin, thin/tin, coat/goat.',
      'Tense markers (-ed endings) can be hard to hear.',
      'Connected speech: want to → wanna, did you → didja.',
      'Discourse markers signal contrast, sequence and conclusion.',
    ],
    quickNotes: [
      'Listen for gist',
      'Final consonants',
      'K/P/T/Th pairs',
      'Connected speech',
      'Situational dialogue',
      'Take key notes',
    ],
  },
  Writing: {
    skill: 'Writing',
    objectives: [
      'Plan a short paragraph with a topic sentence and supporting details.',
      'Check articles, tense consistency and English word order before submitting.',
      'Link ideas with discourse markers (first, however, therefore, in addition).',
      'Write a functional message or email with greeting, purpose and closing.',
      'Proofread for final consonants, plurals and third-person -s.',
    ],
    l1Checks: [
      'Articles: a / an / the and plural -s where Burmese has none.',
      'Tense consistency: keep past/present markers stable across paragraphs.',
      'Word order: adjective + noun, S-V-O, auxiliary + subject in questions.',
      'Final consonants in spelling (-s, -ed, -t, -k) and K/P/T/Th sound-to-spelling links.',
      'Burmese-to-English thought-pattern recall: draft in English frames, not translated sentences.',
    ],
    quickNotes: [
      'Articles check',
      'Tense consistency',
      'Word order check',
      'Link with markers',
      'Paragraph frame',
      'Proofread together',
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
  return SUBSKILL_CHECKLISTS[skill].map((template) => ({
    id: template.id,
    label: template.label,
    prompt: template.prompt,
    guidance: template.guidance[band],
    checked: true,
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
          const template = templates.get(item.id)
          return template ? { ...item, guidance: template.guidance[band] } : item
        }),
      ]
    }),
  ) as Record<Skill, SubskillDraftItem[]>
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
