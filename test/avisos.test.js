import { test } from 'node:test';
import assert from 'node:assert/strict';
import { avisosPendientes, quiere, podarLog } from '../scripts/lib/avisos.js';
import { marcarEnJuego } from '../scripts/lib/envivo.js';

const ar = (s) => new Date(`${s}-03:00`);
const datos = () => ({
  secciones: [
    { id: 'basquet', deporte: 'basquet', deporteNombre: 'Básquet', titulo: 'Mayores masculino', competencia: 'Superior',
      partidos: [{ fecha: '2026-12-07T20:30:00-03:00', local: 'LANUS', visitante: 'QUILMES ATLETICO CLUB', esLocal: false, gl: null, gv: null, jugado: false, lugar: 'Microestadio Lanús' }] },
    { id: 'hockey', deporte: 'hockey', deporteNombre: 'Hockey', titulo: 'Damas', competencia: 'Metropolitano', partidos: [] },
  ],
});

test('avisos: a las 9 avisa "Hoy juega" con el partido, una sola vez', () => {
  const d = datos();
  const a = avisosPendientes(d, {}, ar('2026-12-07T09:05'));
  assert.equal(a.length, 1);
  assert.equal(a[0].tipo, 'hoy');
  assert.equal(a[0].deporte, 'basquet');
  assert.equal(a[0].title, 'Hoy juega Quilmes · Básquet');
  assert.match(a[0].body, /^Lanus vs Quilmes, 20:30 h · Mayores masculino · Microestadio Lanús$/);
  assert.deepEqual(a[0].partido, { sec: 'basquet', fecha: '2026-12-07T20:30:00-03:00', rival: 'Lanus' });
  // Ya avisado: no se repite
  const log = { [a[0].clave]: { cuando: '2026-12-07T12:05:00Z' } };
  assert.equal(avisosPendientes(d, log, ar('2026-12-07T13:05')).length, 0);
  // Antes de las 9, nada
  assert.equal(avisosPendientes(d, {}, ar('2026-12-07T07:00')).length, 0);
});

test('avisos: el resultado sale recién con el marcador final y firme (nunca un parcial)', () => {
  const noche = [['22:00', 95, 54], ['22:15', 95, 54], ['22:47', 95, 54], ['23:02', 95, 54]];
  let anterior = null;
  const log = {};
  const enviados = [];
  for (const [h, gl, gv] of noche) {
    const d = datos();
    Object.assign(d.secciones[0].partidos[0], { gl, gv, jugado: true });
    marcarEnJuego(d.secciones, anterior?.secciones || [], ar(`2026-12-07T${h}`));
    anterior = d;
    for (const a of avisosPendientes(d, log, ar(`2026-12-07T${h}`))) { log[a.clave] = { cuando: 'x' }; if (a.tipo === 'resultado') enviados.push([h, a.title, a.body]); }
  }
  assert.deepEqual(enviados, [['22:47', 'Perdió Quilmes · Básquet Mayores masculino', 'Final: Lanus 95 – 54 Quilmes']]);
});

test('avisos: cada celular recibe solo los deportes y tipos que eligió', () => {
  const a = { tipo: 'resultado', deporte: 'hockey' };
  assert.ok(quiere(undefined, a), 'sin preferencias, todo');
  assert.ok(quiere({ deportes: ['hockey'], tipos: { hoy: true, resultado: true } }, a));
  assert.ok(!quiere({ deportes: ['futbol'], tipos: { hoy: true, resultado: true } }, a));
  assert.ok(!quiere({ deportes: ['hockey'], tipos: { hoy: true, resultado: false } }, a));
});

test('avisos: el registro se poda a 40 días', () => {
  const log = { viejo: { cuando: '2026-10-01T00:00:00Z' }, nuevo: { cuando: '2026-12-20T00:00:00Z' } };
  assert.deepEqual(Object.keys(podarLog(log, new Date('2026-12-21T00:00:00Z'))), ['nuevo']);
});

test('avisos: el saludo de fin de año sale una sola vez, a la hora programada y a todos los celulares', () => {
  const en = (s, log = {}) => avisosPendientes({ secciones: [] }, log, new Date(`${s}:00-03:00`));
  assert.equal(en('2026-12-31T16:46').length, 0);
  const [a] = en('2026-12-31T17:02');
  assert.equal(a.clave, 'saludo|2027');
  assert.ok(quiere({ deportes: ['tenis'], tipos: { hoy: false, resultado: false } }, a));
  assert.equal(en('2026-12-31T17:16', { 'saludo|2027': { cuando: '2026-12-31T20:02:00Z' } }).length, 0);
  assert.equal(en('2027-01-01T09:00').length, 0);
});
