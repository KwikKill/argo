import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { getOwnedGames, parseProfile } from "./steam.ts";

test.each([
  ["https://steamcommunity.com/id/some-name/", { vanity: "some-name" }],
  ["steamcommunity.com/id/some-name/games?tab=all", { vanity: "some-name" }],
  ["https://steamcommunity.com/profiles/76561197960287930", { steamid: "76561197960287930" }],
  [" 76561197960287930 ", { steamid: "76561197960287930" }],
  ["some_name", { vanity: "some_name" }],
  ["steamcommunity.com/profiles/abc", null],
  ["https://example.com/", null],
  ["", null],
])("parseProfile(%s)", (input, expected) => {
  expect(parseProfile(input)).toEqual(expected);
});

const answers: Record<string, unknown> = {};
beforeEach(() => {
  vi.stubEnv("STEAM_API_KEY", "test-key");
  vi.stubGlobal("fetch", async (url: string) => {
    const method = Object.keys(answers).find((name) => url.includes(name));
    return method ? Response.json({ response: answers[method] }) : new Response("", { status: 401 });
  });
  answers.ResolveVanityURL = { success: 1, steamid: "76561197960287930" };
  answers.GetPlayerSummaries = { players: [{ personaname: "Player", avatarmedium: "" }] };
  answers.GetOwnedGames = { game_count: 1, games: [{ appid: 504230, name: "Celeste", playtime_forever: 12 }] };
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

test("reads a library", async () => {
  expect((await getOwnedGames("someone")).owned).toEqual([{ appid: 504230, name: "Celeste", minutes: 12 }]);
});
test("private library", async () => {
  answers.GetOwnedGames = {};
  await expect(getOwnedGames("someone")).rejects.toMatchObject({ problem: "private" });
});
test("unknown name", async () => {
  answers.ResolveVanityURL = { success: 42, message: "No match" };
  await expect(getOwnedGames("someone")).rejects.toMatchObject({ problem: "unknown" });
});
test("no key configured", async () => {
  vi.stubEnv("STEAM_API_KEY", "");
  await expect(getOwnedGames("someone")).rejects.toMatchObject({ problem: "no-key" });
});
test("a refused key is reported without leaking it", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  delete answers.ResolveVanityURL;
  await expect(getOwnedGames("someone")).rejects.toMatchObject({ problem: "unavailable" });
  expect(JSON.stringify(log.mock.calls)).not.toContain("test-key");
});
