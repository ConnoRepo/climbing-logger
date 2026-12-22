# Backend plan

Supabase provides sign-in, the database and its API; there is no server of our own to run.
The device stays the source of truth for the UI: every edit lands locally first, so the app opens
instantly and works offline, and an account is optional.

| Phase | What | Status |
| --- | --- | --- |
| 1 | Sign in with Apple, optional, on the Account tab | Built; needs the project setup below and a test on a development build |
| 2 | Tables, row-level security, migrations | Next |
| 3 | Sync between the device and the tables | After 2 |
| 4 | Account deletion and release checks | Before the App Store |
| 5 | A read-only API to your own data | After 3 |

## Phase 1: sign-in

- `src/data/supabase.ts` makes the one client. Without the env vars it returns null and only signing in is off.
- `src/data/auth.ts` wraps Supabase Auth; `src/store/auth.tsx` runs Apple's sheet and exposes `useAuth()`.
- No anonymous users: signed out means no Supabase user at all.
- Signing out affects this device only and leaves its workouts in place.

### Project setup (once)

1. Open the Supabase project (or create one) and copy its URL and publishable key from **Connect**.
2. `cp .env.example .env.local`, fill both in, and restart `npx expo start`.
3. In **Authentication > Sign In / Providers > Apple**, turn Apple on and set **Client IDs** to
   `com.connorhruby.climbingapp`. The native flow needs no secret key or Services ID.
4. Run a development build with `npx expo run:ios` (it needs CocoaPods). Expo Go's simulator build (57.0.9)
   lacks the Apple module, so there the Account tab only says that signing in isn't available.
5. On the simulator, sign in to an Apple Account in Settings first, or Apple's sheet fails.

Installing on a real iPhone needs a paid Apple Developer account for the Sign in with Apple capability.

## Phase 2: tables

Start from the schema in git: `git show a84ab8e:supabase/migrations/20260930043137_initial_schema.sql`.

- One table per collection in `AppData` (`templates`, `sessions`, `journal`, `cycles`), each with a `user_id`.
  `prescription`, `sets` and `blocks` stay JSON columns.
- Row-level security on every table, so a user reaches only their own rows; grants to `authenticated` only.
- A trigger stamps `synced_at` from the server's clock and drops a write older than the row it would replace.
- Deleted sessions stay as tombstones (`deleted_at`), so a delete reaches other devices.
- Generate `database.types.ts` from the schema, and test that one user can't read or write another's rows.

Changes from the old version: anonymous sign-ins stay off in the project's auth settings, `cycles` is a new
table, and `sessions` has a `week` column, with a check that exactly one of `date` and `week` is set.

## Phase 3: sync

Start from `src/data/sync.ts`, `src/data/remote.ts` and `src/store/sync.ts` at `a84ab8e`.

- Push rows whose `updatedAt` isn't the version the server has, then pull rows changed since the last
  pull. The later `updatedAt` wins.
- Runs after edits settle, when the app comes to the foreground and when the internet returns, and only
  while signed in. A failed sync waits for the next one and never blocks the UI.

To settle before building:

- **First sign-in on a device with workouts:** upload them and merge with what the account has. The
  starter workouts need fixed ids first, or every new device adds another copy of them.
- **Signing in to a different account:** the device's rows belong to the first account, so uploading them
  would fail or mix two people's logs. Remember whose data is on the device and ask before replacing it.
- **Schema changes:** a version of the app that can't read the saved data stops and says so, instead of
  opening. Before a change that old data doesn't fit, write a migration, or people are locked out of their logs.

## Phase 4: before release

- Delete account, in the app: the App Store requires it for apps with accounts. It needs an Edge Function,
  since deleting a user takes the secret key, and it should revoke the Apple token too.
- Turn on database backups, and set the env vars in the build service.
- Ask Tension Climbing and Aurora Climbing for permission first: Aurora's terms forbid using its service to
  build a competing product, and the climb data comes from their community.

## Phase 5: your data over HTTP

The Account tab already exports JSON and CSV files. This serves the same thing from a URL, for scripts.

- A personal read-only token, made and revoked on the Account tab. Only its hash is stored.
- One Edge Function that takes the token and answers `/sessions` and `/climbs`, as JSON or CSV and with a
  `since` date. Keep the shapes in `src/data/export.ts`, so scripts written against the files still work.
