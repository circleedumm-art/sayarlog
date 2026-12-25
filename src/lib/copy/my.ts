/**
 * ---------------------------------------------------------------------------
 * CENTRAL BURMESE COPY SLOT · src/lib/copy/my.ts
 * ---------------------------------------------------------------------------
 * Every Burmese (Myanmar Unicode) string used by the UI, the recap/Telegram
 * output and the PNG report cards lives here — and only here. English copy
 * stays in `src/lib/i18n.ts`; this file is the single Myanmar slot.
 *
 * Conventions:
 *  • Keep template functions (`trendNote`, `minutes`, `cefr`, `target`,
 *    `levelLine`) as functions so counts and levels stay interpolated.
 *  • Burmese text is rendered through `.font-myanmar` / `.my-safe`, which add
 *    safe line-height and padding so stacked diacritics never clip.
 *  • Do not translate student names, school tags or free-text teacher notes.
 * ---------------------------------------------------------------------------
 */
import type { AttendanceStatus, HomeworkStatus, Skill } from '../../types'
import type { RecapCopy, ReportCopy, TelegramRecapCopy } from '../i18n'

/** Machine-readable marker so the copy slot can be audited / flagged in UI. */
export const MY_COPY_STATUS = 'reviewed' as const

export const MY_COPY = {
  status: MY_COPY_STATUS,
  /** Label used in the EN / မြန်မာ language switch. */
  shareLangLabel: 'မြန်မာ',

  /** Core skill names. */
  skillLabels: {
    Speaking: 'စကားပြော',
    Grammar: 'သဒ္ဒါ',
    Vocabulary: 'ဝေါဟာရ',
    Reading: 'စာဖတ်ခြင်း',
    Listening: 'နားထောင်ခြင်း',
    Writing: 'စာရေးခြင်း',
  } satisfies Record<Skill, string>,

  /** Sub-skill checklist labels, keyed by the stable template id. */
  subskillLabels: {
    // Speaking
    'speaking-lexical': 'ဝေါဟာရ ရွေးချယ်အသုံးပြုနိုင်မှု',
    'speaking-pronunciation': 'အသံထွက် ရှင်းလင်းပီသမှု',
    'speaking-final-consonants': 'အဆုံးဗျည်းသံများ ပီပီသသ ထွက်နိုင်မှု',
    'speaking-aspiration': 'K/P/T/Th လေသံ ပီသစွာ ထွက်နိုင်မှု',
    'speaking-vowel-quality': 'သရအသံ အတိုအရှည် မှန်ကန်မှု',
    'speaking-stress-intonation': 'အလေးပေးအသံနှင့် အတက်အကျ မှန်ကန်မှု',
    'speaking-self-correction': 'မှားသွားလျှင် ကိုယ်တိုင် ပြန်ပြင်နိုင်မှု',
    'speaking-fluency': 'စကားပြော သွက်လက်ချောမွေ့မှု',
    'speaking-coherence': 'အကြောင်းအရာ ဆက်စပ်ပြောဆိုနိုင်မှု',
    'speaking-collocations': 'စကားလုံးတွဲဖက် အသုံးအနှုန်း မှန်ကန်မှု',
    'speaking-phrasal-verbs': 'Phrasal verbs သုံးနှုန်းနိုင်မှု',
    'speaking-pattern-recall': 'အင်္ဂလိပ်စကားပြောပုံစံများ ပြန်သုံးနိုင်မှု',
    'speaking-connected-speech': 'စကားလုံးများ ချိတ်ဆက်ပြောဆိုနိုင်မှု',
    'speaking-discourse-markers': 'စကားဆက် စကားလုံးများ အသုံးပြုနိုင်မှု',
    'speaking-functional-dialogue': 'နေ့စဉ်သုံး စကားပြောနိုင်မှု',
    'speaking-turn-taking': 'အလှည့်ကျ ပြောဆိုဆွေးနွေးနိုင်မှု',
    // Grammar
    'grammar-target-form': 'သင်ခန်းစာပါ သဒ္ဒါပုံစံ မှန်ကန်မှု',
    'grammar-word-order': 'ဝါကျဖွဲ့စည်းပုံနှင့် စကားလုံးအစီအစဉ်',
    'grammar-tense-aspect': 'ကာလ (Tense) နှင့် ကြိယာပုံစံ မှန်ကန်မှု',
    'grammar-sva': 'ကတ္တားနှင့် ကြိယာ ကိုက်ညီမှု',
    'grammar-clauses': 'ဝါကျဆက်များ အသုံးပြုနိုင်မှု',
    'grammar-be-verb': '“be” ကြိယာ မှန်ကန်စွာ အသုံးပြုနိုင်မှု',
    'grammar-relative-clauses': 'Relative clauses အသုံးပြုနိုင်မှု',
    'grammar-l1-transfer': 'မြန်မာလို စဉ်းစားပြီး တိုက်ရိုက်ဘာသာပြန်မှု လျှော့ချနိုင်မှု',
    'grammar-articles': 'Articles နှင့် အရေအတွက်ပြ စကားလုံးများ',
    'grammar-questions-negatives': 'အမေးဝါကျနှင့် အငြင်းဝါကျ မှန်ကန်မှု',
    'grammar-prepositions': 'Prepositions နှင့် တွဲဖက်စကားလုံးများ',
    'grammar-functional-dialogue': 'နေ့စဉ်စကားပြောတွင် သဒ္ဒါအသုံးချနိုင်မှု',
    // Vocabulary
    'vocab-range-register': 'ဝေါဟာရ ကြွယ်ဝမှုနှင့် အသုံးအနှုန်း ဆီလျော်မှု',
    'vocab-context': 'အခြေအနေနှင့် လိုက်ဖက်သော စကားလုံးရွေးချယ်မှု',
    'vocab-collocation': 'စကားလုံးတွဲဖက် အသုံးအနှုန်း',
    'vocab-retention': 'အရင်သင်ခန်းစာမှ ဝေါဟာရ ပြန်သုံးနိုင်မှု',
    'vocab-phrasal-verbs': 'Phrasal verbs များကို အခြေအနေအလိုက် သုံးနိုင်မှု',
    'vocab-discourse-markers': 'စကားဆက် စကားလုံးနှင့် စကားစုများ',
    'vocab-thought-pattern': 'အင်္ဂလိပ်လို စဉ်းစားတတ်မှု',
    'vocab-functional-chunks': 'နေ့စဉ်သုံး အသင့်သုံးစကားစုများ',
    'vocab-word-formation': 'စကားလုံးမိသားစုနှင့် ပြောင်းလဲပုံ',
    // Reading
    'reading-main-idea': 'အဓိကအချက်နှင့် အသေးစိတ် နားလည်မှု',
    'reading-inference': 'စာသား၏ ဆိုလိုရင်းကို ခန့်မှန်းနားလည်မှု',
    'reading-lexical-guess': 'စကားလုံးအသစ် အဓိပ္ပာယ်ကို ဝါကျမှ ခန့်မှန်းနိုင်မှု',
    'reading-prosody': 'အသံထွက်ဖတ်ဆိုမှု သွက်လက်ပီသမှု',
    'reading-discourse-markers': 'စာပိုဒ်နှင့် ဝါကျဆက်စပ်မှု နားလည်မှု',
    'reading-scanning': 'လိုအပ်သောအချက်အလက်ကို အမြန်ရှာဖွေနိုင်မှု',
    'reading-l1-transfer': 'အင်္ဂလိပ်ဝါကျဖွဲ့စည်းပုံအတိုင်း နားလည်ဖတ်ရှုနိုင်မှု',
    'reading-critical': 'စာသားအပေါ် ကိုယ်ပိုင်အမြင်ဖြင့် သုံးသပ်နိုင်မှု',
    // Listening
    'listening-literal': 'တိုက်ရိုက်အချက်အလက်များ နားလည်မှု',
    'listening-intent': 'ပြောသူ၏ ရည်ရွယ်ချက်နှင့် လေသံ နားလည်မှု',
    'listening-connected-speech': 'ချိတ်ဆက်ပြောဆိုသံများ နားလည်မှု',
    'listening-response': 'မှတ်စုလိုက်မှတ်ခြင်းနှင့် တုံ့ပြန်နိုင်မှု',
    'listening-discourse-markers': 'စကားဆက် အချက်ပြစကားလုံးများ ဖမ်းမိမှု',
    'listening-sound-contrasts': 'K/P/T/Th အသံနှင့် အဆုံးသံများ ခွဲခြားနားထောင်နိုင်မှု',
    'listening-functional-dialogue': 'နေ့စဉ်သုံး စကားပြောများ နားလည်မှု',
    'listening-gist': 'အဓိကဆိုလိုရင်း ခြုံငုံနားလည်မှု',
    // Writing
    'writing-task': 'ပေးထားသော တာဝန် ပြီးမြောက်မှု',
    'writing-organisation': 'စာပိုဒ်ဖွဲ့စည်းပုံနှင့် အချိတ်အဆက်',
    'writing-mechanics': 'စာလုံးပေါင်းနှင့် ပုဒ်ဖြတ်ပုဒ်ရပ်',
    'writing-target-structures': 'သင်ခန်းစာပါ သဒ္ဒါနှင့် ဝေါဟာရ မှန်ကန်မှု',
    'writing-articles': 'Articles နှင့် အရေအတွက်ပြ စကားလုံးများ',
    'writing-tense-consistency': 'ကာလ (Tense) တစ်သမတ်တည်းဖြစ်မှု',
    'writing-word-order': 'ဝါကျအစီအစဉ် မှန်ကန်မှု',
    'writing-discourse-markers': 'စကားဆက် စကားလုံးများ အသုံးပြုမှု',
    'writing-functional': 'လက်တွေ့သုံး စာရေးသားနိုင်မှု',
    // Cambridge Tier 2 sub-skills — Speaking
    'speaking-fluency-pace': 'စကားပြော သွက်လက်ချောမွေ့မှုနှင့် အရှိန်',
    'speaking-coherence-flow': 'အကြောင်းအရာ ဆက်စပ်ပြီး ချောမွေ့စွာ ပြောဆိုနိုင်မှု',
    'speaking-pronunciation-stress': 'အသံထွက်၊ အလေးပေးအသံ မှန်ကန်မှု',
    'speaking-pragmatics-interaction': 'နေ့စဉ်သုံး ဆက်ဆံပြောဆိုမှုနှင့် အလှည့်ကျ ပြောဆိုနိုင်မှု',
    'speaking-accuracy-pressure': 'ချက်ချင်းပြောရာတွင် တိကျမှု',
    // Cambridge Tier 2 sub-skills — Listening
    'listening-for-gist': 'အဓိကဆိုလိုရင်း ခြုံငုံနားလည်မှု',
    'listening-specific-information': 'တိကျသော အချက်အလက် ဖမ်းဆီးနားလည်မှု',
    'listening-detailed-understanding': 'အသေးစိတ် အကြောင်းအရာ နားလည်မှု',
    'listening-inferencing': 'ဆိုလိုရင်းကို ခန့်မှန်းနားလည်မှု',
    // Cambridge Tier 2 sub-skills — Reading
    'reading-skimming-gist': 'အမြန်ဖတ်၍ အဓိကအချက် ရယူနိုင်မှု',
    'reading-for-detail': 'အသေးစိတ် ဖတ်ရှုနားလည်မှု',
    'reading-inferencing': 'စာသား၏ ဆိုလိုရင်းကို ခန့်မှန်းနားလည်မှု',
    'reading-context-clues': 'အခြေအနေမှ စကားလုံးအဓိပ္ပာယ် ခန့်မှန်းနိုင်မှု',
    // Cambridge Tier 2 sub-skills — Writing
    'writing-task-achievement': 'ပေးထားသော တာဝန် ပြီးမြောက်မှု',
    'writing-organization-cohesion': 'စာပိုဒ်ဖွဲ့စည်းပုံနှင့် အချိတ်အဆက်',
    'writing-register-tone': 'အသုံးအနှုန်းဆီလျော်မှုနှင့် လေသံ',
    'writing-drafting-editing': 'မူကြမ်းရေးဆွဲခြင်းနှင့် ပြန်လည်ပြင်ဆင်ခြင်း',
    // Cambridge Tier 2 sub-skills — Vocabulary
    'vocab-meaning-nuance': 'အဓိပ္ပာယ်နှင့် အသေးစိတ်ကွာခြားချက်',
    'vocab-collocations-chunks': 'စကားလုံးတွဲဖက်နှင့် အသင့်သုံးစကားစုများ',
    'vocab-register': 'အသုံးအနှုန်း ဆီလျော်မှု',
    'vocab-active-recall': 'ဝေါဟာရကို အလွယ်တကူ ပြန်လည်အသုံးချနိုင်မှု',
    // Cambridge Tier 2 sub-skills — Grammar
    'grammar-form-structure': 'သဒ္ဒါပုံစံနှင့် ဝါကျဖွဲ့စည်းပုံ',
    'grammar-meaning-function': 'အဓိပ္ပာယ်နှင့် အသုံးချနိုင်မှု',
    'grammar-tense-time-control': 'ကာလ (Tense) နှင့် အချိန်ဖော်ပြမှု ထိန်းချုပ်နိုင်မှု',
    'grammar-sentence-complexity': 'ရှုပ်ထွေးသော ဝါကျများ ဖွဲ့စည်းနိုင်မှု',
    'grammar-self-monitoring': 'ကိုယ်တိုင် စစ်ဆေးတွေ့ရှိပြင်ဆင်နိုင်မှု',
  } satisfies Record<string, string>,

  /** Saved-session recap on the Log Session screen. */
  recap: {
    greenWins: 'ကောင်းမွန်ခဲ့တဲ့ အချက်များ',
    noGreen: 'ဒီနေ့အတွက် အစိမ်းရောင်အမှတ် မရှိသေးပါ',
    nextFocus: 'နောက်တစ်ချိန် ဦးစားပေးရန်',
    cue: 'နောက်တစ်ချိန်အတွက် မှတ်ချက်',
    sessionFallback: 'သင်ခန်းစာ',
    continueFocus: 'လက်ရှိ လေ့ကျင့်နေတဲ့ အပိုင်းတွေကို ဆက်ထိန်းထားပါ',
    copyRecap: 'အနှစ်ချုပ် ကူးယူရန်',
    copied: 'ကူးယူပြီးပါပြီ',
    topic: 'ခေါင်းစဉ်',
  } satisfies RecapCopy,

  /** Three-line Telegram recap. */
  telegramRecap: {
    topic: 'သင်ခန်းစာ ခေါင်းစဉ်',
    wins: 'ဒီနေ့ အားသာချက်များ',
    nextFocus: 'နောက်တစ်ချိန် ဆက်လေ့ကျင့်ရန်',
    defaultTopic: 'တိုးတက်မှု သုံးသပ်ချက်',
    defaultWins: 'ယုံကြည်မှု တစ်ဆင့်ချင်း တက်လာပါတယ်',
    defaultFocus: 'လက်ရှိ လေ့ကျင့်နေတဲ့ အပိုင်းတွေကို ဆက်ထိန်းထားပါ',
  } satisfies TelegramRecapCopy,

  /** PNG report cards (Overall Progress + Daily Session). */
  report: {
    brandSubtitle: 'သင်ယူမှု တိုးတက်ရေး အစီရင်ခံစာ',
    overallTitle: 'တိုးတက်မှု ခြုံငုံသုံးသပ်ချက်',
    dailyTitle: 'နေ့စဉ် သင်ခန်းစာ အစီရင်ခံစာ',
    overallBadge: 'ခြုံငုံတိုးတက်မှု',
    dailyBadge: 'နေ့စဉ်မှတ်တမ်း',
    preparedBy: 'ဆရာ',
    updatedOn: 'နောက်ဆုံးမွမ်းမံ',
    levelLabel: 'အဆင့်',
    targetLabel: 'ရည်မှန်းချက်',
    groupLabel: 'အဖွဲ့ / အတန်း',
    unassignedGroup: 'အတန်း မသတ်မှတ်ရသေးပါ',
    sessionsLogged: 'မှတ်တမ်းတင်ထားသော အချိန်',
    attendance: 'တက်ရောက်မှု',
    assessedSkills: 'သုံးသပ်ထားသော ကျွမ်းကျင်မှုများ',
    noSkills:
      'ကျွမ်းကျင်မှု မသုံးသပ်ရသေးပါ — မသုံးသပ်ရသေးတဲ့ အပိုင်းတွေကို ဒီကတ်မှာ မပြပါ။',
    progressTrend: 'တိုးတက်မှု လမ်းကြောင်း',
    trendNote: (count) =>
      count > 0
        ? `အရည်အသွေး လမ်းကြောင်း · နောက်ဆုံး ${count} ကြိမ်`
        : 'သုံးသပ်ထားသော အချိန် မရှိသေးပါ',
    noTrend:
      'အမှတ်ပေးထားတဲ့ သင်ခန်းစာ မှတ်တမ်းတင်ပြီးတာနဲ့ တိုးတက်မှုလမ်းကြောင်း ဒီမှာ ပေါ်လာပါမယ်။',
    keyStrengths: 'အဓိက အားသာချက်များ',
    noStrengths:
      'အားသာချက် မှတ်တမ်း မရှိသေးပါ — သင်ခန်းစာတွေ ဆက်မှတ်တမ်းတင်လာတာနဲ့ ပေါ်လာပါမယ်။',
    targetTitle: 'ရည်မှန်းချက်',
    targetFallback: 'လက်ရှိ လေ့ကျင့်နေတဲ့ အပိုင်းတွေကို ဆက်လက် တည်ဆောက်သွားပါမယ်။',
    daily: {
      duration: 'ကြာချိန်',
      minutes: (count) => `${count} မိနစ်`,
      lessonTopic: 'သင်ခန်းစာ ခေါင်းစဉ်',
      noTopic: 'သင်ခန်းစာ ခေါင်းစဉ် မှတ်တမ်း မတင်ထားပါ',
      attendanceLabel: 'တက်ရောက်မှု',
      skillsTitle: 'ဒီနေ့ သုံးသပ်ချက်',
      noSkills:
        'ဒီနေ့ သင်ခန်းစာအတွက် အမှတ်ပေးထားတာ မရှိပါ (တက်ရောက်မှုသာ မှတ်တမ်းတင်ထားသည်)။',
      winsTitle: 'ဒီနေ့ အားသာချက်များ',
      noWins: 'ဒီနေ့အတွက် အစိမ်းရောင်အမှတ် မရှိသေးပါ။',
      homework: 'အိမ်စာ',
      noHomework: 'အိမ်စာ မရှိပါ',
      nextCue: 'နောက်တစ်ချိန်အတွက် မှတ်ချက်',
      noCue: 'မှတ်ချက် မရှိပါ',
      nextLesson: 'နောက်တစ်ချိန် သင်ခန်းစာ',
      noNextLesson: 'နောက်တစ်ချိန် သင်ခန်းစာ မသတ်မှတ်ရသေးပါ',
    },
    attendanceStatus: {
      present: 'တက်ရောက်',
      late: 'နောက်ကျ',
      excused: 'ခွင့်',
      absent: 'ပျက်ကွက်',
    } satisfies Record<AttendanceStatus, string>,
    homeworkStatus: {
      assigned: 'ပေးထားသည်',
      submitted: 'တင်သွင်းပြီး',
      reviewed: 'စစ်ဆေးပြီး',
      overdue: 'သတ်မှတ်ရက် ကျော်လွန်',
    } satisfies Record<HomeworkStatus, string>,
    homeworkDueLabel: 'တင်ရမည့်ရက်',
    homeworkFeedbackLabel: 'ဆရာ့အကြံပြုချက်',
    noHomeworkFeedback: 'အကြံပြုချက် မရှိသေးပါ',
    homeworkSection: 'နောက်ဆုံး အိမ်စာများ',
    noPendingHomework: 'စစ်ဆေးရန် ကျန်သော အိမ်စာ မရှိပါ။',
    notesTitle: 'ဆရာ့မှတ်ချက်',
    errorFlagsTitle: 'သတိပြုရန် အမှားအမှတ်များ',
    noErrorFlags: 'သတိပြုရန် အမှားအမှတ် မရှိပါ။',
    selectedSubskillsTitle: 'ရွေးချယ်ထားသော ကျွမ်းကျင်မှုအပိုင်းများ',
    noSelectedSubskills: 'ကျွမ်းကျင်မှုအပိုင်း မရွေးချယ်ရသေးပါ။',
    flaggedDiagnosticsTitle: 'သတိပြုရန် စစ်ဆေးတွေ့ရှိချက်များ',
    noFlaggedDiagnostics: 'သတိပြုရန် စစ်ဆေးတွေ့ရှိချက် မရှိပါ။',
    focusLabels: {
      communicative: 'ဆက်သွယ်ပြောဆိုနိုင်မှု',
      discourse: 'စကားအဖွဲ့အစည်း',
      pronunciation: 'အသံထွက်',
      'language-control': 'ဘာသာစကား ထိန်းချုပ်မှု',
    },
    footerLeft: 'SayarLog · သင်ယူမှု တိုးတက်ရေး မှတ်တမ်း',
    footerNotesIncluded: 'ဆရာ့မှတ်ချက်များ ပါဝင်သည်',
    footerNotesOmitted: 'ကိုယ်ပိုင်မှတ်ချက်များ ဖယ်ထားသည်',
    footerFlagsIncluded: 'အမှားအမှတ်များ ပြထားသည်',
    footerFlagsHidden: 'အမှားအမှတ်များ ဖယ်ထားသည်',
    cefr: (level) => `CEFR ${level}`,
    target: (level) => `ရည်မှန်းချက် ${level}`,
    caption: {
      progressHeading: 'တိုးတက်မှု အစီရင်ခံစာ',
      dailyHeading: 'နေ့စဉ် သင်ခန်းစာ အစီရင်ခံစာ',
      levelLine: (level, target) => `အဆင့် ${level} → ရည်မှန်းချက် ${target}`,
      strengths: 'အားသာချက်များ',
      target: 'ရည်မှန်းချက်',
      topic: 'သင်ခန်းစာ ခေါင်းစဉ်',
      attendance: 'တက်ရောက်မှု',
      skills: 'ဒီနေ့ သုံးသပ်ချက်',
      wins: 'အားသာချက်များ',
      homework: 'အိမ်စာ',
      nextCue: 'နောက်တစ်ချိန်အတွက် မှတ်ချက်',
      nextLesson: 'နောက်တစ်ချိန် သင်ခန်းစာ',
      defaultTopic: 'သင်ခန်းစာ ခေါင်းစဉ် မှတ်တမ်း မတင်ထားပါ',
      focusDefault: 'လက်ရှိ လေ့ကျင့်နေတဲ့ အပိုင်းတွေကို ဆက်ထိန်းထားပါ',
    },
    fontStack:
      '"MyanmarSanpya", "SayarLog Myanmar", "Noto Sans Myanmar", "Padauk", "Myanmar Text", ui-sans-serif, sans-serif',
  } satisfies ReportCopy,

  /** Lesson reflection starters shown beside the teacher-notes field. */
  lessonReflectionTemplates: [
    'ဒီနေ့ အတန်းထဲမှာ အားရစရာ ကောင်းခဲ့တာ —',
    'နောက်တစ်ချိန် ဆက်လေ့ကျင့်ဖို့ လိုသေးတာ —',
  ] as readonly string[],

  /** Cloud sync status + manual sync/backup labels. */
  sync: {
    statusLabels: {
      'signed-out': 'ဧည့်သည်မုဒ် (စက်တွင်းသာ)',
      syncing: 'သိမ်းဆည်းနေသည်…',
      synced: 'တိုက်ရိုက် ထပ်တူပြုမှု',
      offline: 'အော့ဖ်လိုင်း',
      error: 'ထပ်တူပြုမှု အမှား',
    },
    statusLabelsEn: {
      'signed-out': 'Guest (local)',
      syncing: 'Saving…',
      synced: 'Live sync',
      offline: 'Offline',
      error: 'Sync issue',
    },
    statusDetailsEn: {
      'signed-out': 'Guest mode — your notebook is saved on this device only.',
      syncing: 'Saving changes locally and streaming them to Firestore in realtime.',
      synced: 'Live sync connected — changes appear across devices instantly.',
      offline: 'Offline — cached changes stay saved here and sync automatically when you reconnect.',
      error: 'Cloud sync needs attention — open Account & sync for the exact fix.',
    },
    accountLabel: { en: 'Account & sync', my: 'အကောင့်နှင့် ထပ်တူပြုမှု' },
    statusDetails: {
      'signed-out': 'ဧည့်သည်မုဒ် — သင့်မှတ်တမ်းကို ဤစက်ပေါ်တွင်သာ သိမ်းဆည်းထားသည်။',
      syncing:
        'ပြောင်းလဲမှုများကို ဤစက်တွင် သိမ်းဆည်းပြီး Firestore သို့ အချိန်နှင့်တစ်ပြေးညီ ပို့ဆောင်နေသည်။',
      synced:
        'တိုက်ရိုက် ထပ်တူပြုမှု ချိတ်ဆက်ထားသည် — ပြောင်းလဲမှုများကို စက်အားလုံးတွင် ချက်ချင်းတွေ့မြင်ရသည်။',
      offline:
        'အော့ဖ်လိုင်း — သိမ်းထားသော ပြောင်းလဲမှုများကို ဤစက်တွင် ဆက်လက်သိမ်းဆည်းထားပြီး ပြန်လည်ချိတ်ဆက်သည့်အခါ အလိုအလျောက် ထပ်တူပြုမည်။',
      error:
        'Cloud ထပ်တူပြုမှုကို စစ်ဆေးရန် လိုအပ်သည် — တိကျသော ဖြေရှင်းနည်းအတွက် Account & sync ကို ဖွင့်ပါ။',
    },
    syncNow: 'ယခု ထပ်တူပြုရန်',
    syncingNow: 'စစ်ဆေးနေသည်…',
    saving: 'သိမ်းဆည်းနေသည်…',
    liveSync: 'တိုက်ရိုက် ထပ်တူပြုမှု',
    exportBackup: 'JSON အရန်မိတ္တူ ထုတ်ယူရန်',
    lastSynced: 'နောက်ဆုံး ထပ်တူပြုချိန်',
    neverSynced: 'မရောက်သေးပါ',
    issueTitle: 'ထပ်တူပြုမှု အခြေအနေ',
    errorCode: 'အမှားကုဒ်',
  },

  /** Cloud account, auth, profile setup and offline conflict resolution. */
  account: {
    guestMode: { en: 'Guest mode', my: 'ဧည့်သည်မုဒ်' },
    guestTitle: { en: 'Keep teaching as a guest', my: 'ဧည့်သည်အဖြစ် ဆက်သင်နိုင်ပါသည်' },
    guestBody: {
      en: 'Your notebook is saved as guest data on this device. Log in or sign up to sync the same groups, students and sessions across devices.',
      my: 'သင့်မှတ်တမ်းများကို ဤစက်ပေါ်တွင် ဧည့်သည်ဒေတာအဖြစ် သိမ်းဆည်းထားပါသည်။ အခြားစက်များနှင့် ထပ်တူပြုရန် အကောင့်ဝင်ရောက်ခြင်း သို့မဟုတ် အကောင့်ဖွင့်ခြင်းကို ပြုလုပ်ပါ။',
    },
    signInTitle: { en: 'Sign in to sync across devices', my: 'စက်များအကြား ထပ်တူပြုရန် ဝင်ရောက်ပါ' },
    logIn: { en: 'Log in', my: 'ဝင်ရောက်ရန်' },
    logOut: { en: 'Log out', my: 'ထွက်ရန်' },
    signUp: { en: 'Sign up', my: 'အကောင့်ဖွင့်ရန်' },
    createAccount: { en: 'Create account', my: 'အကောင့်ဖန်တီးရန်' },
    emailPassword: { en: 'Email & password', my: 'အီးမေးလ်နှင့် စကားဝှက်' },
    google: { en: 'Google', my: 'Google' },
    continueGoogle: { en: 'Continue with Google', my: 'Google ဖြင့် ဆက်လုပ်ရန်' },
    logInWithGoogle: { en: 'Log in with Google', my: 'Google ဖြင့် ဝင်ရောက်ရန်' },
    signUpWithGoogle: { en: 'Sign up with Google', my: 'Google ဖြင့် အကောင့်ဖွင့်ရန်' },
    email: { en: 'Email', my: 'အီးမေးလ်' },
    password: { en: 'Password', my: 'စကားဝှက်' },
    passwordPlaceholder: { en: 'At least 6 characters', my: 'အနည်းဆုံး စာလုံး ၆ လုံး' },
    logInWithEmail: { en: 'Log in with email', my: 'အီးမေးလ်ဖြင့် ဝင်ရောက်ရန်' },
    signUpWithEmail: { en: 'Sign up with email', my: 'အီးမေးလ်ဖြင့် အကောင့်ဖွင့်ရန်' },
    checking: { en: 'Checking…', my: 'စစ်ဆေးနေသည်…' },
    loggingIn: { en: 'Logging in…', my: 'ဝင်ရောက်နေသည်…' },
    creatingAccount: { en: 'Creating account…', my: 'အကောင့်ဖန်တီးနေသည်…' },
    saving: { en: 'Saving…', my: 'သိမ်းဆည်းနေသည်…' },
    profileSetup: { en: 'Profile setup', my: 'ပရိုဖိုင် ပြင်ဆင်ရန်' },
    profileEditTitle: { en: 'Edit your profile', my: 'သင့်ပရိုဖိုင်ကို ပြင်ဆင်ရန်' },
    createProfile: { en: 'Create your profile', my: 'သင့်ပရိုဖိုင် ဖန်တီးပါ' },
    createProfileBody: {
      en: 'Choose how your name appears in SayarLog. This is saved directly to your cloud account.',
      my: 'SayarLog တွင် သင့်အမည် ပြသပုံကို ရွေးချယ်ပါ။ ဤအချက်အလက်ကို သင့် Cloud အကောင့်တွင် တိုက်ရိုက် သိမ်းဆည်းပါမည်။',
    },
    displayName: { en: 'Display name', my: 'ပြသမည့်အမည်' },
    displayNamePlaceholder: { en: 'e.g. Sayar Aye', my: 'ဥပမာ − ဆရာအေးနိုင်' },
    initialsOptional: { en: 'Initials (optional)', my: 'အတိုကောက်စာလုံး (ရွေးချယ်နိုင်)' },
    initialsPlaceholder: { en: 'e.g. SA', my: 'ဥပမာ − အေအေ' },
    photoUrlOptional: { en: 'Photo URL (optional)', my: 'ဓာတ်ပုံလင့်ခ် (ရွေးချယ်နိုင်)' },
    photoUrlPlaceholder: { en: 'https://…', my: 'https://…' },
    defaultLanguage: { en: 'Default language', my: 'မူရင်းဘာသာစကား' },
    languageEnglish: { en: 'English', my: 'အင်္ဂလိပ်' },
    languageBurmese: { en: 'မြန်မာ', my: 'မြန်မာ' },
    saveProfile: { en: 'Save profile', my: 'ပရိုဖိုင် သိမ်းဆည်းရန်' },
    saveChanges: { en: 'Save changes', my: 'ပြောင်းလဲမှု သိမ်းဆည်းရန်' },
    profileSaved: { en: 'Profile saved to your cloud account.', my: 'ပရိုဖိုင်ကို Cloud အကောင့်တွင် သိမ်းဆည်းပြီးပါပြီ။' },
    cloudAccount: { en: 'Cloud account', my: 'Cloud အကောင့်' },
    signedInTitle: { en: 'Your cloud account', my: 'သင့် Cloud အကောင့်' },
    signedInBody: {
      en: 'Your groups, students and sessions live in Firestore and stream live across every device you sign in on.',
      my: 'သင့်အုပ်စုများ၊ ကျောင်းသားများနှင့် သင်ခန်းစာမှတ်တမ်းများကို Firestore တွင် သိမ်းဆည်းပြီး သင်ဝင်ရောက်သည့် စက်တိုင်းသို့ တိုက်ရိုက် ရောက်ရှိပါသည်။',
    },
    cloudIsSourceOfTruth: { en: 'Firestore is the source of truth for this account.', my: 'ဤအကောင့်အတွက် Firestore သည် အဓိကဒေတာရင်းမြစ်ဖြစ်သည်။' },
    cloudNotConfigured: {
      en: 'Cloud sign-in is not configured in this build yet. Guest mode and local saving still work normally.',
      my: 'ဤ build တွင် Cloud အကောင့်ဝင်ရောက်ရန် Firebase မသတ်မှတ်ရသေးပါ။ ဧည့်သည်မုဒ်နှင့် စက်တွင်းသိမ်းဆည်းမှုကို ပုံမှန်အတိုင်း ဆက်သုံးနိုင်ပါသည်။',
    },
    loadingAccount: { en: 'Checking your account…', my: 'အကောင့်ကို စစ်ဆေးနေသည်…' },
    signedInAs: { en: 'Signed in as', my: 'ဝင်ရောက်ထားသူ' },
    validation: {
      email: { en: 'Enter a valid email address.', my: 'မှန်ကန်သော အီးမေးလ်လိပ်စာ ထည့်ပါ။' },
      password: { en: 'Passwords need at least 6 characters.', my: 'စကားဝှက်သည် အနည်းဆုံး စာလုံး ၆ လုံး ရှိရပါမည်။' },
      displayName: { en: 'Enter a display name.', my: 'ပြသမည့်အမည် ထည့်ပါ။' },
    },
    couldNotSaveProfile: {
      en: 'Could not save your profile. Check your connection and try again.',
      my: 'ပရိုဖိုင်ကို မသိမ်းဆည်းနိုင်ပါ။ ချိတ်ဆက်မှုကို စစ်ဆေးပြီး ထပ်စမ်းပါ။',
    },
    couldNotLogOut: {
      en: 'Could not log out. Check your connection and try again.',
      my: 'အကောင့်မှ မထွက်နိုင်ပါ။ ချိတ်ဆက်မှုကို စစ်ဆေးပြီး ထပ်စမ်းပါ။',
    },
    conflict: {
      title: { en: 'Choose which notebook to keep', my: 'မည်သည့်မှတ်တမ်းကို ထားလိုသည်ကို ရွေးချယ်ပါ' },
      body: {
        en: 'This device and your cloud account both have SayarLog data. Nothing has been overwritten yet — choose how to continue.',
        my: 'ဤစက်ပစ္စည်းနှင့် သင့် Cloud အကောင့်တွင် SayarLog မှတ်တမ်းများ နှစ်ခုလုံးရှိနေပါသည်။ တစ်ဖက်ကို အလိုအလျောက် မဖျက်ရသေးပါ — ဆက်လုပ်ပုံကို ရွေးချယ်ပါ။',
      },
      thisDevice: { en: 'This device', my: 'ဤစက်ပစ္စည်း' },
      cloud: { en: 'Cloud', my: 'Cloud' },
      groups: { en: 'Groups', my: 'အုပ်စုများ' },
      students: { en: 'Students', my: 'ကျောင်းသားများ' },
      sessions: { en: 'Sessions', my: 'သင်ခန်းစာမှတ်တမ်းများ' },
      keepCloud: { en: 'Keep Cloud data', my: 'Cloud ဒေတာကို ထားမည်' },
      keepCloudHint: {
        en: 'Recommended · Loads your cloud notebook and discards the guest copy on this device.',
        my: 'အကြံပြုချက် · Cloud မှတ်တမ်းကို ဖွင့်ပြီး ဤစက်ရှိ ဧည့်သည်မိတ္တူကို ဖယ်ရှားပါမည်။',
      },
      keepDevice: { en: 'Keep This device’s data', my: 'ဤစက်ပစ္စည်း၏ ဒေတာကို ထားမည်' },
      keepDeviceHint: {
        en: 'Uploads this device’s guest notebook to overwrite the cloud copy.',
        my: 'ဤစက်ရှိ ဧည့်သည်မှတ်တမ်းကို Cloud သို့ တင်ပြီး Cloud မိတ္တူကို အစားထိုးပါမည်။',
      },
      mergeBoth: { en: 'Merge both', my: 'နှစ်ခုလုံးကို ပေါင်းစပ်မည်' },
      mergeBothHint: {
        en: 'Combines both by newest timestamp and safe tombstones, then pushes the result to the cloud.',
        my: 'နောက်ဆုံးပြင်ဆင်ချိန်နှင့် ဖျက်ထားမှုမှတ်တမ်းများကို အသုံးပြု၍ နှစ်ခုလုံးကို ပေါင်းစပ်ပြီး Cloud သို့ တင်ပါမည်။',
      },
      resolving: { en: 'Applying your choice…', my: 'ရွေးချယ်မှုကို အသုံးချနေသည်…' },
    },
    notices: {
      movedGuest: {
        en: 'Your guest notebook was moved into your cloud account. Firestore is now the source of truth on this device.',
        my: 'သင့်ဧည့်သည်မှတ်တမ်းများကို Cloud အကောင့်ထဲသို့ ရွှေ့ပြီးပါပြီ — ယခု Firestore သည် ဤစက်၏ အဓိကဒေတာရင်းမြစ်ဖြစ်သည်။',
      },
      cloudLoaded: {
        en: 'Cloud notebook loaded — Firestore is now the source of truth on this device.',
        my: 'Cloud မှတ်တမ်းများကို ဖွင့်ပြီးပါပြီ — ယခု Firestore သည် ဤစက်၏ အဓိကဒေတာရင်းမြစ်ဖြစ်သည်။',
      },
      keptCloud: { en: 'Kept the cloud notebook on this device.', my: 'Cloud မှတ်တမ်းကို ထားရှိပြီးပါပြီ။' },
      keptDevice: { en: 'This device’s notebook overwrote the cloud copy.', my: 'ဤစက်၏ မှတ်တမ်းများဖြင့် Cloud မိတ္တူကို အစားထိုးပြီးပါပြီ။' },
      mergedBoth: { en: 'Both notebooks were merged and pushed to the cloud.', my: 'မှတ်တမ်းများ နှစ်ခုလုံးကို ပေါင်းစပ်ပြီး Cloud သို့ တင်ပြီးပါပြီ။' },
    },
  },

  /** Touchscreen swipe gesture labels (button fallbacks stay visible). */
  swipe: {
    delete: 'ဖျက်ရန်',
    advance: 'နောက်အဆင့်သို့',
    cycleStatus: 'အခြေအနေ ပြောင်းရန်',
    rateGreen: 'အစိမ်း မြှင့်ရန်',
    rateYellow: 'အဝါ ပြန်ထားရန်',
    deleteHint: 'ဘယ်ဘက်သို့ ပွတ်ပါ',
    advanceHint: 'ညာဘက်သို့ ပွတ်ပါ',
    homeworkDeleted: 'အိမ်စာ ဖျက်ပြီးပါပြီ',
    undo: 'ပြန်လုပ်ရန်',
    hint: 'ဘယ်ညာပွတ်၍ လုပ်ဆောင်နိုင်သည် · အပေါ်အောက် လှိမ့်ရန်',
  },

  /** Remaining Burmese strings embedded in app screens (placeholders, samples). */
  ui: {
    searchPlaceholder:
      'Search students (English / မြန်မာ), groups, school tags, CEFR levels, focus skills…',
    myanmarFontFamilyLabel: 'Burmese (မြန်မာ) font family',
    myanmarFontSample: 'နမူနာ — ဒီနေ့ သင်ခန်းစာ အရမ်းကောင်းခဲ့ပါတယ်။',
    myanmarNamePlaceholder: 'ဥပမာ − သီရိအောင်',
  },
}

export type MyanmarCopy = typeof MY_COPY
