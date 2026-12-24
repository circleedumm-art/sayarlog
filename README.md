# SayarLog

**CEFR Student Progress & Micro-Assessment** — a calm, matte-glass notebook for
teachers who track learners' CEFR journeys through quick micro-assessments.

Built with **React 19 + TypeScript + Vite**, **Tailwind CSS v4**,
**Framer Motion**, **lucide-react**, **Recharts**, and **Firebase**
(Authentication + Firestore with offline persistence).

---

## Features

- **Dashboard (Students & Schools)** — programme stats, **class-origin filter
  pills** (`All`, `SLM`, `Self Study MM`, `N2LS`, `Private` plus any custom
  source in the data), manually managed **school cards** (with schedule,
  timezone, level, source, notes, student count, average and attendance rate)
  that filter the student list, and **instant search** across names (English
  and Burmese), schools, CEFR levels, focus skills, class sources and every
  logged lesson topic. Press `/` to jump into search. The **Add student**
  dialog captures school, class source, optional CEFR sub-level, personal
  schedule/timezone, next lesson topic and focus skills.
- **Log Session** — two modes: **Individual** (one learner) and **School /
  class** (a whole register — mark present, late, excused or absent per learner
  and optionally share one rated checklist with everyone who attended). One
  entry covers a session across **any subset of the six skills**, pre-selected
  from the learner's or school's focus skills. Each selected skill opens a
  sub-skill checklist with CEFR band guidance (`Pre-A1/A1`, `A2/B1`,
  `B2/C2`), short "Can the student…?" prompts, and one-tap traffic lights
  (**red 0% · yellow 50% · green 100%**). Teachers can include/exclude items,
  swap in CEFR-band suggestions, add custom prompts, reset a skill to its
  defaults, record **lesson topic / next lesson topic** and attendance.
  Excused/absent entries and unscored registers are stored as attendance-only
  and never affect score averages. The form also keeps homework notes, next
  class cues, teacher notes, and a collapsible **+ Flag Error** drawer for L1
  interference tags. A **BYOK AI helper** in the sidebar can draft the next
  lesson topic, warm-up, checklist and homework and apply them to the form.
- **Student Profile** — school and class-source header badges, schedule and
  timezone chips, focus skills, next lesson plan with last taught topic,
  snapshot stats, attendance summary chips with recent attendance entries, an
  overall score trend (or filtered by skill), a collapsible AI next-lesson
  helper, **per-skill graphical skill maps** (one accent-tinted card per skill
  with its own trend sparkline, sub-skill mastery radar/bars and latest
  traffic-light cues), and session history filtered by class origin. Skills
  without rated sub-skills stay muted and labelled **`Unassessed`** — never
  0%. Every history row expands to show source, attendance, selected skills,
  lesson topic, overall percentage, sub-skill lights, flagged errors, homework
  note and next class cue.
- **Settings (`/settings`)** — appearance (light/dark theme, comfortable/compact
  density), Web Audio sound-effect toggle with a sample chime, motion
  preference (follow system `prefers-reduced-motion`, full, or reduced), manual
  **school management** (add/edit/remove schools with notes, level, schedule,
  timezone, class source and focus skills), **BYOK Gemini AI key** configuration
  with connection test and privacy note, **data & sync** status (Firebase vs
  local storage, counts, safe migration, JSON export without the AI key, sample
  data restore) and an **About** section with version and CEFR / traffic-light
  methodology.
- **Two matte-glass themes + per-skill accents** — warm alabaster + matte sage
  (light) and slate charcoal + muted sage (dark). Each core skill has its own
  muted matte accent token used for pills, tiles, borders and chart series. The
  theme toggle lives in the top bar, is remembered in `localStorage`
  (`sayarlog:theme`), follows the OS preference until you choose, and is
  applied before first paint to avoid a flash.
- **Unicode-ready typography** — English-only UI labels with an Inter / Fraunces
  interface and a full Burmese fallback chain (`SayarLog Myanmar` → Noto Sans
  Myanmar → Padauk → Myanmar Text → Pyidaungsu). English and Burmese names and
  notes both render cleanly.
- **Firebase Auth + Firestore** — anonymous sign-in, realtime school/student/
  session sync, and persistent offline cache so the app keeps working (and
  saving) without a connection.
- **Sync diagnostics & manual controls** — explicit `signed-out`, `syncing`,
  `synced`, `offline` and `error` states in the header indicator and `/account`,
  with **Sync now**, **Export JSON backup**, a last-synced timestamp and
  actionable hints for missing `VITE_FIREBASE_*` values or
  `auth/unauthorized-domain`.
- **Motion-safe touch gestures** — on touchscreens (`pointer: coarse`), carryover
  and homework rows support horizontal swipe (right promotes/cycles status, left
  deletes with a 5-second undo) while vertical scrolling and reduced-motion
  preferences are respected. Every gesture keeps its visible button fallback.
- **Works instantly without Firebase** — with no environment variables set,
  SayarLog seeds sample data and persists everything to `localStorage`, falling
  back to on-device storage automatically if cloud sync is unavailable.
- **PWA metadata** — `manifest.webmanifest` with name/short name `SayarLog`,
  generated 192/512/maskable PNG icons, an SVG icon, an Apple touch icon, and
  theme-color meta tags.

---

## Quick start

```bash
npm install
npm run dev
```

Open the URL Vite prints (default `http://localhost:5173`). The first launch
uses built-in sample data (3 schools, 8 students, ~67 session entries including
attendance-only records) in local demo mode.

```bash
npm run build      # type-check with tsc, then production build
npm run preview    # preview the production build
npm run lint       # oxlint
npm run typecheck  # tsc only
```

### Routes

| Path            | Page                                                                  |
| --------------- | --------------------------------------------------------------------- |
| `/`             | Dashboard — Students & Schools (instant search, filters)              |
| `/log`          | Log Session (`/log?student=<id>` preselects a learner)                 |
| `/calendar`     | Calendar overview of planned lessons and sessions                      |
| `/history`      | Session history with filters and 5-second undo on delete               |
| `/students/:id` | Student Profile (attendance, skill maps, AI helper, history)          |
| `/settings`     | Settings (`#appearance`, `#sound`, `#motion`, `#branding`, `#sync`, `#data`, `#about`) |
| `/account`      | Account, cloud sync status, manual **Sync now** / **Export JSON backup** |
| `*`             | Not found                                                             |

`BrowserRouter` handles every route client-side, `vite.config.ts` pins the root
base `/` so direct loads work at the domain root, and the repository's
`vercel.json` rewrites every path to `/index.html`. Reloading `/account`,
`/log`, `/settings` or `/students/:id` on Vercel therefore resolves cleanly
instead of returning a 404.

---

## Firebase setup

### 1. Create the project and web app

1. Create a Firebase project and add a **Web app** in the console.
2. Enable **Authentication → Sign-in method → Anonymous** (SayarLog signs in
   guests anonymously so the notebook opens straight away; an existing linked
   session is reused if present).
3. Create a **Firestore Database** (production or test mode).
4. Copy the web app config into `.env.local`:

```bash
cp .env.example .env.local
```

```dotenv
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project
VITE_FIREBASE_STORAGE_BUCKET=your-project.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
```

Restart `npm run dev`. When all required values are present, Firebase becomes
available, but cloud sync still waits for the teacher to opt in via
**Connect Firestore later** on `/account` or Settings → Account & sync — until
then everything stays in `localStorage`. The header sync indicator and
`/account` then report one of `signed-out`, `syncing`, `synced`, `offline` or
`error`, with **Sync now** and **Export JSON backup** actions plus hints for
missing `VITE_FIREBASE_*` variables or `auth/unauthorized-domain`.

### 2. Offline persistence

`src/lib/firebase.ts` initialises Firestore with:

```ts
initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
})
```

This enables IndexedDB-backed offline persistence that is safe across multiple
tabs. Reads and writes keep working offline and sync when the connection
returns. If IndexedDB is unavailable (e.g. some private-browsing modes), the app
falls back to an in-memory cache for that session.

### 3. First-run seeding

On the first cloud connection, if the schools collection (`groups`),
`students`, and `sessions` are all empty, SayarLog writes the same starter
dataset used by demo mode via a single batched write. If Firestore is not ready or rules reject the call, the app logs
a warning and still becomes usable. If cloud sync fails entirely, it falls back
to on-device storage and shows a dismissible notice.

### 4. Firestore data model

All data lives in three top-level collections. Document IDs are generated by
Firestore (starter data uses readable fixed IDs). Schools are stored in the
**`groups`** collection (the legacy name is kept so older cloud notebooks load
unchanged) and normalise to the `School` type in memory.

```ts
type Skill = 'Listening' | 'Speaking' | 'Reading' | 'Writing' | 'Vocabulary' | 'Grammar'
type TrafficLight = 'red' | 'yellow' | 'green' // 0% / 50% / 100%
type AttendanceStatus = 'present' | 'late' | 'excused' | 'absent'
type ClassSource = 'SLM' | 'Self Study MM' | 'N2LS' | 'Private' | string

// groups/{schoolId}  (normalised as School)
{
  name: string
  description: string       // notes / source tag
  level: 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2'
  schedule: string          // e.g. "Mon & Wed · 9:00 AM"
  timezone?: string         // e.g. "Asia/Yangon"
  source: ClassSource       // defaults to 'SLM' for new schools
  focusSkills?: Skill[]     // pre-selected when logging for the school
  createdAt: string         // ISO timestamp
}

// students/{studentId}
{
  name: string              // English / romanised display name
  nameMy?: string           // optional Burmese (Unicode) name
  schoolId: string          // groups/{schoolId} (legacy groupId is migrated)
  level: 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2'
  subLevel?: 'Pre-A1' | 'A1.1' | 'A1.2' | 'A2.1' | 'A2.2' | 'B1.1' |
    'B1.2' | 'B2.1' | 'B2.2' | 'C1.1' | 'C1.2' | 'C2'
  targetLevel: 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2'
  source: ClassSource       // pre-fills each session's class origin
  focusSkills?: Skill[]     // pre-selected when logging a session
  schedule?: string         // optional personal schedule override
  scheduleTimezone?: string // optional timezone override
  nextLessonTopic?: string  // planned topic for the next lesson
  joinedAt: string          // YYYY-MM-DD
  notes?: string
  homework?: HomeworkRecord[]       // each item carries createdAt + updatedAt
  homeworkTombstones?: Record<string, string> // deleted item id → ISO timestamp
  exams?: ExamRecord[]              // each item carries createdAt + updatedAt
  examTombstones?: Record<string, string>
  createdAt: string         // ISO timestamp
  updatedAt?: string        // ISO timestamp (newest-write merge)
}

// sessions/{sessionId}
{
  studentId: string         // students/{studentId}
  schoolId?: string         // school the session was logged under
  date: string              // YYYY-MM-DD
  skill: Skill              // primary skill (first of `skills`, kept for legacy views)
  skills: Skill[]           // every skill assessed in this single entry
  task?: string
  lessonTopic?: string      // topic taught in this lesson
  nextLessonTopic?: string  // topic planned for the next lesson
  attendance: AttendanceStatus
  attendanceOnly?: boolean  // true for unscored registers / absent / excused entries
  score: number             // 0–100, mirrors rounded `overallPercentage` (0 when attendance-only)
  durationMin: number
  level: 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2'
  subLevel?: 'Pre-A1' | ... | 'C2'  // session override when set
  source: ClassSource       // editable per session; pre-filled from student/school
  subskillChecks: Array<{
    id: string
    skill: Skill
    label: string
    prompt: string
    rating: TrafficLight    // red = 0, yellow = 50, green = 100
  }>                        // checked + rated sub-skills only
  skillPercentages: Partial<Record<Skill, number>>  // assessed skills only
  overallPercentage: number // average across every checked + rated sub-skill
  ratings?: Partial<Record<Skill, number>>          // legacy mirror of skillPercentages
  notes?: string            // English or Burmese (Unicode)
  homeworkNote?: string
  nextClassCue?: string
  flaggedErrors?: string[]  // L1 interference / error tags
  createdAt: string         // ISO timestamp
  updatedAt?: string        // ISO timestamp (newest-write merge)
}
```

Per-item homework and exam arrays merge by newest `updatedAt`/`createdAt`, and
deletions write `homeworkTombstones` / `examTombstones` so a stale tab or device
cannot resurrect a removed item. Explicit undo restores with a newer timestamp,
which intentionally revives the item. Cloud student updates run in Firestore
transactions so concurrent edits merge safely instead of overwriting the latest
record. All documents written by the app carry `ownerId` = signed-in UID for
`firestore.rules`.

Undefined optional fields are stripped before every write because Firestore
rejects `undefined` values.

**Percentage rules.** Only sub-skills that are both checked and rated are
counted. A skill's percentage is the mean of its counted ratings (red 0,
yellow 50, green 100), rounded; the overall session percentage is the mean
across all counted ratings in the selected skills. Checked but unrated items
are excluded, so a skill can be "Not rated" for that session. Skills with no
rated sub-skills are shown as **Unassessed**, never as 0%. Attendance-only
entries are kept in history and attendance summaries but excluded from score
averages.

**Legacy compatibility & migration.** Older records are normalised in memory on
local load and on every Firestore snapshot (`src/lib/migrate.ts`): legacy
`groups` collections and `groupId` references map to `schools` / `schoolId`,
missing `source` values are backfilled from legacy `programme`/`classSource`
fields or the learner's school, legacy groups with community names/descriptions
default to `N2LS`, missing `attendance` defaults to `present`, and single-skill
sessions without `subskillChecks` get `skills`, `skillPercentages`,
`overallPercentage` and `ratings` derived from `skill`, `score` and any legacy
`ratings` map. Existing notes, homework, cues, flags and unknown fields are
preserved, and migration never performs a destructive cloud rewrite. Local
saves use `{ version: 2, schools, students, sessions }` under the existing
`sayarlog:data:v1` key; the loader still accepts legacy `groups` snapshots.

**Local-only preferences & AI key.** Theme (`sayarlog:theme`), density/sound/
motion (`sayarlog:prefs:v1`) and the BYOK Gemini key (`sayarlog:ai:v1`, XOR-
obfuscated with a per-device salt) live only in `localStorage`. They are never
written to Firestore and are excluded from JSON exports. If no key is set or
the network/API fails, the AI helper offers a deterministic offline template
built from the same learner evidence.

### 5. Security rules & ownership

The repository tracks `firestore.rules` (wired through `firebase.json`) for the
actual `groups`, `students` and `sessions` collections. Create/update requires
the signed-in Firebase UID to be stamped as `ownerId`; legacy documents created
before ownership stamps existed can be claimed once by the first signed-in
writer and are then owner-protected. The `users/{userId}` tree is restricted to
its own UID for future nested per-user data.

```bash
firebase deploy --only firestore:rules
```

Copy `firestore.rules` into the Firebase console manually if you do not use the
Firebase CLI. If anonymous sign-in is disabled you will see
`auth/operation-not-allowed`; enable Authentication → Sign-in method →
Anonymous. For multi-device editing under per-user rules, link each device to
the same authenticated account (anonymous UIDs are device-specific).

---

## Local demo mode

If the Firebase environment variables are missing, the app runs entirely on the
device:

- Sample data is generated deterministically (relative to today's date) by
  `src/data/seed.ts`: three neutral sample schools (`Northbridge Prep` = `SLM`,
  `Harbor English Club` = `N2LS`, `Riverside Study Centre` with schedules and
  `Asia/Yangon` timezones), eight placeholder learners (Aung Kyaw, Hnin Wai,
  Ko Zin, Mya Thandar, Zaw Lin, Su Mon, Kyaw Thiha, Ei Ei Phyu) with CEFR
  sub-levels, focus skills, schedules, next lesson topics, multi-skill
  sessions with lesson topics, traffic-light checks, homework, next cues and
  flagged errors, plus attendance-only (excused/absent) register entries per
  learner.
- Cloud sync is opt-in. Even when `VITE_FIREBASE_*` variables are present,
  the notebook stays in `localStorage` until the teacher flips **Connect
  Firestore later** in Settings → Account & sync (or `/account`). The sync
  badge reports `Local Only` (`signed-out`), `Syncing…`, `Synced`, `Offline`
  or `Sync issue`, with a **Sync now** check and **Export JSON backup** button
  in both the header indicator and `/account`.
- On touchscreens, carryover sub-skills and homework rows can be swiped
  horizontally: right promotes a carryover yellow → green or cycles homework
  status, left deletes homework with a 5-second undo toast matching History.
  Vertical scrolling wins via `dragDirectionLock` + `touch-action: pan-y`, and
  the gesture is disabled whenever reduced motion is active; the normal buttons
  remain available as accessible fallbacks.
- Changes are saved to `localStorage` under `sayarlog:data:v1` as
  `{ version: 2, schools, students, sessions }`. Any older `groups` snapshots
  under that key are migrated in memory on load without dropping fields.
  Settings → Data & sync can run the safe migration again, export JSON or
  restore the sample dataset.

---

## Theme & design system

Design tokens live in `src/index.css` as CSS custom properties on `:root`
(light) and `[data-theme="dark"]`, then mapped into Tailwind with
`@theme inline` (e.g. `bg-glass`, `text-ink`, `border-line`, `bg-sage-soft`,
`text-sage-strong`).

- **Light** — warm alabaster canvas (`#F2EDE3` with soft sage and sand radial
  washes), frosted alabaster glass cards (`rgba(255,252,246,.6)`), 1px subtle
  borders, layered matte shadows, matte sage accents (`#7B8D6F` / `#596B4F`).
- **Dark** — matte slate-charcoal canvas (`#14171A` → `#101315`), translucent
  dark glass cards (`rgba(31,36,39,.56)`), muted sage accents (`#93A586` /
  `#B4C4A6`).
- A fine SVG grain layer sits above the canvas at low opacity for the matte
  finish; `prefers-reduced-motion` (or Settings → Motion → Reduced) sets
  `data-motion="off"` and disables entrance and hover motion.
- **Per-skill accents** — `--skill-speaking`, `--skill-grammar`,
  `--skill-vocabulary`, `--skill-reading`, `--skill-listening` and
  `--skill-writing` are muted, theme-aware tokens surfaced via
  `data-skill="…"`, `.skill-chip`, `.skill-tile`, `.skill-pick`, `.skill-bar`
  and `.skill-map-card`. `src/data/skills.ts` exposes helpers for charts.
- Shared primitives: `.glass`, `.glass-strong`, `.btn` (`btn-primary`,
  `btn-soft`, `btn-ghost`), `.field`, `.chip`, `.band-*`, `.avatar`, `.range`,
  `.eyebrow`, `.lift`, `.stagger`, `.segmented`, `.toggle`, `.card-pad`,
  `.card-pad-sm`, `.density-grid`, `.density-stack`, `.hero-panel`,
  `.settings-nav`.
- Assessment primitives: `.source-badge` (per-programme accent dot),
  `.tl-control` / `.tl-dot` (red · yellow · green traffic lights), `.tl-pill`,
  `.tl-count`, `.att-pill` / `.att-option` (present · late · excused · absent),
  `.flag-tag`, `.detail-label`, `.unassessed-label` and `.unassessed-swatch` —
  all defined for both themes via CSS custom properties.
- Hierarchy density is set on `<html data-density="comfortable|compact">` by
  `PreferencesProvider`; compact tightens padding and vertical rhythm.

Recharts colours are provided by `useTheme().palette` so charts adapt to both
themes.

---

## Burmese typography

1. `index.html` loads **Noto Sans Myanmar** (400/500/600) from Google Fonts
   alongside Inter and Fraunces.
2. The font stacks in `src/index.css` include `"SayarLog Myanmar"`, then Noto
   Sans Myanmar, Padauk, Myanmar Text, and Pyidaungsu, so any Unicode Burmese
   text in names, notes, or selects renders with proper shaping.
3. To use your own Myanmar font files, add them under `public/fonts/` and
   uncomment the `@font-face` blocks in `src/index.css` — see
   [`public/fonts/README.md`](public/fonts/README.md).

---

## Project structure

```
public/
  fonts/README.md            # how to enable custom Myanmar font files
  icons/                     # generated PWA icons (192, 512, maskable, apple-touch)
  favicon.ico, favicon-16x16.png, favicon-32x32.png  # generated favicons
  icon.svg                   # master logo mark (source for all icons)
  manifest.webmanifest       # PWA metadata — SayarLog
src/
  App.tsx                    # providers, top bar, routes, footer
  index.css                  # Tailwind v4 import, design tokens, components, motion
  main.tsx
  types/
    index.ts                 # School (legacy Group alias), Student, SessionLog,
                             # attendance, CEFR/Skill types
  data/
    cefr.ts                  # level metadata, skill metadata, score bands
    skills.ts                # per-skill accent token helpers
    sources.ts               # class-origin options, hints, source helpers
    subskillChecklists.ts    # default sub-skill prompts, CEFR-band guidance,
                             # suggestions, traffic-light/percentage maths
    seed.ts                  # deterministic starter data (schools, attendance,
                             # lesson topics, Burmese names/notes)
  lib/
    ai.ts                    # BYOK Gemini config store, client + offline fallback
    firebase.ts              # Firebase app/auth/Firestore + offline persistence
    migrate.ts               # safe in-memory normalisation of legacy records
    preferences.tsx          # PreferencesProvider: density, sound, motion, chimes
    store.tsx                # DataProvider: cloud sync or localStorage, CRUD
    theme.tsx                # ThemeProvider: persistent light/dark + chart palette
    progress.ts              # summaries, attendance, skill mastery maps, schools
    utils.ts                 # date/score/string helpers
  components/
    AddStudentDialog.tsx, AiLessonAssistant.tsx, Attendance.tsx, Avatar.tsx,
    EmptyState.tsx, Field.tsx, LevelBadge.tsx, Logo.tsx, NoticeBanner.tsx,
    PageHeader.tsx, PageLoader.tsx, PageTransition.tsx, SchoolCard.tsx,
    ScoreRing.tsx, SessionHistoryRow.tsx, SkillChecklistSection.tsx,
    SkillIcon.tsx, SkillMapCard.tsx, SkillPill.tsx, SourceBadge.tsx,
    SourceFilterPills.tsx, StatCard.tsx, StudentCard.tsx, ThemeToggle.tsx,
    TopBar.tsx, TrafficLight.tsx
  pages/
    Dashboard.tsx            # Students & Schools, instant search, filters
    LogSession.tsx           # individual + class register form, attendance, AI
    StudentProfile.tsx       # attendance, skill maps, AI helper, history
    Settings.tsx             # appearance, sound, motion, schools, AI, data, about
    NotFound.tsx
```

---

## PWA & metadata

- `index.html` sets the title `SayarLog — CEFR Student Progress &
  Micro-Assessment`, application name, Apple web-app title, description, and
  theme-color meta.
- `public/manifest.webmanifest` uses `name` and `short_name` **SayarLog** with
  description `CEFR Student Progress & Micro-Assessment`, standalone display,
  and matte sage/alabaster colours.
- `public/icon.svg` is the master logo mark. All raster icons are generated
  from it: `icons/icon-192.png`, `icons/icon-512.png`,
  `icons/icon-maskable-512.png` (cream full-bleed background with the artwork
  scaled inside the maskable safe zone), `icons/apple-touch-icon.png`
  (180×180, opaque), plus `favicon.ico` (16/32/48) and the 16/32 px favicon
  PNGs. The manifest references the 192/512/maskable PNGs and `icon.svg`.

No payment, billing, or subscription language is used anywhere in the UI.
# sayarlog
