# Feature Roadmap

## Noteworthy Dates

- Oct. 31: Supabase issue ([see here](https://github.com/orgs/supabase/discussions/45329)) goes into effect. Need to fix before then.
- Nov. 3: First AP poll comes out (between wks 9-10)
  - Could be a chance to build out the leaderboard

## Upcoming Features

#### Planned

- User can see all other users' picks, and a live leaderboard tallying each submission's points: moved into the [design document](./design-document.md#leaderboard-page) on 12/01 (Milestones 11-14). Rankings come from ESPN's public API.
- Winner of the season is shown to all users at the end of the season: part of Milestone 14.

#### Next Season

- Projected leaderboard before Selection Day (dropped from the 2026 leaderboard on 12/31). Project the field from the weekly CFP rankings. Lesson from 2026: the Group of Six bid can go to an unranked conference champion (Boise State), so the rankings alone can't project it; conference title-game results are needed.
- Re-check the playoff format before next season. A Chicago Sun-Times report (11/09/2026) says the CFP is expanding to 24 teams; if so, `rules.md` scoring (12 picks, seeds, First Three Out) needs a redesign.

#### High Priority

- Stats page: View Ty's notes

#### Medium Priority

- User can see "sleeper" teams when viewing their own and other users' submissions
  - A sleeper team is a pick that few others chose, giving that submission an outsized advantage if the team makes the playoff.

#### Low Priority

- User can submit *new* picks before the start of the season.
- Results are provided to all users at the end of the season.