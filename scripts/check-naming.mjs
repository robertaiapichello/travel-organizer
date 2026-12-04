#!/usr/bin/env node
// Checks that every file under src/app follows the project naming convention (see
// CLAUDE.md). Dependency-free: plain Node. Exits with 1 and lists the offending files.
//
//   components   x.component.ts / .html / .scss / .spec.ts   class XComponent
//   services     x.service.ts                                 class XService
//   stores       x.store.ts                                   class XStore
//   repositories x.repository.ts                              class XRepository
//   models       x.model.ts        utilities  x.util.ts       constants  x.constants.ts
//   routes       x.routes.ts       config     x.config.ts     tokens     x.token.ts
//   directives   x.directive.ts    pipes      x.pipe.ts       guards     x.guard.ts
//   validators   x.validators.ts
//   test helpers x.fixture.ts, x.harness.ts (in-memory fakes: in-memory-x.repository.ts)
//   specs        x.<kind>.spec.ts
//   Sass partials _x.scss
//
// "x" is kebab-case: lower-case letters and digits separated by single hyphens.

import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(fileURLToPath(new URL('..', import.meta.url)), 'src', 'app');

const NAME = '[a-z0-9]+(?:-[a-z0-9]+)*';
const KINDS = [
  'component',
  'service',
  'store',
  'model',
  'repository',
  'util',
  'constants',
  'routes',
  'config',
  'token',
  'directive',
  'pipe',
  'guard',
  'validators',
];
const TEST_HELPER_KINDS = ['fixture', 'harness'];

const PATTERNS = [
  new RegExp(`^${NAME}\\.(${[...KINDS, ...TEST_HELPER_KINDS].join('|')})\\.ts$`),
  new RegExp(`^${NAME}\\.(${KINDS.join('|')})\\.spec\\.ts$`),
  new RegExp(`^${NAME}\\.component\\.(html|scss)$`),
  new RegExp(`^_${NAME}\\.scss$`),
];

/** Required suffix of every exported class, by file kind. */
const CLASS_SUFFIX = {
  component: 'Component',
  service: 'Service',
  store: 'Store',
  repository: 'Repository',
  directive: 'Directive',
  pipe: 'Pipe',
  guard: 'Guard',
};

function* walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      yield* walk(path);
    } else {
      yield path;
    }
  }
}

const problems = [];
const files = [...walk(ROOT)];
const fileSet = new Set(files);

for (const path of files) {
  const name = path.slice(path.lastIndexOf(sep) + 1);
  const shown = relative(join(ROOT, '..', '..'), path)
    .split(sep)
    .join('/');

  if (!PATTERNS.some((pattern) => pattern.test(name))) {
    problems.push(`${shown}: file name does not follow the convention`);
    continue;
  }

  // A component's template and styles sit next to its class file.
  const componentAsset = /^(.*)\.component\.(html|scss)$/.exec(name);
  if (componentAsset && !fileSet.has(join(path, '..', `${componentAsset[1]}.component.ts`))) {
    problems.push(`${shown}: no matching ${componentAsset[1]}.component.ts`);
  }

  const kind = /\.([a-z]+)\.ts$/.exec(name)?.[1];
  const suffix = CLASS_SUFFIX[kind];
  if (suffix && !name.endsWith('.spec.ts')) {
    const source = readFileSync(path, 'utf8');
    for (const [, className] of source.matchAll(/export\s+(?:abstract\s+)?class\s+(\w+)/g)) {
      if (!className.endsWith(suffix)) {
        problems.push(`${shown}: class ${className} should end with "${suffix}"`);
      }
    }
  }
}

if (problems.length) {
  console.error(`Naming convention: ${problems.length} problem(s)\n`);
  for (const problem of problems) {
    console.error(`  ${problem}`);
  }
  console.error('\nSee "Naming convention" in CLAUDE.md.');
  process.exit(1);
}
console.log(`Naming convention: ${files.length} files under src/app OK.`);
