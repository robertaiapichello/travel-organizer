# Travel Organizer: project conventions

## Stack

- Angular 22, standalone components only (no NgModules), signals for state, `OnPush`
  change detection everywhere (enforced by ESLint).
- Angular Material (M3) for the UI, Reactive Forms for forms.
- Firebase modular JS SDK used directly (no `@angular/fire`), through thin providers:
  Firebase Authentication (email/password) and Cloud Firestore. See "Firebase" below.
- Trips are stored behind the `TripRepository` interface (`TRIP_REPOSITORY` token),
  implemented by `FirestoreTripRepository`; `TripStore` holds the state as signals.
- Unit tests with Vitest (`@angular/build:unit-test`, jsdom).
- PWA via `@angular/service-worker`.
- Exports: `pdfmake` (PDF) and `docx` (Word), lazy-loaded only when the user exports.

## Firebase

- **Config**: `src/app/core/firebase/firebase.config.ts` (web config, public by design).
  Placeholders are committed; the owner fills in the real values. `FIREBASE_APP`,
  `AUTH_SDK` and `TRIP_DOCUMENT_STORE` have no default factory: only `app.config.ts`
  binds the real SDK, so unit tests can never initialise Firebase. Tests use
  `FakeAuthSdk` / `provideFakeAuth()` (`core/auth/fake-auth-sdk.fixture.ts`),
  `InMemoryTripRepository`, or a fake `TripDocumentStore`.
- **Auth**: `AuthService` (signals `user`, `status` 'loading' | 'signedIn' |
  'signedOut', `uid`) over the `AUTH_SDK` port (`firebase-auth.config.ts`). No sign-up
  UI. Every route except `/login` sits under `authGuard`; `/login` has `guestGuard`.
  Firebase error codes are mapped to Italian in `auth-errors.util.ts`, never revealing
  whether an account exists. `SessionService` resets `TripStore` and opens `/login` on
  sign-out.
- **Repository**: one Firestore document per trip at `users/{uid}/trips/{tripId}`,
  destinations embedded, dates as ISO strings (never Timestamps). Map with
  `tripToFirestore` / `tripFromFirestore` (strips `undefined`, which Firestore rejects).
  Trips over `TRIP_DOCUMENT_MAX_BYTES` are refused with a `UserFacingError`. The SDK is
  touched only in `firestore-trip-document-store.util.ts`, loaded with a dynamic import
  after login: never import `firebase/firestore` statically elsewhere.
- **Offline / freshness**: persistent multi-tab local cache; writes wait for the server
  at most 2 s. No realtime listeners: last write wins per trip; `ForegroundRefreshService`
  reloads on `visibilitychange`, at most every 30 s.
- **Security rules**: `firestore.rules` at the repo root, published from the console.
  Keep the `REPLACE_WITH_YOUR_UID` placeholder in the repo.
- **No secrets in the repo**: the web config is not a secret, but service-account keys,
  `.env` files and the owner's UID never get committed.
- **Bundle budget**: the initial bundle must stay under 600 kB (warning budget; the
  error budget is 1 MB). Firebase Auth is in it; keep Firestore, the trip store, the
  export libraries and Material overlays (menus, dialogs, snack bars) out of it (lazy
  routes, `@defer`, dynamic imports). Every label of `labels.constants.ts` is in the
  initial bundle (the shell imports that file).

## Trip page: sort, route groups, price entry

- **Sections, sort, route groups** (`entry-filters.util.ts`, pure): `groupEntries`
  (entries, grouping, sort) returns chronological sections (none / month / year); inside
  each, the entries follow `sort` ('date': date then price; 'price': total then date, same order as
  per adult since a trip has one `adults`) and `groupRoutes` merges entries with the same
  `routeKey` (origin IATA > destination IATA | one-way or round trip | yyyy-MM) into one
  route group, placed by its first entry under the sort. Groups never span two months or
  years. Grouping and sort are per-device choices (`trip-detail.grouping`,
  `trip-detail.sort`, see `storedChoice`).
- **Carousel**: a route group renders as `<app-carousel>` (`shared/carousel/`), generic over
  its items, with the unchanged `<app-entry-card>` as slide template. Position follows the
  item by key, is never persisted, shows the neighbour after a delete and the `reveal`ed
  entry after an add or edit. Hidden slides are `inert`.
- **Price entry**: the destination form types the price as total or per adult
  (`entry-form.price-mode`, hidden for one adult); helpers in `trip-rules.util.ts`
  (`PriceEntry`, `priceTyped`, `priceModeChanged`). Only `totalPrice` is stored, and it
  changes only when the user types a price (no rounding drift on untouched entries).

## Export, backup and import

- **Files never go to Firestore**: PDF, Word and JSON files are generated in the browser
  and handed to the user by `deliverFile` (`core/export/file-delivery.util.ts`, injected
  as `FileDeliveryService`, used only by `TripExportService`). Desktops always download
  (revoked Blob URL), even where `canShare` says they could share; only touch-first
  devices (`isTouchFirstDevice`: `userAgentData.mobile` or `(pointer: coarse)`) open the
  share sheet, when `navigator.canShare({ files })`. A dismissed share sheet is
  `'cancelled'`, not an error; a failed share falls back to a download. Never call
  `navigator.share`, create Blob URLs or download links anywhere else: a test in
  `file-delivery.util.spec.ts` fails on a second call site.
- **Neutral model**: `buildExportDocument` (`core/export/export-document.util.ts`) turns an
  `ExportRequest` into an `ExportDocument` whose texts are final (Italian, formatted).
  Renderers only lay it out; put wording and logic in the model, not in a renderer. It
  reuses `filterEntries` / `groupEntries` / `hasActiveEntryFilters`
  (`entry-filters.util.ts`), shared with the trip page: never duplicate filter, sort,
  grouping or route-group logic. `ExportGroup.items` holds single destinations and route
  groups; a route group is ONE block (title from `routeGroupTitleOf`, then
  "Opzione n di N" options laid out exactly as a single destination; Word: Heading 3 +
  Heading 4).
- **What is exported**: PDF and Word follow what the user sees (trip page: filtered
  destinations, current grouping and sort; trip list: selected visible trips with all their
  destinations, stored grouping and sort of the trip page) and open with "Filtri applicati: …"
  when filters limited the content. **JSON is always complete** (every trip and
  destination, no filter, no grouping): it is the restore format.
- **Lazy libraries**: `pdfmake` and `docx` are imported only by `pdf-renderer.util.ts` and
  `docx-renderer.util.ts`, which `EXPORT_RENDERERS` loads with dynamic imports. Never
  import them (or those two files) statically elsewhere. Production builds use named
  chunks and `ngsw-config.json` caches `pdf-renderer.util-*.js` / `docx-renderer.util-*.js`
  on first use: renaming those files means updating the service worker group.
- **PDF font**: Roboto Regular/Medium, copied from pdfmake to `fonts/roboto/` by
  `angular.json`. It has no "→": `pdfSafeText` maps characters without a glyph; a test
  (`fontkit`) fails when a document uses a character the font cannot draw.
- **Backup format** (`trip-backup.model.ts`): `{ app, version, exportedAt, trips }`.
  `parseBackup` validates the whole file (hand-written, no schema library) before
  anything is written and returns the first problem in Italian; `TripStore.importTrip`
  always creates new trips (new ids, fresh timestamps). Changing the format means bumping
  `BACKUP_VERSION` and still reading the older versions.
- **Tests**: renderer smoke tests run with `// @vitest-environment node`; UI tests use
  `fakeExport()` (`features/trips/export/export-fakes.fixture.ts`) instead of the real
  renderers and delivery.

## Styling rules

- **Tokens only**: colours come from the `--app-*` custom properties
  (`src/theme/_tokens.scss`, light and dark values via `light-dark()`) or the Material
  `--mat-sys-*` tokens fed from them (`src/theme/_material.scss`). No raw hex, `rgb()`,
  named colours or Material palettes in components: a test
  (`core/theme/theme.constants.spec.ts`) fails on them. Radii: `--app-radius-panel` (12px)
  and `--app-radius-control` (8px). Flat: no shadows, 1px hairlines (`--app-border`
  decorative, `--app-outline` for controls).
- **Light theme**: paper page (`--app-bg` #FAF8F3), lavender-tinted cards, dialogs and
  menus (`--app-surface` #F3EFFC) with a 28% ink hairline. Ink #0D5A45 for text, icons,
  links and the primary fill (`--app-ink`, `--app-icon`, `--app-primary`); muted text
  #3F6B5D. The deeper #06392C is for the toolbar (`--app-toolbar-*`, paper text and
  icons), hovered/pressed primary buttons (`--app-primary-hover`) and large solid
  surfaces. The dark theme does not use these refinements: change light values only
  unless the dark theme is meant to change.
- **Dark theme**: graphite with a green tint. Page `--app-bg` #121A18, cards and rows
  `--app-surface` #1B2623, dialogs, menus, panels and snack bars `--app-surface-raised` /
  `--app-inverse-surface` #222F2B; text #F3EFE6, muted #A9B8B2; hairlines lavender at 23%,
  control outline #8F86AD. Lavender (secondary) and lime (accent, primary fill) are also
  text and icon colours in dark (tested on every dark surface). #06392C is only the
  toolbar and text on lime or lavender, never a dark surface (tested). Change dark values
  only when the light theme is not meant to change.
- **Lime on light**: lime (`--app-accent`) is only a FILL in the light theme, with green
  text on top (price highlighter: `--app-highlight` + `--app-accent-ink`); for
  "accent-coloured text" use `--app-accent-ink`. Never lime as text or border on paper
  or cards (1.06:1): the test lists every text/border token.
- **Contrast**: adding or changing a token means adding its pairs to the WCAG test in
  `theme.constants.spec.ts` (4.5:1 text, 3:1 controls).
- **Material**: restyle through `mat.theme-overrides` and `mat.<component>-overrides`
  in `_material.scss`, not `::ng-deep`. Form fields are outlined
  (`provideFormFieldDefaults()`, provided by the lazy routes: importing the form field in
  `app.config.ts` adds ~115 kB to the initial bundle; same for MatButton in the shell).
- **Tags**: one component, `<app-tag [tag]>` (`shared/tags/`), with variants (`fill`,
  `outline`, `dashed`, `dashed-muted`, `neutral`); build `TagView`s with `entryTags()`
  and `STATUS_TAGS`. Every tag has a text label: colour never carries meaning alone. No
  per-colour classes. Airport pairs use `<app-route-line [from] [to]>`.
- **Fonts**: Inter (UI), Newsreader (headings, titles) and the Material Symbols Outlined
  icon font (static weight 400, same ligatures as Google's) are self-hosted from
  fontsource (`src/theme/_fonts.scss`, prefetched by the service worker "fonts" group).
  No external font host anywhere: a test fails on `fonts.googleapis.com` & co. in
  `index.html`, `ngsw-config.json` or any stylesheet.
- **App icons**: lime plane on #06392C, sources in `scripts/icons/`. Re-render with
  `npm run build:icons` (`scripts/build-icons.mjs`), then bump the `?v=` of every icon
  URL in `manifest.webmanifest` and `index.html` (tested to match).
- **Theme**: `ThemeService` (auto / light / dark, localStorage key in
  `theme.constants.ts`); the early script in `src/index.html` applies the saved choice
  before first paint. Keep the key and colours of both in sync (tested).

## Language

- **UI text is Italian** and lives in `src/app/shared/labels.constants.ts`, grouped by
  feature area. Never write user-visible Italian strings inline in templates or
  TypeScript (aria-labels, tooltips, snack bars and dialog texts included).
- Code, identifiers, comments, commit messages and docs are **English**.
- In the UI a `TripEntry` is always called "opzione" (one date and price proposal):
  counts, actions, messages and empty states ("3 di 8 opzioni", "Aggiungi opzione").
  "Destinazioni" means only the distinct origin → destination routes
  (`countDestinations`): the summaries ("N destinazioni · M opzioni") and the trip page's
  section title. The airport fields keep "Destinazione" (the destination airport).

## Naming convention

Every file under `src/app` is `kebab-case.<kind>.<ext>`:

| Kind                     | File                                                                            | Class          |
| ------------------------ | ------------------------------------------------------------------------------- | -------------- |
| Component                | `x.component.ts`, `x.component.html`, `x.component.scss`, `x.component.spec.ts` | `XComponent`   |
| Service                  | `x.service.ts`                                                                  | `XService`     |
| Store                    | `x.store.ts`                                                                    | `XStore`       |
| Repository               | `x.repository.ts`                                                               | `XRepository`  |
| Model / types            | `x.model.ts`                                                                    |                |
| Utilities, pure helpers  | `x.util.ts`                                                                     |                |
| Constants, labels        | `x.constants.ts` (UI strings: `labels.constants.ts`)                            |                |
| Routes                   | `x.routes.ts`                                                                   |                |
| Provider setup           | `x.config.ts` (`app.config.ts`, `italian-dates.config.ts`)                      |                |
| Directive / pipe / guard | `x.directive.ts` / `x.pipe.ts` / `x.guard.ts`                                   | `XDirective` … |
| Validators               | `x.validators.ts`                                                               |                |
| Injection tokens         | `x.token.ts`                                                                    |                |
| Test helpers             | `x.fixture.ts`, `x.harness.ts`, fakes such as `in-memory-trip.repository.ts`    |                |
| Specs                    | `x.<kind>.spec.ts`                                                              |                |
| Sass partials            | `_x.scss`                                                                       |                |

Enforced by `npm run check:naming` (`scripts/check-naming.mjs`, run by `npm run lint`)
and by the angular-eslint `component-class-suffix` / `directive-class-suffix` rules.
`angular.json` sets the generator defaults, so `ng generate` produces conforming names.

## Commands

```bash
npm start                      # dev server on http://localhost:4200
npm run build                  # production build (prints the initial bundle size)
npm run build:pages            # GitHub Pages build: base href /travel-organizer/ + 404.html
npm run lint                   # naming check + ESLint (TS and templates, a11y rules)
npm run check:naming           # naming check only
npm run format:check           # Prettier check (npm run format to fix)
npm test -- --watch=false      # Vitest unit tests, single run
npm run build:airports         # rebuild public/data/airports.json from scripts/data
```

## Working rules

- Keep commits small, one concern each.
- **Rename commits contain no logic changes**: use `git mv`, update imports and
  references only; behaviour changes go in a separate commit.
- New UI strings go in `labels.constants.ts`; tests assert through the labels, except
  `labels.constants.spec.ts`, which checks the actual Italian wording.
- Keep the heading outline valid (h1 page, h2 sections, h3/h4 nested) and controls
  labelled; the template accessibility lint rules must pass.
