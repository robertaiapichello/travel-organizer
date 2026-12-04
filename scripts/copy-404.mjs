#!/usr/bin/env node
// GitHub Pages has no rewrite rules: a deep link such as /travel-organizer/trips/abc
// does not match a file, so Pages serves 404.html (with status 404). Making 404.html a
// copy of index.html boots the app there too; its absolute <base href> loads the
// bundles and the Angular router then renders the route from the URL.
// Run after the production build (see "build:pages" in package.json).

import { copyFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const browserDir = join(
  fileURLToPath(new URL('..', import.meta.url)),
  'dist',
  'travel-organizer',
  'browser',
);
const index = join(browserDir, 'index.html');

if (!existsSync(index)) {
  console.error(`copy-404: ${index} not found, run the build first.`);
  process.exit(1);
}
copyFileSync(index, join(browserDir, '404.html'));
console.log('copy-404: 404.html written (copy of index.html).');
