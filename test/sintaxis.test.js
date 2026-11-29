import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';

// Que ningún script quede con un error de sintaxis (los que corren solos en GitHub no se importan en otros tests).
const archivos = [
  ...readdirSync('scripts').filter((f) => f.endsWith('.js')).map((f) => `scripts/${f}`),
  ...readdirSync('scripts/lib').filter((f) => f.endsWith('.js')).map((f) => `scripts/lib/${f}`),
  ...readdirSync('scripts/sources').filter((f) => f.endsWith('.js')).map((f) => `scripts/sources/${f}`),
  ...readdirSync('public').filter((f) => f.endsWith('.js')).map((f) => `public/${f}`),
];

for (const f of archivos) {
  test(`sintaxis: ${f}`, () => {
    assert.doesNotThrow(() => execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }));
  });
}
