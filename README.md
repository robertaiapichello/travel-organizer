# Travel Organizer

A personal travel notebook, in Italian: collect the trips you are planning, compare their
possible destinations (flights with stopovers and local times, baggage, total price and price
per adult, links and notes) and keep them organised by status. It is an installable
Progressive Web App (PWA) that also works offline, built with Angular 22 and Angular
Material.

**Live app:** `https://<user>.github.io/travel-organizer/` (replace `<user>` with the GitHub
account that owns the repository).

> **Your data stays on your device.** Trips are stored in the browser's IndexedDB, separately
> on each device and browser: there is no account and no sync yet, so a trip saved on the
> phone does not appear on the computer. Clearing the site data in the browser deletes the
> trips.

## Install on a phone

- **iPhone / iPad (iOS):** open the live URL in **Safari** → tap **Condividi** (the share
  icon) → **Aggiungi alla schermata Home** → **Aggiungi**.
- **Android:** open the live URL in **Chrome** → menu **⋮** → **Installa app** (or accept the
  install banner) → **Installa**.

The installed app opens full screen as "Viaggi". After the first visit it starts offline
too. When a new version has been deployed, the app shows "Nuova versione disponibile":
tap **Aggiorna** to switch to it.

## Features

- **Trip list**: search by name or notes and filter by status (archived trips are hidden by
  default; the status filter is remembered on the device).
- **Trip page**: the destinations are shown as cards, sorted by departure date and then by
  price. They can be grouped by month or by year ("Nessuno" / "Per mese" / "Per anno",
  remembered on the device), searched (city, airport, IATA code, country, notes) and filtered
  by a departure date range. Search and range are not stored; the result count
  ("3 di 8 destinazioni") is shown while a filter is active. Prices can be shown as a total
  or per adult.

## Firebase configuration

The web app configuration of the Firebase project lives in
[`src/app/core/firebase/firebase.config.ts`](src/app/core/firebase/firebase.config.ts). The
committed file holds placeholders (`REPLACE_WITH_YOUR_...`): replace them with the values from
**Firebase console → Project settings → General → Your apps → SDK setup and configuration →
Config**. With the placeholders the app builds, the tests pass and the app starts, but signing
in fails.

> **The Firebase web config is public by design.** `apiKey`, `projectId`, `appId` and the
> other values only identify the Firebase project; every visitor's browser downloads them
> anyway. They are not secrets and committing them is fine. Security comes from Firebase
> Authentication and the Firestore security rules (`firestore.rules`), which decide who can
> read and write the data.

## Security rules

[`firestore.rules`](firestore.rules) protects the data: only a signed-in user whose UID equals
both the `{userId}` of the path **and** your own UID can read or write
`users/{userId}/trips/{tripId}`; every other read and write is denied. The committed file
contains the placeholder `REPLACE_WITH_YOUR_UID`, which matches no account: your real UID is
pasted only into the console, never committed.

To publish the rules from the console:

1. Firebase console → **Authentication → Users**: copy the **User UID** of your account.
2. **Firestore Database → Rules**: replace the whole editor content with `firestore.rules`.
3. In the editor (not in the repository), replace `REPLACE_WITH_YOUR_UID` with your UID.
4. Optional: **Rules Playground** → simulate a `get` of `/users/<your UID>/trips/test` while
   authenticated with your UID (allowed) and with another UID or unauthenticated (denied).
5. **Publish**. Rules take effect within about a minute.

Publish them again, the same way, whenever `firestore.rules` changes.

## Run, test and build

Requirements: Node.js as in [`.nvmrc`](.nvmrc) (Angular 22 needs `^22.22.3 || ^24.15.0`; with
nvm: `nvm use`) and npm.

```bash
npm ci                         # install the exact dependencies of package-lock.json
npm start                      # dev server on http://localhost:4200 (no service worker)
npm test -- --watch=false      # unit tests (Vitest), single run; npm test to watch
npm run lint                   # naming check + ESLint (TypeScript and templates)
npm run format:check           # Prettier check (npm run format to fix)
npm run build                  # production build in dist/travel-organizer/browser
npm run build:pages            # production build for GitHub Pages (see below)
```

To try the production build (service worker included) locally under the same sub-path, run
`npm run build:pages` and serve `dist/travel-organizer/browser` as `/travel-organizer/`
with any static server, from `localhost` (service workers need HTTPS or localhost).

## Deployment

Every push to `main` (and a manual run from the **Actions** tab, "Run workflow") runs
[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml):

1. **build**: checkout, Node from `.nvmrc` with the npm cache, `npm ci`, `npm run lint`,
   `npm run format:check`, the unit tests, then `npm run build:pages` (production build with
   base href `/travel-organizer/`, plus `404.html`). The `dist/travel-organizer/browser`
   folder is uploaded as the Pages artifact.
2. **deploy**: publishes the artifact with the official `actions/deploy-pages` action to the
   `github-pages` environment, with only `pages: write` and `id-token: write` (plus
   `contents: read`).

A failing check stops the deployment. A newer push cancels a build that is still running,
but a deployment in progress is never cancelled: deployments run one at a time.

Repository setup (once): **Settings → Pages → Build and deployment → Source: GitHub
Actions**.

### Deep links and page refresh

GitHub Pages has no server-side rewrite rules, so a deep link such as
`/travel-organizer/trips/abc` (or a refresh on that page) does not match a file. The build
therefore ships a `404.html` that is an exact copy of `index.html`
(`npm run build:pages` = production build with base href `/travel-organizer/`, then
`scripts/copy-404.mjs`):

1. Pages answers the unknown path with `404.html` (HTTP status 404, but the content is the
   app). Its absolute `<base href="/travel-organizer/">` loads the bundles, and the Angular
   router renders the route from the URL. No redirect or query-string trick is needed, so
   the URL stays as typed.
2. Once the service worker is installed, it answers every navigation inside its scope with
   the cached `index.html` (`"index"` in `ngsw-config.json`), so deep links and refreshes
   no longer reach Pages at all and also work offline. `404.html` is not part of the service
   worker's cache: it is only needed before the worker is active.

The one visible side effect is the 404 status of the very first request to a deep link,
which only matters to crawlers; this app is personal and not meant to be indexed.

### Offline and updates (service worker)

The Angular service worker (`ngsw-config.json`) runs in production builds only:

- **app** (prefetch): `index.html`, the JavaScript and CSS bundles, the manifest and the
  favicon are downloaded when the service worker installs (about 1.1 MB uncompressed), so
  the whole app starts offline after the first visit.
- **assets** (lazy): icons and images are cached the first time they are used.
- **airports** (lazy, update mode prefetch): `data/airports.json` (about 560 KB
  uncompressed, about 155 KB gzipped) is the largest file of the app and only the
  destination form needs it. It is therefore **not** downloaded at installation: the first
  install costs exactly as much as without it. The app fetches it the first time an airport
  field is focused, the service worker caches that response, and from then on the airport
  autocomplete also works offline. When a new version of the app changes the file, a device
  that had it cached downloads the new copy together with the update (instead of losing it
  until the next online use).
- **Google Fonts** (lazy): the Roboto and Material Symbols fonts are cached when first
  loaded.

When the service worker has downloaded a new version, `AppUpdateService` shows the snack
bar "Nuova versione disponibile"; **Aggiorna** reloads the page into the new version.

The app icons are generated from `scripts/icons/icon.svg` ("any": rounded square) and
`scripts/icons/icon-maskable.svg` (maskable and the 180×180 Apple touch icon: full bleed,
the plane inside the safe zone). If you change them, render the PNG sizes listed in
`public/manifest.webmanifest`, `public/icons/apple-touch-icon.png` and `public/favicon.ico`
again from the SVGs.

## Airport data

The airport autocomplete uses `public/data/airports.json`, built from the
[airportsdata](https://github.com/mborsetti/airportsdata) CSV (MIT License), with Italian
city names from a [Wikidata](https://www.wikidata.org) snapshot (CC0) and a short
hand-curated list (see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)). The app fetches
it the first time an airport field is focused, so it is not part of the JavaScript
bundles.

The city is shown in Italian ("FCO – Roma, Italia") when Wikidata's place served by the
airport is the same city as airportsdata's (joined on the IATA code, checked against the
ICAO code); the English name stays searchable as an alias. Corrections go in
`scripts/data/airport-cities-it.csv` (`iata,city_it,aliases,note`; aliases are
`|`-separated).

All inputs are committed, so the build is offline and deterministic:

```bash
npm run build:airports        # rebuild public/data/airports.json
npm run fetch:airport-cities  # refresh the Wikidata snapshot (network, ~15 min)
```

To update the airports, replace `scripts/data/airports.csv` with the latest
`airportsdata/airports.csv` from that repository and rebuild.

## Conventions

Project conventions (stack, naming convention, Italian UI strings in
`src/app/shared/labels.constants.ts`, English code, commands) are described in
[CLAUDE.md](CLAUDE.md). `npm run lint` also runs `npm run check:naming`, which fails when a
file under `src/app` does not follow the naming convention.
