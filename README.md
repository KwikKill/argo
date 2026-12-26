# Argo

Live at `argo.somi.{WEBSITE_HOST}` in production, `argo.somi.localhost` in
the beta stack. Production sits behind the Authentik SSO (`import forward_auth`
in `Caddyfile.site`), beta does not.

Type a Steam profile, see which of its games can be played in an Archipelago
multiworld, with the links to install the mod, the guide and the Discord
thread. `/?u=<profile>` is the shareable address of a result.

## Setup

1. Create a Steam Web API key: https://steamcommunity.com/dev/apikey
2. `cp .env.example .env` and fill in `STEAM_API_KEY`. The compose fragments
   read this file, so it has to exist.
3. From the infra root: `./compose.sh up -d --build argo`

The profile must have its "Game details" set to public. Games borrowed
through a Steam family are not in the list Steam returns.

## Where the data comes from

- **Archipelago games**: `archipelagolibrary.com/data/games.json`, the
  community spreadsheet as JSON, rebuilt every four hours. Read by the server
  at most once an hour (`lib/catalogue.ts`).
- **Owned games**: Steam Web API, cached ten minutes per profile
  (`lib/steam.ts`). Nothing else is stored.

## Matching

The spreadsheet has no Steam ids, only names. An entry matches an owned game
when, in this order:

1. `data/steam-overrides.json` lists its app ids: `exact` for titles Steam
   spells differently, `edition` for another version or a required DLC (Steam
   never lists owned DLC), `none` for games that only share a name with a
   Steam one;
2. a candidate of `data/steam-search.json` with the same name is owned;
3. an owned game has the same name (`lib/match.ts`). This covers games added
   to the spreadsheet since the last search.

"Remastered", "Definitive Edition" and the like still match, with a warning
on the card, as the mod may need another edition.

`npm run steam-search` looks up the names missing from `steam-search.json`
(1.6 s per name, Steam limits this search). `npm test` runs the tests.
