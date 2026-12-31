-- The leaderboard's data: every participant's current picks for a year, shared
-- once that year's edit window has closed (rules.md: "After the adjustment
-- window closes, everyone's picks are shared").
--
-- Why a function: signed-in users can read only their own submissions and
-- profile (row level security), and all_submissions is closed to the API
-- because it holds emails. This is the one deliberate read past RLS, so it is
-- narrow. It returns only name, current picks, champion and is_self (the
-- caller's own row, so the page can highlight it without exposing user ids).
-- It never returns emails, user ids, initial picks, submitted_at or updated_at.
--
-- The window check lives here, not in the page, so next season's picks cannot
-- leak before the window closes even if the page has a bug. The window is
-- half-open: picks are shared from the closing instant (now() >= edit_closes_at).
-- A year with no seasons row returns nothing.
--
-- Access: security definer (reads past RLS), with search_path = '' and
-- schema-qualified names. Supabase's default privileges grant new functions to
-- anon, hence the explicit revoke; only authenticated may execute.
--
-- If this function is ever dropped and recreated, or changed with create or
-- replace, restate security definer, set search_path = '' and the
-- revoke/grant (a dropped-and-recreated function gets default privileges,
-- which include anon).

create function public.leaderboard_entries(p_year int)
returns table (
  name text,
  current_playoff int[],
  current_tiebreakers int[],
  champion_id int,
  is_self boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.name,
    s.current_playoff,
    s.current_tiebreakers,
    s.champion_id,
    coalesce(s.user_id = (select auth.uid()), false) as is_self
  from public.submissions s
  join public.profiles p on p.id = s.user_id
  where s.year = p_year
    and exists (
      select 1
      from public.seasons se
      where se.year = p_year
        and pg_catalog.now() >= se.edit_closes_at
    )
  order by p.name, s.id;
$$;

revoke execute on function public.leaderboard_entries(int) from public, anon;
grant execute on function public.leaderboard_entries(int) to authenticated;
