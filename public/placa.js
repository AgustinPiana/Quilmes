// Placas del bot de Instagram (@agenda.cervecera). Las captura scripts/hoy.js; también sirven de vista previa.
//
//   placa.html?fecha=2026-11-29                                   vista previa del "Hoy juega" de ese día
//   placa.html?muestra                                           vista previa de todos los tipos y deportes
//   placa.html?tipo=hoy&fecha=…&sec=…&t=…&formato=historia|feed   una placa sola (la que captura el bot)
//   tipo = hoy | resultado | jornada | racha | tabla | lista (modo=agenda|resumen, desde, hasta, pag)
//   &diseno=1|2                                                  diseño de la placa (1 si no se indica)
import { partidosDelDia } from './hoy-datos.js';
import { ponerEscudo, resolver, muestra, esc } from './placa-comun.js';
import d1 from './placa-d1.js';
import d2 from './placa-d2.js';

const q = new URLSearchParams(location.search);
const hoyAR = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date());
const DISENOS = { 1: d1, 2: d2 };
const diseno = DISENOS[q.get('diseno')] || d1;
// Modo video (Reels): las placas entran animadas; el bot las graba cuadro por cuadro
if (q.has('video')) document.body.classList.add('video');

const $ = document.getElementById('placas');
let estado = 'vacio';
try {
  const [d, svg] = await Promise.all([
    fetch(`data/quilmes.json?t=${Date.now()}`).then((r) => r.json()),
    fetch('escudo.svg').then((r) => r.text()),
  ]);
  ponerEscudo(svg);
  if (q.get('tipo') === 'fixture') d.fixture = await fetch(`data/fixture-${Number(q.get('anio'))}.json`).then((r) => r.json());
  const formato = q.get('formato') === 'feed' ? 'feed' : 'historia';
  let html;
  if (q.has('muestra')) html = muestra(d, hoyAR).map(([tipo, x, f]) => diseno[tipo](x, f));
  else if (q.has('tipo')) {
    const r = resolver(Object.fromEntries(q), d, formato);
    html = r ? [diseno[r.tipo](r.x, formato)] : [];
    document.body.classList.add('solo');
  } else {
    // Vista previa del "Hoy juega" del día (o una sola placa con n=, como antes)
    const ps = partidosDelDia(d, q.get('fecha') || hoyAR);
    const n = q.has('n') ? Number(q.get('n')) : null;
    if (n != null) document.body.classList.add('solo');
    html = (n == null ? ps : ps.slice(n, n + 1)).flatMap((p) => (n == null ? [diseno.hoy(p, 'historia'), diseno.hoy(p, 'feed')] : [diseno.hoy(p, formato)]));
  }
  $.innerHTML = html.length ? html.join('') : '<p class="vacio">No hay nada para mostrar con estos datos.</p>';
  if (html.length) estado = 'ok';
  await document.fonts.ready;
} catch (e) {
  estado = 'error';
  $.innerHTML = `<p class="vacio">No se pudo armar la placa: ${esc(e.message)}</p>`;
}
document.body.dataset.listo = estado; // aviso para la captura: solo se publica si es "ok"
