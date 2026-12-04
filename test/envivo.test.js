import { test } from 'node:test';
import assert from 'node:assert/strict';
import { marcarEnJuego, firme } from '../scripts/lib/envivo.js';
import { planificar } from '../scripts/lib/plan.js';

// Lo que pasó el miércoles 2/12: FEBAMBA mostraba el marcador en vivo como si fuera final.
const partido = (gl, gv) => ({ fecha: '2026-12-02T21:30:00-03:00', local: 'LOS ANDES', visitante: 'QUILMES ATLETICO CLUB', esLocal: false, gl, gv, jugado: true, estado: 'Finalizado', lugar: 'Los Andes' });
const seccion = (gl, gv) => ({ id: 'basquet', deporte: 'basquet', deporteNombre: 'Básquet', titulo: 'Mayores masculino', competencia: 'Superior', partidos: [partido(gl, gv)] });
const ar = (s) => new Date(`${s}-03:00`);

/** Corre una "actualización" con lo que muestra la fuente a esa hora; devuelve los datos como quedan guardados. */
function actualizar(anterior, gl, gv, hora) {
  const secciones = [seccion(gl, gv)];
  marcarEnJuego(secciones, anterior?.secciones || [], ar(hora));
  return { secciones };
}

test('en vivo: durante el partido el marcador no cuenta como resultado', () => {
  const d = actualizar(null, 25, 20, '2026-12-02T22:02');
  const p = d.secciones[0].partidos[0];
  assert.deepEqual([p.gl, p.gv, p.jugado, p.estado, p.parcial], [null, null, false, 'En juego', [25, 20]]);
});

test('en vivo: la noche del 2/12 el bot solo publica el resultado final y una vez que quedó firme', () => {
  const noche = [['22:02', 20, 25], ['22:16', 26, 40], ['22:31', 37, 59], ['22:47', 54, 69], ['00:02', 66, 76], ['00:17', 66, 76]];
  let datos = null;
  const publicados = [];
  for (const [h, gl, gv] of noche) {
    const iso = `${h < '12' ? '2026-12-03' : '2026-12-02'}T${h}`;
    datos = actualizar(datos, gl, gv, iso);
    const res = planificar(datos, {}, ar(iso)).publicaciones.find((p) => p.tipo === 'resultado');
    if (res) publicados.push([h, res.caption.match(/Los Andes \d+ – \d+ Quilmes/)[0]]);
  }
  // Ni un parcial; a las 00:02 el 66-76 recién aparece (todavía no firme); a las 00:17 sale.
  assert.deepEqual(publicados, [['00:17', 'Los Andes 66 – 76 Quilmes']]);
});

test('en vivo: firme = el mismo marcador en dos actualizaciones', () => {
  assert.ok(!firme(null));
  assert.ok(!firme('2026-12-03T03:02:00Z', new Date('2026-12-03T03:05:00Z')));
  assert.ok(firme('2026-12-03T03:02:00Z', new Date('2026-12-03T03:17:00Z')));
});
