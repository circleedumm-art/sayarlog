import type {
  BankEntry,
  CEFRLevel,
  GrammarBankEntry,
  GrammarPartOfSpeech,
  LexicalBankEntry,
  LexicalEntryKind,
  PronunciationBankEntry,
  PronunciationEntryKind,
} from '../types'

/**
 * Curated built-in knowledge banks. These are always available as references
 * and can be inserted into session topic blocks; teachers can add their own
 * entries which sync to users/{uid}/lexicalBank, pronunciationBank and
 * grammarBank.
 */

let builtinSeq = 0
function builtinId(prefix: string): string {
  builtinSeq += 1
  return `builtin-${prefix}-${String(builtinSeq).padStart(3, '0')}`
}

function lex(
  kind: LexicalEntryKind,
  cefr: CEFRLevel,
  term: string,
  meaning: string,
  example: string,
  skill: LexicalBankEntry['skill'] = 'Vocabulary',
): LexicalBankEntry {
  return {
    id: builtinId('lex'),
    bank: 'lexical',
    builtIn: true,
    kind,
    cefr,
    term,
    meaning,
    example,
    skill,
  }
}

function pron(
  kind: PronunciationEntryKind,
  cefr: CEFRLevel,
  title: string,
  targetSound: string,
  minimalPairs: string[],
  examplePhrases: string[],
): PronunciationBankEntry {
  return {
    id: builtinId('pron'),
    bank: 'pronunciation',
    builtIn: true,
    kind,
    cefr,
    title,
    targetSound,
    minimalPairs,
    examplePhrases,
  }
}

function gram(
  pos: GrammarPartOfSpeech,
  cefr: CEFRLevel,
  title: string,
  explanation: string,
  examples: string[],
): GrammarBankEntry {
  return {
    id: builtinId('gram'),
    bank: 'grammar',
    builtIn: true,
    pos,
    cefr,
    title,
    explanation,
    examples,
  }
}

export const BUILTIN_LEXICAL_BANK: readonly LexicalBankEntry[] = [
  // Vocabulary
  lex('vocabulary', 'A1.1', 'family', 'People you are related to.', 'My family has five people.'),
  lex('vocabulary', 'A2.1', 'appointment', 'An arranged meeting at a time and place.', 'I have a dentist appointment at 4 p.m.'),
  lex('vocabulary', 'B1.2', 'influence', 'The power to change how someone thinks or acts.', 'Friends can influence our choices.'),
  lex('vocabulary', 'B2.1', 'sustainable', 'Able to continue without damaging resources.', 'We need more sustainable transport.'),
  lex('vocabulary', 'C1.1', 'ambiguous', 'Having more than one possible meaning.', 'The wording of the contract is ambiguous.'),
  lex('vocabulary', 'C2', 'ephemeral', 'Lasting for a very short time.', 'Social media fame can be ephemeral.'),
  // Phrasal verbs
  lex('phrasal-verb', 'A1.2', 'get up', 'Leave bed in the morning.', 'I get up at six o’clock.', 'Speaking'),
  lex('phrasal-verb', 'A2.2', 'look after', 'Take care of someone or something.', 'She looks after her little brother.', 'Speaking'),
  lex('phrasal-verb', 'B1.1', 'give up', 'Stop trying or doing something.', 'Don’t give up — try one more time.', 'Speaking'),
  lex('phrasal-verb', 'B2.2', 'carry out', 'Complete or perform a plan or task.', 'The team carried out a small survey.', 'Writing'),
  lex('phrasal-verb', 'C1.2', 'put forward', 'Suggest an idea for discussion.', 'He put forward a practical solution.', 'Speaking'),
  lex('phrasal-verb', 'C2', 'do away with', 'Abolish or get rid of something.', 'The company did away with paper forms.', 'Writing'),
  // Collocations
  lex('collocation', 'A1.1', 'make breakfast', 'Prepare the morning meal.', 'I make breakfast for my sister.', 'Vocabulary'),
  lex('collocation', 'A2.1', 'take a break', 'Stop working for a short rest.', 'Let’s take a break after this exercise.', 'Speaking'),
  lex('collocation', 'B1.2', 'pay attention', 'Listen or watch carefully.', 'Please pay attention to the final sound.', 'Listening'),
  lex('collocation', 'B2.1', 'draw a conclusion', 'Decide what something means after thinking.', 'We can draw a conclusion from the results.', 'Writing'),
  lex('collocation', 'C1.1', 'meet a deadline', 'Finish work by the required time.', 'They worked late to meet the deadline.', 'Writing'),
  lex('collocation', 'C2', 'strike a balance', 'Find a sensible middle point.', 'She struck a balance between work and study.', 'Speaking'),
  // Idioms
  lex('idiom', 'A2.2', 'piece of cake', 'Something very easy.', 'The quiz was a piece of cake.', 'Speaking'),
  lex('idiom', 'B1.1', 'break the ice', 'Make people feel comfortable at first.', 'A short game helped break the ice.', 'Speaking'),
  lex('idiom', 'B1.2', 'on the same page', 'Agreeing about what to do.', 'Let’s check we are on the same page.', 'Speaking'),
  lex('idiom', 'B2.1', 'the big picture', 'The overall situation, not small details.', 'Try to look at the big picture first.', 'Reading'),
  lex('idiom', 'C1.1', 'in the long run', 'Over a long period of time.', 'Daily practice pays off in the long run.', 'Writing'),
  lex('idiom', 'C2', 'bite the bullet', 'Accept something difficult and do it.', 'He bit the bullet and gave the speech.', 'Speaking'),
]

export const BUILTIN_PRONUNCIATION_BANK: readonly PronunciationBankEntry[] = [
  pron('phoneme', 'A1.1', '/ɪk/ — short i + final k', '/ɪk/', ['kick / cake', 'pick / peak', 'sick / seek'], ['Kick the ball.', 'Pick a card.', 'I feel sick.']),
  pron('phoneme', 'A1.2', 'Final consonants /p, t, k/', 'final stops', ['cap / cab', 'back / bag', 'write / ride'], ['Stop the bus.', 'I like cats.', 'This is a red book.']),
  pron('phoneme', 'A2.1', 'Aspirated /p, t, k/', 'initial p/t/k', ['pin / bin', 'ten / den', 'coat / goat'], ['Please pass the pen.', 'Two tickets, please.', 'Keep the cup.']),
  pron('phoneme', 'B1.1', 'Flap T (American water)', 'flap t /ɾ/', ['water / waiter', 'better / bedder', 'write / ride'], ['A bottle of water.', 'This one is better.', 'Let’s meet in the city.']),
  pron('phoneme', 'B2.1', 'Th sounds /θ/ and /ð/', 'th', ['think / sink', 'three / tree', 'they / day'], ['I think this is three.', 'They live there.', 'Thank you for the help.']),
  pron('phoneme', 'C1.1', 'Vowel length /iː/ vs /ɪ/', 'long vs short i', ['ship / sheep', 'bit / beat', 'live / leave'], ['The sheep is on the ship.', 'Please leave the seat.', 'I bit into the sweet fruit.']),
  pron('minimal-pair', 'A1.1', '/ɪ/ vs /iː/', 'short i vs long ee', ['sit / seat', 'live / leave', 'chip / cheap'], ['Sit in the seat.', 'Live and learn.', 'The chips are cheap.']),
  pron('minimal-pair', 'A2.2', '/b/ vs /p/', 'voiced b vs p', ['back / pack', 'big / pig', 'robe / rope'], ['The big pig ran back.', 'Pack your bag.', 'Hold the rope.']),
  pron('minimal-pair', 'B1.2', '/l/ vs /r/', 'liquid l vs r', ['light / right', 'glass / grass', 'play / pray'], ['Turn right at the light.', 'The glass is on the grass.', 'Let’s play a game.']),
  pron('minimal-pair', 'C1.1', 'Schwa vs strong vowel', 'weak forms', ['for / four', 'to / two', 'can / can’t'], ['Wait for four minutes.', 'I can swim, but I can’t run.', 'Nice to meet you.']),
  pron('stress', 'A2.1', 'Word stress — two syllables', 'stress placement', ['REcord (noun) / reCORD (verb)', 'PREsent / preSENT', 'OBject / obJECT'], ['I sent a present.', 'Please present your idea.', 'Look at the object.']),
  pron('stress', 'B1.1', 'Sentence stress — content words', 'sentence stress', ['I WANT to go HOME.', 'She STUDIES every NIGHT.', 'We NEED more TIME.'], ['I want to go home.', 'She studies every night.', 'We need more time.']),
  pron('stress', 'B2.1', 'Contrastive stress', 'emphasis', ['I said BLUE, not green.', 'SHE called, not him.', 'I want THIS one.'], ['I said blue, not green.', 'She called, not him.', 'I want this one.']),
  pron('stress', 'C1.2', 'Intonation — polite requests', 'rises and falls', ['Could you help me?', 'Would you mind waiting?', 'Do you think that’s right?'], ['Could you help me with this?', 'Would you mind waiting a moment?', 'Do you think that’s right?']),
  pron('linking', 'B1.1', 'Linking consonant to vowel', 'connected speech', ['turn it off → tur-ni-toff', 'an apple → a-napple', 'pick it up → pi-ki-tup'], ['Turn it off.', 'I ate an apple.', 'Pick it up.']),
  pron('linking', 'B2.2', 'Flap T + linking in phrases', 'flap t /ɾ/ + linking', ['get a better offer', 'a lot of water', 'sort it out'], ['Get a better offer.', 'A lot of water.', 'Sort it out.']),
  pron('linking', 'C1.1', 'Weak forms in connected speech', 'schwa in function words', ['a cup of tea → a cuppa tea', 'fish and chips → fish ’n’ chips', 'want to → wanna'], ['A cup of tea, please.', 'Fish and chips for lunch.', 'Do you want to come?']),
  pron('phoneme', 'B2.2', 'Glottal stop /t/ in British speech', 'glottal t', ['water / wa’er', 'button / bu’on', 'better / be’er'], ['A bottle of water.', 'Press the button.', 'That’s better.']),
  pron('phoneme', 'C2', 'Connected speech — elision', 'sound deletion', ['next day → nex day', 'friendship → frienship', 'mashed potatoes → mash potatoes'], ['See you next day.', 'Our friendship grew.', 'We had mashed potatoes.']),
  pron('stress', 'C2', 'Stress shift in word families', 'stress shift', ['PHOtograph / photOGraphy / photoGRAPHic', 'ECOnomy / ecoNOMic', 'POLitics / poLITical'], ['She studied photography.', 'The economy is growing.', 'It is a political question.']),
]

export const BUILTIN_GRAMMAR_BANK: readonly GrammarBankEntry[] = [
  gram('Noun', 'A1.1', 'Countable & uncountable nouns', 'Countable nouns have plurals; uncountable nouns usually do not.', ['two books', 'some water', 'a lot of information']),
  gram('Noun', 'B1.2', 'Noun phrases & modifiers', 'Nouns can be expanded with articles, adjectives and prepositional phrases.', ['a small café near the station', 'the teacher’s clear explanation']),
  gram('Noun', 'C1.1', 'Nominalisation', 'Verbs and adjectives can be turned into nouns for formal writing.', ['The decision was made after discussion.', 'Her ability to adapt impressed us.']),
  gram('Pronoun', 'A1.2', 'Subject & object pronouns', 'Use subject pronouns before the verb and object pronouns after it.', ['She called me.', 'They invited us to dinner.']),
  gram('Pronoun', 'B1.1', 'Relative pronouns', 'who, which, that and whose connect a clause to a noun.', ['The student who won is my friend.', 'This is the book that helped me.']),
  gram('Pronoun', 'C1.2', 'Referencing with this / these / such', 'Demonstratives and such link ideas across sentences.', ['Such results are surprising.', 'This suggests a wider problem.']),
  gram('Verb', 'A1.1', 'Present simple', 'Use the present simple for habits, facts and routines.', ['I study English every day.', 'She works at a bank.']),
  gram('Verb', 'A2.2', 'Past simple & past continuous', 'Use the past simple for finished actions and past continuous for background actions.', ['I was cooking when he arrived.', 'We visited Yangon last year.']),
  gram('Verb', 'B2.1', 'Present perfect continuous', 'Focus on the duration or ongoing nature of an activity up to now.', ['I have been learning English for two years.', 'It has been raining all morning.']),
  gram('Verb', 'C1.1', 'Modal perfects', 'should have / could have / might have express past judgement or speculation.', ['You should have told me earlier.', 'She might have missed the bus.']),
  gram('Adjective', 'A1.2', 'Adjective position & order', 'Adjectives usually go before a noun or after be.', ['a beautiful old house', 'The house is beautiful.']),
  gram('Adjective', 'B1.1', 'Comparative & superlative', 'Use -er/-est or more/most; irregular forms need memorising.', ['better / the best', 'more interesting / the most interesting']),
  gram('Adjective', 'B2.2', 'Participial adjectives', '-ed adjectives describe feelings; -ing adjectives describe the cause.', ['I am interested in the topic.', 'The lesson was interesting.']),
  gram('Adverb', 'A1.2', 'Adverbs of frequency', 'They usually come before the main verb and after be.', ['I always drink tea.', 'She is never late.']),
  gram('Adverb', 'B1.2', 'Linking adverbs', 'However, therefore and moreover connect ideas between sentences.', ['It was raining; however, we went out.', 'Therefore, we changed the plan.']),
  gram('Adverb', 'C1.1', 'Hedging adverbs', 'Slightly, arguably and apparently soften claims.', ['The results are slightly higher.', 'This is arguably the best option.']),
  gram('Preposition', 'A1.1', 'Prepositions of time & place', 'in, on and at are used with times and places.', ['at 7 p.m.', 'on Monday', 'in Yangon']),
  gram('Preposition', 'B1.1', 'Dependent prepositions', 'Some verbs and adjectives are followed by specific prepositions.', ['interested in', 'good at', 'depend on']),
  gram('Preposition', 'B2.1', 'Prepositional phrases in formal style', 'Phrases such as in terms of and with regard to organise formal writing.', ['In terms of cost, it is affordable.', 'With regard to your email, I agree.']),
  gram('Conjunction', 'A1.1', 'and / but / or / because', 'Basic conjunctions join words, phrases and clauses.', ['I like tea and coffee.', 'I stayed home because it rained.']),
  gram('Conjunction', 'B1.1', 'although / however / so that', 'Use contrast and purpose connectors accurately.', ['Although it was late, we kept working.', 'I spoke slowly so that everyone could understand.']),
  gram('Conjunction', 'C1.1', 'Inversion after negative adverbials', 'After hardly, seldom and not only, invert the subject and auxiliary.', ['Hardly had I sat down when the phone rang.', 'Not only did she pass, but she also got the top mark.']),
  gram('Interjection', 'A1.1', 'Everyday interjections', 'Short words express surprise, agreement or hesitation.', ['Oh! I see.', 'Well, let’s start.', 'Wow, that’s great!']),
  gram('Interjection', 'B1.1', 'Discourse markers as interjections', 'Well, actually and you know manage conversation flow.', ['Well, it depends.', 'Actually, I agree with you.']),
  gram('Interjection', 'B2.2', 'Formal vs informal exclamations', 'Choose expressions that fit the register of the situation.', ['What a surprise!', 'How disappointing.', 'That’s quite remarkable.']),
]

export const BUILTIN_KNOWLEDGE_BANKS: readonly BankEntry[] = [
  ...BUILTIN_LEXICAL_BANK,
  ...BUILTIN_PRONUNCIATION_BANK,
  ...BUILTIN_GRAMMAR_BANK,
]

export function builtInBankEntries(bank: BankEntry['bank']): BankEntry[] {
  return BUILTIN_KNOWLEDGE_BANKS.filter((entry) => entry.bank === bank)
}

/** Plain-text summary used when inserting a bank entry into a topic block. */
export function bankEntryInsertText(entry: BankEntry): { title: string; focus: string; notes: string } {
  if (entry.bank === 'lexical') {
    return {
      title: `Vocabulary — ${entry.term}`,
      focus: entry.meaning,
      notes: entry.example ? `Example: ${entry.example}` : '',
    }
  }
  if (entry.bank === 'pronunciation') {
    return {
      title: `Pronunciation — ${entry.title}`,
      focus: entry.targetSound,
      notes: [
        entry.minimalPairs?.length ? `Minimal pairs: ${entry.minimalPairs.join(', ')}` : '',
        entry.examplePhrases?.length ? `Phrases: ${entry.examplePhrases.join(' · ')}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
    }
  }
  return {
    title: `Grammar — ${entry.pos}: ${entry.title}`,
    focus: entry.explanation,
    notes: entry.examples.length ? `Examples: ${entry.examples.join(' · ')}` : '',
  }
}
