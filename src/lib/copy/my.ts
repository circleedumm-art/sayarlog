/**
 * ---------------------------------------------------------------------------
 * CENTRAL BURMESE COPY SLOT · src/lib/copy/my.ts
 * ---------------------------------------------------------------------------
 * Every Burmese (Myanmar Unicode) string used by the UI, the recap/Telegram
 * output and the PNG report cards lives here — and only here. English copy
 * stays in `src/lib/i18n.ts`; this file is the single Myanmar slot.
 *
 * ⚠️  PLACEHOLDER COPY — NEEDS A VERIFIED REWRITE
 * The values below are a working draft. They have not been reviewed by a
 * native Burmese-speaking teacher. Replace the strings (keep every key and
 * any `{n}`/`${…}` interpolation intact) with verified copy — nothing else in
 * the app has to change.
 *
 * Conventions:
 *  • Keep template functions (`trendNote`, `minutes`, `cefr`, `target`,
 *    `levelLine`) as functions so counts and levels stay interpolated.
 *  • Burmese text is rendered through `.font-myanmar` / `.my-safe`, which add
 *    safe line-height and padding so stacked diacritics never clip.
 *  • Do not translate student names, school tags or free-text teacher notes.
 * ---------------------------------------------------------------------------
 */
import type { AttendanceStatus, Skill } from '../../types'
import type { RecapCopy, ReportCopy, TelegramRecapCopy } from '../i18n'

/** Machine-readable marker so the copy slot can be audited / flagged in UI. */
export const MY_COPY_STATUS = 'placeholder-needs-review' as const

export const MY_COPY = {
  status: MY_COPY_STATUS,
  /** Label used in the EN / မြန်မာ language switch. */
  shareLangLabel: 'မြန်မာ',

  /** Core skill names. */
  skillLabels: {
    Speaking: 'စကားပြောခြင်း',
    Grammar: 'သဒ္ဒါ',
    Vocabulary: 'ဝေါဟာရ',
    Reading: 'ဖတ်ရှုခြင်း',
    Listening: 'နားထောင်ခြင်း',
    Writing: 'ရေးသားခြင်း',
  } satisfies Record<Skill, string>,

  /** Sub-skill checklist labels, keyed by the stable template id. */
  subskillLabels: {
    // Speaking
    'speaking-lexical': 'ဝေါဟာရ ရွေးချယ်အသုံးချနိုင်မှု',
    'speaking-pronunciation': 'အသံထွက် ရှင်းလင်းမှု',
    'speaking-final-consonants': 'အဆုံးဗျည်းသံများ ထွင်းထွက်မှု',
    'speaking-aspiration': 'K/P/T/Th အသံများ လွှတ်ထုတ်မှု',
    'speaking-vowel-quality': 'သရအရှည်နှင့် အရည်အသွေး',
    'speaking-stress-intonation': 'စကားလုံးအလေးနှင့် အသံအတက်အကျ',
    'speaking-self-correction': 'ကိုယ်တိုင် ပြန်လည်ပြုပြင်မှု',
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
    'grammar-be-verb': '“be” ကြိယာ အသုံးပြုမှု',
    'grammar-relative-clauses': 'ဆက်စပ်ဝါကျ (relative clauses) အသုံးပြုမှု',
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
  } satisfies Record<string, string>,

  /** Saved-session recap on the Log Session screen. */
  recap: {
    greenWins: 'ကောင်းမွန်သောအချက်များ',
    noGreen: 'ဒီနေ့ စိမ်းလန်းအမှတ် မရှိသေးပါ',
    nextFocus: 'နောက်တစ်ခေါင်း အာရုံစိုက်ရန်',
    cue: 'နောက်တစ်ခွန်း သတိပေးချက်',
    sessionFallback: 'သင်ခန်းစာ',
    continueFocus: 'လက်ရှိ အာရုံစိုက်ရမည့် ကျွမ်းကျင်မှုများကို ဆက်လက်လေ့ကျင့်ပါ',
    copyRecap: 'အနှစ်ချုပ် ကူးယူရန်',
    copied: 'ကူးယူပြီးပါပြီ',
    topic: 'ခေါင်းစဉ်',
  } satisfies RecapCopy,

  /** Three-line Telegram recap. */
  telegramRecap: {
    topic: 'ခေါင်းစဉ်',
    wins: 'ထူးချွန်မှုများ',
    nextFocus: 'နောက်တစ်ခွန်း အာရုံစိုက်ရန်',
    defaultTopic: 'တိုးတက်မှု သုံးသပ်ချက်',
    defaultWins: 'ယုံကြည်မှုကို တစ်ဆင့်ချင်း တည်ဆောက်နေသည်',
    defaultFocus: 'လက်ရှိ အာရုံစိုက်ရမည့် ကျွမ်းကျင်မှုများကို ဆက်လက်လေ့ကျင့်ပါ',
  } satisfies TelegramRecapCopy,

  /** PNG report cards (Overall Progress + Daily Session). */
  report: {
    brandSubtitle: 'သင်ယူမှု အစီရင်ခံစာ',
    overallTitle: 'တိုးတက်မှု ခြုံငုံသုံးသပ်ချက်',
    dailyTitle: 'နေ့စဉ် သင်ခန်းစာ အစီရင်ခံစာ',
    overallBadge: 'တိုးတက်မှုကတ်',
    dailyBadge: 'သင်ခန်းစာကတ်',
    preparedBy: 'ပြုစုသူ',
    updatedOn: 'နောက်ဆုံးမွမ်းမံ',
    levelLabel: 'အဆင့်',
    targetLabel: 'ပန်းတိုင်',
    groupLabel: 'အုပ်စု',
    unassignedGroup: 'အုပ်စု မသတ်မှတ်ရသေးပါ',
    overallAverage: 'ပျမ်းမျှအမှတ်',
    sessionsLogged: 'မှတ်တမ်းတင်ထားသော ကြိမ်',
    attendance: 'တက်ရောက်မှု',
    assessedSkills: 'သုံးသပ်ပြီး ကျွမ်းကျင်မှုများ',
    noSkills:
      'ကျွမ်းကျင်မှု မသုံးသပ်ရသေးပါ — မသုံးသပ်ရသေးသော ကျွမ်းကျင်မှုများကို ဤကတ်တွင် မပြပါ။',
    progressTrend: 'တိုးတက်မှု လမ်းကြောင်း',
    trendNote: (count) =>
      count > 0
        ? `စုစုပေါင်းအမှတ် · နောက်ဆုံး ${count} ကြိမ် သုံးသပ်ချက်`
        : 'သုံးသပ်ထားသော ကြိမ် မရှိသေးပါ',
    noTrend:
      'အမှတ်ပေးထားသော သင်ခန်းစာတစ်ခု မှတ်တမ်းတင်လျှင် တိုးတက်မှုလမ်းကြောင်း ဒီနေရာတွင် ပေါ်လာမည်။',
    keyStrengths: 'ထူးချွန်သော အချက်များ',
    noStrengths:
      'စိမ်းလန်းအမှတ် မရှိသေးပါ — သင်ခန်းစာများ များလာလျှင် အားသာချက်များ ပေါ်လာမည်။',
    targetTitle: 'ပန်းတိုင်',
    targetFallback: 'လက်ရှိ အာရုံစိုက်ရမည့် ကျွမ်းကျင်မှုများကို ဆက်လက်တည်ဆောက်ပါ။',
    daily: {
      duration: 'ကြာချိန်',
      minutes: (count) => `${count} မိနစ်`,
      lessonTopic: 'သင်ခန်းစာ ခေါင်းစဉ်',
      noTopic: 'သင်ခန်းစာ ခေါင်းစဉ် မမှတ်တမ်းတင်ထားပါ',
      attendanceLabel: 'တက်ရောက်မှု',
      skillsTitle: 'ယနေ့ သုံးသပ်ချက်',
      noSkills:
        'ယနေ့ သင်ခန်းစာတွင် အမှတ်ပေးထားသော ကျွမ်းကျင်မှု မရှိပါ (တက်ရောက်မှုသာ)။',
      winsTitle: 'ယနေ့ ထူးချွန်ချက်များ',
      noWins: 'ယနေ့ စိမ်းလန်းအမှတ် မရှိသေးပါ။',
      homework: 'အိမ်စာ',
      noHomework: 'အိမ်စာ မှတ်စု မရှိပါ',
      nextCue: 'နောက်တစ်ခေါင်း သတိပေးချက်',
      noCue: 'နောက်တစ်ခေါင်း သတိပေးချက် မရှိပါ',
      nextLesson: 'နောက်တစ်ခေါင်း သင်ခန်းစာ',
      noNextLesson: 'နောက်တစ်ခေါင်း သင်ခန်းစာ မသတ်မှတ်ရသေးပါ',
    },
    attendanceStatus: {
      present: 'တက်ရောက်သည်',
      late: 'နောက်ကျသည်',
      excused: 'ခွင့်ပြုထားသည်',
      absent: 'မတက်ရောက်ပါ',
    } satisfies Record<AttendanceStatus, string>,
    notesTitle: 'ဆရာမှတ်စု',
    errorFlagsTitle: 'အတွင်းပိုင်း အမှားအမှတ်များ',
    noErrorFlags: 'အမှားအမှတ် မရှိပါ။',
    footerLeft: 'SayarLog · ဂရုတစိုက် သင်ကြားမှုအတွက် မှတ်တမ်း',
    footerNotesIncluded: 'ဆရာမှတ်စုများကို ရွေးချယ်ထည့်ထားသည်',
    footerNotesOmitted: 'ကိုယ်ပိုင်မှတ်စုများ ဖယ်ထားသည်',
    footerFlagsIncluded: 'အတွင်းပိုင်း အမှားအမှတ်များကို ရွေးချယ်ပြထားသည်',
    footerFlagsHidden: 'အတွင်းပိုင်း အမှားအမှတ်များ ဖယ်ထားသည်',
    cefr: (level) => `CEFR ${level}`,
    target: (level) => `ပန်းတိုင် ${level}`,
    caption: {
      progressHeading: 'တိုးတက်မှု အစီရင်ခံစာ',
      dailyHeading: 'နေ့စဉ် သင်ခန်းစာ အစီရင်ခံစာ',
      average: 'ပျမ်းမျှအမှတ်',
      levelLine: (level, target) => `အဆင့် ${level} → ပန်းတိုင် ${target}`,
      strengths: 'အားသာချက်များ',
      target: 'ပန်းတိုင်',
      topic: 'သင်ခန်းစာ ခေါင်းစဉ်',
      attendance: 'တက်ရောက်မှု',
      skills: 'ယနေ့ သုံးသပ်ချက်',
      wins: 'ထူးချွန်ချက်များ',
      homework: 'အိမ်စာ',
      nextCue: 'နောက်တစ်ခွန်း သတိပေးချက်',
      nextLesson: 'နောက်တစ်ခွန်း သင်ခန်းစာ',
      defaultTopic: 'သင်ခန်းစာ ခေါင်းစဉ် မမှတ်တမ်းတင်ထားပါ',
      focusDefault: 'လက်ရှိ အာရုံစိုက်ရမည့် ကျွမ်းကျင်မှုများကို ဆက်လက်တည်ဆောက်ပါ',
    },
    fontStack:
      '"Plus Jakarta Sans", Inter, "Noto Sans Myanmar", "Padauk", "Myanmar Text", ui-sans-serif, sans-serif',
  } satisfies ReportCopy,

  /** Lesson reflection starters shown beside the teacher-notes field. */
  lessonReflectionTemplates: [
    'စာသင်ခန်းထဲမှာ အားသာသွားသည့်အချက် —',
    'နောက်တစ်ခေါင်း ထပ်လေ့ကျင့်ရမည့်အချက် —',
  ] as readonly string[],

  /** Remaining Burmese strings embedded in app screens (placeholders, samples). */
  ui: {
    searchPlaceholder:
      'Search students (English / မြန်မာ), groups, school tags, CEFR levels, focus skills…',
    myanmarFontFamilyLabel: 'Burmese (မြန်မာ) font family',
    myanmarFontSample: 'နမူနာ — ယနေ့ သင်ခန်းစာ ကောင်းမွန်စွာ ပြီးမြောက်ပါသည်။',
    myanmarNamePlaceholder: 'ဥပမာ − သီရိအောင်',
  },
}

export type MyanmarCopy = typeof MY_COPY
