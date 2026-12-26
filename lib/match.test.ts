import { expect, test } from "vitest";
import overrides from "../data/steam-overrides.json";
import steamSearch from "../data/steam-search.json";
import { matchLibrary } from "./catalogue.ts";
import { compareNames } from "./match.ts";

test.each([
  ["Baldur's Gate 3", "Baldur\u2019s Gate III", "exact"],
  ["Celeste (Open World)", "Celeste", "exact"],
  ["Dark Souls Remastered", "DARK SOULS\u2122: REMASTERED", "exact"],
  ["Tyrian / Tyrian 2000", "Tyrian 2000", "exact"],
  ["The Witness", "Witness", "exact"],
  ["Ori and the Blind Forest Definitive Edition", "Ori and the Blind Forest", "edition"],
  ["Skyrim", "Skyrim Special Edition", "edition"],
  ["Resident Evil 2 Remake", "Resident Evil 2", "edition"],
  ["Celeste 64", "Celeste", null],
  ["Celeste Classic", "Celeste", null],
  ["Portal 2", "Portal", null],
  ["Mega Man X", "Mega Man 10", null],
  ["Hollow Knight", "Hollow Knight: Silksong", null],
])("%s / %s -> %s", (listed, steam, expected) => {
  expect(compareNames(listed, steam)).toBe(expected);
});

test("every implementation of an owned game is found, by id or by name", () => {
  const games = ["Celeste", "Celeste (Open World)", "Celeste 64", "Brand New Game"].map((name) => ({ name, slug: name }));
  const owned = [
    { appid: 504230, name: "renamed on Steam", minutes: 90 },
    { appid: 504230, name: "Celeste", minutes: 90 },
    { appid: 1, name: "Brand New Game", minutes: 0 },
  ];
  expect(matchLibrary(games, owned).map((match) => [match.slug, match.appid])).toEqual([
    ["Celeste", 504230],
    ["Celeste (Open World)", 504230],
    ["Brand New Game", 1],
  ]);
});

test("the exact edition wins over another one", () => {
  const owned = [
    { appid: 11, name: "Some Quest Remastered", minutes: 5 },
    { appid: 10, name: "Some Quest", minutes: 5 },
  ];
  expect(matchLibrary([{ name: "Some Quest", slug: "s" }], owned)).toMatchObject([{ appid: 10, confidence: "exact" }]);
});

test("overrides name real list entries, once each", () => {
  const names = [...Object.keys(overrides.exact), ...Object.keys(overrides.edition), ...overrides.none];
  expect(names.filter((name) => !(name in steamSearch))).toEqual([]);
  expect(new Set(names).size).toBe(names.length);
});

test("overrides: another title, a required DLC, a mere namesake", () => {
  const games = ["Civilization V", "XCOM 2: War of the Chosen", "Secret of Mana"].map((name) => ({ name, slug: name }));
  const owned = [
    { appid: 8930, name: "Sid Meier's Civilization V", minutes: 1 },
    { appid: 268500, name: "XCOM 2", minutes: 1 },
    { appid: 637670, name: "Secret of Mana", minutes: 1 },
  ];
  expect(matchLibrary(games, owned).map((match) => [match.appid, match.confidence])).toEqual([
    [8930, "exact"],
    [268500, "edition"],
  ]);
});
