# Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v57.0.0/ before writing any code.

# Data model

- `src/data/types.ts` is the schema. `AppData` holds four collections, one per future backend table:
  `templates` (saved workouts), `sessions` (a workout on a day or waiting in a week), `journal` (one entry per
  date), `cycles` (training cycles).
- A workout is exactly one exercise: a template has one `prescription`; a session has a `prescription`
  snapshot and its logged `sets`. Change this deliberately, never with a one-off array.
- On a board (`measure: "board"`) each set is one logged climb: `done` means sent, and `climb` holds the
  rest, with its name and grade copied so newer climb data never changes history. Stats such as V-points
  are worked out in `climbs.ts`, never stored. A send is new if that climb was never sent at that angle before.
- A board session is its own workout, listed under Climbing: a category's `separate` measures get their own
  entry in "+ New" and can't be switched to or from. Its page has a Start button that goes straight to climbing.
- A session is on a day (`date`) or Unscheduled in a week (`week`, its Sunday), never both: pass a `Place` around,
  not the two fields. The calendar only plans weeks; days are chosen on the home screen.
- A cycle stores only its shape: start and weeks per block. Its week numbers and dates are worked out in
  `cycles.ts`, and what's planned in a week is that week's sessions, which don't point back at the cycle.
- One home per value. Don't store what can be derived: done is `completedAt !== null`, a set count is
  `sets.length`, a set's plan is `prescription.sets[i]`.
- `prescription`, `sets` and a cycle's `blocks` are JSON columns, read and written with their row; the fields of
  the first two are optional.
  Row fields that can be absent are `T | null`; text is `""` when empty.
- Rows have a UUID `id` from `newId()` plus `createdAt`/`updatedAt` (journal entries are keyed by `date`).
  Every write must bump `updatedAt`.
- Sessions are snapshots: scheduling copies the template, and later template edits never touch them.
- Sets are only added or removed at the end, so `sets[i]` always lines up with `prescription.sets[i]`.
  Board sessions plan no sets, so any of their climbs can be deleted.
- Changing the shape of `AppData`, or changing saved data once as it loads (`storage.ts`): bump `SCHEMA_VERSION` in `schema.ts`, and keep the old version in
  `READABLE_VERSIONS` if its data still fits, or people can't open their logs. Update the checks in
  `import.ts` too.
- Saved data that can't be opened is never overwritten: `LoadFailed` shows instead of the app, and nothing
  is saved until it loads or is set aside.

# Backend (Supabase)

- The plan, its phases and the project setup are in `docs/backend.md`. Only sign-in is built so far.
- An account is optional: every screen must work signed out, offline, and with no env vars set.
- Only `src/data/supabase.ts` creates the client; components use `useAuth()`, never Supabase directly.

# Climbing boards

- `src/data/boards/tension.json` (the classics, hold positions and lights) is built by `npm run boards` and
  gitignored: this repo is public and the climbs aren't ours to republish. Only `classics.ts` imports it.
- The app never contacts Aurora (the Tension Board app's maker) or signs in to it. Credit setters by name.
- `board-lights.ts` encodes what's sent to a wall; only `src/store/board-connection.tsx` uses Bluetooth.
  It needs an iOS development build: elsewhere `canConnect` is false and the rest of a session still works.

# Code organization

- `src/data/` is plain TypeScript: no React/React Native, and no imports from components, hooks or store
  (only `storage.ts` touches AsyncStorage), so a backend can reuse it.
- Helpers live with the record they work on: `templates.ts`, `sessions.ts`, `cycles.ts`. Measure and category config
  lives in `measures.ts` / `categories.ts`; display text in `format.ts`. Constructors are named `newX`.
- Every write is a reducer action in `src/store/reducer.ts` (`record/verb`; session actions take `id`,
  set actions take `sessionId`), exposed as a method on `useLog()`, the one store for workout data.
  `useAuth()` holds only who is signed in, and `useBoardConnection()` only the Bluetooth link.
- `components/ui/` are primitives and never read the store; screens and feature components do.
- What differs between measures lives in `MEASURES` (flags, fields, defaults). Components read those
  flags, never `measure === "…"`. Where logic must branch on a measure or session kind, use a
  `Record<Measure, …>` table or a switch ending in `x satisfies never`, so a new measure is a compile
  error until every place handles it.

# Naming

- In code, a saved workout is a template (`WorkoutTemplate`) and a workout on a day is a session
  (`Session`); the UI calls both "workout".
- Name things after the current model; rename or delete code whose concept is gone.

# Style

- Comments explain why, in plain words, about the code as it is now. History belongs in git.
- New UI uses theme tokens (`colors`, `space`, `borders`, `type`); a Figma-exact number used more than
  once gets a named const.
- Menus and pickers are drawn in the app's notebook style (see `NewMenu` in `add-workout.tsx`), not
  native action sheets.
- Delete code when its last caller goes. Export only what another file uses (the model types in
  `types.ts` are all exported, as the schema).
- Before finishing: `npx tsc --noEmit` and `npm run lint`.
