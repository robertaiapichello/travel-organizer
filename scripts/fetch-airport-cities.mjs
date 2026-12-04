// Refreshes scripts/data/wikidata-airport-cities.csv from Wikidata (CC0, see
// THIRD_PARTY_NOTICES.md). Needs network access; run it only to update the snapshot:
//
//   npm run fetch:airport-cities
//
// For every airport item with an IATA code (P238) it records the "place served" (P931)
// cities with their English and Italian labels. build-airports.mjs reads the committed
// snapshot, so the asset build itself stays offline and deterministic.
//
// Uses Node built-ins only (global fetch, Node >= 18).
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const output = resolve(root, process.argv[2] ?? 'scripts/data/wikidata-airport-cities.csv');

// Wikimedia asks automated clients for a descriptive User-Agent.
const HEADERS = {
  'User-Agent': 'travel-organizer-build-script/1.0 (open-source airport data build)',
};
const LABEL_BATCH = 50; // wbgetentities limit
const PAUSE_MS = 1000; // be polite: one label request per second

// Labels are fetched separately: joining them in SPARQL exceeds the 60 s query limit.
const QUERY = `
SELECT ?iata ?icao ?city WHERE {
  ?airport wdt:P238 ?iata ; wdt:P931 ?city .
  OPTIONAL { ?airport wdt:P239 ?icao }
}`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url) {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(url, { headers: { ...HEADERS, Accept: 'application/json' } });
    if (response.ok) {
      return response.json();
    }
    const retryable = response.status === 429 || response.status >= 500;
    if (!retryable || attempt === 6) {
      throw new Error(`${response.status} ${response.statusText} for ${url}`);
    }
    // Honour Retry-After (seconds) when the server sends it, else back off.
    const retryAfter = Number(response.headers.get('retry-after'));
    await sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 5000 * attempt);
  }
}

const qid = (uri) => uri.slice(uri.lastIndexOf('/') + 1);

const sparql = await getJson(
  `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(QUERY)}`,
);
const links = sparql.results.bindings.map((b) => ({
  iata: b.iata.value.trim().toUpperCase(),
  icao: b.icao?.value.trim().toUpperCase() ?? '',
  city: qid(b.city.value),
}));
const cityIds = [...new Set(links.map((l) => l.city))].filter((id) => /^Q\d+$/.test(id)).sort();
console.log(`${links.length} airport -> city links, ${cityIds.length} cities`);

const labels = new Map();
for (let i = 0; i < cityIds.length; i += LABEL_BATCH) {
  const ids = cityIds.slice(i, i + LABEL_BATCH).join('|');
  const data = await getJson(
    `https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=labels&languages=it|en&ids=${ids}`,
  );
  for (const [id, entity] of Object.entries(data.entities ?? {})) {
    labels.set(id, { en: entity.labels?.en?.value ?? '', it: entity.labels?.it?.value ?? '' });
  }
  await sleep(PAUSE_MS);
}

const csvField = (value) => (/[",\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value);
const rows = links
  .filter((l) => labels.has(l.city))
  .map((l) => [l.iata, l.icao, l.city, labels.get(l.city).en, labels.get(l.city).it]);
// Deterministic order and no duplicates, whatever order the endpoint returns.
const unique = [...new Map(rows.map((r) => [r.join('\u0000'), r])).values()].sort((a, b) =>
  a.join('\u0000').localeCompare(b.join('\u0000'), 'en'),
);
const csv = [['iata', 'icao', 'city_qid', 'city_en', 'city_it'], ...unique]
  .map((r) => r.map(csvField).join(','))
  .join('\n');
writeFileSync(output, `${csv}\n`);
console.log(`${unique.length} rows -> ${output}`);
