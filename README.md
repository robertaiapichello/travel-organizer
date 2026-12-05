# Travel Organizer

A personal travel notebook, in Italian: collect the trips you are planning, compare their
possible destinations (flights with stopovers and local times, baggage, total price and price
per adult, links and notes) and keep them organised by status. It is an installable
Progressive Web App (PWA) that also works offline, built with Angular 22 and Angular
Material.

**Live app:** `https://<user>.github.io/travel-organizer/` (replace `<user>` with the GitHub
account that owns the repository).

> **Your trips are stored in Firebase.** You sign in with your email and password; the trips
> are saved in Cloud Firestore under your account, so the same trips appear on every device
> where you sign in. After the first sign-in the app also works offline: changes made
> offline are synced when the connection returns. It is a personal, single-user app: the
> account is created by the owner in the Firebase console, there is no sign-up.

## Install on a phone

- **iPhone / iPad (iOS):** open the live URL in **Safari** → tap **Condividi** (the share
  icon) → **Aggiungi alla schermata Home** → **Aggiungi**.
- **Android:** open the live URL in **Chrome** → menu **⋮** → **Installa app** (or accept the
  install banner) → **Installa**.

The installed app opens full screen as "Viaggi". The first sign-in needs a connection; after
that the app starts and shows your trips offline too. When a new version has been deployed, the app shows "Nuova versione disponibile":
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

## Firebase

### Architecture

- **Firebase JS SDK (modular)**, used directly through thin Angular providers
  (`@angular/fire` has no stable release for Angular 22 yet).
- **Authentication**: email and password only (`AuthService`, signals `user` and `status`).
  The session is kept in the browser's IndexedDB, so it survives reloads and is restored
  offline. Every page requires a signed-in user (`authGuard`); while the saved session is
  being restored the app shows a progress bar, never the login page. There is no sign-up
  page: the only account is created in the console.
- **Cloud Firestore**: one document per trip at `users/{uid}/trips/{tripId}`, with the
  destinations embedded and dates as ISO strings (`FirestoreTripRepository`). The Firestore
  SDK is loaded after login, as a separate chunk, so it does not slow down the first page.
- **Offline**: Firestore's persistent local cache (IndexedDB, shared by all open tabs) keeps
  the trips and the changes made offline, and sends those changes when the connection
  returns. Saving never waits more than 2 seconds for the server (not at all when the browser
  knows it is offline): the change is already in the local cache.
- **Size limit**: a Firestore document holds at most 1 MiB. A trip larger than about 900 kB
  (hundreds of destinations with long notes) is refused with "Il viaggio è troppo grande per
  essere salvato".
- **Security**: the Firestore security rules (`firestore.rules`, see below) allow only your
  account to read and write only its own trips.

### Using it on more than one device

The app has a single user, and changes are saved per trip: **the last save wins**. There are
no realtime listeners: an open app does not see a change made on another device straight
away. The trips are reloaded when the app returns to the foreground (switching back to the tab
or the installed app), at most once every 30 seconds, and of course when the app starts.

So editing the **same trip** on two devices at once, or on a device that has been offline
for a while, can overwrite a change: the last device to save replaces the whole trip
(destinations included). Edits to different trips never conflict.

### Signing out and the offline cache

**Esci** (account menu in the toolbar) signs out, clears the trips from the page and opens the
login page. Firestore's offline cache, however, **stays on the device** after signing out (in
the browser's IndexedDB): this is a personal-device app, and keeping the cache makes the next
sign-in fast and offline-ready. On a shared or borrowed device, after signing out also clear
the site data in the browser settings.

Versions of the app before Firebase stored the trips in a local IndexedDB database named
`travel-organizer`. That data is not migrated and not deleted: the app simply no longer reads
it. Clearing the site data in the browser removes it.

### Console setup (once)

In the [Firebase console](https://console.firebase.google.com/):

1. **Create a project** (Google Analytics is not needed).
2. **Add a web app** (Project overview → **</>** Web). Firebase Hosting is not needed: the
   app is hosted on GitHub Pages. Keep the `firebaseConfig` it shows (see the next section).
3. **Authentication → Sign-in method**: enable **Email/Password** (not the passwordless email
   link).
4. **Authentication → Users → Add user**: create your account (email and password). Copy its
   **User UID**: you need it for the security rules.
5. **Disable sign-ups**, if available: with Identity Platform (Authentication → Settings →
   **User actions**) uncheck **Enable create (sign-up)**; in the same place keep **Email
   enumeration protection** enabled. Without Identity Platform the switch does not exist: an
   account created by someone else through the API still cannot read or write anything,
   because the security rules only allow your UID.
6. **Authentication → Settings → Authorized domains**: add `<user>.github.io` (the domain of
   the live app); `localhost` is there by default for the dev server.
7. **Firestore Database → Create database**: Standard edition, a location close to you (for
   example `eur3` or `europe-west8`), **production mode** (deny all until the rules are
   published).
8. **Firestore Database → Rules**: publish `firestore.rules` with your UID (see "Security
   rules" below).

Optional hardening: in the Google Cloud console (APIs & Services → Credentials), restrict the
browser API key to the HTTP referrers `https://<user>.github.io/*` and `http://localhost:4200/*`.

### Filling in the config

The web app configuration lives in
[`src/app/core/firebase/firebase.config.ts`](src/app/core/firebase/firebase.config.ts). The
committed file holds placeholders (`REPLACE_WITH_YOUR_...`): replace them with the values from
**Project settings → General → Your apps → SDK setup and configuration → Config**, then
commit. With the placeholders the app builds, the tests pass and the app starts, but signing
in fails (the dev build also logs a warning).

> **The Firebase web config is public by design.** `apiKey`, `projectId`, `appId` and the
> other values only identify the Firebase project; every visitor's browser downloads them
> anyway. They are not secrets and committing them is fine. Security comes from Firebase
> Authentication and the Firestore security rules (`firestore.rules`), which decide who can
> read and write the data. Real secrets (service account keys, your UID in the rules) never
> go in the repository.

The unit tests never initialise Firebase: they use fakes of the authentication and Firestore
layers.

### Security rules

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

- **app** (prefetch): `index.html`, the JavaScript and CSS bundles (the Firestore chunk
  included), the manifest and the favicon are downloaded when the service worker installs
  (about 1.9 MB uncompressed, about 0.5 MB gzipped), so the whole app starts offline after
  the first visit. The service worker does not cache Firebase requests: offline data is the
  job of Firestore's own cache (see "Firebase").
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
