"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { normalise } from "@/lib/match";
import type { Game, Library, Link, Match } from "@/lib/types";

const PAGE = 60;
const STATUS: Record<string, string> = { Stable: "Stable", Unstable: "Instable", "Broken on Main": "Cassé" };

const SORTS = {
  minutes: "Les plus joués",
  unplayed: "Les moins joués",
  name: "Nom",
  added: "Ajoutés récemment",
  metascore: "Metascore",
} as const;
type Sort = keyof typeof SORTS;

type Row = { game: Game; match: Match | undefined };

const playtime = (minutes: number) =>
  minutes === 0 ? "Jamais lancé" : minutes < 60 ? `${minutes} min de jeu` : `${Math.round(minutes / 60).toLocaleString("fr-FR")} h de jeu`;

const compare: Record<Sort, (a: Row, b: Row) => number> = {
  minutes: (a, b) => (b.match?.minutes ?? -1) - (a.match?.minutes ?? -1),
  unplayed: (a, b) => (a.match?.minutes ?? Infinity) - (b.match?.minutes ?? Infinity) || 0,
  name: () => 0,
  added: (a, b) => b.game.added.localeCompare(a.game.added),
  metascore: (a, b) => (b.game.metascore ?? -1) - (a.game.metascore ?? -1),
};

export function Browser({ games, library }: { games: Game[]; library: Library | null }) {
  const [ownedOnly, setOwnedOnly] = useState(library !== null);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [adult, setAdult] = useState(true);
  const [sort, setSort] = useState<Sort>(library ? "minutes" : "name");
  const [shown, setShown] = useState(PAGE);
  const wanted = useDeferredValue(query);

  const rows = useMemo(() => {
    const matches = new Map(library?.matches.map((match) => [match.slug, match]));
    const text = normalise(wanted);
    return games
      .map((game) => ({ game, match: matches.get(game.slug) }))
      .filter(
        ({ game, match }) =>
          (!ownedOnly || match) &&
          (!status || game.status === status) &&
          (adult || !game.adult) &&
          normalise(game.name).includes(text),
      )
      .sort((a, b) => compare[sort](a, b) || a.game.name.localeCompare(b.game.name, "fr"));
  }, [games, library, ownedOnly, wanted, status, adult, sort]);

  // Any change of filter starts again from the first page.
  const change = <T,>(set: (value: T) => void) => (value: T) => {
    set(value);
    setShown(PAGE);
  };

  return (
    <main className="wrap">
      <div className="filters">
        {library && (
          <div className="scope" role="group" aria-label="Jeux affichés">
            <button aria-pressed={ownedOnly} onClick={() => change(setOwnedOnly)(true)}>
              Mes jeux
            </button>
            <button aria-pressed={!ownedOnly} onClick={() => change(setOwnedOnly)(false)}>
              Tous
            </button>
          </div>
        )}
        <label className="grow">
          <span>Nom du jeu</span>
          <input type="search" value={query} onChange={(event) => change(setQuery)(event.target.value)} />
        </label>
        <label>
          <span>État</span>
          <select value={status} onChange={(event) => change(setStatus)(event.target.value)}>
            <option value="">Tous</option>
            {Object.entries(STATUS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Tri</span>
          <select value={sort} onChange={(event) => change(setSort)(event.target.value as Sort)}>
            {(Object.keys(SORTS) as Sort[])
              .filter((key) => library || (key !== "minutes" && key !== "unplayed"))
              .map((key) => (
                <option key={key} value={key}>
                  {SORTS[key]}
                </option>
              ))}
          </select>
        </label>
        <label className="check">
          <input type="checkbox" checked={adult} onChange={(event) => change(setAdult)(event.target.checked)} />
          Inclure 18+ et non classés
        </label>
      </div>

      <p className="count" aria-live="polite">
        {rows.length === 0 ? "Aucun mod ne correspond." : `${rows.length} ${rows.length > 1 ? "mods" : "mod"}`}
      </p>
      <ul className="games">
        {rows.slice(0, shown).map((row) => (
          <Card key={row.game.slug} {...row} showOwned={!ownedOnly} />
        ))}
      </ul>
      {rows.length > shown && (
        <button className="more" onClick={() => setShown(shown + PAGE)}>
          Afficher la suite ({rows.length - shown})
        </button>
      )}
    </main>
  );
}

function Card({ game, match, showOwned }: Row & { showOwned: boolean }) {
  const appid = match?.appid ?? game.appid;
  return (
    <li className="game">
      <Cover key={appid} appid={appid} name={game.name} />
      <div className="body">
        <h2>{game.name}</h2>
        <p className="facts">
          <span className="status" data-status={game.status}>
            {STATUS[game.status] ?? game.status}
          </span>
          {game.core && <span title="Fourni avec Archipelago">Inclus</span>}
          {game.adult && <span title="18+ ou non classé">18+</span>}
          {match && <span>{playtime(match.minutes)}</span>}
          {match && showOwned && <strong>Possédé</strong>}
        </p>
        {match?.confidence === "edition" && (
          <p className="edition">Tu possèdes « {match.steamName} » : vérifie que le mod accepte cette version ou quel DLC il demande.</p>
        )}
        {game.notes && <Notes text={game.notes} />}
        <div className="links">
          <Links title="Installer" links={game.downloads} />
          <Links title="Guide" links={game.guides} />
          <Links title="Entraide" links={game.support} />
          {appid && <Links title="Steam" links={[{ text: "Page du jeu", url: `https://store.steampowered.com/app/${appid}/` }]} />}
        </div>
      </div>
    </li>
  );
}

function Cover({ appid, name }: { appid: number | null; name: string }) {
  const [failed, setFailed] = useState(false);
  if (!appid || failed) return <div className="cover blank" aria-hidden="true">{name}</div>;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- served by Steam's own CDN at the size shown
    <img
      className="cover"
      src={`https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${appid}/header.jpg`}
      alt=""
      width={460}
      height={215}
      loading="lazy"
      // An image that failed before hydration never fires onError.
      ref={(image) => {
        if (image?.complete && image.naturalWidth === 0) setFailed(true);
      }}
      onError={() => setFailed(true)}
    />
  );
}

function Notes({ text }: { text: string }) {
  if (text.length <= 110) return <p className="notes">{text}</p>;
  return (
    <details className="notes">
      <summary>{text.slice(0, 90).trimEnd()}…</summary>
      {text}
    </details>
  );
}

function Links({ title, links }: { title: string; links: Link[] }) {
  if (links.length === 0) return null;
  return (
    <p>
      <span>{title}</span>
      <span>
        {links.map((link) => (
          <a key={link.url + link.text} href={link.url} target="_blank" rel="noopener noreferrer">
            {link.text}
          </a>
        ))}
      </span>
    </p>
  );
}
