// Builds public/data/airports.json (see THIRD_PARTY_NOTICES.md for the sources):
//
//   npm run build:airports
//
// Inputs, all committed under scripts/data, so the build is offline and deterministic:
// - airports.csv: airportsdata (MIT). Only airports with an IATA code are kept.
// - wikidata-airport-cities.csv: Wikidata (CC0) "place served" cities of airports with
//   their English and Italian labels (refresh with `npm run fetch:airport-cities`).
// - airport-cities-it.csv: hand-curated Italian city names / aliases, applied last.
//
// Each airport is emitted with iata, name, city, country (ISO 3166-1 alpha-2), tz (IANA
// zone) and aliases. `city` is the Italian name when one is known for that same city,
// else the dataset's (English) name; `aliases` are other names of the city ("|"
// separated, e.g. "Rome" for "Roma"), used only for search. To stay small the airports
// are positional tuples; `fields` gives their order:
//
//   { "source": "...", "fields": ["iata", "name", "city", "country", "tz", "aliases"],
//     "airports": [["FCO", "Leonardo Da Vinci ...", "Roma", "IT", "Europe/Rome", "Rome"], ...] }
//
// Uses Node built-ins only.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const input = resolve(root, 'scripts/data/airports.csv');
const wikidataInput = resolve(root, 'scripts/data/wikidata-airport-cities.csv');
const curatedInput = resolve(root, 'scripts/data/airport-cities-it.csv');
const output = resolve(root, 'public/data/airports.json');

const SOURCE =
  'airportsdata (https://github.com/mborsetti/airportsdata), MIT License; ' +
  'Italian city names: Wikidata (CC0) and a hand-curated list';
const FIELDS = ['iata', 'name', 'city', 'country', 'tz'];
const OUTPUT_FIELDS = [...FIELDS, 'aliases'];
const ALIAS_SEPARATOR = '|';
const IATA = /^[A-Z0-9]{3}$/;

/** Minimal RFC 4180 parser: quoted fields, "" escapes, commas and newlines inside quotes. */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') {
        quoted = false;
      } else {
        field += c;
      }
    } else if (c === '"') {
      quoted = true;
    } else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') {
        i++;
      }
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += c;
    }
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/** Same normalisation as the app's search: no case, accents or surrounding spaces. */
function normalize(text) {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}

/** Reads a CSV with a header row into objects keyed by column name. */
function readCsv(path, required) {
  const [header, ...rows] = parseCsv(readFileSync(path, 'utf8'));
  for (const name of required) {
    if (!header.includes(name)) {
      throw new Error(`Column "${name}" not found in ${path}: ${header.join(', ')}`);
    }
  }
  return rows
    .filter((row) => row.some((field) => field.trim()))
    .map((row) => Object.fromEntries(header.map((name, i) => [name, (row[i] ?? '').trim()])));
}

/**
 * True when two names denote the same city: equal once normalised, or one is the other
 * followed by a qualifier ("Frankfurt" / "Frankfurt am Main", "New York" / "New York City").
 */
function sameCity(a, b) {
  const [x, y] = [normalize(a), normalize(b)];
  return !!x && !!y && (x === y || x.startsWith(`${y} `) || y.startsWith(`${x} `));
}

// --- airportsdata -----------------------------------------------------------------
const seen = new Set();
const airports = [];
for (const row of readCsv(input, [...FIELDS, 'icao'])) {
  const iata = row.iata;
  if (!iata) {
    continue;
  }
  if (!IATA.test(iata)) {
    throw new Error(`Unexpected IATA code "${iata}"`);
  }
  if (seen.has(iata)) {
    throw new Error(`Duplicate IATA code "${iata}"`);
  }
  if (!row.tz) {
    throw new Error(`Airport ${iata} has no time zone`);
  }
  seen.add(iata);
  airports.push({ ...row, aliases: [] });
}
airports.sort((a, b) => a.iata.localeCompare(b.iata));

// --- Wikidata: join on the IATA code, confirmed by the ICAO code when both have one ---
const wikidata = new Map();
for (const row of readCsv(wikidataInput, ['iata', 'icao', 'city_qid', 'city_en', 'city_it'])) {
  if (!isCityName(row.city_it)) {
    continue;
  }
  const rows = wikidata.get(row.iata) ?? [];
  rows.push(row);
  wikidata.set(row.iata, rows);
}

const stats = { italianCity: 0, renamed: 0, aliasOnly: 0, curated: 0 };

/**
 * Wikidata "place served" labels that are not usable city names: administrative
 * descriptions ("comune della capitale", "area metropolitana di ...", "provincia di
 * ...") start in lower case, and some items are airports themselves ("Aeroporto ...").
 */
function isCityName(label) {
  return !!label && label[0] !== label[0].toLocaleLowerCase('it') && !/^aeroporto\b/i.test(label);
}

function addAliases(airport, names) {
  for (const name of names) {
    const known = [airport.city, ...airport.aliases].map(normalize);
    if (name && !known.includes(normalize(name))) {
      airport.aliases.push(name);
    }
  }
}

/** Shows `italian` as the city, keeping the previous (English) name as an alias. */
function setItalianCity(airport, italian) {
  const previous = airport.city;
  airport.city = italian;
  airport.aliases = airport.aliases.filter((alias) => normalize(alias) !== normalize(italian));
  addAliases(airport, [previous]);
}

for (const airport of airports) {
  const rows = (wikidata.get(airport.iata) ?? []).filter(
    // An ICAO mismatch means another airport that reused the IATA code.
    (row) => !row.icao || !airport.icao || row.icao === airport.icao,
  );
  // Several "places served" are possible: in a fixed order, the one that is the same
  // city as the dataset's becomes the displayed Italian name; the others are aliases.
  rows.sort((a, b) => a.city_qid.localeCompare(b.city_qid, 'en'));
  const match = rows.find(
    (row) => sameCity(row.city_en, airport.city) || sameCity(row.city_it, airport.city),
  );
  if (match) {
    if (normalize(match.city_it) !== normalize(airport.city)) {
      stats.renamed++;
    }
    setItalianCity(airport, match.city_it);
    stats.italianCity++;
  }
  const others = rows.filter((row) => row !== match).map((row) => row.city_it);
  if (!match && others.length) {
    stats.aliasOnly++;
  }
  addAliases(airport, others);
}

// --- Hand-curated list, applied last --------------------------------------------------
const byIata = new Map(airports.map((airport) => [airport.iata, airport]));
for (const row of readCsv(curatedInput, ['iata', 'city_it', 'aliases'])) {
  const airport = byIata.get(row.iata);
  if (!airport) {
    throw new Error(`${curatedInput}: unknown IATA code "${row.iata}"`);
  }
  if (row.city_it) {
    setItalianCity(airport, row.city_it);
  }
  addAliases(airport, row.aliases ? row.aliases.split(ALIAS_SEPARATOR).map((a) => a.trim()) : []);
  stats.curated++;
}

const rowsOut = airports.map((airport) => [
  ...FIELDS.map((name) => airport[name]),
  airport.aliases.join(ALIAS_SEPARATOR),
]);

const json = JSON.stringify({ source: SOURCE, fields: OUTPUT_FIELDS, airports: rowsOut });
mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, json);

const kB = (bytes) => `${(bytes / 1024).toFixed(1)} kB`;
console.log(
  `${airports.length} airports -> ${output}\n` +
    `Wikidata: Italian city name confirmed for ${stats.italianCity} airports ` +
    `(${stats.renamed} differ from the English name), as alias only for ${stats.aliasOnly}; ` +
    `curated rows: ${stats.curated}\n` +
    `size: ${kB(Buffer.byteLength(json))} raw, ${kB(gzipSync(json).length)} gzipped`,
);
