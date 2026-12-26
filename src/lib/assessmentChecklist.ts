import { SKILLS, type Skill, type SubskillCheck } from '../types'

/**
 * Cambridge ESL micro-assessment checklist (3 tiers).
 *
 * Tier 1 — the six core skills.
 * Tier 2 — five sub-skills per core skill (30 total) rated with traffic lights.
 * Tier 3 — 4–6 diagnostic checks per sub-skill, tagged with the Cambridge
 *          assessment focus the teacher wants to notice.
 *
 * This module is deliberately dependency-free (types only) so it can be used
 * by the checklist store, draft persistence, reports and legacy migration code
 * without creating import cycles.
 */

export type CambridgeFocus =
  | 'communicative'
  | 'discourse'
  | 'pronunciation'
  | 'language-control'

export interface DiagnosticCheck {
  id: string
  labelEn: string
  cambridgeFocus: CambridgeFocus
}

export type DiagnosticBand = 'Pre-A1/A1' | 'A2/B1' | 'B2/C2'

export interface AssessmentSubskill {
  id: string
  skill: Skill
  labelEn: string
  /** Short "Can the student…?" prompt */
  prompt: string
  /** CEFR-band guidance kept compatible with the existing draft shape */
  guidance: Record<DiagnosticBand, string>
  tier3Checks: DiagnosticCheck[]
}

function d(
  id: string,
  labelEn: string,
  cambridgeFocus: CambridgeFocus,
): DiagnosticCheck {
  return { id, labelEn, cambridgeFocus }
}

function subskill(
  id: string,
  skill: Skill,
  labelEn: string,
  prompt: string,
  guidance: AssessmentSubskill['guidance'],
  tier3Checks: DiagnosticCheck[],
): AssessmentSubskill {
  return { id, skill, labelEn, prompt, guidance, tier3Checks }
}

export const ASSESSMENT_SUBSKILLS: Record<Skill, AssessmentSubskill[]> = {
  Speaking: [
    subskill(
      'speaking-fluency-pace',
      'Speaking',
      'Fluency & Pace',
      'Can the student keep speaking at a natural pace without long pauses or restarts?',
      {
        'Pre-A1/A1':
          'Speaks in short phrases with pauses; keeps going with a model or prompt.',
        'A2/B1':
          'Sustains a short turn; pauses mainly when searching for words or ideas.',
        'B2/C2':
          'Speaks smoothly at a natural pace; pauses only for meaning or effect.',
      },
      [
        d("speaking-fluency-pace-long-pauses", "Can pause briefly at natural phrase boundaries without losing the message", "communicative"),
        d("speaking-fluency-pace-false-starts", "Can start a sentence cleanly and keep going without repeated restarts", "communicative"),
        d("speaking-fluency-pace-hesitation", "Can keep a turn going with only occasional filler pauses", "communicative"),
        d("speaking-fluency-pace-chunking", "Can speak in meaningful word chunks rather than word by word", "discourse"),
        d("speaking-fluency-pace-slow-rate", "Can speak at a pace that lets the listener follow comfortably", "communicative"),
      ],
    ),
    subskill(
      'speaking-coherence-flow',
      'Speaking',
      'Coherence & Flow',
      'Can the student organise ideas logically and link them smoothly?',
      {
        'Pre-A1/A1':
          'Links a few words or phrases with “and” and “then” when guided.',
        'A2/B1':
          'Connects ideas in a short turn using basic linkers and clear order.',
        'B2/C2':
          'Develops ideas with clear structure, reference and natural linking.',
      },
      [
        d("speaking-coherence-flow-markers", "Can use discourse markers such as first, then and however to organise ideas", "discourse"),
        d("speaking-coherence-flow-topic-drift", "Can keep each idea connected to the main point of the turn", "discourse"),
        d("speaking-coherence-flow-linking", "Can link ideas smoothly with suitable connectors", "discourse"),
        d("speaking-coherence-flow-reference", "Can use pronouns and reference words clearly so the listener knows who or what is meant", "discourse"),
        d("speaking-coherence-flow-conclusion", "Can close a turn with a clear summary or ending", "discourse"),
      ],
    ),
    subskill(
      'speaking-pronunciation-stress',
      'Speaking',
      'Pronunciation & Stress',
      'Can the student produce clear sounds, stress and intonation for meaning?',
      {
        'Pre-A1/A1':
          'Produces understandable words; clear sounds with a model and visual cues.',
        'A2/B1':
          'Clear in familiar phrases; final sounds and stress mostly controlled.',
        'B2/C2':
          'Natural stress and intonation; only occasional L1 sound influence.',
      },
      [
        d("speaking-pronunciation-stress-final-consonants", "Can pronounce final consonants clearly enough to be understood", "pronunciation"),
        d("speaking-pronunciation-stress-aspiration", "Can distinguish K, P, T and Th aspiration clearly", "pronunciation"),
        d("speaking-pronunciation-stress-vowel-length", "Can distinguish long and short vowel sounds in words", "pronunciation"),
        d("speaking-pronunciation-stress-word-stress", "Can place stress on the correct syllable of familiar words", "pronunciation"),
        d("speaking-pronunciation-stress-intonation", "Can use rising and falling intonation to show questions and emphasis", "pronunciation"),
        d("speaking-pronunciation-stress-connected-speech", "Can link words smoothly in connected speech", "pronunciation"),
      ],
    ),
    subskill(
      'speaking-pragmatics-interaction',
      'Speaking',
      'Pragmatics & Interaction',
      'Can the student manage turn-taking, politeness and repair appropriately?',
      {
        'Pre-A1/A1':
          'Responds to simple prompts and uses greetings with a model.',
        'A2/B1':
          'Takes turns in familiar exchanges; uses basic polite phrases.',
        'B2/C2':
          'Manages turns, softens requests and repairs breakdowns naturally.',
      },
      [
        d("speaking-pragmatics-interaction-turn-taking", "Can take turns and wait for natural turn-taking cues", "discourse"),
        d("speaking-pragmatics-interaction-repair", "Can ask for clarification or repair a breakdown in communication", "communicative"),
        d("speaking-pragmatics-interaction-softening", "Can soften requests with polite phrases such as could you or would you mind", "communicative"),
        d("speaking-pragmatics-interaction-backchannel", "Can respond to the speaker with back-channelling such as yeah, right or hmm", "discourse"),
        d("speaking-pragmatics-interaction-register", "Can choose a register that fits the listener and the setting", "language-control"),
      ],
    ),
    subskill(
      'speaking-accuracy-pressure',
      'Speaking',
      'Accuracy Under Pressure',
      'Can the student keep grammar and vocabulary accurate when speaking spontaneously?',
      {
        'Pre-A1/A1':
          'Uses memorised chunks accurately with thinking time.',
        'A2/B1':
          'Accurate in controlled practice; slips appear in fast or new topics.',
        'B2/C2':
          'Stays accurate and self-corrects while speaking at speed.',
      },
      [
        d("speaking-accuracy-pressure-tense-slip", "Can keep tense accurate even when speaking quickly", "language-control"),
        d("speaking-accuracy-pressure-articles", "Can keep articles and plurals accurate under speaking pressure", "language-control"),
        d("speaking-accuracy-pressure-collocation", "Can use accurate collocations in spontaneous speech", "language-control"),
        d("speaking-accuracy-pressure-self-correction", "Can notice and self-correct slips while speaking", "communicative"),
        d("speaking-accuracy-pressure-l1-order", "Can keep English word order when speaking under pressure", "language-control"),
        d("speaking-accuracy-pressure-be-verb", "Can include the verb be accurately under speaking pressure", "language-control"),
      ],
    ),
  ],
  Listening: [
    subskill(
      'listening-for-gist',
      'Listening',
      'Listening for Gist',
      'Can the student catch the main idea of what they hear?',
      {
        'Pre-A1/A1':
          'Identifies the topic from clear, slow speech with picture support.',
        'A2/B1':
          'States the main idea of a short exchange after one or two listens.',
        'B2/C2':
          'Grasps the overall message of longer natural speech quickly.',
      },
      [
        d("listening-for-gist-main-point", "Can identify the main point of a short spoken text", "communicative"),
        d("listening-for-gist-distractors", "Can separate the gist from distracting details in a short text", "discourse"),
        d("listening-for-gist-topic-guess", "Can predict the topic from the opening words", "discourse"),
        d("listening-for-gist-global-meaning", "Can state the overall message after one listening", "communicative"),
        d("listening-for-gist-speaker-purpose", "Can distinguish the gist from the speaker's purpose", "communicative"),
      ],
    ),
    subskill(
      'listening-specific-information',
      'Listening',
      'Specific Information',
      'Can the student pick out names, numbers, times and key facts?',
      {
        'Pre-A1/A1':
          'Catches single words or numbers in slow, clear speech.',
        'A2/B1':
          'Picks out familiar facts, times and names from short recordings.',
        'B2/C2':
          'Extracts precise facts from longer natural speech without support.',
      },
      [
        d("listening-specific-information-numbers-dates", "Can catch numbers, times and dates accurately", "communicative"),
        d("listening-specific-information-proper-nouns", "Can catch names and places in short spoken texts", "communicative"),
        d("listening-specific-information-key-fact", "Can pick out the requested fact from longer speech", "communicative"),
        d("listening-specific-information-spelling", "Can capture spelled words and addresses accurately", "language-control"),
        d("listening-specific-information-note-accuracy", "Can take notes that keep the key details", "communicative"),
      ],
    ),
    subskill(
      'listening-detailed-understanding',
      'Listening',
      'Detailed Understanding',
      'Can the student follow supporting details and relationships in a longer exchange?',
      {
        'Pre-A1/A1':
          'Understands short instructions or descriptions with familiar words.',
        'A2/B1':
          'Follows details and simple reasons in a short dialogue.',
        'B2/C2':
          'Tracks supporting detail, sequence and attitude in extended speech.',
      },
      [
        d("listening-detailed-understanding-sequence", "Can follow the sequence and order of events", "discourse"),
        d("listening-detailed-understanding-reason-result", "Can identify reasons and results in spoken details", "discourse"),
        d("listening-detailed-understanding-attitude", "Can recognise the speaker's attitude or feeling", "discourse"),
        d("listening-detailed-understanding-reference", "Can track who or what is being referred to", "discourse"),
        d("listening-detailed-understanding-markers", "Can catch signposting words such as however, so and actually", "discourse"),
      ],
    ),
    subskill(
      'listening-inferencing',
      'Listening',
      'Inferencing',
      'Can the student work out meaning that is implied rather than stated?',
      {
        'Pre-A1/A1':
          'Uses tone of voice or pictures to guess simple meaning.',
        'A2/B1':
          'Infers simple feelings or intentions from clear context.',
        'B2/C2':
          'Infers attitude, implication and irony from natural speech.',
      },
      [
        d("listening-inferencing-implied-meaning", "Can infer implied meaning beyond the literal words", "communicative"),
        d("listening-inferencing-tone", "Can recognise flat or ironic tone and its meaning", "pronunciation"),
        d("listening-inferencing-stress-emphasis", "Can use stress and emphasis as clues to meaning", "pronunciation"),
        d("listening-inferencing-context-guess", "Can infer the meaning of an unknown word from context", "discourse"),
        d("listening-inferencing-prediction", "Can predict what will come next from what was heard", "communicative"),
      ],
    ),
    subskill(
      'listening-connected-speech',
      'Listening',
      'Connected Speech',
      'Can the student decode linking, weak forms, contractions and fast speech?',
      {
        'Pre-A1/A1':
          'Recognises common words in slow, clearly separated speech.',
        'A2/B1':
          'Understands familiar phrases in connected speech with some repetition.',
        'B2/C2':
          'Decodes natural linking, weak forms and fast speech without effort.',
      },
      [
        d("listening-connected-speech-weak-forms", "Can recognise weak forms such as to, of and for", "pronunciation"),
        d("listening-connected-speech-contractions", "Can recognise common contractions at natural speed", "pronunciation"),
        d("listening-connected-speech-linking", "Can hear where one word links into the next", "pronunciation"),
        d("listening-connected-speech-elision", "Can catch dropped sounds and syllables in fast speech", "pronunciation"),
        d("listening-connected-speech-sound-contrasts", "Can distinguish final consonants and K, P, T, Th pairs", "pronunciation"),
      ],
    ),
  ],
  Reading: [
    subskill(
      'reading-skimming-gist',
      'Reading',
      'Skimming (Gist)',
      'Can the student get the main idea quickly without reading every word?',
      {
        'Pre-A1/A1':
          'Gets the topic from pictures, titles and familiar words.',
        'A2/B1':
          'Finds the main idea of a short text with headings and clear structure.',
        'B2/C2':
          'Skims longer texts quickly for main idea, purpose and tone.',
      },
      [
        d("reading-skimming-gist-main-idea", "Can identify the main idea of a short text", "communicative"),
        d("reading-skimming-gist-title-headings", "Can use titles, headings and visuals to predict content", "discourse"),
        d("reading-skimming-gist-topic-sentence", "Can locate topic sentences in a paragraph", "discourse"),
        d("reading-skimming-gist-every-word", "Can skim a text quickly without reading every word", "communicative"),
        d("reading-skimming-gist-text-purpose", "Can tell the main idea apart from supporting details", "communicative"),
      ],
    ),
    subskill(
      'reading-scanning',
      'Reading',
      'Scanning',
      'Can the student locate specific facts, names or figures quickly?',
      {
        'Pre-A1/A1':
          'Finds familiar words or numbers in a short, clear text.',
        'A2/B1':
          'Scans a short text for a specific fact or number.',
        'B2/C2':
          'Scans longer texts quickly for precise details and evidence.',
      },
      [
        d("reading-scanning-locate-keywords", "Can locate keywords quickly when scanning", "communicative"),
        d("reading-scanning-numbers-dates", "Can read numbers, dates and units accurately", "language-control"),
        d("reading-scanning-ignore-detail", "Can scan past irrelevant detail to find the answer", "discourse"),
        d("reading-scanning-answer-vs-text", "Can answer the question in my own words rather than copying the text", "communicative"),
        d("reading-scanning-speed", "Can scan fast enough to finish the task on time", "communicative"),
      ],
    ),
    subskill(
      'reading-for-detail',
      'Reading',
      'Reading for Detail',
      'Can the student understand detailed information and relationships in a text?',
      {
        'Pre-A1/A1':
          'Understands simple sentences with familiar words and picture clues.',
        'A2/B1':
          'Finds supporting details and simple cause/effect in a short text.',
        'B2/C2':
          'Tracks detailed meaning, reference and relationships in complex texts.',
      },
      [
        d("reading-for-detail-supporting-detail", "Can find supporting details in a text", "communicative"),
        d("reading-for-detail-cause-effect", "Can tell cause apart from effect in a text", "discourse"),
        d("reading-for-detail-reference-words", "Can track pronouns and reference words across sentences", "discourse"),
        d("reading-for-detail-paraphrase", "Can match a paraphrase to the right part of the text", "language-control"),
        d("reading-for-detail-l1-order", "Can read English sentence structure accurately without translating word by word", "language-control"),
      ],
    ),
    subskill(
      'reading-inferencing',
      'Reading',
      'Inferencing',
      'Can the student read between the lines to infer meaning and attitude?',
      {
        'Pre-A1/A1':
          'Uses pictures and familiar words to guess simple meaning.',
        'A2/B1':
          'Makes simple inferences about feelings or intentions from clues.',
        'B2/C2':
          'Infers attitude, purpose and implied meaning from complex texts.',
      },
      [
        d("reading-inferencing-implied-meaning", "Can infer implied meaning from a text", "communicative"),
        d("reading-inferencing-attitude-tone", "Can recognise the writer's attitude and tone", "discourse"),
        d("reading-inferencing-clue-evidence", "Can point to the words in the text that support an answer", "discourse"),
        d("reading-inferencing-prediction", "Can predict what follows from clues in the text", "communicative"),
        d("reading-inferencing-discourse-markers", "Can recognise contrast and concession markers in text", "discourse"),
      ],
    ),
    subskill(
      'reading-context-clues',
      'Reading',
      'Context Clues',
      'Can the student work out unknown words from context without translating every word?',
      {
        'Pre-A1/A1':
          'Guesses simple word meaning from pictures and repeated words.',
        'A2/B1':
          'Uses the surrounding sentence to guess the meaning of a new word.',
        'B2/C2':
          'Uses context, word formation and grammar clues flexibly.',
      },
      [
        d("reading-context-clues-guess-meaning", "Can keep reading and guess unknown words from context", "communicative"),
        d("reading-context-clues-word-formation", "Can use word families and affixes as clues to meaning", "language-control"),
        d("reading-context-clues-grammar-clues", "Can use grammar clues such as articles, tense and word class", "language-control"),
        d("reading-context-clues-definition-clue", "Can use examples, definitions and contrasts as clues to meaning", "discourse"),
        d("reading-context-clues-l1-translation", "Can work out meaning from context instead of literal translation", "language-control"),
      ],
    ),
  ],
  Writing: [
    subskill(
      'writing-task-achievement',
      'Writing',
      'Task Achievement',
      'Can the student complete the task fully and clearly for the reader?',
      {
        'Pre-A1/A1':
          'Completes a short sentence or form with a model and word bank.',
        'A2/B1':
          'Covers the main points of a short message or description.',
        'B2/C2':
          'Answers the task fully with well-developed, relevant ideas.',
      },
      [
        d("writing-task-achievement-missing-content", "Can cover every part of the writing task or question", "communicative"),
        d("writing-task-achievement-unclear-purpose", "Can make the purpose of the writing clear to the reader", "communicative"),
        d("writing-task-achievement-insufficient-detail", "Can support ideas with examples and details", "discourse"),
        d("writing-task-achievement-irrelevant", "Can keep the content relevant to the task", "discourse"),
        d("writing-task-achievement-audience", "Can adapt content to suit the intended reader", "communicative"),
      ],
    ),
    subskill(
      'writing-organization-cohesion',
      'Writing',
      'Organization & Cohesion',
      'Can the student organise ideas into clear paragraphs with logical links?',
      {
        'Pre-A1/A1':
          'Copies or completes short sentences in a sensible order.',
        'A2/B1':
          'Groups related ideas and uses basic linkers (and, but, because).',
        'B2/C2':
          'Uses clear paragraphing, topic sentences and cohesive devices.',
      },
      [
        d("writing-organization-cohesion-paragraphing", "Can organise writing into clear paragraphs", "discourse"),
        d("writing-organization-cohesion-topic-sentence", "Can open each paragraph with a clear topic sentence", "discourse"),
        d("writing-organization-cohesion-linking-words", "Can link ideas with appropriate discourse markers", "discourse"),
        d("writing-organization-cohesion-referencing", "Can use pronouns and reference words clearly in writing", "discourse"),
        d("writing-organization-cohesion-sequence", "Can present ideas in a logical, easy-to-follow order", "discourse"),
      ],
    ),
    subskill(
      'writing-register-tone',
      'Writing',
      'Register & Tone',
      'Can the student choose a register and tone that fit the reader and purpose?',
      {
        'Pre-A1/A1':
          'Uses familiar greetings and polite words with a model.',
        'A2/B1':
          'Uses simple formal or informal phrases for a familiar message.',
        'B2/C2':
          'Sustains a consistent register and tone for the intended reader.',
      },
      [
        d("writing-register-tone-formal-informal", "Can keep formal and informal language consistent in one text", "language-control"),
        d("writing-register-tone-politeness", "Can phrase requests and complaints politely", "communicative"),
        d("writing-register-tone-contractions", "Can avoid contractions and slang in formal writing", "language-control"),
        d("writing-register-tone-greeting-closing", "Can use greetings and closings that suit the message", "discourse"),
        d("writing-register-tone-vocabulary-choice", "Can choose vocabulary that fits the writing task", "language-control"),
      ],
    ),
    subskill(
      'writing-mechanics',
      'Writing',
      'Mechanics',
      'Can the student control spelling, punctuation, capitals and sentence boundaries?',
      {
        'Pre-A1/A1':
          'Copies short sentences with spaces, capitals and full stops modelled.',
        'A2/B1':
          'Spells familiar words and punctuates short sentences mostly accurately.',
        'B2/C2':
          'Controls spelling, punctuation and sentence boundaries with few slips.',
      },
      [
        d("writing-mechanics-spelling", "Can spell familiar and taught words accurately", "language-control"),
        d("writing-mechanics-punctuation", "Can use punctuation where the reader needs it", "language-control"),
        d("writing-mechanics-capitals", "Can use capitals for sentence starts and proper nouns", "language-control"),
        d("writing-mechanics-run-ons", "Can write complete sentences without run-ons or fragments", "language-control"),
        d("writing-mechanics-plurals-endings", "Can include plural -s, third-person -s and -ed endings accurately", "language-control"),
      ],
    ),
    subskill(
      'writing-drafting-editing',
      'Writing',
      'Drafting & Editing',
      'Can the student plan, draft and proofread their own writing?',
      {
        'Pre-A1/A1':
          'Checks a short sentence against a model with help.',
        'A2/B1':
          'Plans briefly and rereads work to fix simple errors.',
        'B2/C2':
          'Plans, drafts, revises and proofreads independently.',
      },
      [
        d("writing-drafting-editing-planning", "Can plan or make notes before starting to write", "discourse"),
        d("writing-drafting-editing-self-check", "Can reread and check writing before submitting", "communicative"),
        d("writing-drafting-editing-error-correction", "Can spot and correct errors in my own writing", "language-control"),
        d("writing-drafting-editing-time-management", "Can finish and edit writing within the time available", "communicative"),
        d("writing-drafting-editing-revision", "Can revise content and organisation, not only individual words", "discourse"),
      ],
    ),
  ],
  Vocabulary: [
    subskill(
      'vocab-meaning-nuance',
      'Vocabulary',
      'Meaning & Nuance',
      'Can the student use words with the right meaning and degree of precision?',
      {
        'Pre-A1/A1':
          'Understands and names familiar everyday objects and actions.',
        'A2/B1':
          'Chooses suitable words for familiar topics, with some paraphrasing.',
        'B2/C2':
          'Uses precise, nuanced vocabulary and distinguishes near-synonyms.',
      },
      [
        d("vocab-meaning-nuance-confusable-words", "Can choose accurately between similar words and avoid false friends", "language-control"),
        d("vocab-meaning-nuance-precision", "Can choose precise words rather than only general ones", "communicative"),
        d("vocab-meaning-nuance-connotation", "Can notice positive and negative nuance in word choice", "language-control"),
        d("vocab-meaning-nuance-topic-fit", "Can choose words that fit the topic and situation", "communicative"),
        d("vocab-meaning-nuance-paraphrase", "Can paraphrase an unknown word to keep the message going", "communicative"),
      ],
    ),
    subskill(
      'vocab-collocations-chunks',
      'Vocabulary',
      'Collocations & Chunks',
      'Can the student use natural word partnerships and ready-made chunks?',
      {
        'Pre-A1/A1':
          'Uses memorised chunks for greetings, requests and classroom routines.',
        'A2/B1':
          'Uses common verb + noun partnerships and frequent phrasal verbs.',
        'B2/C2':
          'Uses collocations, idioms and chunks accurately in context.',
      },
      [
        d("vocab-collocations-chunks-verb-noun", "Can use verb-noun collocations such as make, do and take accurately", "language-control"),
        d("vocab-collocations-chunks-dependent-preposition", "Can use the correct dependent prepositions", "language-control"),
        d("vocab-collocations-chunks-phrasal-verbs", "Can use common phrasal verbs accurately when speaking or writing", "language-control"),
        d("vocab-collocations-chunks-chunks", "Can use whole English chunks instead of translating word for word", "language-control"),
        d("vocab-collocations-chunks-l1-pattern", "Can use natural English thought-pattern chunks rather than Burmese patterns", "discourse"),
      ],
    ),
    subskill(
      'vocab-word-formation',
      'Vocabulary',
      'Word Formation',
      'Can the student build and recognise word families and affixes?',
      {
        'Pre-A1/A1':
          'Recognises common compound words and simple plural forms.',
        'A2/B1':
          'Uses common prefixes and suffixes to form familiar word families.',
        'B2/C2':
          'Forms and selects word families accurately, including spelling changes.',
      },
      [
        d("vocab-word-formation-affixes", "Can use prefixes and suffixes accurately", "language-control"),
        d("vocab-word-formation-word-class", "Can use the right word class such as noun, verb or adjective", "language-control"),
        d("vocab-word-formation-spelling-changes", "Can apply spelling changes correctly after adding affixes", "language-control"),
        d("vocab-word-formation-family-recall", "Can recall related forms of a familiar word", "communicative"),
        d("vocab-word-formation-word-class-context", "Can choose the word class needed in context", "language-control"),
      ],
    ),
    subskill(
      'vocab-register',
      'Vocabulary',
      'Register',
      'Can the student match vocabulary to formal, informal or academic settings?',
      {
        'Pre-A1/A1':
          'Uses polite everyday words with a model.',
        'A2/B1':
          'Chooses between familiar informal and polite vocabulary.',
        'B2/C2':
          'Switches accurately between informal, formal and academic vocabulary.',
      },
      [
        d("vocab-register-formal-informal", "Can keep formal and informal vocabulary consistent", "language-control"),
        d("vocab-register-academic", "Can choose academic vocabulary for academic writing", "language-control"),
        d("vocab-register-spoken-written", "Can keep spoken expressions out of formal written text", "discourse"),
        d("vocab-register-idiom-slang", "Can use idioms and slang only where they are appropriate", "communicative"),
        d("vocab-register-softening", "Can use polite and softened vocabulary for requests", "communicative"),
      ],
    ),
    subskill(
      'vocab-active-recall',
      'Vocabulary',
      'Active Recall',
      'Can the student retrieve and reuse previously learned vocabulary quickly?',
      {
        'Pre-A1/A1':
          'Recalls familiar words with picture or gesture support.',
        'A2/B1':
          'Reuses topic words from recent lessons in guided tasks.',
        'B2/C2':
          'Retrieves and recycles vocabulary fluently across new contexts.',
      },
      [
        d("vocab-active-recall-prior-words", "Can remember and reuse words taught in earlier lessons", "communicative"),
        d("vocab-active-recall-retrieval-speed", "Can recall familiar words quickly enough for speaking and writing", "communicative"),
        d("vocab-active-recall-synonym-recall", "Can call up a synonym or paraphrase when a word is hard to find", "communicative"),
        d("vocab-active-recall-context-reuse", "Can use known words actively in new speaking and writing", "language-control"),
        d("vocab-active-recall-recycling", "Can recycle topic vocabulary throughout a lesson or text", "discourse"),
      ],
    ),
  ],
  Grammar: [
    subskill(
      'grammar-form-structure',
      'Grammar',
      'Form & Structure',
      'Can the student form target structures and word order accurately?',
      {
        'Pre-A1/A1':
          'Uses short memorised frames and basic word order with a model.',
        'A2/B1':
          'Forms familiar structures accurately in controlled tasks.',
        'B2/C2':
          'Controls target forms and word order accurately in varied contexts.',
      },
      [
        d("grammar-form-structure-target-form", "Can produce the target form completely and accurately", "language-control"),
        d("grammar-form-structure-word-order", "Can use English word order accurately", "language-control"),
        d("grammar-form-structure-be-verb", "Can include the verb be where it is needed", "language-control"),
        d("grammar-form-structure-articles", "Can use articles, plurals and determiners accurately", "language-control"),
        d("grammar-form-structure-questions", "Can form questions and negatives accurately", "language-control"),
        d("grammar-form-structure-prepositions", "Can use prepositions and dependent forms accurately", "language-control"),
      ],
    ),
    subskill(
      'grammar-meaning-function',
      'Grammar',
      'Meaning & Function',
      'Can the student choose the right form to express the intended meaning?',
      {
        'Pre-A1/A1':
          'Matches a short phrase to a familiar situation with a model.',
        'A2/B1':
          'Uses target grammar to perform familiar functions (request, describe, ask).',
        'B2/C2':
          'Chooses forms flexibly to express meaning in authentic communication.',
      },
      [
        d("grammar-meaning-function-form-meaning", "Can choose a form that expresses the intended meaning", "communicative"),
        d("grammar-meaning-function-function-match", "Can match grammar to real-life situations", "communicative"),
        d("grammar-meaning-function-politeness", "Can use polite and indirect forms when needed", "communicative"),
        d("grammar-meaning-function-target-in-context", "Can keep the target grammar in free speaking and writing", "communicative"),
        d("grammar-meaning-function-ambiguity", "Can make the message clear enough for the listener or reader", "discourse"),
      ],
    ),
    subskill(
      'grammar-tense-time-control',
      'Grammar',
      'Tense & Time Control',
      'Can the student keep tense and aspect consistent with time markers?',
      {
        'Pre-A1/A1':
          'Uses simple present or past frames with clear time words and a model.',
        'A2/B1':
          'Chooses past, present and future forms mostly accurately in familiar contexts.',
        'B2/C2':
          'Controls tense and aspect consistently across longer stretches of speech or writing.',
      },
      [
        d("grammar-tense-time-control-tense-shift", "Can keep tense consistent when the time frame stays the same", "language-control"),
        d("grammar-tense-time-control-aspect", "Can distinguish past simple from present perfect accurately", "language-control"),
        d("grammar-tense-time-control-time-markers", "Can match time markers with the right verb form", "language-control"),
        d("grammar-tense-time-control-narrative", "Can sustain narrative tenses throughout a story", "discourse"),
        d("grammar-tense-time-control-future-forms", "Can use future and conditional forms consistently", "language-control"),
      ],
    ),
    subskill(
      'grammar-sentence-complexity',
      'Grammar',
      'Sentence Complexity',
      'Can the student combine ideas with clauses and connectors accurately?',
      {
        'Pre-A1/A1':
          'Joins words or phrases with “and” or “but” when guided.',
        'A2/B1':
          'Links short clauses with because, so, when and basic relatives.',
        'B2/C2':
          'Builds varied complex sentences with accurate clauses and connectors.',
      },
      [
        d("grammar-sentence-complexity-clauses", "Can use relative clauses accurately", "language-control"),
        d("grammar-sentence-complexity-connectors", "Can use connectors such as although, because and so accurately", "discourse"),
        d("grammar-sentence-complexity-run-ons", "Can write complete complex sentences without run-ons or fragments", "language-control"),
        d("grammar-sentence-complexity-omission", "Can replace repeated nouns with clauses or pronouns", "discourse"),
        d("grammar-sentence-complexity-variety", "Can vary sentence length and sentence type", "discourse"),
      ],
    ),
    subskill(
      'grammar-self-monitoring',
      'Grammar',
      'Self-Monitoring',
      'Can the student notice and repair their own grammar errors?',
      {
        'Pre-A1/A1':
          'Repeats a corrected model when prompted.',
        'A2/B1':
          'Corrects familiar errors when given a small cue.',
        'B2/C2':
          'Notices and repairs errors independently in speech and writing.',
      },
      [
        d("grammar-self-monitoring-noticing", "Can notice my own errors in speaking and writing", "communicative"),
        d("grammar-self-monitoring-self-repair", "Can repair an error when prompted", "communicative"),
        d("grammar-self-monitoring-repeated-errors", "Can adjust a repeated error after feedback", "language-control"),
        d("grammar-self-monitoring-l1-transfer", "Can reduce first-language influence in English", "language-control"),
        d("grammar-self-monitoring-checking", "Can check written work for grammar before submitting", "communicative"),
      ],
    ),
  ],
}

export const ALL_ASSESSMENT_SUBSKILLS: AssessmentSubskill[] = SKILLS.flatMap(
  (skill) => ASSESSMENT_SUBSKILLS[skill],
)

const SUB_SKILL_BY_ID = new Map<string, AssessmentSubskill>(
  ALL_ASSESSMENT_SUBSKILLS.map((item) => [item.id, item]),
)

const DIAGNOSTIC_BY_ID = new Map<
  string,
  { check: DiagnosticCheck; subskill: AssessmentSubskill }
>()
ALL_ASSESSMENT_SUBSKILLS.forEach((subskill) => {
  subskill.tier3Checks.forEach((check) => {
    DIAGNOSTIC_BY_ID.set(check.id, { check, subskill })
  })
})

/**
 * Older SayarLog checklists used finer-grained template ids
 * (`speaking-pronunciation`, `grammar-tense-aspect`, …). Map each one onto the
 * closest sub-skill in the 5-per-skill Cambridge checklist so old session
 * records, “Since last session” deltas and carryover items stay compatible.
 */
const LEGACY_SUBSKILL_MAP: Record<string, string> = {
  // Speaking
  'speaking-lexical': 'speaking-accuracy-pressure',
  'speaking-pronunciation': 'speaking-pronunciation-stress',
  'speaking-final-consonants': 'speaking-pronunciation-stress',
  'speaking-aspiration': 'speaking-pronunciation-stress',
  'speaking-vowel-quality': 'speaking-pronunciation-stress',
  'speaking-stress-intonation': 'speaking-pronunciation-stress',
  'speaking-fluency': 'speaking-fluency-pace',
  'speaking-coherence': 'speaking-coherence-flow',
  'speaking-collocations': 'speaking-accuracy-pressure',
  'speaking-phrasal-verbs': 'speaking-accuracy-pressure',
  'speaking-pattern-recall': 'speaking-accuracy-pressure',
  'speaking-connected-speech': 'speaking-fluency-pace',
  'speaking-discourse-markers': 'speaking-coherence-flow',
  'speaking-functional-dialogue': 'speaking-pragmatics-interaction',
  'speaking-turn-taking': 'speaking-pragmatics-interaction',
  'speaking-self-correction': 'speaking-accuracy-pressure',
  // Listening
  'listening-literal': 'listening-specific-information',
  'listening-intent': 'listening-inferencing',
  'listening-connected-speech': 'listening-connected-speech',
  'listening-response': 'listening-detailed-understanding',
  'listening-discourse-markers': 'listening-detailed-understanding',
  'listening-sound-contrasts': 'listening-connected-speech',
  'listening-functional-dialogue': 'listening-detailed-understanding',
  'listening-gist': 'listening-for-gist',
  // Reading
  'reading-main-idea': 'reading-skimming-gist',
  'reading-inference': 'reading-inferencing',
  'reading-lexical-guess': 'reading-context-clues',
  'reading-prosody': 'reading-for-detail',
  'reading-discourse-markers': 'reading-inferencing',
  'reading-scanning': 'reading-scanning',
  'reading-l1-transfer': 'reading-for-detail',
  'reading-critical': 'reading-inferencing',
  // Writing
  'writing-task': 'writing-task-achievement',
  'writing-organisation': 'writing-organization-cohesion',
  'writing-mechanics': 'writing-mechanics',
  'writing-target-structures': 'writing-drafting-editing',
  'writing-articles': 'writing-drafting-editing',
  'writing-tense-consistency': 'writing-drafting-editing',
  'writing-word-order': 'writing-drafting-editing',
  'writing-discourse-markers': 'writing-organization-cohesion',
  'writing-functional': 'writing-task-achievement',
  // Vocabulary
  'vocab-range-register': 'vocab-register',
  'vocab-context': 'vocab-meaning-nuance',
  'vocab-collocation': 'vocab-collocations-chunks',
  'vocab-retention': 'vocab-active-recall',
  'vocab-phrasal-verbs': 'vocab-collocations-chunks',
  'vocab-discourse-markers': 'vocab-collocations-chunks',
  'vocab-thought-pattern': 'vocab-collocations-chunks',
  'vocab-functional-chunks': 'vocab-collocations-chunks',
  'vocab-word-formation': 'vocab-word-formation',
  // Grammar
  'grammar-target-form': 'grammar-form-structure',
  'grammar-word-order': 'grammar-form-structure',
  'grammar-tense-aspect': 'grammar-tense-time-control',
  'grammar-sva': 'grammar-form-structure',
  'grammar-be-verb': 'grammar-form-structure',
  'grammar-clauses': 'grammar-sentence-complexity',
  'grammar-relative-clauses': 'grammar-sentence-complexity',
  'grammar-l1-transfer': 'grammar-form-structure',
  'grammar-articles': 'grammar-form-structure',
  'grammar-questions-negatives': 'grammar-form-structure',
  'grammar-prepositions': 'grammar-form-structure',
  'grammar-functional-dialogue': 'grammar-meaning-function',
}

/** Resolve a legacy template id onto the canonical 5-subskill checklist id. */
export function legacySubskillIdToAssessmentId(legacyId: string): string | null {
  if (!legacyId) return null
  if (SUB_SKILL_BY_ID.has(legacyId)) return legacyId
  return LEGACY_SUBSKILL_MAP[legacyId] ?? null
}

/** Look up a canonical sub-skill from either a new id or a legacy id. */
export function getAssessmentSubskill(id: string): AssessmentSubskill | null {
  if (!id) return null
  const direct = SUB_SKILL_BY_ID.get(id)
  if (direct) return direct
  const mapped = LEGACY_SUBSKILL_MAP[id]
  return mapped ? (SUB_SKILL_BY_ID.get(mapped) ?? null) : null
}

export function canonicalSubskillId(id: string): string | null {
  return getAssessmentSubskill(id)?.id ?? null
}

export function isAssessmentSubskillId(id: string): boolean {
  return SUB_SKILL_BY_ID.has(id)
}

export function getDiagnosticCheck(
  id: string,
): { check: DiagnosticCheck; subskill: AssessmentSubskill } | null {
  if (!id) return null
  return DIAGNOSTIC_BY_ID.get(id) ?? null
}

export function isDiagnosticCheckId(id: string): boolean {
  return DIAGNOSTIC_BY_ID.has(id)
}

/** Normalise a saved check to the canonical sub-skill label/prompt (keeps its rating). */
export function canonicalizeSubskillCheck(check: SubskillCheck): SubskillCheck {
  const subskill = getAssessmentSubskill(check.id)
  if (!subskill || subskill.id === check.id) return check
  return {
    ...check,
    id: subskill.id,
    label: subskill.labelEn,
    prompt: subskill.prompt,
  }
}

/** All diagnostic check ids that belong to a sub-skill (accepts legacy ids). */
export function diagnosticIdsForSubskill(subskillId: string): string[] {
  const subskill = getAssessmentSubskill(subskillId)
  return subskill ? subskill.tier3Checks.map((check) => check.id) : []
}

export function diagnosticLabelEn(id: string): string {
  return getDiagnosticCheck(id)?.check.labelEn ?? id
}
