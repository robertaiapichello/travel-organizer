# TravelOrganizer

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 22.3.0.

## Features

- **Trip list**: search by name or notes and filter by status (archived trips are hidden by
  default; the status filter is remembered on the device).
- **Trip page**: the destinations are shown as cards, sorted by departure date and then by
  price. They can be grouped by month or by year ("Nessuno" / "Per mese" / "Per anno",
  remembered on the device), searched (city, airport, IATA code, country, notes) and filtered
  by a departure date range. Search and range are not stored; the result count
  ("3 di 8 destinazioni") is shown while a filter is active. Prices can be shown as a total
  or per adult.

## Conventions

Project conventions (stack, naming convention, Italian UI strings in
`src/app/shared/labels.constants.ts`, English code, commands) are described in
[CLAUDE.md](CLAUDE.md). `npm run lint` also runs `npm run check:naming`, which fails when a
file under `src/app` does not follow the naming convention.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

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

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
