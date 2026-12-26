import { Browser } from "@/components/Browser";
import { getCatalogue, matchLibrary } from "@/lib/catalogue";
import { getOwnedGames, SteamError, type SteamProblem } from "@/lib/steam";
import type { Library } from "@/lib/types";

const PROBLEMS: Record<SteamProblem, string> = {
  "no-key": "La clé Steam du site n'est pas configurée. La liste complète reste consultable.",
  "bad-input": "Ce n'est pas un profil Steam. Colle l'adresse de ton profil, par exemple steamcommunity.com/id/ton-nom.",
  unknown: "Aucun profil Steam ne porte ce nom. Le pseudo affiché ne suffit pas : colle l'adresse de ton profil.",
  private:
    "La liste de jeux de ce profil est privée. Dans Steam : Profil, Modifier le profil, Confidentialité, puis « Détails des jeux » sur Public.",
  unavailable: "Steam ne répond pas correctement. Réessaie dans quelques minutes.",
};

export default async function Page({ searchParams }: PageProps<"/">) {
  const { u } = await searchParams;
  const profile = typeof u === "string" ? u.trim() : "";
  const games = await getCatalogue();

  let library: Library | null = null;
  let problem = "";
  if (profile) {
    try {
      const { player, avatar, owned } = await getOwnedGames(profile);
      library = { player, avatar, total: owned.length, matches: matchLibrary(games, owned) };
    } catch (error) {
      if (!(error instanceof SteamError)) throw error;
      problem = PROBLEMS[error.problem];
    }
  }

  // Several mods can exist for one game: the title counts games.
  const count = new Set(library?.matches.map((match) => match.appid)).size;

  return (
    <>
      <header className="top">
        <div className="wrap">
          <p className="brand">Argo</p>
          <h1>
            {library
              ? `${count} ${count > 1 ? "jeux" : "jeu"} de ${library.player} ${count > 1 ? "se jouent" : "se joue"} en Archipelago`
              : "Lesquels de tes jeux Steam se jouent en Archipelago ?"}
          </h1>
          <form className="profile" action="/" role="search">
            <label htmlFor="u">Ton profil Steam</label>
            <div>
              <input
                id="u"
                name="u"
                defaultValue={profile}
                placeholder="steamcommunity.com/id/ton-nom"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                required
                aria-describedby="u-help"
              />
              <button>Chercher</button>
            </div>
            <p id="u-help" role={problem ? "alert" : undefined} className={problem ? "problem" : undefined}>
              {problem ||
                (library
                  ? `${library.total} jeux lus sur Steam. L'adresse de cette page se partage telle quelle.`
                  : "Les « Détails des jeux » du profil doivent être publics. Rien n'est enregistré.")}
            </p>
          </form>
        </div>
      </header>
      <Browser key={profile} games={games} library={library} />
      <footer className="wrap">
        Liste tenue par la communauté dans le{" "}
        <a href="https://docs.google.com/spreadsheets/d/1iuzDTOAvdoNe8Ne8i461qGNucg5OuEoF-Ikqs8aUQZw">tableur Archipelago</a>,
        lue via <a href="https://archipelagolibrary.com/">Archipelago Games Library</a>. Site sans lien avec Valve ni avec
        l&apos;équipe d&apos;Archipelago.
      </footer>
    </>
  );
}
