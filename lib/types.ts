import type { Confidence } from "./match.ts";

export type Link = { text: string; url: string };

export type Game = {
  slug: string;
  name: string;
  status: string;
  core: boolean;
  adult: boolean;
  added: string;
  metascore: number | null;
  notes: string;
  downloads: Link[];
  guides: Link[];
  support: Link[];
  /** Steam app behind this entry, when the store search found one. */
  appid: number | null;
};

export type Owned = { appid: number; name: string; minutes: number };

/** A list entry the player owns on Steam. */
export type Match = { slug: string; appid: number; minutes: number; confidence: Confidence; steamName: string };

export type Library = { player: string; avatar: string; total: number; matches: Match[] };
