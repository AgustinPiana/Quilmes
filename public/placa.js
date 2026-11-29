// Placa "Hoy juega Quilmes": arma una placa por partido del día con los datos de data/quilmes.json.
// La captura el bot (scripts/hoy.js) para publicarla en Instagram; también sirve como vista previa.
import { partidosDelDia } from './hoy-datos.js';

const q = new URLSearchParams(location.search);
const hoyAR = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date());
const fecha = q.get('fecha') || hoyAR;
const formato = q.get('formato') === 'feed' ? 'feed' : 'historia';
const n = q.has('n') ? Number(q.get('n')) : null;

const ICONO = {
  futbol: '<circle cx="12" cy="12" r="8.5"/><path d="m12 8 3.2 2.3-1.2 3.7h-4l-1.2-3.7z"/>',
  basquet: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5v17M6 6c3 3 3 9 0 12M18 6c-3 3-3 9 0 12"/>',
  hockey: '<path d="M15 3.5 9.5 17.5a2.5 2.5 0 0 1-2.4 1.6H4.5"/><circle cx="17.5" cy="18" r="2"/>',
  tenis: '<ellipse cx="9.5" cy="9.5" rx="6" ry="6.5" transform="rotate(-45 9.5 9.5)"/><path d="m13.8 13.8 6.2 6.2M6.5 6.8l6 5.5M6.8 12.4l5.6-5.8"/><circle cx="19" cy="5" r="1.8"/>',
  natacion: '<circle cx="17" cy="6.5" r="2"/><path d="m4 12.5 5-4.5 3.5 2.5L15 8M3 16.5c1.5 0 1.5-1.2 3-1.2s1.5 1.2 3 1.2 1.5-1.2 3-1.2 1.5 1.2 3 1.2 1.5-1.2 3-1.2 1.5 1.2 3 1.2"/>',
};
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const largo = (t) => Math.max(5, ...String(t).split(/\s+/).map((w) => w.length));

function placa(p, escudoBlanco) {
  const n = Math.max(largo(p.propio), largo(p.rival));
  const eq = (t, propio) => `<div class="eq${propio ? '' : ' otro'}" style="--n:${n}">${esc(t)}</div>`;
  const [primero, segundo] = p.esLocal ? [eq(p.propio, true), eq(p.rival, false)] : [eq(p.rival, false), eq(p.propio, true)];
  return `<article class="placa ${formato}">
      <div class="fondo">${escudoBlanco}</div>
      <header class="cab"><small>Hoy juega</small><strong>Quilmes</strong></header>
      <div class="dep"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONO[p.deporte] || ''}</svg><div><b>${esc(p.deporteNombre)}</b><span>${esc(p.categoria)}</span></div></div>
      <div class="cruce">${primero}<div class="vs">${escudoBlanco.replace('class="escudo"', 'class="escudo"')}contra</div>${segundo}</div>
      <div class="datos">
        <div class="hora">${esc(p.hora)}<small>${p.esLocal ? 'De local' : 'De visitante'}</small></div>
        <ul>
          ${p.lugar ? `<li><span>Cancha</span>${esc(p.lugar)}</li>` : ''}
          <li><span>Torneo</span>${esc(p.torneo)}</li>
        </ul>
      </div>
      <footer class="pie"><span>quilmes-agenda.vercel.app</span><span>${esc(p.diaCorto)}</span></footer>
    </article>`;
}

const $ = document.getElementById('placas');
try {
  const [datos, svg] = await Promise.all([
    fetch(`data/quilmes.json?t=${Date.now()}`).then((r) => r.json()),
    fetch('escudo.svg').then((r) => r.text()),
  ]);
  // Escudo en blanco con las letras en azul, para el fondo azul
  const escudoBlanco = svg.replace(/#232F5F/gi, '#FFFFFF').replace(/#FDFDFE/gi, '#232F5F').replace('<svg', '<svg class="escudo"');
  const partidos = partidosDelDia(datos, fecha);
  const lista = n == null ? partidos : partidos.slice(n, n + 1);
  if (n != null) document.body.classList.add('solo');
  $.innerHTML = lista.length ? lista.map((p) => placa(p, escudoBlanco)).join('') : `<p class="vacio">No juega Quilmes el ${esc(fecha)}.</p>`;
  await document.fonts.ready;
} catch (e) {
  $.innerHTML = `<p class="vacio">No se pudo armar la placa: ${esc(e.message)}</p>`;
}
document.body.dataset.listo = '1'; // aviso para la captura
