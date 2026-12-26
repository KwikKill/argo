// Looks every listed game up in the Steam store search and stores the raw
// candidates in data/steam-search.json. Only names missing from that file are
// searched, so running it again is cheap. Usage: npm run steam-search
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { searchNames } from "../lib/match.ts";

const OUT = new URL("../data/steam-search.json", import.meta.url);
// The store answers 429 past roughly 200 requests in 5 minutes.
const DELAY_MS = 1600;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type Candidates = Record<string, [id: number, name: string][]>;
const known: Candidates = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : {};
const save = () => writeFileSync(OUT, JSON.stringify(Object.fromEntries(Object.entries(known).sort(([a], [b]) => a.localeCompare(b)))).replaceAll("]],", "]],\n") + "\n");

const list = await (await fetch("https://archipelagolibrary.com/data/games.json")).json();
const missing = (list.games as { name: string }[]).map((game) => game.name).filter((name) => !(name in known));
console.log(`${missing.length} names to search`);

for (const [index, name] of missing.entries()) {
  const found = new Map<number, string>();
  for (const term of searchNames(name)) {
    for (let attempt = 1; ; attempt++) {
      await wait(DELAY_MS * (attempt > 1 ? 40 : 1));
      const url = `https://store.steampowered.com/api/storesearch/?cc=us&l=english&term=${encodeURIComponent(term)}`;
      const response = await fetch(url).catch(() => null);
      if (response?.ok) {
        const { items } = (await response.json()) as { items: { type: string; id: number; name: string }[] };
        for (const item of items) if (item.type === "app") found.set(item.id, item.name);
        break;
      }
      if (attempt === 5) throw new Error(`Steam search keeps failing (${response?.status}) at "${name}"`);
    }
  }
  known[name] = [...found];
  if (index % 25 === 24) {
    save();
    console.log(`${index + 1}/${missing.length}`);
  }
}
save();
console.log("done");
