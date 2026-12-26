import type { Owned } from "./types.ts";

const API = "https://api.steampowered.com";

export type SteamProblem = "no-key" | "bad-input" | "unknown" | "private" | "unavailable";

export class SteamError extends Error {
  constructor(readonly problem: SteamProblem) {
    super(problem);
  }
}

/** Accepts a profile URL, a SteamID64 or a custom profile name. */
export function parseProfile(input: string): { steamid: string } | { vanity: string } | null {
  const text = input.trim();
  const url = text.match(/steamcommunity\.com\/(id|profiles)\/([^/?#\s]+)/i);
  const value = url ? url[2] : text;
  if (/^7656119\d{10}$/.test(value)) return { steamid: value };
  if (url?.[1].toLowerCase() === "profiles") return null;
  return /^[\w-]{2,32}$/.test(value) ? { vanity: value } : null;
}

async function call<T>(path: string, params: Record<string, string>): Promise<T> {
  const key = process.env.STEAM_API_KEY;
  if (!key) throw new SteamError("no-key");
  const url = `${API}/${path}/?${new URLSearchParams({ key, ...params })}`;
  // Ten minutes: reloading or sharing a link does not spend the daily quota.
  const response = await fetch(url, { next: { revalidate: 600 }, signal: AbortSignal.timeout(10_000) }).catch(() => null);
  // Neither the URL nor the fetch error is logged: both contain the key.
  if (!response?.ok) {
    console.error(`[steam] ${path} answered ${response?.status ?? "nothing"}`);
    throw new SteamError("unavailable");
  }
  return ((await response.json()) as { response: T }).response;
}

export async function getOwnedGames(input: string): Promise<{ player: string; avatar: string; owned: Owned[] }> {
  const profile = parseProfile(input);
  if (!profile) throw new SteamError("bad-input");

  let steamid: string;
  if ("steamid" in profile) {
    steamid = profile.steamid;
  } else {
    const found = await call<{ success: number; steamid?: string }>("ISteamUser/ResolveVanityURL/v1", {
      vanityurl: profile.vanity,
    });
    if (!found.steamid) throw new SteamError("unknown");
    steamid = found.steamid;
  }

  const [summary, library] = await Promise.all([
    call<{ players: { personaname: string; avatarmedium: string }[] }>("ISteamUser/GetPlayerSummaries/v2", {
      steamids: steamid,
    }),
    call<{ games?: { appid: number; name?: string; playtime_forever: number }[] }>("IPlayerService/GetOwnedGames/v1", {
      steamid,
      include_appinfo: "true",
      include_played_free_games: "true",
    }),
  ]);
  const player = summary.players[0];
  if (!player) throw new SteamError("unknown");
  // Steam answers an empty object when the game details are not public.
  if (!library.games) throw new SteamError("private");

  return {
    player: player.personaname,
    avatar: player.avatarmedium,
    owned: library.games.map((game) => ({ appid: game.appid, name: game.name ?? "", minutes: game.playtime_forever })),
  };
}
