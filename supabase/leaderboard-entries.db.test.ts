// @vitest-environment node
// Checks the leaderboard_entries function against the local Supabase stack
// (see docs/testing.md): who can call it, when it returns rows, and that it
// returns only the shared columns.
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getLeaderboardEntries } from "../lib/leaderboard/get-entries";
import { createLocalAdminClient, runDbTests } from "../tests/local-db";

const CLOSED_YEAR = 2991; // edit window closed long ago
const OPEN_YEAR = 2992; // edit window closes far in the future
const NO_SEASON_YEAR = 2993; // submissions but no seasons row
const YEARS = [CLOSED_YEAR, OPEN_YEAR, NO_SEASON_YEAR];
const PERMISSION_DENIED = "42501";

describe.skipIf(!runDbTests)("leaderboard_entries function against the local stack", () => {
  let admin: SupabaseClient;
  let anon: SupabaseClient;
  let amy: SupabaseClient;
  let zed: SupabaseClient;
  let teamIds: number[] = [];
  const userIds: string[] = [];
  const clientOptions = { auth: { persistSession: false, autoRefreshToken: false } };

  const newClient = () => createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, clientOptions);

  async function cleanUp() {
    const { error } = await admin.from("submissions").delete().in("year", YEARS);
    if (error) throw error;
    const { error: seasonsError } = await admin.from("seasons").delete().in("year", YEARS);
    if (seasonsError) throw seasonsError;
  }

  async function createParticipant(name: string, picks: { champion: number | null; reversed: boolean }) {
    const email = `leaderboard-${randomUUID()}@example.test`;
    const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true });
    if (error) throw error;
    userIds.push(data.user.id);
    const { error: profileError } = await admin.from("profiles").insert({ id: data.user.id, name, email });
    if (profileError) throw profileError;

    const playoff = teamIds.slice(0, 12);
    const tiebreakers = teamIds.slice(12, 15);
    const current = picks.reversed ? [...playoff].reverse() : playoff;
    const rows = YEARS.map((year) => ({
      user_id: data.user.id,
      year,
      initial_playoff: playoff,
      initial_tiebreakers: tiebreakers,
      current_playoff: current,
      current_tiebreakers: tiebreakers,
      champion_id: picks.champion,
    }));
    const { error: submissionError } = await admin.from("submissions").insert(rows);
    if (submissionError) throw submissionError;
    return { email };
  }

  async function signIn(email: string) {
    const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: "magiclink", email });
    if (linkError) throw linkError;
    const client = newClient();
    const { error } = await client.auth.verifyOtp({ email, token: link.properties.email_otp, type: "email" });
    if (error) throw error;
    return client;
  }

  beforeAll(async () => {
    admin = createLocalAdminClient();
    const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;
    expect(publishableKey, "SUPABASE_PUBLISHABLE_KEY missing from .env.local").toBeTruthy();
    anon = newClient();

    const { data: seeded, error: teamsError } = await admin.from("teams").select("id").order("id").limit(15);
    if (teamsError) throw teamsError;
    if (!seeded || seeded.length < 15) {
      throw new Error("This test needs at least 15 rows in teams; run `npm run seed:teams` against the local stack first");
    }
    teamIds = seeded.map((t) => t.id);

    await cleanUp();
    const { error: seasonError } = await admin.from("seasons").insert([
      { year: CLOSED_YEAR, edit_opens_at: "1999-01-01T00:00:00Z", edit_closes_at: "2000-01-01T00:00:00Z" },
      { year: OPEN_YEAR, edit_opens_at: "1999-01-01T00:00:00Z", edit_closes_at: "9999-01-01T00:00:00Z" },
    ]);
    if (seasonError) throw seasonError;

    // Zed is inserted first so the result order comes from the function, not insertion order.
    const zedUser = await createParticipant("Zed Test", { champion: null, reversed: true });
    const amyUser = await createParticipant("Amy Test", { champion: teamIds[3], reversed: false });
    amy = await signIn(amyUser.email);
    zed = await signIn(zedUser.email);
  });

  afterAll(async () => {
    if (!admin) return;
    await cleanUp();
    for (const id of userIds) {
      const { error } = await admin.auth.admin.deleteUser(id); // profile cascades
      if (error) throw error;
    }
  });

  const expectedRows = (selfName: string | null) => [
    {
      name: "Amy Test",
      current_playoff: teamIds.slice(0, 12),
      current_tiebreakers: teamIds.slice(12, 15),
      champion_id: teamIds[3],
      is_self: selfName === "Amy Test",
    },
    {
      name: "Zed Test",
      current_playoff: teamIds.slice(0, 12).reverse(),
      current_tiebreakers: teamIds.slice(12, 15),
      champion_id: null,
      is_self: selfName === "Zed Test",
    },
  ];

  it("gives a signed-in user every row by name, with exactly the shared columns and is_self only on their own", async () => {
    const { data, error } = await amy.rpc("leaderboard_entries", { p_year: CLOSED_YEAR });
    if (error) throw error;
    expect(data).toEqual(expectedRows("Amy Test"));
    for (const row of data) {
      expect(Object.keys(row).sort()).toEqual([
        "champion_id",
        "current_playoff",
        "current_tiebreakers",
        "is_self",
        "name",
      ]);
    }
  });

  it("flips is_self for a different caller", async () => {
    const { data, error } = await zed.rpc("leaderboard_entries", { p_year: CLOSED_YEAR });
    if (error) throw error;
    expect(data).toEqual(expectedRows("Zed Test"));
  });

  it("returns no rows before the edit window closes", async () => {
    const { data, error } = await amy.rpc("leaderboard_entries", { p_year: OPEN_YEAR });
    if (error) throw error;
    expect(data).toEqual([]);
  });

  it("returns no rows for a year with no seasons row", async () => {
    const { data, error } = await amy.rpc("leaderboard_entries", { p_year: NO_SEASON_YEAR });
    if (error) throw error;
    expect(data).toEqual([]);
  });

  it("is refused to anonymous requests with a permission error, not an empty result", async () => {
    const { data, error } = await anon.rpc("leaderboard_entries", { p_year: CLOSED_YEAR });
    expect(data).toBeNull();
    expect(error?.code).toBe(PERMISSION_DENIED);
  });

  it("marks nobody as the caller for the secret key", async () => {
    const { data, error } = await admin.rpc("leaderboard_entries", { p_year: CLOSED_YEAR });
    if (error) throw error;
    expect(data).toEqual(expectedRows(null));
  });

  it("is read in camelCase by the server helper", async () => {
    const entries = await getLeaderboardEntries(CLOSED_YEAR, amy);
    expect(entries).toEqual([
      {
        name: "Amy Test",
        currentPlayoff: teamIds.slice(0, 12),
        currentTiebreakers: teamIds.slice(12, 15),
        championId: teamIds[3],
        isSelf: true,
      },
      {
        name: "Zed Test",
        currentPlayoff: teamIds.slice(0, 12).reverse(),
        currentTiebreakers: teamIds.slice(12, 15),
        championId: null,
        isSelf: false,
      },
    ]);
  });
});
