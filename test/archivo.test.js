import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { anioDe, archivar, guardarArchivo } from '../scripts/lib/archivo.js';

const p = (fecha, jugado = true) => ({ fecha: `${fecha}T17:00:00-03:00`, jugado, local: 'Quilmes', visitante: 'Otro', gl: 1, gv: 0, marcadorDesde: 'x' });
const sec = (id, partidos, pj = partidos.length) => ({ id, deporte: 'futbol', partidos, tabla: { filas: [{ equipo: 'Quilmes', pts: pj * 3, pj }] }, actualizado: 'hoy', desactualizado: false });

test('el año es el que tiene más partidos', () => {
  assert.equal(anioDe(sec('a', [p('2026-11-01'), p('2026-12-01'), p('2027-01-10')])), '2026');
  assert.equal(anioDe({ partidos: [], jornadas: [{ fecha: '2026-03-07' }] }), '2026');
  assert.equal(anioDe({ partidos: [] }), null);
});

test('al arrancar la temporada nueva, la anterior queda intacta', () => {
  const uno = archivar({}, [sec('futbol', [p('2026-02-01'), p('2026-03-01')])]);
  const dos = archivar(uno, [sec('futbol', [p('2027-02-01')])]);
  assert.deepEqual(dos[2026], uno[2026]);
  assert.equal(dos[2027].secciones[0].partidos.length, 1);
});

test('no se pisa con menos datos, ni con la tabla en cero, ni se pierde un equipo que la fuente dejó de listar', () => {
  const uno = archivar({}, [sec('futbol', [p('2026-02-01'), p('2026-03-01')]), sec('tenis', [p('2026-05-01')])]);
  assert.equal(archivar(uno, [sec('futbol', [p('2026-02-01')])])[2026].secciones[0].partidos.length, 2);
  const cero = archivar(uno, [sec('futbol', [p('2026-02-01'), p('2026-03-01')], 0)]);
  assert.equal(cero[2026].secciones[0].tabla.filas[0].pj, 2);
  assert.deepEqual(cero[2026].secciones.map((s) => s.id), ['futbol', 'tenis']);
});

test('un fixture nuevo sin partidos jugados todavía no abre un año', () => {
  assert.deepEqual(archivar({}, [sec('futbol', [p('2027-02-01', false)], 0)]), {});
});

test('escribe un archivo por año y el índice, y repetirlo no cambia nada', async () => {
  const dir = pathToFileURL((await mkdtemp(`${tmpdir()}/archivo-`)) + '/');
  await guardarArchivo([sec('futbol', [p('2026-02-01')])], dir);
  const a = await readFile(new URL('2026.json', dir), 'utf8');
  await guardarArchivo([{ ...sec('futbol', [p('2026-02-01')]), actualizado: 'mañana' }], dir);
  assert.equal(await readFile(new URL('2026.json', dir), 'utf8'), a);
  await guardarArchivo([sec('futbol', [p('2027-02-01')])], dir);
  assert.deepEqual(JSON.parse(await readFile(new URL('indice.json', dir), 'utf8')), { anios: [2027, 2026] });
  assert.equal(await readFile(new URL('2026.json', dir), 'utf8'), a);
});
