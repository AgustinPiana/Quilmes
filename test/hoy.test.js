import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nombre, partidosDelDia, textoPublicacion } from '../public/hoy-datos.js';

const datos = {
  secciones: [
    { id: 'basquet', deporte: 'basquet', deporteNombre: 'Básquet', titulo: 'Mayores masculino', competencia: 'Torneo Superior FEBAMBA',
      partidos: [
        { fecha: '2026-11-30T21:30:00-03:00', local: 'LOS ANDES', visitante: 'QUILMES ATLETICO CLUB', esLocal: false, jugado: false, lugar: 'LOS ANDES - SANTIAGO AGOSTI', ronda: 'Fecha 13' },
        { fecha: '2026-11-23T21:30:00-03:00', local: 'QUILMES ATLETICO CLUB', visitante: 'BERNAL', esLocal: true, jugado: true, gl: 71, gv: 65 },
      ] },
    { id: 'hockey-caballeros-b', deporte: 'hockey', deporteNombre: 'Hockey', titulo: 'Caballeros B', competencia: 'Metropolitano B · Copa de Plata',
      partidos: [
        { fecha: '2026-11-30T16:00:00-03:00', local: 'QUILMES B', visitante: 'S.I.T.A.S.', esLocal: true, jugado: false, ronda: 'Fecha 22' },
        // 00:30 del 1/12 en Argentina (03:30 UTC): no es del 30
        { fecha: '2026-12-01T00:30:00-03:00', local: 'QUILMES B', visitante: 'OTRO', esLocal: true, jugado: false },
      ] },
  ],
};

test('hoy: nombres como en la página', () => {
  assert.equal(nombre('QUILMES ATLETICO CLUB'), 'Quilmes');
  assert.equal(nombre('QUILMES B'), 'Quilmes B');
  assert.equal(nombre('LOS ANDES - SANTIAGO AGOSTI'), 'Los Andes - Santiago Agosti');
});

test('hoy: un partido por placa, solo los del día (hora argentina) y sin jugar, ordenados', () => {
  const p = partidosDelDia(datos, '2026-11-30');
  assert.equal(p.length, 2);
  assert.deepEqual(p.map((x) => [x.hora, x.deporte, x.propio, x.rival, x.esLocal]), [
    ['16:00', 'hockey', 'Quilmes B', 'S.I.T.A.S.', true],
    ['21:30', 'basquet', 'Quilmes', 'Los Andes', false],
  ]);
  assert.equal(p[1].torneo, 'Torneo Superior FEBAMBA · Fecha 13');
  assert.equal(p[1].diaCorto, 'lun 30 nov');
  assert.equal(partidosDelDia(datos, '2026-11-23').length, 0, 'los jugados no van');
});

test('hoy: texto del posteo', () => {
  const t = textoPublicacion(partidosDelDia(datos, '2026-11-30'));
  assert.match(t, /^Hoy juega Quilmes, lunes 30 de noviembre\./);
  assert.match(t, /Hockey · Caballeros B\nQuilmes B vs S\.I\.T\.A\.S\., 16:00 h/);
  assert.match(t, /Los Andes vs Quilmes, 21:30 h en Los Andes - Santiago Agosti/);
  assert.equal(textoPublicacion([]), '');
});
