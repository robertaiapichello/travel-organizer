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
- **Trip page**: the destinations are shown as cards. They can be grouped by month or by
  year ("Nessuno" / "Per mese" / "Per anno") and sorted, inside each group, by "Data di
  partenza" (default; then by price) or "Prezzo a persona (dal più basso)" (ties by date);
  both choices are remembered on the device. They can be searched (city, airport, IATA code,
  country, notes) and filtered by a departure date range. Search and range are not stored;
  the result count ("3 di 8 opzioni") is shown while a filter is active. Prices can be
  shown as a total or per adult.
- **Route groups**: options with the same origin and destination airports, the same journey
  type (one-way or round trip) and a departure in the same month of the same year are shown
  as ONE carousel of cards (previous/next, numbered pages, swipe on touch screens, arrow
  keys on the pager). Inside it the cards follow the chosen sort, and the carousel is placed
  by its first card. A group never spans two months: "Bari → Bucarest" in December 2026 and
  in January 2027 are two groups. After adding or editing a destination its carousel shows
  it; after deleting, the next one.
- **Summary**: "2 destinazioni · 5 opzioni · 3 scali": destinations are the distinct
  origin → destination pairs, options the entries (in the app a single entry, one date
  and price proposal, is an "opzione") and stopovers those of the options; all three are
  counted on the visible (filtered) options, so without filters they describe the whole
  trip. Month and year headings count the same way; trip cards count the whole trip.
- **Price entry**: in the destination form the price can be typed as "Totale" or "Per
  adulto" (when the trip has more than one adult; the last choice is remembered on the
  device). Only the total is stored: a price per adult is multiplied by the adults and
  rounded to the cent (33,33 € × 3 = 99,99 €), and a hint shows the other value. Editing a
  destination without retyping its price keeps the stored total exactly.
- **Export, backup and import**: trips can be exported as PDF, as an editable Word document
  (.docx) or as a complete JSON backup, which can be imported again (see below).

## Export, backup and import

Every file is generated **in the browser** and handed to you: it is never uploaded nor
stored in Firestore. How it reaches you depends on the device:

- **Computers** (desktops and laptops, touchscreen ones included) always **download** the
  file, even where the browser could share files (Chrome on Windows can).
- **Phones and tablets** open the **share sheet** ("Salva su File", mail, messaging…) when
  the browser can share files (`navigator.canShare({ files })`), else download it.
  Dismissing the share sheet is not an error (nothing is downloaded); if sharing fails,
  the file is downloaded instead.

A device counts as a phone or tablet when `navigator.userAgentData.mobile` is true
(Chromium) or its primary pointer is a finger (`(pointer: coarse)`); when neither can be
read it counts as a computer. All of this lives in one function, `deliverFile`
(`src/app/core/export/file-delivery.util.ts`), which every export goes through.

File names are `travel-organizer_<trip>_<yyyy-MM-dd>.pdf` (`.docx`, `.json`), with `viaggi`
in place of the trip's name when the file holds several trips.

### What each format contains

| Format   | Content                                                                                                                                                                                                                                                                                                                                                                                                      | Filters and grouping                    |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------- |
| PDF (A4) | Title, applied filters, summary, one block per destination: route, dates, both legs with times, "+1", duration, every stopover with layover, baggage, total and per adult price, notes, clickable link. A route group is one block: its heading ("Bari › Bucarest · Solo andata · dicembre 2026"), then "Opzione 1 di 3"… each laid out as a single destination. Footer "Pagina x di y" and generation date. | Follows what you see (below)            |
| Word     | The same content with real headings and tables (no images), A4, easy to edit in Word.                                                                                                                                                                                                                                                                                                                        | Follows what you see (below)            |
| JSON     | The **complete** trips: every destination, ids and timestamps.                                                                                                                                                                                                                                                                                                                                               | **Always complete**: ignores everything |

**PDF and Word follow what you see:**

- From the **trip page** (menu **Esporta**): only the destinations matching the current
  search and date range, grouped and sorted as the page currently is (Nessuno / Per mese /
  Per anno; date or price), with the same route groups.
  While a filter is active the menu says so ("Includerà solo le 3 opzioni filtrate");
  when the filters leave nothing, PDF and Word are disabled.
- From the **trip list** (selection mode, see below): the selected trips with **all** their
  destinations, grouped and sorted as the trip page's remembered grouping and sort.
- When filters limited the content, the document opens with a line such as
  "Filtri applicati: ricerca «praga»; dal 01/02/2027 al 28/02/2027" (trip page) or
  "Filtri applicati: ricerca «estate»; stato: Organizzato" (trip list), so a partial export
  is never mistaken for a complete one. On the trip list the default "Attivi" status is
  reported too, because it hides the archived trips.
- Counters ("2 destinazioni · 5 opzioni · 2 scali") are computed on the exported
  destinations.
- When several trips are exported together, each starts on a new page.

**JSON is always complete** ("JSON (viaggio completo)", "Backup completo (JSON)"): it is
the restore format, so it must never be a partial copy. It contains
`{ app: "travel-organizer", version: 1, exportedAt, trips }`.

### Backup and import (trip list, menu **Backup**)

- **Backup completo (JSON)**: every trip, ignoring search, status filter and selection.
- **Importa backup**: pick a `.json` file. The whole file is validated **before** anything
  is written (structure and types, ISO dates, `HH:mm` times, airports with IATA code and
  time zone, legs and stopovers, the same rules as the forms, the size limit of a stored
  trip); an invalid file is refused with the first problem found (not JSON, not a Travel
  Organizer backup, unsupported version, invalid content with its location). A valid file
  shows a preview ("2 viaggi, 5 opzioni") to confirm. Every trip is created as a
  **new** trip (new id, fresh dates): existing trips are never overwritten, so importing the
  same file twice creates copies. The result says how many trips were imported and which
  failed.

### Selection, export and "Esporta e cancella" (trip list)

**Seleziona** shows a checkbox on each visible trip. **Seleziona tutti** selects only the
trips you see (current search and status filter); when the search or the filter changes,
trips that are no longer visible leave the selection. The action bar shows how many trips
are selected:

- **Esporta** (PDF, Word, JSON): ONE file with all the selected trips. Nothing is deleted.
- **Esporta e cancella**: to archive trips outside the app and remove them.
  1. Choose the format (PDF, Word or JSON; JSON can be imported again later). The file
     contains the complete selected trips.
  2. The file is generated and downloaded (shared on phones and tablets). If that fails,
     or the share sheet is dismissed, nothing happens and you can try again.
  3. A **second, explicit** step: **Ho salvato il file: elimina N viaggi**. Only this
     button deletes; **Annulla**, Esc or a tap outside the dialog delete nothing. Trips are
     deleted one at a time and the result reports how many were deleted and which failed.

### Libraries

The PDF is generated with [pdfmake](https://github.com/bpampuch/pdfmake) and the Word file
with [docx](https://github.com/dolanmiu/docx). Both are large (pdfmake about 870 KB, docx
about 245 KB uncompressed; about 275 KB and 60 KB gzipped), so they are loaded with dynamic
imports only when you export: they are not part of the initial bundle nor of the pages'
chunks. pdfmake was chosen over jsPDF because its declarative layout gives tables, page
breaks, links and "Pagina x di y" footers without manual positioning. The PDF font is
Roboto (copied from pdfmake at build time to `fonts/roboto/`, about 155 KB per style,
fetched on the first PDF export); it has accents, "€" and «», but no "→", which becomes
"›" in PDFs (Word keeps "→").

## Look and theme

A sober "travel notebook": flat surfaces, 1px hairlines, 12px corners for cards and
dialogs, 8px for controls. Three brand colours, green `#06392C`, lavender `#CDB9FF` and lime
`#E6FF3A`, plus neutrals derived from them; headings and titles in **Newsreader**, the
rest in **Inter**; icons from the **Material Symbols** font. All three are self-hosted
(no request to Google Fonts) and cached at installation, so they also work offline.

- **Themes**: dark (graphite with a green tint: page `#121A18`, cards `#1B2623`,
  dialogs, menus and snack bars `#222F2B`, light text `#F3EFE6`, lavender for secondary
  actions, icons and hairlines, lime for the primary button, prices and selection; the
  brand green stays on the toolbar) and light (warm paper
  page, lavender-tinted cards and dialogs, ink green `#0D5A45` for text, icons and the
  primary buttons, deep green `#06392C` for the toolbar and hovered/pressed buttons,
  lavender tags, lime only as a fill under green text, like the price highlighter). The
  browser and phone status bar take the toolbar's green in both themes. The toolbar button
  cycles **automatico** (follows the system, default), **chiaro** and **scuro**; the choice
  is saved on the device and applied before the first paint (no flash).
- **Tokens**: every colour is a CSS custom property (`--app-bg`, `--app-ink`,
  `--app-secondary`, `--app-accent`…) defined in `src/theme/_tokens.scss`; Angular
  Material's `--mat-sys-*` tokens are fed from them (`src/theme/_material.scss`). A unit
  test checks the WCAG contrast of every text and control colour in both themes.
- **App icons**: lime plane on the brand green (see "Offline and updates" below for
  re-rendering them).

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
- **export-libraries** (lazy, update mode prefetch): the pdfmake and docx chunks
  (`pdf-renderer.util-*.js`, `docx-renderer.util-*.js`; production builds use named chunks
  so they can be told apart) are **not** downloaded at installation. They are cached the
  first time you export a PDF or a Word file, and refreshed with app updates, so exporting
  also works offline after the first use. The group is listed before **app**, which
  prefetches every other script.
- **fonts** (prefetch): the self-hosted fonts (`media/*.woff2`) are downloaded at
  installation, so text and icons look right offline from the first launch. Inter and
  Newsreader (latin and latin-ext) take about 227 KB; the Material Symbols icon font about
  325 KB. The app makes no request to a font CDN.
- **assets** (lazy): icons, images and the PDF fonts (`fonts/roboto/*.ttf`) are cached the
  first time they are used.
- **airports** (lazy, update mode prefetch): `data/airports.json` (about 560 KB
  uncompressed, about 155 KB gzipped) is the largest file of the app and only the
  destination form needs it. It is therefore **not** downloaded at installation: the first
  install costs exactly as much as without it. The app fetches it the first time an airport
  field is focused, the service worker caches that response, and from then on the airport
  autocomplete also works offline. When a new version of the app changes the file, a device
  that had it cached downloads the new copy together with the update (instead of losing it
  until the next online use).

When the service worker has downloaded a new version, `AppUpdateService` shows the snack
bar "Nuova versione disponibile"; **Aggiorna** reloads the page into the new version.

The app icons are a lime plane (`#E6FF3A`) on the brand green (`#06392C`), drawn for this
project. Their sources are `scripts/icons/icon.svg` ("any" icons) and
`scripts/icons/icon-maskable.svg`, which has the same plane at about 60% of the canvas,
inside the safe zone. That second source is used for the maskable icons, the 180×180 Apple
touch icon and the favicon, where the larger plane stays readable at 16 px.

To re-render after changing a source:

1. Run `npm run build:icons` (`scripts/build-icons.mjs`, with `@resvg/resvg-js`). It writes
   every PNG size listed in `public/manifest.webmanifest`,
   `public/icons/apple-touch-icon.png`, `public/favicon.ico` (16, 32 and 48 px) and
   `public/favicon.svg`.
2. Bump the `?v=` of every icon URL in `public/manifest.webmanifest` and `src/index.html`.
   The file names stay the same, so this is what makes browsers and installed PWAs fetch
   the new icons. A unit test checks that all the versions match.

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
