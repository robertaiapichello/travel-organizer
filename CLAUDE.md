# Travel Organizer: project conventions

## Stack

- Angular 22, standalone components only (no NgModules), signals for state, `OnPush`
  change detection everywhere (enforced by ESLint).
- Angular Material (M3) for the UI, Reactive Forms for forms.
- Trips are stored in the browser's IndexedDB (`idb`) behind the `TripRepository`
  interface (`TRIP_REPOSITORY` token); `TripStore` holds the state as signals.
- Unit tests with Vitest (`@angular/build:unit-test`, jsdom).
- PWA via `@angular/service-worker`.

## Language

- **UI text is Italian** and lives in `src/app/shared/labels.constants.ts`, grouped by
  feature area. Never write user-visible Italian strings inline in templates or
  TypeScript (aria-labels, tooltips, snack bars and dialog texts included).
- Code, identifiers, comments, commit messages and docs are **English**.
- In the UI a `TripEntry` is always called "destinazione".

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
