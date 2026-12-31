import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planificar } from '../scripts/lib/plan.js';
import { racha, esHito, resultadosEntre, agendaEntre, textoResultados, textoResumen, textoAgenda, rango, lunesDe, ventanaTabla, tabla } from '../public/piezas.js';

// Hora argentina → Date
const ar = (s) => new Date(`${s}-03:00`);
// Los jugados vienen con el marcador firme desde 3 h después del inicio (como lo deja scripts/lib/envivo.js)
const P = (fecha, local, visitante, esLocal, gl, gv) => ({ fecha: `${fecha}:00-03:00`, local, visitante, esLocal, gl, gv, jugado: gl != null, ronda: 'Fecha 1',
  ...(gl != null ? { marcadorDesde: new Date(new Date(`${fecha}:00-03:00`).getTime() + 3 * 3600e3).toISOString() } : {}) });

const datos = {
  secciones: [
    { id: 'basquet', deporte: 'basquet', deporteNombre: 'Básquet', titulo: 'Mayores masculino', competencia: 'Superior', tablaCambio: '2026-12-01T01:30:00.000Z',
      tabla: { nombre: 'Zona Sur', filas: [{ pos: 1, equipo: 'LANUS', pts: 10, pj: 5, pg: 5, pp: 0 }, { pos: 2, equipo: 'QUILMES ATLETICO CLUB', pts: 9, pj: 5, pg: 4, pp: 1, esQuilmes: true }] },
      partidos: [
        P('2026-11-10T21:30', 'QUILMES ATLETICO CLUB', 'A', true, 70, 80),
        P('2026-11-17T21:30', 'QUILMES ATLETICO CLUB', 'B', true, 80, 70),
        P('2026-11-24T21:30', 'C', 'QUILMES ATLETICO CLUB', false, 60, 75),
        P('2026-11-30T21:30', 'LOS ANDES', 'QUILMES ATLETICO CLUB', false, 70, 81),
        P('2026-12-02T21:30', 'LOS ANDES', 'QUILMES ATLETICO CLUB', false, null, null),
        P('2026-12-05T20:00', 'QUILMES ATLETICO CLUB', 'BERNAL', true, null, null),
      ] },
    { id: 'hockey', deporte: 'hockey', deporteNombre: 'Hockey', titulo: 'Damas', competencia: 'Metropolitano',
      partidos: [P('2026-11-29T16:00', 'QUILMES', 'SITAS', true, 1, 1)] },
    { id: 'natacion', deporte: 'natacion', deporteNombre: 'Natación', titulo: 'Master', competencia: 'Metropolitano Master', partidos: [],
      jornadas: [{ numero: 8, nombre: '8ª jornada', fecha: '2026-11-28T12:00:00-03:00', puesto: 5, equipos: 23, puntos: 180, oro: 12, plata: 3, bronce: 5 }] },
  ],
};
const tipos = (plan) => plan.publicaciones.map((p) => p.tipo);
const claves = (plan, tipo) => plan.publicaciones.find((p) => p.tipo === tipo)?.placas.map((x) => x.clave) || [];

test('piezas: racha buena vigente y solo en números redondos', () => {
  const r = racha(datos.secciones[0]);
  assert.deepEqual([r.tipo, r.valor, r.ultimo.rival], ['ganados', 3, 'Los Andes']);
  assert.ok(esHito(r));
  assert.ok(!esHito({ tipo: 'ganados', valor: 4 }));
  assert.ok(esHito({ tipo: 'ganados', valor: 15 }));
  assert.equal(racha(datos.secciones[1]), null, 'un empate solo no es racha');
});

test('piezas: resultados (con natación) y agenda por rango de días', () => {
  const r = resultadosEntre(datos, '2026-11-23', '2026-11-29');
  assert.deepEqual(r.map((x) => [x.tipo, x.secId]), [['partido', 'basquet'], ['jornada', 'natacion'], ['partido', 'hockey']]);
  assert.deepEqual(agendaEntre(datos, '2026-11-30', '2026-12-06').map((x) => x.rival), ['Los Andes', 'Bernal']);
  assert.equal(lunesDe('2026-12-06'), '2026-11-30');
  assert.equal(rango('2026-11-30', '2026-12-06'), '30 nov – 6 dic');
});

test('piezas: textos de las publicaciones', () => {
  const r = resultadosEntre(datos, '2026-11-30', '2026-11-30');
  assert.match(textoResultados(r), /^Así le fue a Quilmes, lunes 30 de noviembre\.\n\nBásquet · Mayores masculino\nLos Andes 70 – 81 Quilmes\. Ganó Quilmes\./);
  const s = textoResumen(resultadosEntre(datos, '2026-11-23', '2026-11-29'), '2026-11-23', '2026-11-29');
  assert.match(s, /^La semana pasada de Quilmes, del 23 al 29 de noviembre: 1 ganado, 1 empate\./);
  assert.match(s, /8ª jornada: puesto 5 de 23/);
  assert.match(textoAgenda(agendaEntre(datos, '2026-11-30', '2026-12-06'), '2026-11-30', '2026-12-06'), /Mié 2 dic, 21:30 h · Básquet Mayores masculino\nLos Andes vs Quilmes/);
});

test('piezas: la tabla siempre muestra a Quilmes', () => {
  const tb = { filas: Array.from({ length: 20 }, (_, i) => ({ pos: i + 1, esQuilmes: i === 17 })) };
  const v = ventanaTabla(tb, 11);
  assert.equal(v.length, 11);
  assert.ok(v.some((f) => f.esQuilmes));
  assert.equal(tabla(datos.secciones[0]).quilmes.pos, 2);
});

test('plan: de 1 a 8 de la mañana no publica nada', () => {
  assert.deepEqual(tipos(planificar(datos, {}, ar('2026-12-01T03:00'))), []);
});

test('plan: martes a la mañana, resultado del lunes a la noche, racha y tabla', () => {
  const plan = planificar(datos, {}, ar('2026-12-01T09:05'));
  assert.deepEqual(tipos(plan), ['resultado', 'racha', 'tabla']);
  assert.deepEqual(claves(plan, 'resultado'), ['jornada|natacion|8', 'resultado|basquet|2026-11-30T21:30:00-03:00']);
  assert.match(claves(plan, 'racha')[0], /^racha\|basquet\|ganados\|3\|/);
  const tb = plan.publicaciones.find((p) => p.tipo === 'tabla').placas[0];
  assert.deepEqual(tb.formatos, ['historia', 'feed']);
  assert.match(plan.publicaciones.find((p) => p.tipo === 'tabla').caption, /^Así están las tablas\.\n\nBásquet · Mayores masculino: Quilmes está 2° de 2 en Zona Sur, con 9 puntos\./);
  // Más de 30 h después ya no se publica
  assert.ok(!claves(planificar(datos, {}, ar('2026-12-02T09:05')), 'resultado').some((c) => c.startsWith('resultado|')));
});

test('plan: lo publicado no se repite; lo que falta, sí', () => {
  const ahora = ar('2026-12-01T09:05');
  const reg = { 'resultado|basquet|2026-11-30T21:30:00-03:00': { feed: '1', historia: '2' } };
  const c = 'resultado|basquet|2026-11-30T21:30:00-03:00';
  assert.ok(!claves(planificar(datos, reg, ahora), 'resultado').includes(c));
  assert.ok(claves(planificar(datos, { [c]: { feed: '1' } }, ahora), 'resultado').includes(c), 'falta la historia');
});

test('plan: hoy juega, a partir de las 9 y antes del partido; respeta el registro viejo por día', () => {
  const plan = planificar(datos, {}, ar('2026-12-02T09:05'));
  assert.deepEqual(claves(plan, 'hoy'), ['hoy|2026-12-02|basquet|2026-12-02T21:30:00-03:00']);
  assert.deepEqual(plan.publicaciones.find((p) => p.tipo === 'hoy').placas[0].params, { tipo: 'hoy', fecha: '2026-12-02', sec: 'basquet', t: '2026-12-02T21:30:00-03:00' });
  assert.ok(!tipos(planificar(datos, {}, ar('2026-12-02T22:00'))).includes('hoy'), 'ya empezó');
  assert.ok(!tipos(planificar(datos, { '2026-12-02': { feed: 'x', historias: ['y'] } }, ar('2026-12-02T09:05'))).includes('hoy'));
  // Botón manual con fecha: solo ese "Hoy juega", a cualquier hora
  assert.deepEqual(tipos(planificar(datos, {}, ar('2026-12-02T03:00'), { hoy: '2026-12-05' })), ['hoy']);
});

test('plan: los lunes, agenda desde las 9 y resumen desde el mediodía, en páginas por formato', () => {
  const temprano = planificar(datos, {}, ar('2026-11-30T09:05'));
  assert.ok(tipos(temprano).includes('agenda'));
  assert.ok(!tipos(temprano).includes('resumen'));
  assert.deepEqual(claves(temprano, 'agenda'), ['agenda|2026-11-30|historia|1', 'agenda|2026-11-30|feed|1']);
  const tarde = planificar(datos, {}, ar('2026-11-30T13:05'));
  assert.deepEqual(claves(tarde, 'resumen'), ['resumen|2026-11-23|historia|1', 'resumen|2026-11-23|feed|1']);
  assert.ok(!tipos(planificar(datos, {}, ar('2026-12-01T13:05'))).includes('agenda'), 'solo los lunes');
});

test('plan: natación publica la jornada aunque FENABA la suba días después', () => {
  assert.deepEqual(claves(planificar(datos, {}, ar('2026-12-03T10:00')), 'resultado'), ['jornada|natacion|8']);
  assert.deepEqual(claves(planificar(datos, {}, ar('2026-12-09T10:00')), 'resultado'), []);
});

test('plan: si un partido ya anunciado se reprograma, avisa una vez (historia y posteo) con la fecha nueva', () => {
  // "Hoy juega" del 30/11 anunció Los Andes vs Quilmes a las 21:30; FEBAMBA lo pasó al 2/12.
  const anunciado = { 'hoy|2026-11-30|basquet|2026-11-30T21:30:00-03:00': { feed: '1', historia: '2', partido: { sec: 'basquet', fecha: '2026-11-30T21:30:00-03:00', rival: 'Los Andes' } } };
  const movido = structuredClone(datos);
  movido.secciones[0].partidos = movido.secciones[0].partidos.filter((p) => !p.fecha.startsWith('2026-11-30'));
  const plan = planificar(movido, anunciado, ar('2026-11-30T13:05'));
  assert.deepEqual(claves(plan, 'postergado'), ['postergado|basquet|2026-11-30T21:30:00-03:00|2026-12-02T21:30:00-03:00']);
  const pub = plan.publicaciones.find((p) => p.tipo === 'postergado');
  assert.deepEqual(pub.placas[0].formatos, ['historia', 'feed']);
  assert.match(pub.caption, /^Partido reprogramado\.\n\nBásquet · Mayores masculino\nLos Andes vs Quilmes se pasó al miércoles 2 de diciembre, a las 21:30 h\./);
  // Ya avisado: no se repite
  const yaAvisado = { ...anunciado, 'postergado|basquet|2026-11-30T21:30:00-03:00|2026-12-02T21:30:00-03:00': { historia: '3', feed: '4' } };
  assert.deepEqual(claves(planificar(movido, yaAvisado, ar('2026-11-30T17:05')), 'postergado'), []);
  // Si sigue en su fecha, nada
  assert.deepEqual(claves(planificar(datos, anunciado, ar('2026-11-30T13:05')), 'postergado'), []);
  // Si desaparece sin fecha nueva, tampoco (puede ser un error de la fuente)
  const sinFecha = structuredClone(movido);
  sinFecha.secciones[0].partidos = sinFecha.secciones[0].partidos.filter((p) => !/LOS ANDES/.test(p.local));
  assert.deepEqual(claves(planificar(sinFecha, anunciado, ar('2026-11-30T13:05')), 'postergado'), []);
});

test('plan: el "Hoy juega" guarda qué partido anunció', () => {
  const pl = planificar(datos, {}, ar('2026-12-02T09:05')).publicaciones.find((p) => p.tipo === 'hoy').placas[0];
  assert.deepEqual(pl.meta, { sec: 'basquet', fecha: '2026-12-02T21:30:00-03:00', rival: 'Los Andes' });
});

test('plan: la tabla solo sale si la liga la actualizó después del partido', () => {
  const vieja = structuredClone(datos);
  vieja.secciones[0].tablaCambio = '2026-11-20T12:00:00.000Z'; // tabla de antes del partido del 30/11 (o de una fase terminada)
  assert.ok(!tipos(planificar(vieja, {}, ar('2026-12-01T09:05'))).includes('tabla'));
  delete vieja.secciones[0].tablaCambio;
  assert.ok(!tipos(planificar(vieja, {}, ar('2026-12-01T09:05'))).includes('tabla'));
});

test('plan: la tabla espera al resultado (marcador firme) y sale después de él', () => {
  const recien = structuredClone(datos);
  const p = recien.secciones[0].partidos.find((x) => x.fecha.startsWith('2026-11-30'));
  p.marcadorDesde = '2026-12-01T12:00:00.000Z'; // el 70-81 apareció recién a las 09:00
  recien.secciones[0].tablaCambio = '2026-12-01T12:00:00.000Z';
  const deBasquet = (plan) => plan.publicaciones.flatMap((p) => p.placas.map((pl) => pl.clave)).filter((c) => /^(resultado|tabla)\|basquet/.test(c)).map((c) => c.split('|')[0]);
  assert.deepEqual(deBasquet(planificar(recien, {}, ar('2026-12-01T09:05'))), []);
  assert.deepEqual(deBasquet(planificar(recien, {}, ar('2026-12-01T09:20'))), ['resultado', 'tabla']);
});

const CONFIG = {
  reels: ['temporada', 'hoy', 'resultado'],
  temporada: { anio: '2026', desde: '2026-12-05', dias: [3, 6], orden: ['hockey', 'basquet', 'natacion'] },
};

test('plan: serie temporada, una entrega por día elegido, solo equipos que terminaron', () => {
  // Sábado 5/12 al mediodía: hockey terminó (básquet todavía tiene partidos)
  const sab = planificar(datos, {}, ar('2026-12-05T12:05'), { config: CONFIG });
  assert.deepEqual(claves(sab, 'temporada'), ['temporada|2026|hockey']);
  assert.ok(sab.publicaciones.find((p) => p.tipo === 'temporada').caption.startsWith('Temporada 2026 · Hockey Damas'));
  // Antes del mediodía o un día que no es de la serie: nada
  assert.deepEqual(claves(planificar(datos, {}, ar('2026-12-05T09:05'), { config: CONFIG }), 'temporada'), []);
  assert.deepEqual(claves(planificar(datos, {}, ar('2026-12-07T13:05'), { config: CONFIG }), 'temporada'), []);
  // Ya salió hoy: no sale otra el mismo día; el miércoles siguiente, la próxima que terminó (básquet no: sigue jugando)
  const reg = { 'temporada|2026|hockey': { feed: '1', historia: '2', cuando: ar('2026-12-05T12:10').toISOString() } };
  assert.deepEqual(claves(planificar(datos, reg, ar('2026-12-05T17:05'), { config: CONFIG }), 'temporada'), []);
  assert.deepEqual(claves(planificar(datos, reg, ar('2026-12-09T13:05'), { config: CONFIG }), 'temporada'), ['temporada|2026|natacion']);
});

test('plan: Reel solo en los tipos elegidos y cuando el posteo es de una sola placa', () => {
  const plan = planificar(datos, {}, ar('2026-12-05T12:05'), { config: CONFIG });
  assert.equal(plan.publicaciones.find((p) => p.tipo === 'temporada').placas[0].reel, true);
  const hoy = planificar(datos, {}, ar('2026-12-02T09:05'), { config: CONFIG }).publicaciones.find((p) => p.tipo === 'hoy');
  assert.equal(hoy.placas[0].reel, true);
  const sinReels = planificar(datos, {}, ar('2026-12-02T09:05'), { config: { reels: [] } }).publicaciones.find((p) => p.tipo === 'hoy');
  assert.ok(!sinReels.placas[0].reel);
});

test('plan: fixture de la temporada, una sola vez y recién a la hora programada', () => {
  const config = { fixture: { anio: 2027, sec: 'futbol', desde: '2026-12-27T13:00:00-03:00', hasta: '2026-12-28T00:59:00-03:00', texto: 'Fixture' } };
  const en = (s, reg = {}) => claves(planificar(datos, reg, ar(s), { config }), 'fixture');
  assert.deepEqual(en('2026-12-26T13:05'), []);
  assert.deepEqual(en('2026-12-27T12:59'), []);
  const todas = en('2026-12-27T13:01');
  assert.deepEqual(todas, ['fixture|2027|futbol|historia|1', 'fixture|2027|futbol|feed|1', 'fixture|2027|futbol|feed|2', 'fixture|2027|futbol|feed|3']);
  assert.deepEqual(en('2026-12-27T17:05', Object.fromEntries(todas.map((k) => [k, { feed: '1', historia: '1' }]))), []);
  assert.deepEqual(en('2026-12-28T09:05'), []);
});

test('plan: saludo de fin de año, una sola vez y recién a la hora programada', () => {
  const config = { saludo: { anio: 2027, frase: 'x', desde: '2026-12-31T16:55:00-03:00', hasta: '2026-12-31T23:59:00-03:00', texto: 'Feliz' } };
  const en = (s, reg = {}) => claves(planificar(datos, reg, ar(s), { config }), 'saludo');
  assert.deepEqual(en('2026-12-31T16:00'), []);
  assert.deepEqual(en('2026-12-31T17:02'), ['saludo|2027']);
  assert.deepEqual(en('2026-12-31T17:02', { 'saludo|2027': { feed: '1', historia: '2' } }), []);
  assert.deepEqual(en('2027-01-01T09:00'), []);
});
