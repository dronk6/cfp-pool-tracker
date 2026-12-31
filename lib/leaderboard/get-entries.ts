import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "../supabase/server";

export type LeaderboardEntry = {
  name: string;
  currentPlayoff: number[];
  currentTiebreakers: number[];
  championId: number | null;
  isSelf: boolean;
};

type LeaderboardRow = {
  name: string;
  current_playoff: number[];
  current_tiebreakers: number[];
  champion_id: number | null;
  is_self: boolean;
};

/**
 * Everyone's current picks for `year`, ordered by name, from the
 * `leaderboard_entries` database function. It returns no rows until the year's
 * edit window has closed, and is refused to anonymous callers, so the client
 * must carry a session (the default one does). Throws if the call fails, so
 * callers can tell "not shared yet" (empty) from "couldn't look".
 *
 * Never cache the result: `isSelf` depends on who is signed in, so a shared
 * cache entry would highlight the wrong row for other users.
 */
export async function getLeaderboardEntries(year: number, client?: SupabaseClient): Promise<LeaderboardEntry[]> {
  if (!Number.isInteger(year)) throw new RangeError(`year must be an integer, got ${year}`);
  const supabase = client ?? (await createSupabaseServerClient());
  const { data, error } = await supabase.rpc("leaderboard_entries", { p_year: year });
  if (error) throw error;
  return (data as LeaderboardRow[]).map((row) => ({
    name: row.name,
    currentPlayoff: row.current_playoff,
    currentTiebreakers: row.current_tiebreakers,
    championId: row.champion_id,
    isSelf: row.is_self,
  }));
}
