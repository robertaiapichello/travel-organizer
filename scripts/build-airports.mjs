// Builds public/data/airports.json from the airportsdata CSV (MIT, see THIRD_PARTY_NOTICES.md).
//
//   npm run build:airports [-- <input.csv> <output.json>]
//
// Keeps only airports with an IATA code and emits, for each one, the fields
// iata, name, city, country (ISO 3166-1 alpha-2) and tz (IANA zone). To stay small
// the airports are positional tuples; `fields` gives their order:
//
//   { "source": "...", "fields": ["iata", "name", "city", "country", "tz"],
//     "airports": [["BRI", "Bari / Palese International Airport", "Bari", "IT", "Europe/Rome"], ...] }
//
// Uses Node built-ins only.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const input = resolve(root, process.argv[2] ?? 'scripts/data/airports.csv');
const output = resolve(root, process.argv[3] ?? 'public/data/airports.json');

const SOURCE = 'airportsdata (https://github.com/mborsetti/airportsdata), MIT License';
const FIELDS = ['iata', 'name', 'city', 'country', 'tz'];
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

const [header, ...rows] = parseCsv(readFileSync(input, 'utf8'));
const column = Object.fromEntries(FIELDS.map((name) => [name, header.indexOf(name)]));
for (const [name, index] of Object.entries(column)) {
  if (index < 0) {
    throw new Error(`Column "${name}" not found in ${input}: ${header.join(', ')}`);
  }
}

const seen = new Set();
const airports = [];
for (const row of rows) {
  const iata = row[column.iata]?.trim();
  if (!iata) {
    continue;
  }
  if (!IATA.test(iata)) {
    throw new Error(`Unexpected IATA code "${iata}"`);
  }
  if (seen.has(iata)) {
    throw new Error(`Duplicate IATA code "${iata}"`);
  }
  const tz = row[column.tz]?.trim();
  if (!tz) {
    throw new Error(`Airport ${iata} has no time zone`);
  }
  seen.add(iata);
  airports.push(FIELDS.map((name) => row[column[name]].trim()));
}
airports.sort((a, b) => a[0].localeCompare(b[0]));

const json = JSON.stringify({ source: SOURCE, fields: FIELDS, airports });
mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, json);

const kB = (bytes) => `${(bytes / 1024).toFixed(1)} kB`;
console.log(
  `${airports.length} airports -> ${output}\n` +
    `size: ${kB(Buffer.byteLength(json))} raw, ${kB(gzipSync(json).length)} gzipped`,
);
