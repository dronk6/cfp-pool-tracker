# Design: CFP Pool Tracker

> **Docs vs. Planning:** this folder holds the design, the decisions behind it and the task breakdown (why, and what comes next). How the system works today is documented in [`/docs`](../docs/README.md); where the two disagree about current behavior, `/docs` wins.

## Overview

### Problem Statement

Tyler has to manually request, collect, validate, and track updates to participants' submissions in the CFP Pool. He's got better ways to spend that time.  

### Goal

Automate the submission and validation of participants' updates to their CFP Pool picks and give Tyler the ability to view these picks. 

### Target Users

- Active Participants in the 2026-27 CFP Pool.
- Admin of the pool (Tyler). 

### Scope

This document covers features desired before the October 17 at noon ET deadline, which is when week 6 of the season ends. For out-of-scope features, see the [roadmap](./roadmap.md).

Added 12/01 after the [10/28 meeting](./10-28_meeting_notes.md): a Leaderboard for the rest of the 2026 season (Milestones 11-14), with a pool winner after the national title game. See [Leaderboard Page](#leaderboard-page).

Re-planned 12/31: work starts during the playoff, after the Dec 6 selection show (the field is set and the Quarterfinals are under way), so the projected field and projected points were dropped and the milestones were re-dated around the Jan 14-15 semifinals and the Jan 25 title game.

## Requirements

### In Scope

- User can view their submitted CFP Playoff picks.
- User can update their picks according to the rules and choose a champion between midnight ET going into October 11 and 12pm on October 17.
- User cannot submit their picks unless they adhere to all [rules](./rules.md) and the [Validation Rules](#validation-rules) below.
  - Mistakes are identified to the user so they can correct them.
  - Their existing picks remain set until they have submitted valid picks.
  - A valid update must include a champion.
- Only users with submitted picks can sign into the site to view their picks.
- User can view a home page which introduces the game, explains its rules, and tells the user where to get help should they need it.
- The site is hosted somewhere that allows all users to access it.
- The site is mobile-friendly (users will likely be accessing the site via mobile device).
- *(Added 12/01)* After the edit window closes, users can see every participant's current picks and champion, a leaderboard of points scored against the playoff field, the playoff field and the final CFP rankings, and what they get points for; and once the title game is played, the pool winner.

### Out of Scope

*I took the three highest-priority from the [roadmap](./roadmap.md) as "on-deck" features. We can replace these if other items from the roadmap are higher priority.* The first two (other users' picks and a live leaderboard) moved into scope on 12/01.

- Stats page: View Ty's notes
- In-app admin page for Tyler to view all participants' picks (this season, Tyler uses a documented Supabase view instead; see [Decisions](#decisions-from-design-review)).

## Core Features

### Home Page

#### User Story

As a user, I would like to know more about the site I just landed on.

#### Changes Necessary

- Create a new page.
- Add a "Welcome" section to the page, explaining the purpose of the application.
- Add a "Viewing and Modifying Picks" section to the page, explaining how to log in, view picks, and when picks can be modified.
- Add a "Questions?" section to the page, telling users to ask Tyler for help.

### Login Component

#### User Story

As a user, I want to log into the site to view and manage my picks.

#### Changes Necessary

- Create a `/login` page that hosts the login component. Logged-out users who open "My Picks" are redirected to `/login`; logged-in users who open `/login` are redirected to "My Picks".
- Add a form requesting a user's email address.
  - Actions:
    - Submit the email and always show the same generic message (e.g., "If that email is registered, a code is on its way") regardless of whether it's actually a registered participant — per [otp-authentication-plan.md](./otp-authentication-plan.md), the app must not reveal whether an email is registered.
- Add a form requesting an OTP from the user.
  - Actions:
    - If the code is correct, send the user to the "My Picks" page.
    - Show "Send a New Code" and "Cancel" buttons as soon as this form appears, so a user whose code never arrives (or who mistyped their email) isn't stuck. If the code is incorrect, also say so.
  - Notes:
    - Only show this once the code has been sent to the user's email address.
    - Refreshing the page should send the user back to the start of login process.
    - "Send a New Code" is disabled for 30 seconds after a code is requested, matching Supabase's per-email minimum interval. The server answers a too-soon request with the same generic success as any other, so the limit can't reveal whether an email is registered.

### "My Picks" Page

#### User Story

As a user, I would like to view and modify my submitted picks for the current season.

#### Changes Necessary

- Create a new page
- Display current picks with subtitles 
  - "Playoff": 1-12
  - "First Three Out (Tiebreakers)": 13-15
- Add an edit button in top right
  - Disabled outside of specified time range 
  - On click, open edit view
- Add edit view:
  - Show similar numbered list, but each team is now an editable text box
    - Nice-to-have: text box shows dropdown beneath which auto-populates from team list while typing
    - Nice-to-have: indication of what team was in that box before
  - Maybe we offer a side-by-side view for before and after? Could be tough on mobile
  - Has "save" and "cancel" buttons at bottom
    - Nice-to-have: An "Are you sure?" on cancel
  - When edit is saved, picks are updated on the backend via PUT request and updated picks are shown on "My Picks" page
- Add a champion selector to the edit view (a choice among the 12 teams currently in the top 12). Required to save.
- Set up validation:
  - When "Save" is hit in the edit view, validate new picks against the [Validation Rules](#validation-rules). Validation lives only in the client (shared pure functions in e.g. `lib/validation.ts`).
  - If picks violate rules, compile a list of the violations and show them in the edit view. 
    - Leave picks as they were for user to edit
    - DO NOT save the picks to the backend
- When showing teams, could we indicate conference/show logo PNG?
- Add a popup to Edit View which shows all a user's changes when they click "Save"
  - Shows side-by-side view of picks, or maybe even just a list of the changes they made (e.g., "Oregon -> Oklahoma")
  - If they had too many changes, tell them what's wrong with each bad change (e.g., don't have a g5 team, too many teams, etc.)

#### Wireframe

![Wireframe of "My Picks" Page](./my-picks-mock.png)

### Validation Rules

This is the authoritative list of what makes an updated submission valid. It is enforced **client-side only** (see [Decisions](#decisions-from-design-review)); the server trusts the pick contents. All comparisons are against the user's `initial_playoff` / `initial_tiebreakers`, **never** against their previous save, so a user may save repeatedly during the window.

An update is valid only if all of these hold:

1. **Shape:** exactly 12 teams in the top 12 and exactly 3 in the First Three Out; every team exists in `teams`; no team appears twice anywhere across the 15.
2. **No overlap:** none of the First Three Out is in the top 12 (this is implied by "no duplicates", but give it its own error message).
3. **G6 requirement:** the top 12 includes at least one team with `is_power_conf = false` (Notre Dame counts as power-equivalent; UConn does not).
4. **Champion:** a champion is chosen, and that team is in the **top 12** of the updated picks.
5. **Move limit:** the update uses **at most 3 moves**, counted as below.
6. **Power Four requirement:** the top 12 includes at least one team from each Power Four conference: ACC, Big Ten, Big 12 and SEC (by the `teams.conference` value). Notre Dame is an FBS Independent, so it doesn't count toward any of them. Added 10/09 (PR 25).

#### How moves are counted

Only the top 12 is counted. **Changes to the First Three Out never count as moves** (rule 2 is the only constraint on them). Choosing a champion does not count either.

Compare the new top 12 to `initial_playoff` slot by slot (slot = position 1-12):

- **Replacements:** each slot whose new team was *not* in the initial top 12 is **1 move**. A team promoted from the First Three Out is a replacement like any other.
- **Reorder:** after setting replaced slots aside, if any team that *was* in the initial top 12 and is still there now sits in a different slot than it initially did, that is **1 move in total**, no matter how many teams changed position or how far.

`moves = replacements + (reordered ? 1 : 0)`

Worked examples are in [example_valid_moves.md](./example_valid_moves.md). Notes for the implementer:

- A new team placed in a different slot than the team it replaced forces a retained team to shift, so that update counts as replacement + reorder (2 moves).
- Dropping a top-12 team and putting it in the First Three Out, then filling its slot with a new team, is 1 move (one replacement). The First Three Out edits are free.
- Write the move counter as a pure function `countMoves(initialTop12, newTop12): number` with unit tests covering every example in `example_valid_moves.md`.

### Rules Page

#### User Story

As a user, I would like to know what the rules of the game are.

#### Changes Necessary

- Create a new page.
- Add static text explaining the rules. 
  - This should be agnostic of year (use weeks of season rather than dates).

### Navigation Bar

#### User Story

As a user, I want to navigate between pages available to me.

#### Changes Necessary

- Create navigation bar component.
- Add the component to all pages.
- Link to all existing pages.
- If a user is logged out, show a "Log In" link in the top right corner. If they are logged in, show an avatar button there instead, which opens an "Are you sure?" dropdown with "Log Out" and "Cancel".
- Add hamburger menu with side panel for mobile navigation

#### Wireframe

![Nav Bar Mock](nav-bar-mock.png)

### Leaderboard Page

*Added 12/01, from the [10/28 meeting](./10-28_meeting_notes.md). Tickets are in [Milestones 11-14](#milestone-11-rankings-and-scoring).*

#### User Story

As a participant, I would like to see how I'm doing against everyone else in the pool, what everyone picked, the current CFP rankings and what I get points for, and who won once the season is over.

#### Changes Necessary

- Read CFP data from ESPN's public API, server-side: the committee rankings, the playoff field (seeds, from the playoff games) and the national champion (from the title game). Manual overrides cover ESPN being late or wrong.
- Score each submission's **current** picks per [rules.md](./rules.md#scoring):
  - 1 point per top-12 pick in the field, and 1 more for the correct seed;
  - 3 for the champion, only once it is known;
  - First Three Out picks break ties.
- No projected field or projected points (dropped 12/31): the work starts after the field is set. Projection is on the [roadmap](./roadmap.md) for a future season.
- Add a `/leaderboard` page, gated like My Picks and linked in the nav:
  - a scoring line;
  - the signed-in user's standing;
  - a collapsible list of the playoff field, then the rest of the final CFP rankings;
  - a table of Rank, Participant, Champion and Points, with the user's own row highlighted.
- Show nothing about other participants until the edit window closes (`rules.md`: picks are shared after the adjustment).
- A closable pop-up shows any participant's picks and what each earned.
- During the playoff, mark champion picks that are out. After the title game, show the national champion and the pool winner (or co-winners).

#### Wireframe

![Leaderboard Mock](leaderboard-mock.png)

The submission pop-up isn't in the mock. Differences from the mock, decided 12/01:
- A Champion column replaces the "X's Picks" links; the participant's name opens their picks.
- The user's own row is highlighted.
- The table has no fixed-height box and no pagination.

## Architecture and Data Flow

### System Overview

### Frontend

- Next.js application with React

#### Pages

- Home
- Rules
- My Picks
- Leaderboard (added 12/01)

#### Components

- Log In
- Nav Bar
- (Maybe) Edit Picks

### Backend / APIs

- No separate Express/REST server. The Next.js app's own server-side code — API routes (or server actions/Server Components, implementation detail TBD) — *is* the backend.
- **The browser never talks to Supabase directly.** All reads and writes to the database go through Next.js server-side code, which holds the Supabase credentials and uses Supabase's server-side client. The client only ever calls our own Next.js endpoints.
- Why this matters: it keeps one consistent trust boundary. The server-side code is also where we verify *who* is making a request (via the session — see [session-management-plan.md](./session-management-plan.md)) before doing anything on that user's behalf. We never accept a client-supplied user ID for a read or write — the user ID always comes from the verified session, server-side. This is the same rule the session plan already establishes; routing all DB access through the server is what makes it enforceable (a direct-from-browser Supabase call would have no reliable place to check "is this really user 123 asking?").
- Authentication/session mechanics (how a user proves who they are, how that's remembered across requests) are **not** re-specified here — see [otp-authentication-plan.md](./otp-authentication-plan.md) and [session-management-plan.md](./session-management-plan.md), which are the authoritative source for that.

#### Configuration

The app needs three environment variables (see [Decisions](#decisions-from-design-review)). None has a `NEXT_PUBLIC_` prefix, so none is bundled into browser code.

| Variable | Used by | Set in |
|---|---|---|
| `SUPABASE_URL` | Server-side Supabase client | Local `.env.local` and Vercel |
| `SUPABASE_PUBLISHABLE_KEY` | Server-side Supabase client, with the user's session (RLS applies) | Local `.env.local` and Vercel |
| `SUPABASE_SECRET_KEY` | Local admin scripts only (`teams` seed, participant seeding); bypasses RLS | Local `.env.local` only, **never** Vercel |

The Gmail app password is not an environment variable; it lives only in the Supabase dashboard.

#### API Contracts

*Lightweight overview only — method, path, and purpose. Request/response bodies belong in a future, dedicated API contracts doc.*

- `GET /api/teams` — fetch the full reference list of teams (id, name, conference, power-conference flag, image URL) used to populate pick selectors and drive validation. Contract: `200` bare array, ordered by name (the database's ordering; clients that need a specific order should sort themselves), of `{id, name, conference, is_power_conf, image_url}` (snake_case, matching the database and `lib/validation`'s `Team`; `image_url` may be `null`); `401 unauthenticated`; `500 internal`; `Cache-Control: no-store` on every status. Any signed-in user may read it; a `profiles` row is not required.
- `GET /api/submissions/:year` — fetch the logged-in user's submission for the given year (both their initial and current picks). User is identified via the verified session, not a URL param. Contract: `200` flat camelCase `{year, initialPlayoff, initialTiebreakers, currentPlayoff, currentTiebreakers, championId, submittedAt, updatedAt}` (team ids only, no names, no row or user ids); `400 invalid-year` (year must match `^[1-9]\d{3}$`); `401 unauthenticated`; `404 submission-not-found` (identical whether nobody or only another user has a row); `500 internal`; `Cache-Control: no-store` on every status. The edit window is not part of the response.
- `PUT /api/submissions/:year` — update the logged-in user's existing submission for the given year (the week 6/7 revision window). The server enforces only: (1) a valid session, (2) the row being written belongs to the session user (ID from the session, never the request), and (3) the current server time is inside the edit window from the `seasons` table (otherwise reject with a clear error). It does **not** re-validate pick contents (counts, G6, move limit, champion) — the client does that, and the API trusts it (see [Decisions](#decisions-from-design-review)); it does check the body's shape (see the PR 15 decision). Contract: body `{currentPlayoff, currentTiebreakers, championId}` and nothing else; `200` the full submission in `GET`'s shape; `400 invalid-year`; `401 unauthenticated`; `415 unsupported-media-type`; `400 invalid-body`; `403 outside-edit-window` with `editOpensAt`/`editClosesAt` (ISO, or `null` if the year has no `seasons` row); `404 submission-not-found`; `500 internal`; `Cache-Control: no-store` on every status. On success it overwrites `current_playoff`, `current_tiebreakers`, `champion_id` and sets `updated_at`; `initial_*` are never modified. There is no user-facing "create" endpoint: per Scope, self-service initial submission isn't supported this season (it's a Low Priority roadmap item) — initial picks are collected by Tyler out-of-band and seeded directly, the same way participant accounts are seeded (see [otp-authentication-plan.md](./otp-authentication-plan.md)).
- `GET /api/me` — profile info for the logged-in user (name, email), per [session-management-plan.md](./session-management-plan.md).

#### External data: ESPN (added 12/01)

The leaderboard reads public ESPN endpoints from the server only (no key, nothing passed to the browser as-is), cached for about an hour (PR 29).
- **Rankings:** `sports.core.api.espn.com/v2/sports/football/leagues/college-football/seasons/{year}/rankings/21` lists the CFP committee releases; the newest is the last entry. Each rank's `team.$ref` holds ESPN's team id, which is our `teams.id`.
- **Field and champion:** ESPN's site scoreboard (`site.api.espn.com/apis/site/v2/sports/football/college-football/scoreboard?groups=80&dates=YYYYMMDD`). For CFP games, `curatedRank.current` is the playoff seed. The champion is the winner of the completed "National Championship" game.
- **Overrides:** `lib/cfp/overrides.ts` holds a manual field and champion per year, used only if ESPN is late or wrong.

### Data

We use Supabase (hosted Postgres, free tier) instead of flat JSON files. Four tables:

**`teams`** — a reference table of every FBS team, seeded fresh each season from `d1_fbs_college_football_teams.csv`. It exists so picks can reference a stable team ID instead of a free-text team name (avoiding typos/mismatches like "Ohio State" vs "Ohio St.") and so the G6 auto-bid validation rule can be driven by data (`is_power_conf`) instead of a hardcoded list of conference names in application code. `id` is ESPN's own "Team ID" from the CSV (not a generated id) — we're already fully dependent on ESPN for logo images, so there's no independence gained by minting our own, and using theirs directly makes reseeding idempotent (`ON CONFLICT (id) DO UPDATE`). `is_power_conf` lives directly on `teams` rather than a separate `conferences` table — since the table is fully reseeded from the CSV every season anyway, a conference's power status gets (re)assigned at seed time either way, so a parent table wouldn't save any work, and this avoids a join in every validation check.

```sql
teams (
  id            integer primary key,       -- ESPN's "Team ID" from the CSV
  name          text unique not null,
  conference    text not null,             -- e.g. 'ACC', 'Mountain West', 'FBS Independent'
  is_power_conf boolean not null,
  image_url     text                       -- ESPN CDN logo URL, from the CSV
)
```

Notre Dame and UConn both fall under the CSV's single "FBS Independent" conference, but need opposite auto-bid treatment (Notre Dame is at-large eligible/power-equivalent; UConn is ordinary G6-tier). Since `is_power_conf` is a per-team column, this needs no special casing at all — the seed script just sets `is_power_conf = true` for Notre Dame's row and `false` for UConn's, with both keeping `conference = 'FBS Independent'`.

**`profiles`** — one row per pool participant, keyed by their Supabase Auth user id (not a generated serial). Per [otp-authentication-plan.md](./otp-authentication-plan.md), Tyler seeds each participant into Supabase's `auth.users` once per season via an admin script, which upserts the matching `profiles` row here.

```sql
profiles (
  id    uuid primary key references auth.users(id) on delete cascade,
  name  text not null,
  email text unique not null
)
```

**`submissions`** — one row per user per year. Rather than two rows ("initial" vs. "updated") or a full audit log of every edit, a single row holds both the initial picks and the current (latest) picks as separate columns. This is enough to satisfy the "show what they started with and what they have now" requirement without the complexity of tracking every historical edit — something we don't need for this pool.

```sql
submissions (
  id                  serial primary key,
  user_id             uuid references profiles(id) not null,
  year                int not null,
  initial_playoff     int[] not null,   -- 12 team ids, ordered
  initial_tiebreakers int[] not null,   -- 3 team ids, ordered
  current_playoff     int[] not null,
  current_tiebreakers int[] not null,
  champion_id         int references teams(id),  -- null until first revision; must be in current_playoff
  submitted_at        timestamptz not null default now(),
  updated_at          timestamptz,
  unique (user_id, year)
)
```

Notes on key decisions:
- Picks are stored as plain Postgres integer arrays (`int[]`), not a fully normalized join table (e.g., a separate `picks` table with one row per team per submission). The pool is small — on the order of 50-100 submissions/year, maybe 500-1,000 total over 10 years — and all validation happens in application code anyway, so a join table would add complexity without a corresponding benefit right now. Normalizing is a straightforward future migration if we ever need it (e.g., per-team pick analytics across years), not a problem we need to solve before Oct 17.
- `champion_id` is a separate column because the champion is an explicit declared pick, not a function of list position (it can be any of the 12, not necessarily seed 1). Per the design review, the champion must be one of the teams in `current_playoff` at save time; this is enforced client-side (see [Validation Rules](#validation-rules)). Because the champion must be in the top 12 on every save, the old edge case of a champion removed from the top 12 can't occur.
- `champion_id` is nullable because, per the rules, the champion is only declared starting with the week 6/7 revision — it won't exist on a user's initial submission. A saved update always has one.

**`seasons`** — one row per year, holding the edit window so the server can enforce it (see [session-management-plan.md](./session-management-plan.md), Step 5) and so next year's window is a data change, not a code change. Each season, Tyler/the maintainer adds the row to `supabase/seed.sql` and runs that file in the production SQL editor (see [docs/database.md](../docs/database.md#seasons-edit-window) and [docs/admin-runbook.md](../docs/admin-runbook.md)).

```sql
seasons (
  year             int primary key,
  edit_opens_at    timestamptz not null,   -- 2026: midnight ET going into Oct 11
  edit_closes_at   timestamptz not null    -- 2026: 12pm ET on Oct 17
)
```

The UI's Edit button reads the same window (via the server) so the button and the server check cannot disagree.

**`all_submissions`** (a view, not a table) — a wide, readable copy of `submissions` for Tyler, with one row per participant per year and team names instead of ids: `year, name, email, initial_1..initial_15, current_1..current_15, champion, submitted_at, updated_at`. It is created `with (security_invoker = true)` and every API role is revoked from it, so only the dashboard and the secret key can read it. See PR 24 and [Decisions](#decisions-from-design-review).

**`leaderboard_entries(year)`** (a function, added 12/01 for PR 31) — returns `name, current_playoff, current_tiebreakers, champion_id, is_self` for every submission in the year, and no rows until `now() >= edit_closes_at`. It is `security definer` with an empty `search_path`, and only `authenticated` can execute it. It never returns emails, user ids, initial picks or timestamps, which is why the leaderboard uses it instead of `all_submissions`.

**Migrations.** The schema is managed with the Supabase CLI (an npm devDependency): migrations live in `supabase/migrations/`, are developed against the CLI's local stack (`supabase start`, which needs Docker Desktop), and are applied to production with `supabase link` + `supabase db push` (Task M5). A migration is verified by `supabase db reset` applying cleanly on the local stack; there is no separate CI job or SQL test suite for the schema (see [Decisions](#decisions-from-design-review)).

**Access control (RLS).** Row Level Security is enabled on all four tables as defense in depth behind the server-side scoping in [Backend / APIs](#backend--apis). The server queries Supabase with the publishable key plus the signed-in user's session, so these policies apply to every app request:

- `profiles`: a signed-in user can read only their own row.
- `submissions`: a signed-in user can read and update only their own row. There are no insert or delete policies. Signed-in users can update only `current_playoff`, `current_tiebreakers`, `champion_id` and `updated_at` (enforced with column privileges).
- `teams`, `seasons`: any signed-in user can read.
- Anonymous requests can read nothing.

Admin scripts use the secret key, which bypasses RLS, to create profiles and submissions. The API's own checks (session user only, edit window, `initial_*` never modified) remain the primary controls; RLS doesn't replace them.

### Data Storage

- `submissions` has a `unique (user_id, year)` constraint, so there's exactly one submission row per user per year — no ambiguity about which row is "current." Fetching "this user's picks" is always scoped by year (e.g., 2026 for the 26-27 season), which is what prevents a past season's picks from showing up alongside the current one once this app is used across multiple seasons.

### Authentication

Sign-in is passwordless email OTP via Supabase Auth, with a dedicated Gmail account configured as Supabase's custom SMTP sender (see [Decisions](#decisions-from-design-review)). For the full mechanics (enumeration-safe request handling, participant seeding, session/cookie handling), see [otp-authentication-plan.md](./otp-authentication-plan.md) and [session-management-plan.md](./session-management-plan.md) — those docs are the source of truth.

- A dedicated Gmail account (not a personal one) sends the OTP emails, authenticated with an app password. The credentials live only in the Supabase dashboard (Auth → SMTP Settings), never in the app's environment variables.
- Supabase's built-in email sender is not an option: it only delivers to members of the Supabase organization and is limited to about 2 emails/hour.
- The "Magic Link" email template is edited to show `{{ .Token }}` so participants receive a code, not a link.
- Sequencing: the sender account (Task M2) and the Supabase Auth configuration (Task M8) need no application code, so both are done **before PR 10**. Task M8 includes a delivery test using Supabase's `/auth/v1/otp` endpoint, so a working sender is confirmed before any login code is written, and PR 10/11 can be tested end-to-end.

### Hosting

- Use Vercel: works well with Next.js and *should* be free.
- Vercel's GitHub integration deploys every merge to `main` (and a preview of every PR); GitHub Actions only runs the CI checks.
- From here on, all changes are done on branches and merged via PR.

## Milestones and Tasks

### Milestones

Milestones are listed in build order. Milestones 3 (Data) and 4 (Validation) are independent of each other and can proceed in parallel. Everything through Milestone 10 must be done before the edit window opens (midnight ET going into October 11); the nice-to-haves in the "My Picks" section of this document start only after Milestone 10.

1. **Setup**
   1. Application repository has been created (Next.js + TypeScript).
   2. Supabase project has been created (this is the Postgres database; no separate Postgres account is needed).
   3. Vercel account and project have been created and linked to the GitHub repo.
   4. A dedicated Gmail account with 2-step verification and an app password exists to send OTP emails (no custom domain needed).
2. **Scaffolding and early deployment**
   1. Empty pages for the planned routes (Home, Rules, My Picks) exist, and a navigation component can be used to reach them.
   2. GitHub Actions run the repo's tests on every PR, and a PR cannot be merged to `main` unless they pass.
   3. The skeleton app is deployed to Vercel on every merge to `main` (via Vercel's GitHub integration), with environment variables configured, so production-only problems surface early.
3. **Data**
   1. The schema (`teams`, `profiles`, `submissions`, `seasons`) is applied to Supabase via checked-in migrations.
   2. `teams` can be (re)seeded idempotently from `d1_fbs_college_football_teams.csv`, with Notre Dame/UConn `is_power_conf` handled.
   3. The `seasons` row for 2026 exists with the edit window.
4. **Validation**
   1. `countMoves` and the validation rules exist as pure, unit-tested functions in `lib/validation.ts`, covering every example in `example_valid_moves.md`.
5. **Authentication**
   1. Supabase Auth is configured with the Gmail account as the custom SMTP sender and the OTP email template shows the code, and a test OTP email is confirmed delivered to an address outside the Supabase organization. (No code dependency: do this before PR 10.)
   2. The user can log into and out of the site using their email address, with an enumeration-safe login flow.
   3. Only participants who have been seeded can sign in.
   4. `GET /api/me` identifies the user from the verified session.
6. **API**
   1. `GET /api/teams` returns the reference team list.
   2. `GET /api/submissions/:year` returns only the session user's submission.
   3. `PUT /api/submissions/:year` updates only the session user's row, and rejects requests that are outside the edit window defined in `seasons` or have no valid session.
7. **My Picks**
   1. The user can view their current picks (Playoff 1-12 and First Three Out 13-15) on the "My Picks" page.
   2. The user can edit their picks and choose a champion in the edit view.
   3. Picks are validated client-side on save, violations are shown to the user, and nothing is saved unless the picks are valid.
   4. The Edit button is enabled only inside the edit window (reading the same window the server enforces).
8. **Static content**
   1. The Home page and Rules page have their content populated.
9. **Participant seeding**
   1. An admin script creates each participant's `auth.users` and `profiles` rows and their initial `submissions` row, in that order.
   2. Every participant in the pool has been seeded in production. (Hard prerequisite for telling anyone the site is live.)
10. **Pre-launch verification**
    1. A dry run has been completed in production with real participant emails on a mobile browser: log in, view picks, edit, save, log out.
    2. Window boundaries have been tested, including ET vs. UTC handling.
    3. OTP emails are confirmed to arrive reliably (not spam-foldered) for the major email providers participants use.
    4. The admin runbook ([docs/admin-runbook.md](../docs/admin-runbook.md)) is written (unpausing Supabase, reseeding teams when they change, adding a `seasons` row, seeding participants, bumping the season year, viewing everyone's picks, the login email sender, and troubleshooting).
    5. A readable SQL view of all submissions (with team names) exists in Supabase, and Tyler has access to it and instructions for using it.

Leaderboard milestones (added 12/01, re-dated 12/31). Work starts during the playoff, after the field is set. Milestones 11 and 12 are due Jan 9, so the leaderboard is live before the Jan 14-15 semifinals. Milestones 13 and 14 are due Jan 20, before the Jan 25 title game; Milestone 13 is built after Milestone 14 and may ship after the title game if time runs short.

11. **Rankings and scoring**
    1. The server reads the final CFP rankings, the playoff field (seeds) and the national champion from ESPN, with manual overrides for when ESPN is late or wrong.
    2. Submissions are scored against the playoff field as pure, unit-tested functions: team, seed and champion points, and ranks with ties.
12. **Leaderboard**
    1. Signed-in participants can read everyone's current picks (names only, no emails) once the edit window has closed, through a database function applied to production.
    2. A `/leaderboard` page, linked from the nav, shows rank, participant, champion and points, highlights the signed-in user, and shows the playoff field.
    3. The page is checked on a phone in production against the official bracket.
13. **Submission viewer**
    1. From the leaderboard, a participant can open anyone's picks in a pop-up that shows what each pick earned.
14. **Champion and pool winner**
    1. Ties are broken by the First Three Out picks.
    2. The leaderboard shows whether each champion pick is still alive, and, once the title game is played, the national champion, final points and the pool winner.
    3. The code is in production by Jan 20; the champion and winner are confirmed after the Jan 25 title game.

### Task Breakdown

**Note:** All tasks that involve code creation assume that unit and integration tests are written when the features are created. Any frontend code that has been created should be written in a mobile-friendly manner. PR numbers below are placeholders; replace them with the real PR number when opened. Tasks within a milestone are listed in suggested order; dependencies on other milestones are called out under Blockers. Tasks tagged `#manual` (numbered "Task M#" rather than "PR #", since they don't produce a PR) need a human to do something that code can't: creating accounts, changing dashboard or repo settings, supplying credentials, collecting information, or running something against production. Each is listed after the PR it follows, and PRs that need its result list it under Blockers.

#### Milestone 1: Setup

- Task M1: Create the Supabase and Vercel accounts and projects #manual
  - Requirements:
    - A Supabase project exists (it is the Postgres database; no separate Postgres account is needed).
    - A Vercel project exists and is linked to the GitHub repo.
    - Project names and anything that matters for setup are recorded in the README.
  - Blockers/Open Questions:
    - None.

- Task M2: Create the OTP sender Gmail account and app password #manual
  - Requirements:
    - A dedicated Gmail account (not a personal one) exists to send OTP emails.
    - 2-step verification is enabled on it and an app password has been generated and saved in a password manager.
    - The app password is not committed anywhere; `.env.local` and the repo must not contain it.
  - Notes:
    - Gmail is used because it needs no custom domain (see [Decisions](#decisions-from-design-review)). Consumer Gmail allows roughly 500 emails/day, well above this pool's needs.
    - No code depends on this; do it immediately so Task M8 can be done and tested before PR 10.
  - Blockers/Open Questions:
    - None.

- PR 1: Create the Next.js application
  - User Story: As a developer, I would like a base application in the repo so I can start building features.
  - Requirements:
    - Next.js + TypeScript app is created and runs locally with a single documented command.
    - Linting and a test runner (unit tests) are configured and have one passing example test.
    - README documents local setup.
  - Blockers/Open Questions:
    - None.

#### Milestone 2: Scaffolding and early deployment

- PR 2: Add empty pages and the navigation bar
  - User Story: As a user, I would like to navigate between the pages available to me so I can find what I need.
  - Requirements:
    - Home, Rules and My Picks routes exist with placeholder content.
    - A nav bar component appears on all pages and links to each.
    - The nav bar collapses to a hamburger menu with a side panel on mobile.
  - Notes:
    - See the nav bar wireframe (`nav-bar-mock.png`).
    - The "Log Out" button is added later, in the Authentication milestone.
  - Blockers/Open Questions:
    - None.

- PR 3: Run tests in CI
  - User Story: As a developer, I would like tests to run on every PR so broken code can't be merged to `main`.
  - Requirements:
    - A GitHub Actions workflow runs lint and tests on every PR.
  - Notes:
    - Deployment is handled by Vercel's GitHub integration, so no deploy workflow is needed here.
  - Blockers/Open Questions:
    - None.

- Task M3: Require the CI check before merging to `main` #manual
  - Requirements:
    - Branch protection on `main` requires the PR 3 workflow to pass.
  - Blockers/Open Questions:
    - Depends on PR 3 having run at least once (so GitHub knows the check's name).

- PR 4: Document environment variables and make the app deployable
  - User Story: As a developer, I would like merges to `main` deployed automatically so production issues surface early.
  - Requirements:
    - A `.env.example` and the README list the required environment variable names (names only, never values).
    - The app builds successfully with those variables set.
  - Notes:
    - Server-side Supabase credentials must never be exposed to the browser (no `NEXT_PUBLIC_` prefix on secret keys).
  - Blockers/Open Questions:
    - None.

- Task M4: Configure Vercel and verify the first deployment #manual
  - Requirements:
    - Environment variables (Supabase URL/keys) are set in the Vercel project.
    - Merging to `main` produces a working production deployment.
  - Blockers/Open Questions:
    - Depends on PR 4 and M1 (Vercel project linked to the repo).

#### Milestone 3: Data

- PR 5: Add database schema migrations
  - User Story: As a developer, I would like the database schema checked in so any environment can be set up the same way.
  - Requirements:
    - Migrations create `teams`, `profiles`, `submissions` and `seasons` exactly as specified in [Data](#data).
  - Notes:
    - Tooling, the `profiles` → `auth.users` foreign key and the RLS policies are as described in [Data](#data).
  - Blockers/Open Questions:
    - None. (Can be developed against a local database before the Supabase project exists.)

- Task M5: Apply the schema migrations to the production Supabase project #manual
  - Requirements:
    - All four tables exist in Supabase and match the [Data](#data) section.
  - Notes:
    - Run `npx supabase link` (it prompts for the database password), then `npx supabase db push`; see the README's Database section.
  - Blockers/Open Questions:
    - Depends on PR 5 and M1.

- PR 6: Add the `teams` seed script
  - User Story: As a developer, I would like to load the team list from the CSV so picks can reference stable team IDs.
  - Requirements:
    - A seed script upserts every row of `d1_fbs_college_football_teams.csv` (`ON CONFLICT (id) DO UPDATE`), so it can be re-run safely.
    - `is_power_conf` is set from conference, with Notre Dame `true` and UConn `false` (both keep `conference = 'FBS Independent'`).
  - Notes:
    - Document which conferences are treated as power conferences, in one place in the script.
    - The script writes with `SUPABASE_SECRET_KEY` (RLS gives signed-in users read-only access to `teams`). Develop against the local Supabase stack; production is only for Task M6.
  - Blockers/Open Questions:
    - Depends on PR 5.

- Task M6: Run the `teams` seed against production #manual
  - Requirements:
    - `teams` is populated in the production Supabase project, with Notre Dame and UConn flagged correctly.
  - Blockers/Open Questions:
    - Depends on PR 6 and M5.

- PR 7: Add the 2026 `seasons` row
  - User Story: As the maintainer, I would like the edit window stored in data so next year's window is a data change, not a code change.
  - Requirements:
    - A seed SQL file or script defines the 2026 row with `edit_opens_at` = midnight ET going into Oct 11 and `edit_closes_at` = 12pm ET on Oct 17, as correct UTC instants.
    - README documents how to add the next season's row.
  - Notes:
    - ET is UTC-4 on these dates (daylight time); double-check the stored instants.
  - Blockers/Open Questions:
    - Depends on PR 5.

- Task M7: Insert the 2026 `seasons` row in production #manual
  - Requirements:
    - The row exists in the production Supabase project and the stored instants have been checked.
  - Notes:
    - Paste `supabase/seed.sql` into the dashboard's SQL editor and run it, then run the verification query in the README's "Seasons (edit window)" section.
  - Blockers/Open Questions:
    - Depends on PR 7 and M5.

#### Milestone 4: Validation

- PR 8: Add `countMoves`
  - User Story: As a user, I would like my updates checked against the move limit so I can't submit more than 3 moves.
  - Requirements:
    - `countMoves(initialTop12, newTop12): number` is a pure function implementing [How moves are counted](#how-moves-are-counted).
    - Unit tests cover every example in `example_valid_moves.md`, plus edge cases (no changes = 0 moves, pure reorder = 1, First Three Out changes are free).
  - Notes:
    - No dependency on any other milestone; can be done at any point.
  - Blockers/Open Questions:
    - None.

- PR 9: Add the remaining validation rules
  - User Story: As a user, I would like to be told exactly what is wrong with my picks so I can fix them.
  - Requirements:
    - `lib/validation.ts` exposes `validatePicks({ initialTop12, newTop12, newTiebreakers, championId, teams })`, which returns a list of violations (empty = valid), covering rules 1-5 of [Validation Rules](#validation-rules).
      - The initial First Three Out is not an input, because no rule compares against it. The "No overlap" check compares the new top 12 with the new First Three Out.
      - A blank slot in the new picks is passed as `null` and reported as a shape violation.
      - `championId` is `null` when no champion is chosen.
      - Each team in `teams` is `{ id, name, conference, is_power_conf }`, matching the `teams` columns. (`conference` is used by the Power Four rule, PR 25.)
    - Each violation is `{ rule, message, teamIds? }`: a rule code, its own human-readable message, and the ids of the teams involved where there are any. "No overlap" has its own message, separate from "no duplicates."
    - Unit tests cover each rule passing and failing.
  - Notes:
    - Uses `countMoves` from PR 8.
    - Comparisons are always against `initial_*`, never the previous save.
  - Blockers/Open Questions:
    - Depends on PR 8.

- PR 25: Require a team from each Power Four conference in the top 12
  - User Story: As a user, I would like to be told if my top 12 is missing a Power Four conference, so my update follows the rules.
  - Requirements:
    - `validatePicks` also enforces rule 6 of [Validation Rules](#validation-rules): the new top 12 includes at least one team from each of ACC, Big Ten, Big 12 and SEC.
    - A missing conference is reported as one violation whose message names every missing conference, in the order ACC, Big Ten, Big 12, SEC.
    - Each team in `teams` gains `conference`, matching the `teams` column and `GET /api/teams`.
    - The Power Four list lives in one place, `lib/conferences.ts`, shared by the validation and the teams seed (which decides `is_power_conf`).
    - Like the G6 rule, the check is skipped while the top 12 has a blank or unrecognized slot, so an unfinished list isn't also told a conference is missing.
    - Unit tests cover the rule passing, one conference missing, several missing, and Notre Dame not counting toward any conference.
  - Notes:
    - Added 10/09: `Planning/rules.md` listed this rule but the design and PR 9 had missed it.
    - It only applies to updates. Initial picks are collected by Tyler and aren't validated by the site.
  - Blockers/Open Questions:
    - Depends on PR 9. Must merge before PR 18, which runs the validation on save.

#### Milestone 5: Authentication

- Task M8: Configure Supabase Auth in the dashboard #manual
  - Requirements:
    - Email OTP sign-in is enabled and self-signup is disabled, so only seeded participants can sign in.
    - Custom SMTP (Auth → SMTP Settings) uses the M2 Gmail account: host `smtp.gmail.com`, port 465 or 587, the full Gmail address as username and sender, and the app password (no spaces) as the password.
    - The "Magic Link" email template is edited to show `{{ .Token }}` so the email contains a code, not a link.
    - The auth email rate limit (Auth → Rate Limits) is checked and raised if it would throttle a login rush.
    - Delivery is verified: create a confirmed test user in the dashboard with an email address that is **not** a member of the Supabase organization, request a code with `POST <project-url>/auth/v1/otp` (publishable key in the `apikey` header, `create_user: false`), and confirm the email arrives promptly with a numeric code (8 digits, Supabase's default) and is not in spam. Delete the test user afterward.
  - Notes:
    - No code is needed to do this, so do it before PR 10; PR 10/11 can then be tested end-to-end. The final multi-provider deliverability check remains in Task M12.
    - If delivery fails, check Logs → Auth in the Supabase dashboard (an SMTP authentication error means the Gmail credentials are wrong).
  - Blockers/Open Questions:
    - Depends on M1 and M2.

- PR 10: Add Supabase Auth server-side session handling
  - User Story: As a participant, I would like to receive a login code by email so I can sign in without a password.
  - Requirements:
    - Server-side code can read the verified session from cookies.
    - Code for requesting and verifying the OTP follows the auth plans.
  - Notes:
    - Follow [otp-authentication-plan.md](./otp-authentication-plan.md) and [session-management-plan.md](./session-management-plan.md).
    - Server-side client only, built from `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` (see [Configuration](#configuration)); no browser client.
    - Make the local stack's auth match production (Task M8) in `supabase/config.toml`: self-signup disabled, the Magic Link email shows `{{ .Token }}`, 8-digit codes and a 30-second minimum interval per email. Locally, the codes arrive in the stack's Mailpit inbox. `npx supabase config diff` lists any remaining differences from production (read-only).
    - Next.js 16 renamed `middleware.ts` to `proxy.ts`. This PR's proxy only refreshes the session; PR 11 adds the redirect for logged-out users.
    - Don't hard-code the code length when verifying.
  - Blockers/Open Questions:
    - Do M8 first: it verifies the Gmail SMTP sender delivers codes, so end-to-end testing of this PR works from the start.

- PR 11: Add the Login component
  - User Story: As a user, I would like to log in with my email so I can view and manage my picks.
  - Requirements:
    - Email form always shows the same generic message after submit, whether or not the email is registered.
    - OTP form appears only after a code has been requested; correct code goes to My Picks; "Send a New Code" and "Cancel" are shown as soon as the OTP form appears, and an incorrect code says so.
    - Refreshing the page returns the user to the start of the login flow.
    - The My Picks page is blocked for logged-out users: the proxy redirects them to `/login`, and a logged-in user opening `/login` goes to My Picks.
    - "Send a New Code" is disabled for 30 seconds after a code is requested.
  - Notes:
    - See [Login Component](#login-component).
    - The login form lives on its own `/login` page. Nav bar changes (the "Log In" link) belong to PR 12.
    - After a correct code, do a full page load to My Picks (not a client-side navigation), so the server-rendered nav updates and no cached redirect is reused.
    - Gated pages fail closed: if the session can't be checked (e.g. Supabase is unreachable), redirect to `/login`. There is no "return to" parameter; redirect targets are fixed.
  - Blockers/Open Questions:
    - Depends on PR 10 and M8.

- PR 12: Add Log Out and `GET /api/me`
  - User Story: As a user, I would like to log out when I'm done.
  - Requirements:
    - Logged-out users see a "Log In" link (to `/login`) in the top right of the nav bar.
    - Logged-in users see an avatar button there instead. It opens a dropdown asking "Are you sure?" with "Log Out" and "Cancel"; "Log Out" calls `POST /api/logout`, which signs the user out of this device only (`signOut({ scope: "local" })`) with Supabase, then does a full page load to the Home page.
    - `GET /api/me` returns the name and email of the session user, and rejects requests without a valid session.
  - Notes:
    - The user ID always comes from the verified session, never the request.
    - The root layout reads the session user on the server and passes it to the nav bar, so the nav updates after login and logout without a client fetch. Because the app uses Next.js Cache Components, the read happens in a component inside a `<Suspense>` boundary: pages keep a prerendered shell and only the nav's account area renders per request. Only the user's name is passed to the browser. `GET /api/me` still exists for client use.
    - See the nav bar wireframe (`nav-bar-mock.png`).
  - Blockers/Open Questions:
    - Depends on PRs 2 and 10. It can be built in parallel with PR 11; merge PR 11 first, then bring this branch up to date.

#### Milestone 6: API

- PR 13: Add `GET /api/teams`
  - User Story: As a user, I would like a list of teams to choose from when editing picks.
  - Requirements:
    - Returns id, name, conference, power-conference flag and image URL for every team.
    - Requires a valid session.
  - Notes:
    - Database access uses the server-side Supabase client only.
    - Server components (PRs 16 and 17) read the list through `getTeams()` in `lib/teams.ts` directly instead of fetching this route.
  - Blockers/Open Questions:
    - Depends on PRs 6 and 12, and M6.

- PR 14: Add `GET /api/submissions/:year`
  - User Story: As a user, I would like to see my picks for a given season.
  - Requirements:
    - Returns the session user's submission (initial and current picks, champion) for the year.
    - Never returns another user's submission, regardless of request contents.
    - Returns a clear response when the user has no submission for that year.
  - Notes:
    - Integration tests must include "user A cannot read user B's submission."
  - Blockers/Open Questions:
    - Depends on PRs 5 and 12, and M5.

- PR 15: Add `PUT /api/submissions/:year`
  - User Story: As a user, I would like to save my updated picks.
  - Requirements:
    - Rejects requests with no valid session.
    - Writes only the session user's row; `initial_*` columns are never modified.
    - Rejects with a clear error if the server time is outside `edit_opens_at`/`edit_closes_at` from `seasons`.
    - On success, overwrites `current_playoff`, `current_tiebreakers`, `champion_id` and sets `updated_at`.
    - Does not re-validate pick contents (per [Decisions](#decisions-from-design-review)). It does check the body's shape (see Notes).
  - Notes:
    - Tests should cover the exact boundary times, and a request that tries to supply a different user ID.
    - Signed-in users only have UPDATE privileges on `current_playoff`, `current_tiebreakers`, `champion_id` and `updated_at` (see [Data](#data)), so the update must write only those columns.
    - The window is half-open: edits are allowed iff `edit_opens_at <= now < edit_closes_at`. "Now" is the server clock (`lib/clock.ts`), and `updated_at` is set to the same instant. No migration; the database does not enforce the window (see Follow-ups).
    - Body is exactly `{currentPlayoff, currentTiebreakers, championId}`; any other key (e.g. `userId`) is a 400. Lists have exactly 12 and 3 entries; every entry and `championId` (required, not null) is an integer from 1 to 2147483647. A champion that isn't a team is a 400 `invalid-body`.
    - Statuses, in order: `400 invalid-year`, `401 unauthenticated`, `415 unsupported-media-type`, `400 invalid-body`, `403 outside-edit-window` (with `editOpensAt`/`editClosesAt`, ISO or `null` when the year has no `seasons` row), `404 submission-not-found`, `200` with the full submission (same shape as GET), `500 internal`. `Cache-Control: no-store` on all.
    - Adds `getSeason(year)` (`lib/seasons/get-season.ts`), `isEditWindowOpen(season, now)` (`lib/seasons/edit-window.ts`) and the server clock `lib/clock.ts`; PR 19 reuses the first two.
    - No CSRF token: `SameSite=Lax` cookies, a form can't send PUT, and requiring JSON forces a CORS preflight.
  - Blockers/Open Questions:
    - Depends on PRs 7 and 14, and M7.

#### Milestone 7: My Picks

- PR 16: Display current picks
  - User Story: As a user, I would like to view my submitted picks.
  - Requirements:
    - "My Picks" page shows picks with "Playoff" (1-12) and "First Three Out (Tiebreakers)" (13-15) subtitles, plus the champion once chosen.
    - Each team shows its logo next to its name, without slowing the page (small fixed-size image, no layout shift, a plain placeholder when the logo is missing or fails to load).
    - Loading and error states are handled.
  - Notes:
    - See the My Picks wireframe (`my-picks-mock.png`).
  - Blockers/Open Questions:
    - Depends on PRs 13 and 14.
    - Reads the submission via `getSessionSubmission` in a server component, not by fetching `GET /api/submissions/:year`.

- PR 17: Add the edit view
  - User Story: As a user, I would like to change my picks and choose a champion.
  - Requirements:
    - Edit button (top right) opens an edit view with an editable, numbered list of 15 slots and a champion selector limited to the teams currently in the top 12.
    - "Save" and "Cancel" buttons at the bottom; Cancel discards changes.
    - Edit state is local until saved.
  - Notes:
    - Nice-to-haves (autocomplete dropdown) are deferred until after pre-launch verification. Showing the original team in each slot became PR 26.
    - Reuse `TeamLogo` (`app/components/TeamLogo`) and `PicksList` from PR 16 if the edit view shows logos; it only renders ESPN logo URLs (`lib/team-logo.ts`).
    - Each slot is a native `<select>` of all teams rather than a text box (see Decisions, "Edit view (PR 17)"); the autocomplete is a follow-up.
  - Blockers/Open Questions:
    - Depends on PR 16.

- PR 18: Validate on save and persist valid picks
  - User Story: As a user, I would like to be told what's wrong with my picks so I can fix them, and have valid picks saved.
  - Requirements:
    - "Save" runs the validation from PR 9; any violations are listed in the edit view, the user's edits are left in place, and nothing is sent to the backend.
    - If valid, the picks are sent via `PUT /api/submissions/:year` and the updated picks are displayed.
    - Server errors (e.g., outside the window) are shown to the user and the existing picks remain.
  - Notes:
    - The change-summary popup is a separate follow-up (nice-to-have).
    - Error codes from `PUT /api/submissions/:year` (PR 15) to handle: `401 unauthenticated`, `403 outside-edit-window` (with `editOpensAt`/`editClosesAt` as ISO strings, or `null` if the year has no season), `404 submission-not-found`, `400 invalid-body` (including a champion that isn't a team), `415 unsupported-media-type` (send `Content-Type: application/json`), `500 internal`. The body must be exactly `{currentPlayoff, currentTiebreakers, championId}`.
    - PR 17's `TeamOption` was `{id, name, imageUrl}` (`lib/picks-view.ts`). This PR extends it (and `toTeamOptions`) to `{id, name, imageUrl, conference, isPowerConf}`, sends the user's own initial top 12 ids to the browser (moves are counted against them), and adds required `year` and `initialTop12` props to `PicksPanel`. `PicksEditor`'s `onSave(draft)` now returns a `SaveOutcome`; see Decisions, "Save flow (PR 18)".
  - Blockers/Open Questions:
    - Depends on PRs 9, 15, 17 and 25.

- PR 19: Enable the Edit button only inside the edit window
  - User Story: As a user, I would like to know when I can edit so I'm not confused by a button that fails.
  - Requirements:
    - Edit button is disabled outside the window, using the same `seasons` window the server enforces, delivered by the server.
    - Disabled state tells the user when editing opens/closes.
  - Notes:
    - The window comes from `getSeason` added in PR 15 (the same reader the PUT check uses), compared with `isEditWindowOpen(season, now())` and called directly by the page, not from `GET /api/submissions/:year`'s response. In a Server Component, call `now()` after `cookies()` (which `getSeason` does when it creates its client), because Cache Components rejects reading the time before a request read. `getSeason` returns null both when there's no season and when the client isn't signed in (RLS returns no rows), so check the session first; call `now()` only after awaiting `getSeason` (never evaluate it before, e.g. inside a `Promise.all`); render under Suspense. The server check in PR 15 remains the real enforcement.
    - PR 17 builds the Edit button and `PicksPanel`; PR 19 only passes the reason in (required prop `editDisabledReason: string | null` on `PicksPanel`, `null` = editing allowed, a string disables the button and is shown as the reason). Don't build a second button.
  - Blockers/Open Questions:
    - Depends on PRs 15, 16 and 17 (PR 17 builds the Edit button).

#### Milestone 8: Static content

- PR 20: Populate the Home page
  - User Story: As a user, I would like to know what this site is when I land on it.
  - Requirements:
    - Contains "Welcome," "Viewing and Modifying Picks," and "Questions?" sections as described in [Home Page](#home-page).
  - Notes:
    - Dates may appear here, since only the Rules page must be year-agnostic.
  - Blockers/Open Questions:
    - None.

- PR 21: Populate the Rules page
  - User Story: As a user, I would like to read the rules of the game.
  - Requirements:
    - Static text matching [rules.md](./rules.md), written in terms of weeks of the season rather than dates.
  - Notes:
    - None.
  - Blockers/Open Questions:
    - None.

#### Milestone 9: Participant seeding

- PR 22: Add the participant seeding script
  - User Story: As the maintainer, I would like to load every participant and their initial picks so they can log in and see their picks.
  - Requirements:
    - Script takes a CSV of participants (header `Name,Email,Pick 1,...,Pick 12,First Out 1,First Out 2,First Out 3`, team names as in `teams`) and, for each: creates the Supabase `auth.users` entry (reusing an existing one by normalized email), upserts the `profiles` row, then inserts the `submissions` row with `initial_*` and `current_*` set equal.
    - The whole file is validated before any write: team names are matched by trimmed, case-insensitive exact name, and unknown or ambiguous names, a team picked twice, a wrong shape or a duplicate email fail loudly with every error listed, so a bad row means zero rows written. A missing G6 team is only a warning.
    - Safe to re-run: an existing submission is never modified (insert with `ON CONFLICT (user_id, year) DO NOTHING`), so participants' later edits survive. If the file's initial picks differ from a stored submission, the row is reported and the script exits non-zero; fixing it is a manual SQL step in the README.
    - Dry run by default; writes need `--apply`, and a non-local `SUPABASE_URL` also needs `--production`. `--year` is required and must exist in `seasons`.
    - The participant data file lives in the git-ignored `private/` folder (it contains emails); the script refuses a file git doesn't ignore. A fake template is committed at `scripts/seed-participants/participants.example.csv`.
    - Prints per-participant status (`created`, `existing` or `differs`, by spreadsheet row number and name, never email) and, after `--apply`, the database's actual counts of `auth.users`, `profiles` and `submissions` for the year (for Task M10's check against the participant list).
  - Notes:
    - Run order per [Decisions](#decisions-from-design-review): profile first, then submission.
    - Uses `SUPABASE_SECRET_KEY` (the admin API and the inserts bypass RLS). Develop against the local Supabase stack; production is only for Task M10.
  - Blockers/Open Questions:
    - Depends on PRs 6 and 10.

- Task M9: Collect every participant's initial picks from Tyler #manual
  - Requirements:
    - A single CSV exists with every participant's name, email and initial picks (top 12 and First Three Out) in the format PR 22 expects (see the template at `scripts/seed-participants/participants.example.csv`).
    - The file is saved as "CSV UTF-8" and kept in the git-ignored `private/` folder.
    - Team names in the file match the `teams` table spelling, or are flagged for correction.
  - Blockers/Open Questions:
    - Depends on Tyler. Agree the format with him before he starts, ideally using PR 22's expected format.

- Task M10: Run the seeding script against production #manual
  - Requirements:
    - Production values are in `.env.local` temporarily; run `npm run seed:participants -- --year 2026` as a dry run first and fix every error.
    - Check the printed host is the production project, then run it again with `--apply --production`.
    - Row counts for `auth.users`, `profiles` and `submissions` (as printed after `--apply`) match the participant list, and the run exited 0 with no `differs` rows. Nobody is told the site is live until this is done.
  - Blockers/Open Questions:
    - Depends on PR 22, M5, M6, M8 and M9.

#### Milestone 10: Pre-launch verification

- PR 23: Write the Admin Runbook and restructure the docs
  - User Story: As Tyler or the maintainer, I would like clear admin instructions so I can run the pool next season.
  - Requirements:
    - The README is slim (status, tech stack, quick start, key commands, repo map, documentation index), with a stub "Admin Responsibilities" heading that points to the runbook. A `/docs` hub holds the as-built documentation (`architecture`, `development`, `testing`, `authentication`, `api`, `my-picks`, `database`, `seeding`, `deployment`, `admin-runbook`), each with a table of contents, and `docs/README.md` says which doc to update when something changes.
    - `docs/admin-runbook.md` documents unpausing Supabase before each season, reseeding `teams` when the team list or conferences change (and checking the CSV every season), adding the `seasons` row, seeding participants, and bumping `CURRENT_SEASON_YEAR` (`lib/seasons/current-season.ts`) along with the Home page's edit-window text.
    - It documents how Tyler views all submissions: the `all_submissions` SQL view in the Supabase dashboard (see [Decisions](#decisions-from-design-review)), including its columns, ordering and security, and the intended steps for giving Tyler access (hedged until Task M11 is verified).
    - It includes every other detail a maintainer needs: an ordered checklist, the accounts and access required, the Gmail login-email sender (SMTP settings, app password, template, rate limits), applying migrations, a pre-announcement verification, and a troubleshooting table. These link to the other docs rather than repeating them.
    - Code comments and error messages that pointed at old README sections point at the new files.
  - Notes:
    - Scope widened beyond the original two requirements at the maintainer's request ("include all details relevant to a maintainer"), then extended to the docs restructure.
    - Trimming the API Contracts and Authentication sections of this document (now duplicated in `/docs`) is a follow-up.
  - Blockers/Open Questions:
    - PR 24 (#34) is merged (#57), so the view exists. Task M11 is still open, so Tyler's access steps and role behavior are documented as intended and unverified.

- PR 24: Add a readable `all_submissions` view for Tyler
  - User Story: As Tyler, I would like to see every participant's initial and current picks with team names so I can verify updates without an admin page.
  - Requirements:
    - A migration creates a Postgres view `all_submissions` joining `submissions`, `profiles` and `teams`, showing per participant: year, name, email, initial and current picks as ordered team names (1-15), the champion's name, `submitted_at` and `updated_at`.
    - The README explains how Tyler uses the view.
  - Notes:
    - Postgres arrays lose ordering guarantees in a plain join, so unnest `WITH ORDINALITY` to keep pick order.
    - The layout is wide: columns `year, name, email, initial_1..initial_15, current_1..current_15, champion, submitted_at, updated_at` (slots 13-15 are First Three Out), ordered by `year desc, name`. A team id missing from `teams` shows as `Unknown team <id>`; the champion is a left join, so it is null until the first revision.
    - The view contains participants' emails, so access is limited to Tyler and the maintainer. It lives in `public`, is created `with (security_invoker = true)` (so a role that is ever re-granted access sees only what RLS allows it, rather than everyone's rows as a default owner-rights view would), and the same migration revokes all access from `public`, `anon` and `authenticated`, because Supabase's default privileges would otherwise expose it through the API. `service_role` and `postgres` keep access. Tyler reads it in the dashboard.
    - Tested by `supabase/all-submissions.db.test.ts` (opt-in DB tests): row contents and ordering, and a permission error (42501) for anonymous and signed-in requests.
  - Blockers/Open Questions:
    - Depends on PRs 5 and 6.

- Task M11: Apply the view and give Tyler access #manual
  - Requirements:
    - The PR 24 migration is applied to the production Supabase project.
    - The view is saved in the Supabase dashboard so Tyler can open it in the table editor without writing SQL.
    - Tyler has a Supabase dashboard login with the least access that lets him read the view.
    - Confirm, logged in as Tyler, that he actually sees rows in `all_submissions`: the view runs with the caller's rights, so his dashboard role must bypass RLS to see anyone's picks.
  - Blockers/Open Questions:
    - Depends on PR 24 and M5.
    - Tyler needs to be added to the Supabase project; confirm he's comfortable with that.
    - UNVERIFIED: the dashboard's "Read-only" member role is believed to connect as a database role that bypasses RLS (locally, `supabase_read_only_user` has `rolbypassrls = true`). Confirm in production that Tyler sees rows.
    - UNVERIFIED: a Read-only member can probably also read every other table, including `auth.users`, so Tyler's access is wider than just the view. Confirm, and decide whether that is acceptable.

- Task M12: Production dry run #manual
  - Requirements:
    - Using real email addresses on a phone, complete the full flow: log in, view picks, edit, hit validation errors, save valid picks, log out.
    - Verify the Edit button state and server rejection just before and after the window (e.g., temporarily adjust the `seasons` row in a test environment).
    - Confirm OTP emails arrive promptly and not in spam for Gmail, Outlook and iCloud at minimum.
    - Time `POST /api/auth/request-otp` for a registered and an unregistered email in production; they should take about the same time, since the email is sent after the response.
    - Do the same for `POST /api/auth/verify-otp` with a wrong code; a timing difference there was suspected during PR 10 but not verified.
    - On a phone, visually check the login form and the nav bar's avatar dropdown, which so far were only checked by automated tests and a headless browser.
  - Blockers/Open Questions:
    - Depends on every other milestone being complete (including M10 and M11).
    - **Closed 12/31 as obsolete (issue #36).** The site launched and the edit window closed Oct 17, so the window checks can't be run this season. Next season's pre-announcement verification in [docs/admin-runbook.md](../docs/admin-runbook.md) covers the flow; the login timing and phone checks are folded into the leaderboard check (Task M15).

#### Follow-ups (after Milestone 10)

Nice-to-haves from the My Picks section, to be ticketed only if time permits: team autocomplete dropdown, "Are you sure?" on cancel, change-summary popup on save, side-by-side before/after view, conference labels. The autocomplete replaces only `TeamSelect` (library-based; the library choice and dependency approval happen in that ticket). Logos already show beside each slot in the edit view (PR 17).

- PR 26: Show each top-12 slot's original team in the edit view
  - User Story: As a user, I would like the edit view to remind me which team I originally had in each top-12 slot, so I can see how my changes compare to my initial picks and keep within the 3-move limit.
  - Requirements:
    - A top-12 slot (1-12) whose current choice differs from the team in that slot in the user's **initial** top 12 shows a hint beneath its select: `Originally: <team name>`.
    - The comparison is always against `initial_playoff`, never the previous save or the picks the editor opened with. A user who re-enters edit mode after saving still sees the original team: slot 1 was Miami, saved as Tulane, now changed to Kentucky, still reads `Originally: Miami`.
    - The hint shows only while the slot differs from the initial pick. It disappears if the original team is selected again, and a slot left blank shows it too.
    - Slots 13-15 (First Three Out) get no hint.
    - It is a separate line from the "Also in slot N" hint; a slot with both shows two stacked lines, "Originally" first, at every screen width.
    - Both hints are linked to the select with `aria-describedby`.
    - The hint is informational, not a warning: styled differently from the duplicate hint, with sufficient contrast in light and dark themes.
    - An id that `teams` no longer lists shows as "Unknown team (#id)".
    - `PicksEditor` takes the initial top 12 as a required `initialTop12` prop, passed from `PicksPanel`, which already has it (PR 18). No change to `loadMyPicks`, the API or what is sent to the browser.
    - Tests cover: no hint on an unchanged slot; a hint after a change; the hint disappearing when the original team is re-selected; a blank slot showing it; the original team staying visible after a save and re-entering edit mode; no hint on slots 13-15; both hints described on one slot; an unknown team id.
  - Notes:
    - Moved from the nice-to-haves list above; replaces the deferral noted in PR 17.
    - Top 12 only, by decision: the initial First Three Out stays on the server (tiebreaker edits are free, so a hint there matters less).
    - Always separate lines, not merged and not switched by screen width: the page already scrolls on a phone (12 rows are about 620px) and a hint adds about 22px only to changed rows.
    - The hint lives in `PicksEditor` beside the duplicate hint, so the autocomplete ticket still replaces only `TeamSelect`.
  - Blockers/Open Questions:
    - Depends on PRs 17 and 18 (both merged).

- PR 27: Apply the new light and dark color scheme
  - User Story: As a user, I would like the site to use one consistent, readable color scheme in both light and dark mode, so I can use it comfortably on any device.
  - Requirements:
    - `app/globals.css` defines four brand colors plus one error color as CSS custom properties (`--primary-1` background, `--primary-2` text and outlines, `--accent-1` emphasized text and warnings, `--accent-2` highlights and primary buttons, `--danger` errors only) used throughout the app, with no hard-coded colors left in CSS or TSX. Light: `#F0F0F1`, `#004800`, `#B34A0E`, `#78A8FC`, `#B3123B`. Dark: `#004800`, `#F0F0F1`, `#F59A63`, `#78A8FC`, `#FFB3C1`.
    - Lighter shades are an accent or a CSS function (`color-mix`), never a new hex value. Dark mode keeps following the OS setting.
    - Usage: outlines use `--primary-2` (or a `color-mix` of it); inline links, the current nav page (bold and underlined; its hover text turns `--primary-2`) and the "Also in slot N" hint use `--accent-1`, in addition to the current underline or marker, while other nav links stay `--primary-2`; nav hover uses a tint of `--accent-2`, and the team dropdown is a native `<select>` whose closed control is fully themed while its open-list highlight is best effort (only where `appearance: base-select` is supported); primary buttons (Save, Send Code, Verify Code, the Log Out confirm) use `--accent-2` with a `#004800` label and a `--primary-2` border; error messages (validation and save-failed summary, login and logout errors, "Couldn't load your picks") use `--danger` and warnings use `--accent-1`, each with an `aria-hidden` text or icon cue (red and orange are close in lightness); team logos keep a `#F0F0F1` chip in dark mode; every interactive element has a visible `--accent-1` focus indicator; `color-scheme: light dark`, `color-mix` scrim and shadow, and a small forced-colors block.
    - Contrast: 4.5:1 for normal text and 3:1 for outlines and the focus indicator, in both modes, checked by a unit test that reads the variables. The one documented exception is `--accent-2` against the light background (2.09:1), which is never the only boundary.
    - A second test fails on any hard-coded color in CSS or TSX (apart from the variable definitions, `--on-accent-2` and the logo chip), and a short theming section in `docs/`.
  - Notes:
    - The first-proposed `#CC510F` and `#5F96F9` failed contrast and were adjusted; a purple fifth color was dropped (1.16:1 against the green). Full contrast figures are in issue #74.
    - Orange is not the only cue for links or errors: underlines and text or icon cues stay.
  - Blockers/Open Questions:
    - The code can be built now; only the final docs commit depends on PR 23 (the docs hub, in PR #73). Do it after Milestone 10.
    - **Needs refinement before anyone starts it (12/31).** The palette itself isn't settled, and the primary-button color is open: this ticket says blue `--accent-2`, while PR 28 shipped green `--confirm` buttons. Deferred until after the Jan 25 title game, so it doesn't conflict with the leaderboard PRs.

- PR 28: Fix logo alignment, add green primary buttons, label the champion
  - User Story: As a user, I would like the picks screens and buttons to look right and be easier to read: the team logo staying in line with its dropdown, a green confirm button for the main action on each screen, and a clearly labeled champion, so I can tell what each thing is at a glance.
  - Requirements:
    - Edit view: the team logo stays vertically centered on the dropdown box itself whether or not a hint ("Originally", "Also in slot N" or both) is shown under it, and nothing shifts when a hint appears. With no hint the layout is identical to today. The slot `<li>` keeps `display: list-item` (flex or grid would drop the list number).
    - Primary buttons: new variables in `globals.css` (`--confirm` `#2e7d32`, `--confirm-hover` `#256428`, and a `#ffffff` label color), the same in light and dark mode. Save, Send Code and Verify Code use them; Cancel, Send a New Code and Edit stay neutral. Log Out (the popup confirm) stays red (`#c62828`) but, like the green buttons, darkens on hover (`#9e2020`); it has no hover today. No hover on a disabled or `aria-disabled` button; disabled keeps `opacity: 0.6`.
    - Contrast: label on `#2e7d32` 5.13:1, on the hover 7.16:1; `#2e7d32` against the white page 5.13:1 and against `#0a0a0a` 3.86:1; a unit test on `globals.css` guards the pairings.
    - My Picks view: the champion line reads **Champion:** {logo} Team Name, with the label and colon bold and the team name regular weight. The edit view's `aria-hidden` Champion label gets the same colon (the control's accessible name is unchanged).
    - Tests: the champion text assertion in `PicksList.test.tsx` is updated and the contrast test is added; no tests on colors or class names. The layout and hover need a manual check in light and dark at about 375px and about 1200px.
  - Notes:
    - Three small independent changes combined in one reviewable ticket; split if any one grows. Full figures and decisions are in issue #77.
    - Conflicts with PR 27, which says primary buttons use the blue `--accent-2`. By decision, PR 27 is left unchanged for now; whoever builds it reconciles the two.
    - `#1e6b2f` was rejected: 6.56:1 label, but only 3.02:1 against the dark page.
  - Blockers/Open Questions:
    - None.

- PR 36: Give text fields, dropdowns and buttons a 3:1 border
  - User Story: As a participant with low vision, I would like to see where the text fields, dropdowns and buttons are, so I can find the email and code fields when I log in and the team dropdowns when I edit my picks.
  - Requirements:
    - A new `--control-border: #71717a` in `app/globals.css`, the same in both themes. The login fields and team dropdowns must use it (WCAG 1.4.11); the neutral buttons and the avatar use it for consistency.
    - `--nav-border` keeps its decorative uses (the nav divider, the mobile menu divider, the popup outline). Primary buttons, Log Out and hover states are unchanged.
    - Contrast: 4.83:1 on the light page, 4.33:1 on the light nav, 4.10:1 on the dark page, 3.52:1 on the dark nav (today 1.48:1 and 1.58:1).
    - Verified by a manual light and dark check at about 375px. No new automated test, by decision.
  - Notes:
    - Full requirements are in issue #94. Split from PR 27 (#74) on 12/31: it's the one accessibility failure that holds whatever palette PR 27 ends up with.
    - A unit test of the constant was rejected: it wouldn't catch a control pointing back at `--nav-border`. Systematic color tests stay with PR 27.
  - Blockers/Open Questions:
    - None. Target: before the leaderboard goes live (Jan 9).

Hardening, also only if time permits:

- Enforce the edit window in the database (RLS update policy or RPC) as defense in depth. Today only the API checks it, so someone holding the publishable key and their own access token could edit outside the window by calling Supabase directly (they could still change only their own current picks).

#### Milestone 11: Rankings and scoring

- PR 29: Read CFP rankings, the playoff field and the champion from ESPN
  - User Story: As a user, I would like the site to know the CFP rankings, the playoff field and the national champion, so the leaderboard can score everyone's picks without anyone typing results in.
  - Requirements:
    - A server-only `lib/cfp/` client:
      - `getLatestRankings(year)` returns the newest committee release (the Selection Day release), or `null` before the first one. Pick it by date; ESPN's `occurrence.last` was `false` on the 2026 final release.
      - `getPlayoffGames(year)` returns the CFP games from one request (`scoreboard?groups=80&dates={year}&seasontype=3`), with each team's seed from `curatedRank.current`. Teams not yet known (ESPN's placeholder ids -1 and -2, seed 99) are skipped.
      - Pure functions derive the field (12 ids in seed order, or `null` until seeds 1-12 are all known) and the champion (the National Championship winner, or `null`).
    - `lib/cfp/overrides.ts` holds an optional field and champion per year that replace ESPN's data.
    - `https`, about a 5-second timeout, one typed error for any failure, and about an hour of server-side caching (Cache Components).
    - Tests run on saved ESPN responses (the 2026 Week 15 release and the 2026 CFP games as of 12/31, plus the 2024 and 2025 final rankings and CFP games), including the known fields and champions.
    - Docs: `docs/architecture.md` and `docs/admin-runbook.md` (the overrides).
  - Notes:
    - Full requirements are in issue #82.
    - The field comes from the playoff games because the bracket differed from the final top 12 in 2024, 2025 and 2026.
    - Checked 12/31: date ranges return 400, and the `seasontype=3` query returns all 11 CFP games for 2024, 2025 and 2026. How soon after the selection show ESPN publishes the seeds is unknown; next season's runbook should record it.
    - Unverified: whether Next.js keeps serving the cached value when a refresh fails. "Unavailable" is acceptable if not.
  - Blockers/Open Questions:
    - None.

- PR 30: Score submissions against the playoff field
  - User Story: As a user, I would like my picks scored the same way Tyler scores them, so the leaderboard is right.
  - Requirements:
    - Pure functions in `lib/scoring/` score current picks against the playoff field:
      - 1 point per top-12 pick in the field;
      - 1 more for the correct seed;
      - 3 for the champion once known.
      - A per-slot breakdown goes to the pop-up.
    - `resolveField` returns the actual field (or its override), or none.
    - `rankEntries` sorts by total and shares ranks on ties ("T-2").
  - Notes:
    - Full requirements are in issue #83.
    - The projected field was dropped 12/31 (see [Decisions](#decisions-from-design-review)).
  - Blockers/Open Questions:
    - Uses PR 29's types.

#### Milestone 12: Leaderboard

- PR 31: Add the `leaderboard_entries` database function
  - User Story: As a participant, I would like to see everyone's current picks after the edit window closes, so I can see how I'm doing against the pool, while their private details stay hidden.
  - Requirements:
    - A migration adds `leaderboard_entries(p_year)`, as described in [Data](#data):
      - it returns `name`, current picks, `champion_id` and `is_self`;
      - it returns no rows before `edit_closes_at` or without a `seasons` row;
      - it is `security definer` with an empty `search_path`, and only `authenticated` can execute it.
    - Opt-in database tests cover after and before the window, anonymous access (42501), and that the result has no email or id columns.
    - Docs: `docs/database.md`, `docs/testing.md`.
  - Notes:
    - Full requirements are in issue #84.
    - `all_submissions` can't be reused: only `postgres` and `service_role` can read it, it is `security_invoker`, and it contains emails (checked in production 12/01).
  - Blockers/Open Questions:
    - None.

- Task M13: Apply the leaderboard migration to production #manual
  - Requirements:
    - `npx supabase db push` applies PR 31's migration, and read-only catalog queries confirm the function and its execute grants.
  - Blockers/Open Questions:
    - Depends on PR 31. Must be done before PR 32 deploys. Issue #85.

- PR 32: Add the Leaderboard page
  - User Story: As a participant, I would like a leaderboard page that shows where everyone stands (including me), each person's champion pick and the playoff field, so I can follow the pool through the end of the season.
  - Requirements:
    - `/leaderboard` is gated like My Picks and linked after "My Picks" in the nav.
    - The page shows, in order:
      - a scoring line;
      - the user's standing ("You're T-7 of 48 with 14 points");
      - a collapsed "View the playoff field" disclosure: seeds 1-12, then the remaining ranked teams;
      - a table of Rank, Participant, Champion and Points, with the user's row highlighted and marked "(you)".
    - The points label reads "Points so far" until the champion is known.
    - States:
      - Picks are not shared before `edit_closes_at`.
      - Points show "-" until the field is set, and "Rankings are unavailable" when ESPN fails.
      - "No picks have been submitted" when the year has none.
      - An unexpected error shows a generic alert.
    - No user ids, emails or raw ESPN data reach the browser.
    - No sideways scroll at 375px, no fixed-height box, no pagination, and theme variables only.
    - Docs: a new `docs/leaderboard.md`, plus `docs/README.md` and `docs/authentication.md`.
  - Notes:
    - Full requirements are in issue #86.
    - Differences from the mock: see [Leaderboard Page](#leaderboard-page).
  - Blockers/Open Questions:
    - Depends on PRs 29, 30 and 31, and Task M13. Target: in production by Jan 9, before the semifinals.

- ~~Task M14: Check the leaderboard in production before Selection Day~~ #manual
  - Dropped 12/31 (issue #87, closed): Selection Day has passed. Its checks moved to Task M15.

- Task M15: Check the leaderboard in production #manual
  - Requirements:
    - On a phone, signed in as a participant:
      - the page opens from the nav;
      - the user's row and standing are right;
      - the points read "Points so far" and the disclosure shows the playoff field;
      - seeds 1-12 match the official bracket at `collegefootballplayoff.com`;
      - nothing scrolls sideways, and both themes look right.
    - Two participants' points are checked by hand against the bracket and `rules.md`.
    - Signed out, `/leaderboard` redirects to `/login`.
    - If a seed is wrong, set the field override in a PR.
  - Blockers/Open Questions:
    - Depends on PR 32 in production. Before the Jan 14 semifinal. Issue #88.

#### Milestone 13: Submission viewer

- PR 33: Show a participant's picks and points in a pop-up
  - User Story: As a participant, I would like to open anyone's submission from the leaderboard and see what each pick earned, so I understand the standings and what I get points for.
  - Requirements:
    - Each name on the leaderboard opens a native `<dialog>` with:
      - the 12 picks and what each earned, in text ("In the field (+1)", "Correct seed (+1)", "Not in the field");
      - the First Three Out, with their tiebreaker results;
      - the champion;
      - totals matching the table.
    - It closes with a button, Escape or the backdrop, and focus returns to the name.
    - Docs: `docs/leaderboard.md`.
  - Notes:
    - Full requirements are in issue #89.
    - It is the only place participants see each other's full picks and the tiebreaker results, so it stays in scope (12/31). It is built after Milestone 14 because it doesn't change anyone's points; if time runs short it ships after the title game.
  - Blockers/Open Questions:
    - Depends on PR 32. Shows the tiebreaker once PR 34 has merged.

#### Milestone 14: Champion and pool winner

- PR 34: Break ties with the First Three Out picks
  - User Story: As a participant, I would like ties broken by the First Three Out picks, as the rules say, so the pool ends with one winner.
  - Requirements:
    - The "first three out" are the three highest-ranked teams in the final CFP rankings that are not in the playoff field (option (a), decided 12/31). For 2026: #12 USC, #13 Alabama and #14 Oklahoma, in that order.
    - Each First Three Out pick earns 1 point if the team is one of the first three out, and 1 more if its slot matches its place (slot 13 = the highest-ranked team left out). The maximum is 6.
    - `rankEntries` sorts by total, then tiebreaker. Ranks are shared only when both are equal. Tiebreaker points never add to the total.
    - The pop-up shows the tiebreaker results.
  - Notes:
    - Full requirements and the 2024-2026 examples are in issue #90.
  - Blockers/Open Questions:
    - Depends on PRs 29, 30 and 32.

- PR 35: Show champion status and the pool winner
  - User Story: As a participant, I would like to see during the playoff whether each champion pick is still alive, and to see the national champion and the pool winner once the title game is played.
  - Requirements:
    - A champion pick that isn't in the field or has lost a CFP game shows "Out".
    - When the champion is known:
      - champion points count, and the points read "Final points";
      - a banner shows the national champion and the pool winner, or co-winners when the tiebreaker doesn't separate them.
    - Docs: `docs/leaderboard.md`.
  - Notes:
    - Full requirements are in issue #91.
    - ESPN marks the champion (`winner: true` on the National Championship game, checked for 2024 and 2025).
    - As of 12/31, five 2026 teams are already out (Indiana, Tennessee, Texas Tech, Boise State and Miami), so the marker matters from launch.
  - Blockers/Open Questions:
    - Depends on PRs 29, 30, 32 and 34.

- Task M16: Confirm the champion and pool winner after the title game #manual
  - Requirements:
    - After the Jan 25 title game (7:30pm ET), confirm the champion, final points and winner in production, and check the top two by hand.
    - Set the champion override if ESPN hasn't marked the champion.
    - Tell Tyler.
  - Blockers/Open Questions:
    - Depends on PR 35 in production. It runs after the milestone's Jan 20 due date by design. Issue #92.

## Decisions from Design Review

*Resolved during pre-approval design review (10/01). Each decision is reflected in the sections above.*

- **What counts as a move?** See [Validation Rules](#validation-rules) and [example_valid_moves.md](./example_valid_moves.md). Replacements count 1 each; any reordering of the top 12 counts 1 in total; First Three Out changes and champion selection are free. Moves are always measured against the *initial* picks, so multiple saves are fine.
- **Is the G6 requirement enforced?** Yes. The top 12 must include at least one team with `is_power_conf = false`, so `is_power_conf` carries real validation weight.
- **Supabase free-tier pausing:** no keep-alive ping. Tyler/the maintainer manually unpauses the project before each season. Instructions live in [docs/admin-runbook.md](../docs/admin-runbook.md).
- **Seeding order of `profiles` vs. `submissions`:** this season only, participants' contact info *and* initial submissions are inserted manually by the maintainer, in the same session (profile first, then submission), because initial picks were collected before the app existed. Nobody should be told the site is live until both exist for every participant. Self-service invitation, sign-in and initial submission are out of scope and will be designed for future seasons (roadmap).
- **Participant seeding input and safety:** the hand-off is a CSV (one row per participant, 12 picks and 3 First Three Out as team names) that the maintainer runs the script against; Tyler does not run it. The file holds emails, so it lives in git-ignored `private/`, and the script refuses a file git doesn't ignore. The script is a dry run unless `--apply` is given, and a non-local `SUPABASE_URL` additionally needs `--production`. It never modifies an existing submission (insert-only), so re-running can't overwrite participants' edits; correcting someone's initial picks is a manual SQL step. Team names must match `teams` exactly (case and spacing aside) with no alias table; the whole file is validated before any write, with no rollback because every step is idempotent. A missing G6 pick is a warning, not an error, since the pool predates the app.
- **Champion:** chosen only during the October modification window, does not count as a move, and is **required** for an update to be valid. The champion must be one of the 12 teams in the updated top 12.
- **How Tyler views everyone's picks:** no in-app admin page this season. Tyler reads picks through a documented `all_submissions` SQL view in the Supabase dashboard (PR 24), which shows team names rather than IDs. An in-app admin page is deferred to the roadmap.
- **Where validation lives:** all pick-content validation is client-side only, and the API trusts it. The server still enforces the session, row ownership, and the edit window (`seasons` table). Accepted risk: a user calling the API directly could save invalid picks; acceptable for a ~50-100 person friendly pool.
- **OTP email sender:** a dedicated Gmail account via Supabase's custom SMTP, not Resend or Supabase's default sender. We have no custom domain and Resend requires one; Supabase's default sender only delivers to organization members at about 2 emails/hour, so it can't serve the participants. Gmail needs no domain and its volume limit (about 500/day) is ample.

*Resolved during implementation (10/08):*

- **Supabase API keys and environment variables:** use Supabase's publishable and secret keys, not the legacy `anon` and `service_role` keys, which Supabase is deprecating by the end of 2026. The variables are `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SECRET_KEY`, all without a `NEXT_PUBLIC_` prefix, because the browser never talks to Supabase. The secret key bypasses RLS, so it is used only by local admin scripts and is never set in Vercel. See [Configuration](#configuration).
- **Migration tooling:** the Supabase CLI, with its local Docker stack for development. Schema changes are rare, so a migration is verified by applying it cleanly to the local stack; we decided a CI job and a SQL test suite for the schema would be overkill. Behavior is covered by the API tests instead (e.g., PR 14's "user A cannot read user B").
- **`profiles.id` references `auth.users(id)`** (on delete cascade), so a profile can't exist without its auth user. The seeding script already creates the auth user first.
- **Row Level Security:** enabled on all four tables, with minimal policies (own profile and submission only; `teams` and `seasons` readable when signed in; nothing for anonymous requests). Without RLS, anyone holding the publishable key could read every table, including participants' emails. RLS with *no* policies was rejected because the deployed server uses the publishable key, so it would block every app query. Column privileges also limit signed-in users' updates on `submissions` to `current_playoff`, `current_tiebreakers`, `champion_id` and `updated_at`, since RLS policies can't restrict columns. See [Data](#data).
- **Login page and route gating:** the login form lives on a dedicated `/login` page. Next.js 16's `proxy.ts` (formerly `middleware.ts`) refreshes the session on every request (PR 10) and redirects logged-out users from My Picks to `/login` (PR 11).
- **Nav bar login state:** the root layout reads the session user on the server and passes it to the nav bar, rather than the nav bar fetching `GET /api/me`. This avoids a logged-out flash and needs no refetch after login or logout; the account area renders per request inside a `<Suspense>` boundary (required by Cache Components), while the rest of each page stays prerendered. Logged out: a "Log In" link. Logged in: an avatar button whose dropdown confirms "Log Out" (PR 12).
- **Login rate limits don't get their own message:** Supabase's 30-second minimum interval is per email and may apply only to registered addresses, so a distinct "please wait" response could reveal who is registered. The request-code route returns the same generic success for rate-limit errors as for everything else, and the login form disables "Send a New Code" for 30 seconds instead.
- **Login flow details (PR 11):** "Send a New Code" and "Cancel" appear as soon as the code form does. Gated pages fail closed when the session can't be checked, there is no "return to" parameter, and a successful login does a full page load.
- **Log out scope (PR 12):** "Log Out" signs the user out of the current device only, so logging out on a laptop doesn't end their phone session. `POST /api/logout` needs no CSRF token: it is POST-only and the session cookies are `SameSite=Lax`, so a cross-site request arrives signed out.
- **`GET /api/teams` (PR 13):** returns every team as a bare array ordered by name (the database's ordering; clients that need a specific order should sort themselves), with snake_case fields so it feeds `validatePicks` unchanged. `image_url` is included beyond the original field list because the pick selectors will want logos. Any signed-in user can read it (no `profiles` row needed), and RLS only lets `authenticated` read `teams`. Never cached. Server components (PRs 16 and 17) call `getTeams()` directly instead of fetching the route.
- **`all_submissions` view (PR 24):** the view is in `public`, created `with (security_invoker = true)`, and the same migration revokes all access from `public`, `anon` and `authenticated`. A default view runs as its owner and bypasses RLS, so with `security_invoker` a role that is ever re-granted access sees only its own rows. The explicit revoke is needed because Supabase's default privileges grant new `public` objects to `anon` and `authenticated`. The layout is wide (one column per slot, 15 for initial and 15 for current) with a `year` column, so Tyler can filter and export it as CSV in the table editor. Consequence for M11: Tyler's dashboard role must bypass RLS to see rows.
- **`GET /api/submissions/:year` (PR 14):** returns only the session user's row, selected by `user_id` from the verified session plus the year, with RLS as a second wall. A year with no row for the caller returns the same 404 whether nobody or only another user has one. The response carries team ids only (`GET /api/teams` is the reference list) and not the edit window; PR 15 adds a server-side season reader that PR 19 calls directly. Server components (PR 16) call `getSessionSubmission` directly instead of fetching the route, per the Next.js guidance to fetch from the source in Server Components.
- **`PUT /api/submissions/:year` (PR 15):**
  - **Window boundaries:** half-open. Edits are allowed iff `edit_opens_at <= now < edit_closes_at`, so the closing instant is closed and back-to-back windows can't overlap.
  - **Server clock:** "now" comes from `lib/clock.ts` (`now()`), never from the request, and `updated_at` is set to the same instant used for the check. Tests mock `lib/clock` only, not the global `Date`, because the Supabase auth client uses `Date.now()` to refresh sessions. No migration: the database does not enforce the window (see Follow-ups).
  - **Shape checks only:** the body must be exactly `{currentPlayoff, currentTiebreakers, championId}`; any other key (`userId`, `user_id`, `initialPlayoff`, `year`, ...) is a 400. `currentPlayoff` has exactly 12 entries and `currentTiebreakers` exactly 3, and every entry and `championId` (required, not null) is an integer from 1 to 2147483647. A champion that isn't a team (Postgres 23503) is also a 400 `invalid-body`. This is a small, deliberate addition to "the API does not re-validate pick contents": it keeps junk and user-identifying fields out of the write without duplicating the pool's rules.
  - **Statuses:** 403 `outside-edit-window` (also when the year has no `seasons` row) and 415 `unsupported-media-type` for a non-JSON content type. Checks run in order: year, session, content type, body, window, write, so a signed-out caller learns nothing about the body rules.
  - **No CSRF token:** session cookies are `SameSite=Lax`, `PUT` can't come from an HTML form, and requiring `application/json` forces a CORS preflight that the API never approves. Consistent with the logout decision.
- **My Picks display (PR 16):**
  - **Season year:** one constant, `CURRENT_SEASON_YEAR = 2026` in `lib/seasons/current-season.ts`, bumped by hand each season (an admin step in [docs/admin-runbook.md](../docs/admin-runbook.md)). PRs 17-19 reuse it. The calendar year breaks for a season that spans New Year, and "newest `seasons` row" would flip the page as soon as next year's row is added, before picks are seeded.
  - **Content:** names plus logos (see below), headings "Playoff" (1-12) and "First Three Out (Tiebreakers)" (13-15), and a "Champion" line shown only when one is set. The ticket's wording wins over the wireframe, which also shows the Edit button at the bottom; PR 17 adds it top right, as the ticket says. No Edit button in this PR.
  - **Structure:** the page is a static shell and the picks load per request inside `<Suspense>`. `loadMyPicks` reads `getSessionSubmission` then `getTeams` one after the other (never in parallel, so two token refreshes can't race), and a presentational `PicksList` renders the result. The server passes only team names and logo URLs down: no user id, email or timestamps (PR 18 later adds the user's own initial top 12 ids, see "Save flow (PR 18)"). Nothing on this path is cached.
  - **States:** inline messages, never `redirect()` or `notFound()` (a page redirect could loop with the proxy's redirects). Signed out (or the session check fails) shows a "Log in" link as a plain anchor; no row for the year says so and points to Tyler; an unexpected error shows a generic alert and logs only the error name; a team id missing from `teams` shows as "Unknown team (#id)".
  - **Logos are in scope for the list view:** each row shows the team's `image_url` in a fixed 32px box (always on the light theme's background, since logos lose contrast on the dark one) beside the name, with an empty `alt` (the name is adjacent text). The ESPN originals are 500px PNGs of 30-80 KB, so they go through `next/image`, which serves about 1.5-3 KB at the size shown; plain `<img>` would download all 15 originals (around 600 KB). `images.remotePatterns` allows only `https://a.espncdn.com/i/teamlogos/ncaa/500/*.png`, the only host and path in the seed CSV, and the page renders an `image_url` only if it matches that same allowlist. The box is always rendered, so a missing or failed logo leaves a plain placeholder with no layout shift. Covering the browser's broken-image icon is best effort (CSS `::after`, checked by hand in Chromium; Safari may still show it). The first 8 rows load eagerly and the rest lazily; the text never waits for images. `TeamLogo` is reusable for PR 17's edit view. The edit view and the team selectors remain open (Follow-ups).
- **Edit view (PR 17):**
  - **Native select per slot:** each of the 15 slots is a `<select>` of every team (alphabetical, a blank "Choose a team" first that maps to `null`), not a text box. It works on every phone and with every screen reader at no dependency cost. It lives alone in `app/components/Picks/TeamSelect.tsx`, so the autocomplete nice-to-have (a follow-up after PR 18, built with a library; the library choice and dependency approval happen in that ticket) replaces only that file. "Previous team" hints were deferred too, and became PR 26 (original team, top 12 only). A team id the database no longer lists stays selectable as "Unknown team (#id)" in its own slot only.
  - **Champion:** a select limited to the distinct teams currently in slots 1-12, in slot order. If a slot change drops the champion from the top 12 it is cleared immediately (in the reducer, not derived), with a polite "Champion cleared: X is no longer in your top 12." note, and is not restored if the team comes back. Moving the champion between slots keeps it. Requiring a champion to save is PR 18's job.
  - **Duplicates don't block:** a slot whose team is also in another slot (within a list, or top 12 against the First Three Out) shows a plain-text "Also in slot N" hint, linked with `aria-describedby`, not an alert. Violations are reported at save time (PR 18).
  - **Local state, Save disabled for now:** edits live in `PicksEditor`'s reducer, mounted only in edit mode, so Cancel (no confirmation) discards them and nothing is written. Focus moves into the editor on Edit and back to the Edit button on Cancel. `PicksEditor` takes an optional `onSave(draft: PicksDraft)`; Save is disabled until PR 18 supplies it. The draft pads or trims to 12 and 3 because the database doesn't constrain the array lengths.
  - **Seam for PR 19:** this PR owns the Edit button. `PicksPanel` props are `{view, teams, editDisabledReason}`, where `editDisabledReason: string | null` is required on purpose (an optional prop would let a dropped pass-through silently enable the button). `null` means editing is allowed; a string disables the button and is shown as the reason. `EditButton` props are `{disabledReason?, onClick}`. A disabled button uses `aria-disabled="true"` (not `disabled`, so it stays focusable), the reason linked by `aria-describedby`, and ignores clicks; `PicksPanel` also refuses to enter edit mode. `MyPicksSection` passed `null` until PR 19, which now passes the loader's value.
  - **Data sent to the browser:** `loadMyPicks` returns `teams` as `TeamOption = {id, name, imageUrl}` (`toTeamOptions`) beside the view: no conference, `is_power_conf`, user id, email, timestamps or initial picks. PR 18 extends `TeamOption` and sends the initial top 12 (see "Save flow (PR 18)").
- **Edit window message (PR 19):**
  - **Source of truth:** `isEditWindowOpen` (opens inclusive, closes exclusive), the same rule as the PUT check, via `buildEditDisabledReason(season, now)` in `lib/seasons/edit-access.ts`. It is pure; the caller supplies the clock.
  - **Wording:** inside the window the reason is `null` (no notice; the button is simply enabled). Before it: "Editing opens Sun, Oct 11 at 12:00 AM ET." After it: "Editing closed Sat, Oct 17 at 12:00 PM ET." Times are Eastern from the IANA zone `America/New_York` through `Intl.DateTimeFormat` (daylight saving handled, no new dependency), with a literal "ET" because one label covers EST and EDT. No `seasons` row for the year: "Editing isn't open yet for this season. Contact Tyler if that's wrong." The year is left out of the message because the page is already about the current season.
  - **Loading:** `loadMyPicks` returns `editDisabledReason` on the `ok` result. `getSeason` runs only when there are picks to show (not signed out, not no-submission), after `getSessionSubmission` and `getTeams`, and `now()` is read only after `getSeason` resolves. A `getSeason` failure does not hide the picks: the reason becomes "Couldn't check the edit window. Reload the page." (Next.js control-flow errors are rethrown first; only the error name is logged.)
  - **To the browser:** only the reason string. No window timestamps, user id or email.
  - **No client timer:** a page left open across the opening or closing instant keeps its old state until reloaded. The PUT check is the enforcement, and PR 18 shows its `403 outside-edit-window`.
  - **Seam with PR 17:** the client `PicksPanel` takes a required `editDisabledReason: string | null` (null means the window is open) and disables the Edit button, showing the reason, when it is a string; `MyPicksSection` passes the loader's value through, with a test that a string reaches a disabled button and null an enabled one.
- **Save flow (PR 18):**
  - **Validate, then PUT:** Save runs `validatePicks` in the browser; any violation is listed above the Save/Cancel row (the violation message plus the slots where the named team sits, `describeViolations`), focus moves to the list, the edits stay and nothing is sent. A clean draft goes out as `PUT /api/submissions/:year` with exactly `{currentPlayoff, currentTiebreakers, championId}` (`savePicks` in `lib/save-picks.ts`, an injectable `fetchFn` for tests, `credentials: "same-origin"`, `cache: "no-store"`). The result is a `SaveOutcome`: `saved` (the picks read from the 200 body), `invalid` or `failed`. An unusable 200 body is `failed` with "may have been saved, reload to check".
  - **Messages, never server strings:** chosen by status (and `error` code for 400). 403 names the window in Eastern time with `formatEt` from the `editOpensAt`/`editClosesAt` the server sends ("Your picks weren't saved. Editing is open from X until Y."), or "Editing isn't open for this season." when they are `null` (a year with no `seasons` row, which the local stack confirmed also returns 403 with null times). 401 offers a plain `<a href="/login">`; `/login` has no return path (a signed-in visitor is redirected to My Picks and the proxy sends signed-out visitors to plain `/login`), so the message warns unsaved edits are lost. 404, 400 `invalid-body`, 415, 500, other statuses and a rejected fetch each have a fixed message; 403/404/400/500 say the saved picks are unchanged, and a network failure says the picks may not have been saved. Every failure keeps the editor open with the draft; PUT is an idempotent overwrite, so retrying is safe.
  - **After a save:** `PicksPanel` shows the picks from the PUT response (no `router.refresh()`; the page is dynamic and uncached, so navigating away and back refetches) and a `role="status"` "Your picks were saved." that clears when editing starts again. Re-entering Edit starts from the saved picks, not the stale prop. Focus returns to the Edit button. No `AbortController`: aborting a PUT would leave its outcome ambiguous.
  - **Double submit:** a ref set synchronously (state updates are async) ignores a second Save while one is in flight, and the buttons use `aria-disabled`, not `disabled`, so a focused button keeps focus; Cancel is ignored while saving. The label reads "Saving…".
  - **Initial top 12 now goes to the browser (reverses the PR 16/17 stance):** moves are counted against the initial picks and validation runs in the browser (see Validation Rules), so `loadMyPicks` returns `initialTop12` (team ids only). It is the signed-in user's own data, the page is authenticated and uncached, and `GET`/`PUT /api/submissions/:year` already return it to the same user. The initial First Three Out, timestamps, user id and email still stay on the server (checked in the rendered HTML and RSC payload on the local stack). `PicksPanel` takes `year` and `initialTop12` as required props, like `editDisabledReason`, so a dropped pass-through is a type error.
  - **Data sent to the browser (supersedes the PR 17 entry):** `TeamOption` is `{id, name, imageUrl, conference, isPowerConf}` (camelCase); `toValidationTeams` maps it to the snake_case `Team` that `validatePicks` expects. `viewFromPicks` builds a view from the three pick fields so a PUT response can be shown without the full team rows.
- **Code length:** production sends 8-digit codes (Supabase's default) and the local stack matches. The verify route doesn't assume a length.

*Resolved during leaderboard planning (12/01):*

- **Rankings source:** ESPN's public API, not manual weekly entry. Its team ids are already `teams.id`.
- **The field and champion come from ESPN.** The playoff games carry each team's seed (`curatedRank.current`) and the title game marks the winner, both checked against 2024 and 2025. Manual overrides in `lib/cfp/overrides.ts` are the fallback.
  - A `cfp_results` table was rejected: a migration and write path aren't worth it for one value a year.
  - Scoring the top 12 straight from the rankings was rejected: the bracket differed from the final top 12 in both 2024 and 2025.
- ~~**Projected points before Selection Day**~~ (12/01): dropped 12/31, because the work starts after the field is set. The planned rule would also have been wrong for 2026: Boise State took the Group of Six bid while unranked and pushed out #12 USC, but the projection gave the bid to the highest-*ranked* non-power team. Moved to the roadmap.
- **Picks visibility:** a narrow `security definer` function (`leaderboard_entries`) that returns names and current picks only, and nothing before the edit window closes.
  - Reusing `all_submissions` was rejected: emails, `security_invoker`, and no API grants.
  - Widening RLS was rejected: it would expose initial picks and timestamps.
- **Fallback when rankings are missing or ESPN is down:** the table still shows names and champions, with a message in place of points.
- **The winner is decided after the national title game**, not on Selection Day, because the champion's 3 points can change the result. The champion-and-winner work is a separate milestone, due Jan 20 since the 12/31 re-plan.
- **Tiebreaker:** the First Three Out, scored per pick (1 for a correct team, 1 for its exact placement), used only to order participants with equal totals. Decided 12/31: the first three out are the three highest-ranked teams in the final rankings that missed the field (option (a)), not the teams ranked exactly #13-15 (option (b)).
- **Layout (vs. the mock):**
  - a Champion column instead of "X's Picks" links, with the participant's name opening their picks;
  - the user's own row highlighted, plus a standing line;
  - the disclosure shows the playoff field (the pre-Selection-Day rankings view was dropped 12/31);
  - no fixed-height box and no pagination;
  - the submission pop-up comes after Milestone 14 (12/31), since it doesn't change points;
  - a "still alive" marker for champion picks is added to Milestone 14.

*Re-planned 12/31:*

- **Format:** 2026 used four Power Four auto bids plus one Group of Six bid, with straight seeding, matching `rules.md`. The real bracket confirms it (Boise State, unranked, was seed 12).
- **Tiebreaker reading:** option (a), the three highest-ranked teams not in the field (see PR 34).
- **Projection dropped** for this season (see above).
- **Submission pop-up (PR 33)** stays in scope, after Milestone 14.
- **Color scheme (PR 27)** needs refinement and is deferred until after the title game.

## Open Questions

- None at present.
