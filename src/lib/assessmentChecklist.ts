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
        d('speaking-fluency-pace-long-pauses', 'Long pauses mid-clause', 'communicative'),
        d(
          'speaking-fluency-pace-false-starts',
          'False starts and repeated restarts',
          'communicative',
        ),
        d(
          'speaking-fluency-pace-hesitation',
          'Filled pauses dominate the turn',
          'communicative',
        ),
        d(
          'speaking-fluency-pace-chunking',
          'Speaks word by word instead of in chunks',
          'discourse',
        ),
        d('speaking-fluency-pace-slow-rate', 'Slow rate blocks the message', 'communicative'),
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
        d(
          'speaking-coherence-flow-markers',
          'Missing discourse markers (first, then, however)',
          'discourse',
        ),
        d('speaking-coherence-flow-topic-drift', 'Ideas drift from the main point', 'discourse'),
        d('speaking-coherence-flow-linking', 'Ideas listed without linking', 'discourse'),
        d('speaking-coherence-flow-reference', 'Unclear pronouns or referencing', 'discourse'),
        d('speaking-coherence-flow-conclusion', 'No clear ending or summary', 'discourse'),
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
        d(
          'speaking-pronunciation-stress-final-consonants',
          'Final consonants dropped',
          'pronunciation',
        ),
        d(
          'speaking-pronunciation-stress-aspiration',
          'K/P/T/Th aspiration unclear',
          'pronunciation',
        ),
        d(
          'speaking-pronunciation-stress-vowel-length',
          'Long/short vowel contrasts blurred',
          'pronunciation',
        ),
        d(
          'speaking-pronunciation-stress-word-stress',
          'Word stress on the wrong syllable',
          'pronunciation',
        ),
        d(
          'speaking-pronunciation-stress-intonation',
          'Flat intonation hides questions or emphasis',
          'pronunciation',
        ),
        d(
          'speaking-pronunciation-stress-connected-speech',
          'Connected speech sounds over-separated',
          'pronunciation',
        ),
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
        d(
          'speaking-pragmatics-interaction-turn-taking',
          'Overlaps or misses turn-taking cues',
          'discourse',
        ),
        d(
          'speaking-pragmatics-interaction-repair',
          'Does not ask for clarification or repair breakdowns',
          'communicative',
        ),
        d(
          'speaking-pragmatics-interaction-softening',
          'Requests sound too direct; missing softeners',
          'communicative',
        ),
        d(
          'speaking-pragmatics-interaction-backchannel',
          'Little back-channelling or listener response',
          'discourse',
        ),
        d(
          'speaking-pragmatics-interaction-register',
          'Register does not fit the listener or setting',
          'language-control',
        ),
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
        d('speaking-accuracy-pressure-tense-slip', 'Tense slips appear at speed', 'language-control'),
        d(
          'speaking-accuracy-pressure-articles',
          'Articles or plurals dropped under pressure',
          'language-control',
        ),
        d(
          'speaking-accuracy-pressure-collocation',
          'Collocation mismatches in spontaneous speech',
          'language-control',
        ),
        d(
          'speaking-accuracy-pressure-self-correction',
          'Notices errors but cannot self-correct in time',
          'communicative',
        ),
        d(
          'speaking-accuracy-pressure-l1-order',
          'Burmese word order appears under pressure',
          'language-control',
        ),
        d(
          'speaking-accuracy-pressure-be-verb',
          "Missing 'be' verb under pressure",
          'language-control',
        ),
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
        d('listening-for-gist-main-point', 'Misses the main point of a short text', 'communicative'),
        d(
          'listening-for-gist-distractors',
          'Focuses on one detail and misses the gist',
          'discourse',
        ),
        d('listening-for-gist-topic-guess', 'Cannot predict topic from opening words', 'discourse'),
        d(
          'listening-for-gist-global-meaning',
          'Needs repetition to state the overall message',
          'communicative',
        ),
        d(
          'listening-for-gist-speaker-purpose',
          "Confuses gist with the speaker's purpose",
          'communicative',
        ),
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
        d(
          'listening-specific-information-numbers-dates',
          'Numbers, times or dates misheard',
          'communicative',
        ),
        d('listening-specific-information-proper-nouns', 'Names or places missed', 'communicative'),
        d(
          'listening-specific-information-key-fact',
          'Misses the requested fact in longer speech',
          'communicative',
        ),
        d(
          'listening-specific-information-spelling',
          'Cannot capture spelled words or addresses',
          'language-control',
        ),
        d(
          'listening-specific-information-note-accuracy',
          'Notes lose key details',
          'communicative',
        ),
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
        d(
          'listening-detailed-understanding-sequence',
          'Misses sequence or ordering of events',
          'discourse',
        ),
        d(
          'listening-detailed-understanding-reason-result',
          'Misses reasons and results',
          'discourse',
        ),
        d(
          'listening-detailed-understanding-attitude',
          'Misses speaker attitude or feeling',
          'discourse',
        ),
        d(
          'listening-detailed-understanding-reference',
          'Cannot track who or what is referred to',
          'discourse',
        ),
        d(
          'listening-detailed-understanding-markers',
          'Signposting words (however, so, actually) missed',
          'discourse',
        ),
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
        d(
          'listening-inferencing-implied-meaning',
          'Takes words literally; misses implied meaning',
          'communicative',
        ),
        d('listening-inferencing-tone', 'Flat or ironic tone misread', 'pronunciation'),
        d(
          'listening-inferencing-stress-emphasis',
          'Misses emphasis as a clue to meaning',
          'pronunciation',
        ),
        d(
          'listening-inferencing-context-guess',
          'Cannot infer unknown word from context',
          'discourse',
        ),
        d('listening-inferencing-prediction', 'Does not predict what comes next', 'communicative'),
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
        d('listening-connected-speech-weak-forms', 'Weak forms (to, of, for) not recognised', 'pronunciation'),
        d('listening-connected-speech-contractions', 'Contractions sound unfamiliar at speed', 'pronunciation'),
        d('listening-connected-speech-linking', 'Linking between words blurs boundaries', 'pronunciation'),
        d('listening-connected-speech-elision', 'Dropped sounds or syllables cause misunderstanding', 'pronunciation'),
        d('listening-connected-speech-sound-contrasts', 'Final consonants and K/P/T/Th pairs confused', 'pronunciation'),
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
        d('reading-skimming-gist-main-idea', 'Cannot identify the main idea', 'communicative'),
        d(
          'reading-skimming-gist-title-headings',
          'Ignores titles, headings and visuals',
          'discourse',
        ),
        d('reading-skimming-gist-topic-sentence', 'Misses topic sentences', 'discourse'),
        d(
          'reading-skimming-gist-every-word',
          'Reads word by word and runs out of time',
          'communicative',
        ),
        d(
          'reading-skimming-gist-text-purpose',
          'Confuses main idea with supporting detail',
          'communicative',
        ),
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
        d('reading-scanning-locate-keywords', 'Cannot locate key words quickly', 'communicative'),
        d('reading-scanning-numbers-dates', 'Misreads numbers, dates or units', 'language-control'),
        d(
          'reading-scanning-ignore-detail',
          'Gets stuck reading unrelated detail',
          'discourse',
        ),
        d(
          'reading-scanning-answer-vs-text',
          'Copies text without answering the question',
          'communicative',
        ),
        d('reading-scanning-speed', 'Scanning is too slow to complete the task', 'communicative'),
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
        d('reading-for-detail-supporting-detail', 'Misses supporting details', 'communicative'),
        d('reading-for-detail-cause-effect', 'Confuses cause and effect', 'discourse'),
        d('reading-for-detail-reference-words', 'Cannot track pronouns or reference words', 'discourse'),
        d('reading-for-detail-paraphrase', 'Cannot match a paraphrase to the text', 'language-control'),
        d('reading-for-detail-l1-order', 'Burmese word order leads to misreading', 'language-control'),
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
        d(
          'reading-inferencing-implied-meaning',
          'Takes text literally; misses implied meaning',
          'communicative',
        ),
        d('reading-inferencing-attitude-tone', "Misses writer's attitude or tone", 'discourse'),
        d('reading-inferencing-clue-evidence', 'Cannot point to text evidence', 'discourse'),
        d('reading-inferencing-prediction', 'Cannot predict what follows from clues', 'communicative'),
        d(
          'reading-inferencing-discourse-markers',
          'Misses contrast or concession markers',
          'discourse',
        ),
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
        d('reading-context-clues-guess-meaning', 'Stops at every unknown word', 'communicative'),
        d('reading-context-clues-word-formation', 'Misses word-family or affix clues', 'language-control'),
        d(
          'reading-context-clues-grammar-clues',
          'Ignores grammar clues (articles, tense, word class)',
          'language-control',
        ),
        d('reading-context-clues-definition-clue', 'Misses examples, definitions or contrasts', 'discourse'),
        d('reading-context-clues-l1-translation', 'Translates literally and misses sense', 'language-control'),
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
        d('writing-task-achievement-missing-content', 'Misses part of the task or question', 'communicative'),
        d('writing-task-achievement-unclear-purpose', 'Reader cannot tell the purpose', 'communicative'),
        d('writing-task-achievement-insufficient-detail', 'Ideas lack examples or support', 'discourse'),
        d('writing-task-achievement-irrelevant', 'Includes irrelevant content', 'discourse'),
        d('writing-task-achievement-audience', 'Does not adapt content for the reader', 'communicative'),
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
        d('writing-organization-cohesion-paragraphing', 'No clear paragraphing', 'discourse'),
        d('writing-organization-cohesion-topic-sentence', 'Paragraphs lack a topic sentence', 'discourse'),
        d('writing-organization-cohesion-linking-words', 'Ideas not linked with discourse markers', 'discourse'),
        d('writing-organization-cohesion-referencing', 'Pronouns or referencing unclear', 'discourse'),
        d('writing-organization-cohesion-sequence', 'Order of ideas is confusing', 'discourse'),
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
        d('writing-register-tone-formal-informal', 'Mixes formal and informal language', 'language-control'),
        d('writing-register-tone-politeness', 'Requests or complaints sound too blunt', 'communicative'),
        d(
          'writing-register-tone-contractions',
          'Uses contractions or slang in formal writing',
          'language-control',
        ),
        d('writing-register-tone-greeting-closing', 'Email greeting or closing is inappropriate', 'discourse'),
        d('writing-register-tone-vocabulary-choice', 'Word choice does not fit the task', 'language-control'),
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
        d('writing-mechanics-spelling', 'Frequent spelling errors', 'language-control'),
        d('writing-mechanics-punctuation', 'Missing or misplaced punctuation', 'language-control'),
        d('writing-mechanics-capitals', 'Sentence capitals and proper nouns missed', 'language-control'),
        d('writing-mechanics-run-ons', 'Run-on sentences or fragments', 'language-control'),
        d(
          'writing-mechanics-plurals-endings',
          'Plural -s, third-person -s or -ed endings dropped',
          'language-control',
        ),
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
        d('writing-drafting-editing-planning', 'No plan or notes before writing', 'discourse'),
        d('writing-drafting-editing-self-check', 'Does not reread before submitting', 'communicative'),
        d('writing-drafting-editing-error-correction', 'Cannot spot or correct own errors', 'language-control'),
        d('writing-drafting-editing-time-management', 'Runs out of time to finish or edit', 'communicative'),
        d('writing-drafting-editing-revision', 'Revision only changes words, not content', 'discourse'),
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
        d('vocab-meaning-nuance-confusable-words', 'Confuses similar words or false friends', 'language-control'),
        d('vocab-meaning-nuance-precision', 'Uses general words instead of precise ones', 'communicative'),
        d('vocab-meaning-nuance-connotation', 'Misses positive/negative nuance', 'language-control'),
        d('vocab-meaning-nuance-topic-fit', 'Word choice misses the topic or situation', 'communicative'),
        d('vocab-meaning-nuance-paraphrase', 'Cannot paraphrase an unknown word', 'communicative'),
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
        d('vocab-collocations-chunks-verb-noun', 'Verb-noun collocations (make/do/take) wrong', 'language-control'),
        d('vocab-collocations-chunks-dependent-preposition', 'Dependent prepositions wrong', 'language-control'),
        d('vocab-collocations-chunks-phrasal-verbs', 'Phrasal verbs misused or avoided', 'language-control'),
        d('vocab-collocations-chunks-chunks', 'Translates chunks word for word', 'language-control'),
        d('vocab-collocations-chunks-l1-pattern', 'Burmese thought-pattern chunks used in English', 'discourse'),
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
        d('vocab-word-formation-affixes', 'Prefixes or suffixes misused', 'language-control'),
        d('vocab-word-formation-word-class', 'Uses the wrong word class (noun/verb/adjective)', 'language-control'),
        d('vocab-word-formation-spelling-changes', 'Misses spelling changes after affixes', 'language-control'),
        d('vocab-word-formation-family-recall', 'Cannot recall related forms of a known word', 'communicative'),
        d(
          'vocab-word-formation-word-class-context',
          'Ignores the word class needed in context',
          'language-control',
        ),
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
        d('vocab-register-formal-informal', 'Mixes formal and informal vocabulary', 'language-control'),
        d('vocab-register-academic', 'Uses casual words in academic writing', 'language-control'),
        d('vocab-register-spoken-written', 'Uses spoken forms in written text', 'discourse'),
        d('vocab-register-idiom-slang', 'Idioms or slang used inappropriately', 'communicative'),
        d('vocab-register-softening', 'Lacks polite or softened vocabulary', 'communicative'),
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
        d('vocab-active-recall-prior-words', 'Forgets words taught in earlier lessons', 'communicative'),
        d('vocab-active-recall-retrieval-speed', 'Slow retrieval interrupts speaking or writing', 'communicative'),
        d('vocab-active-recall-synonym-recall', 'Cannot call up a synonym or paraphrase', 'communicative'),
        d('vocab-active-recall-context-reuse', 'Recognises words but cannot use them', 'language-control'),
        d('vocab-active-recall-recycling', 'Does not recycle topic vocabulary', 'discourse'),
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
        d('grammar-form-structure-target-form', 'Target form incomplete or wrong', 'language-control'),
        d('grammar-form-structure-word-order', 'Word order follows Burmese patterns', 'language-control'),
        d('grammar-form-structure-be-verb', "Missing or extra 'be' verb", 'language-control'),
        d('grammar-form-structure-articles', 'Articles, plurals or determiners wrong', 'language-control'),
        d('grammar-form-structure-questions', 'Question or negative formation wrong', 'language-control'),
        d('grammar-form-structure-prepositions', 'Prepositions or dependent forms wrong', 'language-control'),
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
        d(
          'grammar-meaning-function-form-meaning',
          'Uses a form that does not express the intended meaning',
          'communicative',
        ),
        d('grammar-meaning-function-function-match', 'Cannot match grammar to a real situation', 'communicative'),
        d('grammar-meaning-function-politeness', 'Misses polite or indirect forms', 'communicative'),
        d('grammar-meaning-function-target-in-context', 'Target grammar disappears in free use', 'communicative'),
        d('grammar-meaning-function-ambiguity', 'Listener or reader misunderstands the message', 'discourse'),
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
        d('grammar-tense-time-control-tense-shift', 'Tense shifts without a time change', 'language-control'),
        d(
          'grammar-tense-time-control-aspect',
          'Past simple vs present perfect confused',
          'language-control',
        ),
        d('grammar-tense-time-control-time-markers', 'Time markers do not match the verb', 'language-control'),
        d('grammar-tense-time-control-narrative', 'Narrative tense breaks down mid-story', 'discourse'),
        d('grammar-tense-time-control-future-forms', 'Future or conditional forms inconsistent', 'language-control'),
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
        d('grammar-sentence-complexity-clauses', 'Avoids or misuses relative clauses', 'language-control'),
        d('grammar-sentence-complexity-connectors', 'Connectors (although, because, so) misused', 'discourse'),
        d('grammar-sentence-complexity-run-ons', 'Run-on sentences or fragments', 'language-control'),
        d(
          'grammar-sentence-complexity-omission',
          'Repeats nouns instead of using clauses or pronouns',
          'discourse',
        ),
        d('grammar-sentence-complexity-variety', 'Sentence length and type lack variety', 'discourse'),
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
        d('grammar-self-monitoring-noticing', 'Does not notice own errors', 'communicative'),
        d('grammar-self-monitoring-self-repair', 'Cannot repair an error when prompted', 'communicative'),
        d('grammar-self-monitoring-repeated-errors', 'Repeats the same error without change', 'language-control'),
        d('grammar-self-monitoring-l1-transfer', 'L1 transfer errors persist', 'language-control'),
        d('grammar-self-monitoring-checking', 'Does not check written work for grammar', 'communicative'),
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
