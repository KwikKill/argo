// Name matching between the Archipelago list and Steam. Both sides are written
// by humans ("Baldur's Gate 3" / "Baldur's Gate III"), so names are compared
// in a normalised form.

const ROMAN: Record<string, string> = { ii: "2", iii: "3", iv: "4", vi: "6", vii: "7", viii: "8", ix: "9" };

// A different edition may not be the one the mod supports, hence a weaker match.
const EDITION =
  /( (the )?((definitive|special|complete|enhanced|anniversary|legendary|ultimate|deluxe|gold|standard|collectors|directors|final|digital|classic|game of the year|goty) (edition|cut)|edition|definitive|enhanced|remastered|remaster|remake|hd|goty))+$/;

export function normalise(name: string): string {
  return name
    // Before NFKD, which would turn the trademark sign into the letters "TM".
    .replace(/[\u2122\u00ae\u00a9]/g, "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['\u2019`]/g, "")
    .replace(/[^\p{L}\p{N}+]+/gu, " ")
    .trim()
    .split(" ")
    .map((word) => ROMAN[word] ?? word)
    .join(" ")
    .replace(/^the /, "");
}

export function withoutEdition(normalised: string): string {
  return normalised.replace(EDITION, "").trim() || normalised;
}

/** Names worth trying for a list entry: "(Open World)" or "[AEM]" is about the mod, "A / B" is two games. */
export function searchNames(listName: string): string[] {
  const bare = listName.replace(/\s*[([][^)\]]*[)\]]/g, "").trim() || listName;
  return [...new Set([bare, ...bare.split(" / ")])];
}

export type Confidence = "exact" | "edition";

export function compareNames(listName: string, steamName: string): Confidence | null {
  const steam = normalise(steamName);
  let best: Confidence | null = null;
  for (const name of searchNames(listName)) {
    const wanted = normalise(name);
    if (wanted === "") continue;
    if (wanted === steam) return "exact";
    if (withoutEdition(wanted) === withoutEdition(steam)) best = "edition";
  }
  return best;
}
