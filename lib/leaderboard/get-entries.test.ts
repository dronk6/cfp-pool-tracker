// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.hoisted(() => vi.fn());
const createSupabaseServerClient = vi.hoisted(() => vi.fn());
vi.mock("../supabase/server", () => ({ createSupabaseServerClient }));

import { getLeaderboardEntries } from "./get-entries";

const row = {
  name: "Amy Test",
  current_playoff: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  current_tiebreakers: [13, 14, 15],
  champion_id: 3,
  is_self: true,
};

describe("getLeaderboardEntries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createSupabaseServerClient.mockResolvedValue({ rpc });
  });

  it("calls the function for the year and returns camelCase rows", async () => {
    rpc.mockResolvedValue({ data: [row, { ...row, name: "Zed Test", champion_id: null, is_self: false }], error: null });

    expect(await getLeaderboardEntries(2026)).toEqual([
      {
        name: "Amy Test",
        currentPlayoff: row.current_playoff,
        currentTiebreakers: row.current_tiebreakers,
        championId: 3,
        isSelf: true,
      },
      {
        name: "Zed Test",
        currentPlayoff: row.current_playoff,
        currentTiebreakers: row.current_tiebreakers,
        championId: null,
        isSelf: false,
      },
    ]);
    expect(rpc).toHaveBeenCalledWith("leaderboard_entries", { p_year: 2026 });
  });

  it("is empty when nothing is shared yet", async () => {
    rpc.mockResolvedValue({ data: [], error: null });

    expect(await getLeaderboardEntries(2026)).toEqual([]);
  });

  it("uses the client it is given instead of creating one", async () => {
    const given = { rpc: vi.fn().mockResolvedValue({ data: [], error: null }) };

    await getLeaderboardEntries(2026, given as never);

    expect(given.rpc).toHaveBeenCalledWith("leaderboard_entries", { p_year: 2026 });
    expect(createSupabaseServerClient).not.toHaveBeenCalled();
  });

  it("throws when the call fails", async () => {
    const failure = { code: "42501", message: "permission denied" };
    rpc.mockResolvedValue({ data: null, error: failure });

    await expect(getLeaderboardEntries(2026)).rejects.toBe(failure);
  });

  it.each([2026.5, Number.NaN, Infinity])("rejects the non-integer year %s before calling", async (year) => {
    await expect(getLeaderboardEntries(year)).rejects.toThrow(RangeError);
    expect(rpc).not.toHaveBeenCalled();
  });
});
