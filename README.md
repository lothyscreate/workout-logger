# Workout Logger Web

An installable workout logger with gym-specific routines, calendar history, insights, and strength progress.

Live app: https://lothyscreate.github.io/workout-logger/

## Lift ranks (v23)

Open **Stats → Lift ranks**. Every logged lift/setup has a personal Iron → Bronze → Silver → Gold → Platinum → Diamond rank, XP bar and progress record. Apartment, University and Previous gym remain separate; machine labels, units and left/right arms retain independent collections. Earn 20 XP per lift/setup and training date, plus 10 for a completed next-day/24-hour check-in. Additional sets or repeated sessions on the same date do not multiply XP. Honest pain reporting gets the same credit; rest days do not remove XP. Workout completion shows earned logging XP.

Standard free-barbell **squat, bench press and deadlift** also support age/bodyweight/category-aware external reference bands, after confirming technique and total bar-plus-plates load. Choose community research or competition cohorts and inspect the other population side by side. The bundled competition reference processes 4,079,444 OpenPowerlifting rows; the community reference uses published numerical values from a 74,892-submission Strength Level study. Neither is a general-population ranking. Other exercises receive personal ranks and a link to broader exercise standards, not fabricated cross-machine percentiles.

Current comparison estimates use eligible 1–10-rep sets from the last 90 days and the current profile. Missing demographics, unknown units, ambiguous exercise variants, inadequate cohort size and reduced-range/aggravating observations cannot produce an external rank. A maximum test is never required. Recovery mode can pause strength milestone prompts while preserving logging/check-in XP. See [source, filtering and calculation notes](data/strength-reference-notes.md).

## Shoulder Recovery Mode (v23)

Open **Recovery → Mode on** to enable optional shoulder tracking. Existing push/pull/legs routines, gym assignments, weights and history are preserved. No pain scores or diagnoses are inferred for old sessions.

- **During a workout:** expand the shoulder check-in for before/after symptoms and a consistent personal range-of-motion reference. Each set has an optional 0–10 shoulder pain slider, explicit zero/clear controls, location, painful range, sensation, warning symptoms and a separate muscle-fatigue checkbox. Blank is unknown, not pain-free. In unilateral exercises the single pain score refers to the affected shoulder during either arm's work; performance remains split by arm.
- **Preparation:** optional 5–10-minute light activation on the Train screen. This checklist never counts as strengthening. **Dedicated rehabilitation** has a saved exercise selection, technique cues, alternatives and editable starting target notes. Actual reps, seconds and loads start blank. Isometric external rotations log seconds, never invented repetitions or strength estimates. Target 2 or 3 sessions per week, according to tolerance and professional advice.
- **Next morning:** return through the reminder or Recovery session table. The field opens at least 8 hours after finishing, an app guard against pre-filled follow-ups. Record whether symptoms returned to pre-training baseline within 24 hours. Entries can be corrected through Days; corrections survive backups and sync.
- **Concern and progression:** concern is a personal planning classification, never a medical risk probability. The app considers movement characteristics, current and recent symptoms, matching equipment/gym/unit, setup, range and each arm's resistance. Initially aggravating movement families are cautioned, but repeated tolerance can change the classification. Alternatives are added as new exercises, preserving the original log and stimulus target where possible.
- **Shoulder-load increases:** by default require 3 consecutive tolerated sessions in the last 30 days at the same gym/equipment, resistance and range, with explicit set pain, before/after pain, a next-morning entry and return to baseline. Missing data, increased symptoms or a changed setup prevent progression eligibility. Choose one variable: reps (or hold duration), resistance or range. Rehabilitation never targets failure. Exercises with no meaningful shoulder demand retain normal hypertrophy guidance unless they provoke symptoms themselves.
- **Dashboard:** 7/14/30-day comparisons, daily pain averages, rehabilitation session counts, per-exercise load/repetition/pain records, recurring flare associations, next-day responses and self-reported comfortable range. General symptoms and adherence cover all gyms in the selected episode; exercise performance is isolated by gym and setup. Averages exclude missing observations and give each observed day's mean equal weight.
- **Return to pressing:** manually reviewed stages, with symptom stability, functional movement, control, load tolerance and clinician/physiotherapist guidance. Recent symptoms at either gym (including an active workout) block advancement. A new stage resets the review and requires new exposures. No automatic healing declaration.
- **Configuration:** stricter pain thresholds, tolerance-session count, weekly rehabilitation target, exercise setup overrides and professional notes. Separate recovery episodes preserve older injuries without pooling their data. An episode's side locks once used; start a new episode for a different shoulder. The reusable episode/observation model includes a body-region field, but the current exercise library and return stages are shoulder-specific.

### Evidence and app rules

Clinical background: [JOSPT 2025 rotator-cuff tendinopathy guideline](https://pubmed.ncbi.nlm.nih.gov/40165544/), [2024 scapular exercise systematic review](https://pubmed.ncbi.nlm.nih.gov/38706660/), [AAOS conditioning](https://www.orthoinfo.org/bodypart/shoulder/rotator-cuff-and-shoulder-conditioning-program/), [NHS shoulder exercises](https://www.nhsinform.scot/illnesses-and-conditions/muscle-bone-and-joints/arm-shoulder-and-hand-problems-and-conditions/exercises-for-shoulder-problems/), and [NHS assessment guidance](https://www.nhs.uk/symptoms/shoulder-pain/). Clickable references and limitations also appear inside Recovery.

The requested starting exercise doses, 0/1–2/3–4/5–6/7–10 pain rules, 3-session gate, 3-day symptom window, 30-day history, 8-hour input guard and suggested 3–4 RIR are **app heuristics**, not validated diagnosis, injury probabilities or clinical clearance. Warning symptoms override the number. The app recommends professional evaluation for persistent symptoms, worsening weakness, substantial mobility loss or repeated flare-ups, and prompt assessment for acute concerning symptoms. Suspected impingement remains unconfirmed.

### Persistence and implementation

`recovery-core.js` contains the pure safety, matching and aggregation logic; `recovery-ui.js` and `recovery.css` add optional controls to the existing logger. Schema v3 adds `recovery` settings/episodes, workout check-ins and set observations to the existing JSON payload. Local storage keys, Supabase table, row-level security and hosting remain unchanged. No SQL migration is needed. Episode settings merge by their update timestamps; workout edits continue using the existing latest-complete-record conflict rule. Cloud sync and exported backups include recovery data through the existing account, with no additional third-party analytics or health service.

## Decimal weights and default units (v22)

- Logged weights retain decimals when entering, editing, saving, reloading, and syncing, including independent left/right loads.
- New exercises and routines default to pounds (`lb`), independently of the body-weight unit in Account & settings. Existing exercises and saved routine units are preserved; kg remains selectable.
- Previously rounded values cannot be reconstructed automatically. Correct those entries in Days if needed.

## Gym tracking (v21)

- Select Apartment, University, or Previous gym before starting. The selection is remembered on this device. An active workout keeps its original gym when you browse other gyms.
- Each gym has independent templates. Use **Copy a routine from another gym** to copy and adapt an existing plan; machine labels are cleared and history is never copied.
- Previous-set hints and strength charts match gym, exercise name, machine/setup label, bilateral/unilateral mode, and load unit. Left and right sides have independent charts. Names and labels ignore case and extra spaces.
- Previous hints come from a single preceding session. Editing historical workouts never uses that workout or future sessions as its baseline.
- Existing data is migrated to **Previous gym**, with all original values preserved. Legacy weights keep an unspecified unit rather than assuming lb or kg. Correct a saved workout's gym from **Days → Edit → Workout gym**.
- **Account & settings → Export all workout data** saves a JSON backup. Account sign-in and sync are in the same panel.
- Local storage keys and the Supabase JSON row are unchanged. No SQL migration is needed. Gym/equipment fields travel with the existing synced data.
- v21 edits carry a revision timestamp, so older recovery copies cannot restore deleted sets or undo corrected gym labels. Concurrent edits to the same workout use the latest complete record; this is not collaborative real-time editing.

## Validation

The app needs no build step or runtime dependency installation. For development tests, use `npm ci` then `npm test` (Node.js 22.13+ or another version supported by jsdom). Tests cover gym/history isolation, decimal persistence, safety boundaries, missing data, unilateral load changes, next-day gating, episodes, return criteria and DOM/event flows using synthetic local data. DOM tests do not verify visual layout. For a local preview, run `python -m http.server 8765 --bind 127.0.0.1` and open `http://127.0.0.1:8765/`.

GitHub Pages publishes the repository root from `main`. Keep all versioned asset references in `index.html` and `service-worker.js` aligned when releasing. Existing installs can use **Account & settings → Check update**; service-worker activation waits for the update action or for existing app tabs to close.

## Permanent Setup

The current app uses:

- GitHub Pages for hosting (static hosting such as Cloudflare Pages also works).
- Supabase for email/password accounts and cloud workout storage.

## Supabase

1. Create a Supabase project.
2. Open the SQL editor.
3. Run `supabase-schema.sql`.
4. Go to Project Settings, then API.
5. Copy the Project URL and anon public key.
6. Paste them into `cloud-config.js`.

```js
window.WORKOUT_LOGGER_CLOUD = {
  supabaseUrl: "https://YOUR_PROJECT.supabase.co",
  supabaseAnonKey: "YOUR_ANON_PUBLIC_KEY"
};
```

The anon key is designed to be public when Row Level Security is enabled. The schema enables RLS so each signed-in user can only access their own workout row.

## Cloudflare Pages

Deploy the contents of this folder as a static site. No build command is needed.

After it is live:

- iPhone: open the HTTPS link in Safari, tap Share, then Add to Home Screen.
- Android: open the HTTPS link in Chrome, tap the menu, then Install app or Add to Home screen.

## Local Use

Opening `index.html` directly still works, but without Supabase keys the app stores data only in this browser's local storage.
