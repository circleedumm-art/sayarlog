import type { Skill, SubskillCheck } from '../types'

/**
 * Lightweight bilingual helpers for student-facing share output.
 * Internal error tags, flagged L1 notes and private teacher memos are never
 * rendered through these helpers — the share flow only passes green wins,
 * topics and focus labels.
 */
export type ShareLang = 'en' | 'my'

export const SHARE_LANG_LABELS: Record<ShareLang, string> = {
  en: 'English',
  my: 'မြန်မာ',
}

const SUBSKILL_LABELS_MY: Record<string, string> = {
  // Speaking
  'speaking-lexical': 'ဝေါဟာရ ရွေးချယ်အသုံးချနိုင်မှု',
  'speaking-pronunciation': 'အသံထွက် ရှင်းလင်းမှု',
  'speaking-fluency': 'ပြောဆိုမှု ချောမွေ့မှု',
  'speaking-coherence': 'ဆက်စပ်ပြောဆိုနိုင်မှု',
  'speaking-collocations': 'စကားလုံး တွဲဖက်သုံးနှုန်းမှု',
  'speaking-phrasal-verbs': 'Phrasal verbs သုံးနှုန်းမှု',
  'speaking-pattern-recall': 'အင်္ဂလိပ်စကားပုံစံ ပြန်လည်အသုံးချနိုင်မှု',
  'speaking-connected-speech': 'စကားလုံးများ ချိတ်ဆက်ပြောဆိုမှု',
  'speaking-discourse-markers': 'စကားချိတ်ဆက်သည့် စကားလုံးများ အသုံးပြုမှု',
  'speaking-functional-dialogue': 'နေ့စဉ်အခြေအနေ စကားပြောဆွေးနွေးမှု',
  'speaking-turn-taking': 'အလှည့်ကျပြောဆိုခြင်းနှင့် ပြန်လည်ရှင်းလင်းစေခြင်း',
  // Grammar
  'grammar-target-form': 'သင်ခန်းစာ သဒ္ဒါပုံစံ တိကျမှု',
  'grammar-word-order': 'ဝါကျဖွဲ့စည်းပုံနှင့် စကားလုံးအစီအစဉ်',
  'grammar-tense-aspect': 'ကာလနှင့် ကြိယာပုံစံ တစ်သမတ်တည်းဖြစ်မှု',
  'grammar-sva': 'ကတ္တားနှင့် ကြိယာ ကိုက်ညီမှု',
  'grammar-clauses': 'ဆက်စပ်ဝါကျများ အသုံးပြုမှု',
  'grammar-l1-transfer': 'မိခင်ဘာသာ လွှမ်းမိုးမှု ထိန်းချုပ်နိုင်မှု',
  'grammar-articles': 'Articles နှင့် အရေအတွက်ပြ စကားလုံးများ',
  'grammar-questions-negatives': 'မေးခွန်းများနှင့် ငြင်းဆိုဝါကျများ',
  'grammar-prepositions': 'Prepositions နှင့် သဒ္ဒါဆိုင်ရာ တွဲဖက်စကားလုံးများ',
  'grammar-functional-dialogue': 'နေ့စဉ်စကားပြောတွင် သဒ္ဒါအသုံးချမှု',
  // Vocabulary
  'vocab-range-register': 'ဝေါဟာရ အကျယ်အဝန်းနှင့် အသုံးပုံစံ',
  'vocab-context': 'အခြေအနေနှင့် ကိုက်ညီသော စကားလုံးရွေးချယ်မှု',
  'vocab-collocation': 'စကားလုံးတွဲဖက်မှု',
  'vocab-retention': 'ယခင်သင်ခန်းစာမှ ဝေါဟာရ ပြန်လည်အသုံးချမှု',
  'vocab-phrasal-verbs': 'Phrasal verbs များကို အခြေအနေတွင် အသုံးချမှု',
  'vocab-discourse-markers': 'စကားချိတ်ဆက်သည့် စကားလုံးများနှင့် စကားစုများ',
  'vocab-thought-pattern': 'အင်္ဂလိပ်စဉ်းစားပုံစံ ပြန်လည်အသုံးချမှု',
  'vocab-functional-chunks': 'နေ့စဉ်အခြေအနေအတွက် အသင့်သုံးစကားစုများ',
  'vocab-word-formation': 'စကားလုံးမိသားစုနှင့် ဖွဲ့စည်းပုံ',
  // Reading
  'reading-main-idea': 'အဓိကအယူအဆနှင့် အသေးစိတ်အချက်များ',
  'reading-inference': 'သွယ်ဝိုက်အဓိပ္ပာယ် ကောက်ချက်ချနိုင်မှု',
  'reading-lexical-guess': 'အခြေအနေမှ စကားလုံးအသစ် အဓိပ္ပာယ်ခန့်မှန်းမှု',
  'reading-prosody': 'အသံထွက်ဖတ်ဆိုမှု ချောမွေ့မှု',
  'reading-discourse-markers': 'စကားချိတ်ဆက်မှုနှင့် ဝါကျဆက်စပ်မှု',
  'reading-scanning': 'တိကျသောအချက်အလက် လျင်မြန်စွာရှာဖွေမှု',
  'reading-l1-transfer': 'အင်္ဂလိပ်ဝါကျဖွဲ့စည်းပုံဖြင့် ဖတ်ရှုနားလည်မှု',
  'reading-critical': 'စာသားအပေါ် ဝေဖန်သုံးသပ်ခြင်းနှင့် တုံ့ပြန်ခြင်း',
  // Listening
  'listening-literal': 'တိုက်ရိုက်အချက်အလက် နားလည်မှု',
  'listening-intent': 'ပြောသူ၏ ရည်ရွယ်ချက်နှင့် သဘောထား',
  'listening-connected-speech': 'ချိတ်ဆက်ပြောဆိုသော စကားလုံးများ နားလည်မှု',
  'listening-response': 'မှတ်စုယူခြင်းနှင့် တုံ့ပြန်မှု တိကျမှု',
  'listening-discourse-markers': 'စကားချိတ်ဆက်သည့် အချက်ပြစကားလုံးများ',
  'listening-sound-contrasts': 'K/P/T/Th အသံနှင့် အဆုံးသံများ ခွဲခြားနားထောင်နိုင်မှု',
  'listening-functional-dialogue': 'နေ့စဉ်အခြေအနေ စကားပြောများ နားလည်မှု',
  'listening-gist': 'အဓိကအယူအဆ နားလည်မှု',
  // Writing
  'writing-task': 'သင်ခန်းစာတာဝန် ပြီးမြောက်မှု',
  'writing-organisation': 'ဖွဲ့စည်းပုံနှင့် စကားချိတ်ဆက်မှု',
  'writing-mechanics': 'စာလုံးပေါင်းနှင့် သင်္ကေတ သတ်ပုံ',
  'writing-target-structures': 'သင်ခန်းစာ သဒ္ဒါနှင့် ဝေါဟာရ တိကျမှု',
  'writing-articles': 'Articles နှင့် အရေအတွက်ပြ စကားလုံးများ',
  'writing-tense-consistency': 'ကာလ တစ်သမတ်တည်းဖြစ်မှု',
  'writing-word-order': 'စကားလုံးအစီအစဉ်နှင့် မိခင်ဘာသာလွှမ်းမိုးမှု ထိန်းချုပ်ခြင်း',
  'writing-discourse-markers': 'စကားချိတ်ဆက်သည့် စကားလုံးများ အသုံးပြုမှု',
  'writing-functional': 'နေ့စဉ်အခြေအနေအတွက် အသုံးဝင်စာရေးခြင်း',
}

export const SKILL_LABELS_MY: Record<Skill, string> = {
  Speaking: 'စကားပြောခြင်း',
  Grammar: 'သဒ္ဒါ',
  Vocabulary: 'ဝေါဟာရ',
  Reading: 'ဖတ်ရှုခြင်း',
  Listening: 'နားထောင်ခြင်း',
  Writing: 'ရေးသားခြင်း',
}

export function skillLabel(skill: Skill, lang: ShareLang): string {
  return lang === 'my' ? (SKILL_LABELS_MY[skill] ?? skill) : skill
}

/** Translate a sub-skill label to natural Burmese when a known id exists. */
export function subskillLabel(
  check: Pick<SubskillCheck, 'id' | 'label'> | string,
  lang: ShareLang,
): string {
  if (lang === 'en') return typeof check === 'string' ? check : check.label
  const key = typeof check === 'string' ? check : check.id
  if (key && SUBSKILL_LABELS_MY[key]) return SUBSKILL_LABELS_MY[key]
  // Tolerate legacy/custom checks whose id is missing by matching the English label.
  if (typeof check !== 'string') {
    const match = Object.entries(SUBSKILL_LABELS_MY).find(([, value]) => value === check.label)
    if (match) return check.label
  }
  return typeof check === 'string' ? check : check.label
}

export function myanmarCheckLabel(check: Pick<SubskillCheck, 'id' | 'label'>): string {
  return SUBSKILL_LABELS_MY[check.id] ?? check.label
}

export interface ShareCardCopy {
  brandSubtitle: string
  cefr: (level: string, subLevel?: string) => string
  target: (level: string) => string
  unassignedSchool: string
  statLabels: {
    average: string
    sessions: string
    strongest: string
    attendance: string
  }
  trendTitle: string
  trendNote: (count: number) => string
  noTrend: string
  assessedSkillsTitle: string
  noSkills: string
  winsTitle: string
  noWins: string
  focusTitle: string
  focusFallback: string
  notesTitle: string
  footerLeft: string
  footerNotesIncluded: string
  footerNotesOmitted: string
  dateLocale: string
  fontStack: string
}

export const SHARE_CARD_COPY: Record<ShareLang, ShareCardCopy> = {
  en: {
    brandSubtitle: 'Progress snapshot',
    cefr: (level, subLevel) => `CEFR ${level}${subLevel ? ` · ${subLevel}` : ''}`,
    target: (level) => `Target ${level}`,
    unassignedSchool: 'Unassigned school',
    statLabels: {
      average: 'Overall average',
      sessions: 'Sessions logged',
      strongest: 'Strongest skill',
      attendance: 'Attendance',
    },
    trendTitle: 'Progress trend',
    trendNote: (count) =>
      count > 0
        ? `Overall score · last ${count} assessed session${count === 1 ? '' : 's'}`
        : 'No assessed sessions yet',
    noTrend: 'Log a scored session to see the trend appear here.',
    assessedSkillsTitle: 'Assessed skills',
    noSkills: 'No skills have been assessed yet — unassessed skills are left off this card.',
    winsTitle: 'Top green wins',
    noWins: 'No green ratings yet.',
    focusTitle: 'Next-class focus',
    focusFallback: 'Keep building the current focus skills.',
    notesTitle: 'Teacher notes',
    footerLeft: 'SayarLog · Calm records for thoughtful teaching',
    footerNotesIncluded: 'Teacher notes included by choice',
    footerNotesOmitted: 'Private memos & internal error tags omitted',
    dateLocale: 'en-GB',
    fontStack: '"Plus Jakarta Sans", Inter, "Noto Sans Myanmar", "Padauk", ui-sans-serif, sans-serif',
  },
  my: {
    brandSubtitle: 'တိုးတက်မှု ခြုံငုံသုံးသပ်ချက်',
    cefr: (level, subLevel) => `CEFR ${level}${subLevel ? ` · ${subLevel}` : ''}`,
    target: (level) => `ပန်းတိုင် ${level}`,
    unassignedSchool: 'ကျောင်း မသတ်မှတ်ရသေးပါ',
    statLabels: {
      average: 'ပျမ်းမျှအမှတ်',
      sessions: 'မှတ်တမ်းတင်ထားသော ကြိမ်',
      strongest: 'အားသာသော ကျွမ်းကျင်မှု',
      attendance: 'တက်ရောက်မှု',
    },
    trendTitle: 'တိုးတက်မှု လမ်းကြောင်း',
    trendNote: (count) =>
      count > 0
        ? `စုစုပေါင်းအမှတ် · နောက်ဆုံး ${count} ကြိမ် သုံးသပ်ချက်`
        : 'သုံးသပ်ထားသော ကြိမ် မရှိသေးပါ',
    noTrend: 'အမှတ်ပေးထားသော သင်ခန်းစာတစ်ခု မှတ်တမ်းတင်လျှင် တိုးတက်မှုလမ်းကြောင်း ဒီနေရာတွင် ပေါ်လာမည်။',
    assessedSkillsTitle: 'သုံးသပ်ပြီး ကျွမ်းကျင်မှုများ',
    noSkills: 'ကျွမ်းကျင်မှု မသုံးသပ်ရသေးပါ — မသုံးသပ်ရသေးသော ကျွမ်းကျင်မှုများကို ဤကတ်တွင် မထည့်ပါ။',
    winsTitle: 'ထူးချွန်သော အချက်များ',
    noWins: 'စိမ်းလန်းအမှတ် မရှိသေးပါ။',
    focusTitle: 'နောက်တစ်ခေါင်း အာရုံစိုက်ရန်',
    focusFallback: 'လက်ရှိ အာရုံစိုက်ရမည့် ကျွမ်းကျင်မှုများကို ဆက်လက်တည်ဆောက်ပါ။',
    notesTitle: 'ဆရာမှတ်စု',
    footerLeft: 'SayarLog · ဂရုတစိုက် သင်ကြားမှုအတွက် မှတ်တမ်း',
    footerNotesIncluded: 'ဆရာမှတ်စုများကို ရွေးချယ်ထည့်ထားသည်',
    footerNotesOmitted: 'ကိုယ်ပိုင်မှတ်စုနှင့် အတွင်းပိုင်း အမှားအမှတ်များ ဖယ်ထားသည်',
    dateLocale: 'en-GB',
    fontStack:
      '"Plus Jakarta Sans", Inter, "Noto Sans Myanmar", "Padauk", "Myanmar Text", ui-sans-serif, sans-serif',
  },
}

/** Copy for the saved-session recap on the Log Session screen. */
export const RECAP_LABELS: Record<
  ShareLang,
  {
    greenWins: string
    noGreen: string
    nextFocus: string
    cue: string
    sessionFallback: string
    continueFocus: string
    copyRecap: string
    copied: string
    topic: string
  }
> = {
  en: {
    greenWins: 'Green wins',
    noGreen: 'No green ratings this session',
    nextFocus: 'Next focus',
    cue: 'Cue',
    sessionFallback: 'Session',
    continueFocus: 'Continue with the current focus skills',
    copyRecap: 'Copy recap',
    copied: 'Copied recap',
    topic: 'Topic',
  },
  my: {
    greenWins: 'ကောင်းမွန်သောအချက်များ',
    noGreen: 'ဒီနေ့ စိမ်းလန်းအမှတ် မရှိသေးပါ',
    nextFocus: 'နောက်တစ်ခေါင်း အာရုံစိုက်ရန်',
    cue: 'နောက်တစ်ခွန်း သတိပေးချက်',
    sessionFallback: 'သင်ခန်းစာ',
    continueFocus: 'လက်ရှိ အာရုံစိုက်ရမည့် ကျွမ်းကျင်မှုများကို ဆက်လက်လေ့ကျင့်ပါ',
    copyRecap: 'အနှစ်ချုပ် ကူးယူရန်',
    copied: 'ကူးယူပြီးပါပြီ',
    topic: 'ခေါင်းစဉ်',
  },
}

/** Copy for the 3-line Telegram recap. */
export const TELEGRAM_RECAP_LABELS: Record<
  ShareLang,
  {
    topic: string
    wins: string
    nextFocus: string
    defaultTopic: string
    defaultWins: string
    defaultFocus: string
  }
> = {
  en: {
    topic: 'Topic',
    wins: 'Wins',
    nextFocus: 'Next focus',
    defaultTopic: 'Progress check-in',
    defaultWins: 'Building confidence step by step',
    defaultFocus: 'Keep practising the current focus skills',
  },
  my: {
    topic: 'ခေါင်းစဉ်',
    wins: 'ထူးချွန်မှုများ',
    nextFocus: 'နောက်တစ်ခွန်း အာရုံစိုက်ရန်',
    defaultTopic: 'တိုးတက်မှု သုံးသပ်ချက်',
    defaultWins: 'ယုံကြည်မှုကို တစ်ဆင့်ချင်း တည်ဆောက်နေသည်',
    defaultFocus: 'လက်ရှိ အာရုံစိုက်ရမည့် ကျွမ်းကျင်မှုများကို ဆက်လက်လေ့ကျင့်ပါ',
  },
}
