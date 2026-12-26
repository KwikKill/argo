import steamSearch from "@/data/steam-search.json";
import overrides from "@/data/steam-overrides.json";
import { compareNames, normalise, searchNames, withoutEdition, type Confidence } from "./match.ts";
import type { Game, Link, Match, Owned } from "./types.ts";

// The Archipelago Games Library publishes the community spreadsheet as JSON,
// links included, and rebuilds it every four hours.
const SOURCE = "https://archipelagolibrary.com/data/games.json";

type SourceCell = { text: string; links: Link[] };
type SourceGame = {
  slug: string;
  name: string;
  status: string;
  prStatus: string;
  isAdult: boolean;
  addedDate: string;
  metascore?: number | null;
  notes: SourceCell;
  links: SourceCell;
  setupGuides: SourceCell;
  support: SourceCell;
};

// Anyone can suggest a link in the spreadsheet, so only web links get through.
const webLinks = (cell: SourceCell | undefined): Link[] =>
  (cell?.links ?? []).filter((link) => /^https?:\/\//i.test(link.url));

const candidates = steamSearch as unknown as Record<string, [id: number, name: string][]>;
const forced = new Map<string, Map<number, Confidence>>([
  ...(["exact", "edition"] as const).flatMap((level) =>
    Object.entries(overrides[level]).map(([name, ids]) => [name, new Map(ids.map((id) => [id, level]))] as const),
  ),
  ...overrides.none.map((name) => [name, new Map<number, Confidence>()] as const),
]);

/** Steam apps standing for a list entry, best first. */
export function steamApps(name: string): Map<number, Confidence> {
  const known = forced.get(name);
  if (known) return known;
  const apps = new Map<number, Confidence>();
  const rated = (candidates[name] ?? []).map(([id, steamName]) => [id, compareNames(name, steamName)] as const);
  for (const level of ["exact", "edition"] as const) {
    for (const [id, confidence] of rated) if (confidence === level) apps.set(id, level);
  }
  return apps;
}

export async function getCatalogue(): Promise<Game[]> {
  // Next keeps serving the previous copy when a refresh fails.
  const response = await fetch(SOURCE, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`Game list answered ${response.status}`);
  const { games } = (await response.json()) as { games: SourceGame[] };
  return games.map((game) => ({
    slug: game.slug,
    name: game.name,
    status: game.status,
    core: game.prStatus === "Core",
    adult: game.isAdult,
    added: game.addedDate,
    metascore: game.metascore ?? null,
    notes: game.notes?.text ?? "",
    downloads: webLinks(game.links),
    guides: webLinks(game.setupGuides),
    support: webLinks(game.support),
    appid: steamApps(game.name).keys().next().value ?? null,
  }));
}

export function matchLibrary(games: Pick<Game, "slug" | "name">[], owned: Owned[]): Match[] {
  const byId = new Map(owned.map((app) => [app.appid, app]));
  const byName = new Map(owned.map((app) => [normalise(app.name), app]));
  const byBareName = new Map(owned.map((app) => [withoutEdition(normalise(app.name)), app]));

  return games.flatMap((game) => {
    let found: { app: Owned; confidence: Confidence } | null = null;
    const offer = (app: Owned | undefined, confidence: Confidence) => {
      if (app && (!found || (found.confidence === "edition" && confidence === "exact"))) found = { app, confidence };
    };
    for (const [id, confidence] of steamApps(game.name)) offer(byId.get(id), confidence);
    // By name too: covers games added since the last search, and delisted ones.
    if (!forced.has(game.name)) {
      for (const name of searchNames(game.name).map(normalise)) {
        offer(byName.get(name), "exact");
        offer(byBareName.get(withoutEdition(name)), "edition");
      }
    }
    if (!found) return [];
    const { app, confidence } = found as { app: Owned; confidence: Confidence };
    return [{ slug: game.slug, appid: app.appid, minutes: app.minutes, confidence, steamName: app.name }];
  });
}
