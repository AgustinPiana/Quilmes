import { test } from 'node:test';
import assert from 'node:assert/strict';
import { datosEmbebidos, parseZona } from '../scripts/sources/futsal.js';

// Así vienen los datos en la página (Next.js: self.__next_f.push([1,"…"]) con JSON escapado adentro)
const payload = JSON.stringify(
  '20:["$","div",null,{"children":["$","$L2a",null,{"data":['
  + '{"equipo":"El Porvenir","pts":9,"pj":3,"pg":3,"pe":0,"pp":0,"gf":12,"gc":3,"dg":9},'
  + '{"equipo":"Quilmes","pts":4,"pj":3,"pg":1,"pe":1,"pp":1,"gf":7,"gc":7,"dg":0},'
  + '{"equipo":"Moran","pts":0,"pj":3,"pg":0,"pe":0,"pp":3,"gf":2,"gc":11,"dg":-9}]}]}]'
  + '2b:["$","$L33",null,{"title":"Primera D Zona A","matchs":['
  + '{"fecha":1,"matches":[{"homeTeam":"Quilmes","awayTeam":"Moran","homeScore":4,"awayScore":1,"status":"vs","date":"","venue":""}]},'
  + '{"fecha":2,"matches":[{"homeTeam":"El Porvenir","awayTeam":"Quilmes","homeScore":3,"awayScore":3,"status":"vs","date":"","venue":""},{"homeTeam":"Moran","awayTeam":"Libre","homeScore":"","awayScore":"","status":"-"}]},'
  + '{"fecha":3,"matches":[{"homeTeam":"Quilmes","awayTeam":"Libre","homeScore":"","awayScore":"","status":"-"}]},'
  + '{"fecha":4,"matches":[{"homeTeam":"Quilmes","awayTeam":"El Porvenir","homeScore":"","awayScore":"","status":"vs","date":"","venue":""}]}'
  + ']}]',
);
const html = `<script>self.__next_f.push([1,${payload}])</script>`;

test('futsal: tabla y partidos de Quilmes desde los datos embebidos de la página', () => {
  const r = parseZona(datosEmbebidos(html), '^quilmes');
  assert.deepEqual(r.tabla.map((f) => [f.pos, f.equipo, f.pts, f.esQuilmes]), [[1, 'El Porvenir', 9, false], [2, 'Quilmes', 4, true], [3, 'Moran', 0, false]]);
  // Fecha libre afuera; jugados con goles; el que viene sin goles, por jugar y sin día
  assert.deepEqual(r.partidos.map((p) => [p.ronda, p.local, p.visitante, p.esLocal, p.gl, p.gv, p.jugado]), [
    ['Fecha 1', 'Quilmes', 'Moran', true, 4, 1, true],
    ['Fecha 2', 'El Porvenir', 'Quilmes', false, 3, 3, true],
    ['Fecha 4', 'Quilmes', 'El Porvenir', true, null, null, false],
  ]);
  assert.equal(r.partidos[2].fecha, null);
});

test('futsal: si Quilmes no está en la zona, no hay sección', () => {
  assert.equal(parseZona(datosEmbebidos(html), '^atlanta'), null);
});
