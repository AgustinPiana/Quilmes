// Placas del bot de Instagram (@agenda.cervecera). Las captura scripts/hoy.js; también sirven de vista previa.
//
//   placa.html?fecha=2026-11-29                                   vista previa del "Hoy juega" de ese día
//   placa.html?muestra                                           vista previa de todos los tipos y deportes
//   placa.html?tipo=hoy&fecha=…&sec=…&t=…&formato=historia|feed   una placa sola (la que captura el bot)
//   tipo = hoy | resultado | jornada | racha | tabla | lista (modo=agenda|resumen, desde, hasta, pag)
//
// Cada deporte tiene su tema (color y dibujo de fondo); las listas de varios deportes usan el azul del club.
import { partidosDelDia } from './hoy-datos.js';
import {
  seccion, itemPartido, itemJornada, resultadosEntre, agendaEntre, racha, tabla, ventanaTabla, ultimoJugado,
  rango, balance, textoBalance, sumarDias, lunesDe, SITIO,
} from './piezas.js';

const q = new URLSearchParams(location.search);
const hoyAR = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date());
const POR_PAGINA = { historia: 8, feed: 5 }; // igual que scripts/lib/plan.js

// ---------- Temas por deporte ----------
// Solo los colores del club: azules (en distintos tonos) y blanco. Cada deporte se distingue por su tono,
// por el dibujo de su cancha (muy tenue) y por su pelota o elemento característico.
const TEMA = {
  futbol: { fondo: '#232f5f', texto: '#ffffff', tenue: '#a9b2d6', linea: 'rgba(255,255,255,.2)' },
  basquet: { fondo: '#ffffff', texto: '#232f5f', tenue: '#6e789e', linea: 'rgba(35,47,95,.16)', claro: true },
  hockey: { fondo: '#141b3d', texto: '#ffffff', tenue: '#9ea8cf', linea: 'rgba(255,255,255,.18)' },
  tenis: { fondo: '#edf0f7', texto: '#232f5f', tenue: '#68739b', linea: 'rgba(35,47,95,.16)', claro: true },
  natacion: { fondo: '#2e4386', texto: '#ffffff', tenue: '#b4c0e6', linea: 'rgba(255,255,255,.2)' },
  club: { fondo: '#232f5f', texto: '#ffffff', tenue: '#a9b2d6', linea: 'rgba(255,255,255,.2)' },
};
const estilo = (dep) => { const t = TEMA[dep] || TEMA.club; return `--fondo:${t.fondo};--texto:${t.texto};--tenue:${t.tenue};--linea:${t.linea}`; };

// Dibujo de la cancha, sobre un lienzo de 1080×1920 (en el posteo se recorta al centro).
const L = 'fill="none" stroke="currentColor" stroke-width="6"';
const MOTIVO = {
  futbol: `<g ${L}><path d="M190 0v330h700V0M380 0v120h320V0M400 330a170 170 0 0 0 280 0"/><path d="M0 960h1080"/><circle cx="540" cy="960" r="220"/><path d="M190 1920v-330h700v330M380 1920v-120h320v120M400 1590a170 170 0 0 1 280 0"/></g>`,
  basquet: `<g ${L}><circle cx="540" cy="0" r="190"/><path d="M370 1920v-560h340v560"/><circle cx="540" cy="1360" r="170"/><path d="M90 1920v-260a450 450 0 0 1 900 0v260"/></g>`,
  hockey: `<g ${L}><path d="M0 330h1080"/><path d="M150 1920v-260a390 390 0 0 1 780 0v260"/><path d="M-10 1920v-260a550 550 0 0 1 1100 0" stroke-dasharray="30 34"/></g>`,
  tenis: `<g ${L}><path d="M0 300h1080" stroke-width="10" stroke-dasharray="6 14"/><path d="M110 300v1620M970 300v1620M230 300v1620M850 300v1620M230 1060h620M540 300v760"/></g>`,
  natacion: `<g fill="none" stroke="currentColor" stroke-linecap="round">${[0, 216, 432, 648, 864, 1080].map((x) => `<path d="M${x} 0v1920" stroke-width="14" stroke-dasharray="0 38"/>`).join('')}</g>`,
};

// La pelota (o el elemento) de cada deporte, dibujada en línea sobre 200×200.
const pelotaFutbol = (() => {
  const P = (cx, cy, r, giro) => Array.from({ length: 5 }, (_, k) => { const a = ((giro + 72 * k) * Math.PI) / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
  const pts = (v) => v.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const centro = P(100, 100, 26, -90);
  let s = `<polygon points="${pts(centro)}" fill="currentColor"/>`;
  for (let k = 0; k < 5; k++) {
    const a = ((-90 + 72 * k) * Math.PI) / 180;
    const [vx, vy] = centro[k];
    const [ox, oy] = [100 + 54 * Math.cos(a), 100 + 54 * Math.sin(a)];
    s += `<path d="M${vx.toFixed(1)} ${vy.toFixed(1)}L${ox.toFixed(1)} ${oy.toFixed(1)}"/>`;
    s += `<polygon points="${pts(P(100 + 84 * Math.cos(a), 100 + 84 * Math.sin(a), 22, -90 + 72 * k + 180))}" fill="currentColor"/>`;
    const b = ((-90 + 72 * k + 36) * Math.PI) / 180, b2 = ((-90 + 72 * (k + 1)) * Math.PI) / 180;
    const [mx, my] = [100 + 70 * Math.cos(b), 100 + 70 * Math.sin(b)];
    s += `<path d="M${ox.toFixed(1)} ${oy.toFixed(1)}L${mx.toFixed(1)} ${my.toFixed(1)}L${(100 + 54 * Math.cos(b2)).toFixed(1)} ${(100 + 54 * Math.sin(b2)).toFixed(1)}M${mx.toFixed(1)} ${my.toFixed(1)}L${(100 + 96 * Math.cos(b)).toFixed(1)} ${(100 + 96 * Math.sin(b)).toFixed(1)}"/>`;
  }
  return `<defs><clipPath id="bola"><circle cx="100" cy="100" r="96"/></clipPath></defs><g clip-path="url(#bola)">${s}</g><circle cx="100" cy="100" r="96"/>`;
})();
const PELOTA = {
  futbol: pelotaFutbol,
  basquet: '<circle cx="100" cy="100" r="96"/><path d="M4 100h192M100 4v192M38 26c34 40 34 108 0 148M162 26c-34 40-34 108 0 148"/>',
  hockey: '<path d="M138 6 84 150c-7 19-22 30-42 30H22" stroke-width="12"/><path d="M138 6 84 150c-7 19-22 30-42 30H22" stroke-width="5" stroke="var(--fondo)"/><circle cx="150" cy="172" r="20"/><circle cx="144" cy="166" r="2.5" fill="currentColor"/><circle cx="156" cy="170" r="2.5" fill="currentColor"/><circle cx="148" cy="179" r="2.5" fill="currentColor"/>',
  tenis: '<circle cx="100" cy="100" r="96"/><path d="M22 44c46 24 46 88 0 112M178 44c-46 24-46 88 0 112"/>',
  natacion: '<circle cx="140" cy="62" r="16"/><path d="M30 112l52-34 34 22 40-24"/><path d="M8 140c16 0 16-10 32-10s16 10 32 10 16-10 32-10 16 10 32 10 16-10 32-10 16 10 32 10M8 172c16 0 16-10 32-10s16 10 32 10 16-10 32-10 16 10 32 10 16-10 32-10 16 10 32 10"/>',
};

const ICONO = {
  futbol: '<circle cx="12" cy="12" r="8.5"/><path d="m12 8 3.2 2.3-1.2 3.7h-4l-1.2-3.7z"/>',
  basquet: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5v17M6 6c3 3 3 9 0 12M18 6c-3 3-3 9 0 12"/>',
  hockey: '<path d="M15 3.5 9.5 17.5a2.5 2.5 0 0 1-2.4 1.6H4.5"/><circle cx="17.5" cy="18" r="2"/>',
  tenis: '<circle cx="12" cy="12" r="8.5"/><path d="M5 6.5c3 2 3 9 0 11M19 6.5c-3 2-3 9 0 11"/>',
  natacion: '<circle cx="17" cy="6.5" r="2"/><path d="m4 12.5 5-4.5 3.5 2.5L15 8M3 16.5c1.5 0 1.5-1.2 3-1.2s1.5 1.2 3 1.2 1.5-1.2 3-1.2 1.5 1.2 3 1.2 1.5-1.2 3-1.2 1.5 1.2 3 1.2"/>',
};
const icono = (dep) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${ICONO[dep] || ''}</svg>`;

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const largo = (t) => Math.max(5, ...String(t).split(/\s+/).map((w) => w.length));
const PALABRA = { G: 'Ganó', E: 'Empató', P: 'Perdió' };

// ---------- Piezas comunes ----------
let SVG_ESCUDO = '';
/** Escudo con los colores del tema: blanco con letras del color de fondo sobre azul; el original sobre claro. */
function escudo(dep) {
  const t = TEMA[dep] || TEMA.club;
  const svg = t.claro ? SVG_ESCUDO.replace(/#FDFDFE/gi, t.fondo) : SVG_ESCUDO.replace(/#232F5F/gi, '#FFFFFF').replace(/#FDFDFE/gi, t.fondo);
  return svg.replace('<svg', '<svg class="escudo"');
}

function placa(formato, dep, contenido) {
  const fondo = MOTIVO[dep]
    ? `<svg class="motivo" viewBox="0 0 1080 1920" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${MOTIVO[dep]}</svg>
      <svg class="pelota" viewBox="-6 -6 212 212" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PELOTA[dep]}</svg>`
    : `<div class="fondo">${escudo(dep)}</div>`;
  return `<article class="placa ${formato}" data-dep="${esc(dep)}" style="${estilo(dep)}">
      ${fondo}
      ${contenido}
    </article>`;
}
/** Encabezado con el escudo del club siempre a la derecha. */
const cab = (chica, grande = 'Quilmes', dep = 'club') => `<header class="cab"><div><small>${esc(chica)}</small><strong>${esc(grande)}</strong></div>${escudo(dep)}</header>`;
const deporte = (x) => `<div class="dep">${icono(x.deporte)}<div><b>${esc(x.deporteNombre)}</b><span>${esc(x.categoria)}</span></div></div>`;
const pie = (derecha) => `<footer class="pie"><span>${SITIO}</span><span>${esc(derecha)}</span></footer>`;
const datos = (grande, chica, filas) => `<div class="datos">
        <div class="hora">${esc(grande)}${chica ? `<small>${esc(chica)}</small>` : ''}</div>
        <ul>${filas.filter(([, v]) => v).map(([k, v]) => `<li><span>${esc(k)}</span>${esc(v)}</li>`).join('')}</ul>
      </div>`;

// ---------- Tipos de placa ----------
function placaHoy(p, formato) {
  const n = Math.max(largo(p.propio), largo(p.rival));
  const eq = (t, propio) => `<div class="eq${propio ? '' : ' otro'}" style="--n:${n}">${esc(t)}</div>`;
  const [a, b] = p.esLocal ? [eq(p.propio, true), eq(p.rival, false)] : [eq(p.rival, false), eq(p.propio, true)];
  return placa(formato, p.deporte, `
      ${cab('Hoy juega', 'Quilmes', p.deporte)}
      ${deporte(p)}
      <div class="cruce">${a}<div class="vs">contra</div>${b}</div>
      ${datos(p.hora, p.esLocal ? 'De local' : 'De visitante', [['Cancha', p.lugar], ['Torneo', p.torneo]])}
      ${pie(p.diaCorto)}`);
}

function placaResultado(x, formato) {
  const n = Math.max(largo(x.propio), largo(x.rival));
  const fila = (t, goles, propio) => `<div class="fila${propio ? ' propio' : ''}"><span class="eq" style="--n:${n}">${esc(t)}</span><b>${esc(goles)}</b></div>`;
  const filas = x.esLocal ? [fila(x.propio, x.golesPropio, true), fila(x.rival, x.golesRival, false)] : [fila(x.rival, x.golesRival, false), fila(x.propio, x.golesPropio, true)];
  return placa(formato, x.deporte, `
      ${cab('Final del partido', 'Quilmes', x.deporte)}
      ${deporte(x)}
      <div class="marcador">${filas[0]}<div class="vs">${x.esLocal ? 'de local' : 'de visitante'}</div>${filas[1]}</div>
      ${datos(PALABRA[x.res], x.res === 'G' ? 'Quilmes' : '', [['Torneo', x.torneo], ['Cancha', x.lugar]])}
      ${pie(x.diaCorto)}`);
}

function placaJornada(x, formato) {
  const total = x.oro + x.plata + x.bronce;
  return placa(formato, x.deporte, `
      ${cab(x.nombre, 'Quilmes', x.deporte)}
      ${deporte(x)}
      <div class="grande"><b>${esc(x.puesto)}°</b><span>de ${esc(x.equipos)} equipos<br>${esc(x.puntos)} puntos</span></div>
      <ul class="medallas">
        <li><b>${x.oro}</b><span>${x.oro === 1 ? 'oro' : 'oros'}</span></li>
        <li><b>${x.plata}</b><span>${x.plata === 1 ? 'plata' : 'platas'}</span></li>
        <li><b>${x.bronce}</b><span>${x.bronce === 1 ? 'bronce' : 'bronces'}</span></li>
      </ul>
      ${datos(String(total), total === 1 ? 'Medalla' : 'Medallas', [['Torneo', x.competencia], ['Jornada', x.nombre]])}
      ${pie(x.diaCorto)}`);
}

function placaRacha(r, formato) {
  const u = r.ultimo;
  return placa(formato, r.deporte, `
      ${cab('En racha', 'Quilmes', r.deporte)}
      ${deporte(r)}
      <div class="grande racha"><b>${r.valor}</b><span>${esc(r.texto)}</span></div>
      <ol class="forma">${r.ultimos.slice(0, 10).reverse().map((x) => `<li>${esc(x)}</li>`).join('')}</ol>
      ${datos(`${u.golesPropio}-${u.golesRival}`, 'El último', [['Contra', u.rival], ['Torneo', u.torneo]])}
      ${pie(u.diaCorto)}`);
}

function placaTabla(tb, formato) {
  const filas = ventanaTabla(tb, formato === 'feed' ? 7 : 11);
  const q = tb.quilmes;
  const reg = tb.deporte === 'basquet' || tb.deporte === 'tenis' ? `${q.pg ?? 0}G ${q.pp ?? 0}P` : `${q.pg ?? 0}G ${q.pe ?? 0}E ${q.pp ?? 0}P`;
  return placa(formato, tb.deporte, `
      ${cab('Así está la tabla', 'Quilmes', tb.deporte)}
      ${deporte(tb)}
      <table class="tabla"><thead><tr><th></th><th></th><th>PJ</th><th>Pts</th></tr></thead><tbody>
        ${filas.map((f) => `<tr${f.esQuilmes ? ' class="propio"' : ''}><td>${esc(f.pos)}</td><td>${esc(f.equipo)}</td><td>${esc(f.pj ?? '')}</td><td>${esc(f.pts)}</td></tr>`).join('')}
      </tbody></table>
      ${datos(`${q.pos}°`, `de ${tb.total}`, [['Zona', tb.nombre], ['Campaña', `${q.pts} puntos · ${reg}`]])}
      ${pie(tb.competencia)}`);
}

function placaLista(modo, desde, hasta, pag, formato, d) {
  const items = modo === 'agenda' ? agendaEntre(d, desde, hasta) : resultadosEntre(d, desde, hasta);
  const por = POR_PAGINA[formato];
  const total = Math.max(1, Math.ceil(items.length / por));
  const parte = items.slice(pag * por, pag * por + por);
  const b = balance(items);
  const sub = modo === 'resumen' && b.partidos
    ? textoBalance(items).replace(/, /g, ' · ')
    : `${items.length} ${items.length === 1 ? 'partido' : 'partidos'}`;
  const fila = (x) => {
    const der = x.tipo === 'jornada' ? `<b>${esc(x.puesto)}°</b>`
      : modo === 'resumen' ? `<b>${x.golesPropio}-${x.golesRival}</b><i class="r-${x.res}">${x.res}</i>`
      : `<b>${esc(x.hora)}</b>`;
    const quien = x.tipo === 'jornada' ? `${x.competencia}` : `${x.esLocal ? 'vs' : 'en cancha de'} ${x.rival}`;
    const sobre = x.tipo === 'jornada' ? `${x.deporteNombre} · ${x.nombre}` : `${x.deporteNombre} · ${x.categoria}`;
    return `<li><span class="cuando">${esc(x.diaCorto.split(' ')[0])}<b>${esc(x.diaCorto.split(' ')[1])}</b></span>${icono(x.deporte)}<span class="quien">${esc(quien)}<small>${esc(sobre)}</small></span><span class="der">${der}</span></li>`;
  };
  return placa(formato, 'club', `
      ${cab(modo === 'agenda' ? 'Esta semana juega' : 'La semana de')}
      <div class="sub"><b>${esc(rango(desde, hasta))}</b><span>${esc(sub)}</span></div>
      <ul class="lista">${parte.map(fila).join('')}</ul>
      ${pie(total > 1 ? `${pag + 1} de ${total}` : modo === 'agenda' ? 'Agenda' : 'Resultados')}`);
}

// ---------- Armado según la dirección ----------
function una(p, d, formato) {
  const sec = p.sec ? seccion(d, p.sec) : null;
  switch (p.tipo) {
    case 'hoy': {
      const x = partidosDelDia(d, p.fecha).find((y) => (!p.sec || y.secId === p.sec) && (!p.t || y.fecha === p.t));
      return x && placaHoy(x, formato);
    }
    case 'resultado': {
      const y = sec?.partidos.find((z) => z.fecha === p.t);
      return y && placaResultado(itemPartido(sec, y), formato);
    }
    case 'jornada': {
      const j = sec?.jornadas?.find((z) => String(z.numero) === String(p.numero));
      return j && placaJornada(itemJornada(sec, j), formato);
    }
    case 'racha': { const r = sec && racha(sec); return r && placaRacha(r, formato); }
    case 'tabla': { const tb = sec && tabla(sec); return tb && placaTabla(tb, formato); }
    case 'lista': return placaLista(p.modo, p.desde, p.hasta, Number(p.pag || 0), formato, d);
    default: return null;
  }
}

/** Vista previa: un ejemplo de cada tipo y deporte con los datos actuales (aunque hoy no toque publicarlos). */
function muestra(d) {
  const out = [];
  const visto = new Set();
  for (const sec of d.secciones) {
    if (visto.has(sec.deporte)) continue;
    if (sec.jornadas) {
      const j = sec.jornadas.at(-1);
      if (j) { out.push(placaJornada(itemJornada(sec, j), 'historia'), placaJornada(itemJornada(sec, j), 'feed')); visto.add(sec.deporte); }
      continue;
    }
    const u = ultimoJugado(sec);
    if (!u) continue;
    visto.add(sec.deporte);
    const comoHoy = { ...u, res: null };
    out.push(placaHoy(comoHoy, 'historia'), placaResultado(u, 'historia'));
    const r = racha(sec) || { ...u, ...{ deporte: sec.deporte, deporteNombre: sec.deporteNombre, categoria: sec.titulo }, valor: 3, texto: 'victorias seguidas (ejemplo)', ultimos: ['G', 'G', 'G'], ultimo: u };
    out.push(placaRacha(r, 'historia'));
    const tb = tabla(sec);
    if (tb) out.push(placaTabla(tb, 'historia'));
    out.push(placaHoy(comoHoy, 'feed'), placaResultado(u, 'feed'));
  }
  // Listas: la última semana con partidos
  const ult = d.secciones.flatMap((s) => (s.partidos || []).filter((p) => p.jugado && p.fecha)).map((p) => p.fecha).sort().at(-1);
  if (ult) {
    const desde = lunesDe(ult.slice(0, 10)), hasta = sumarDias(desde, 6);
    out.push(placaLista('resumen', desde, hasta, 0, 'historia', d), placaLista('resumen', desde, hasta, 0, 'feed', d));
  }
  const prox = d.secciones.flatMap((s) => (s.partidos || []).filter((p) => !p.jugado && p.fecha && p.fecha.slice(0, 10) >= hoyAR)).map((p) => p.fecha).sort()[0];
  if (prox) {
    const desde = lunesDe(prox.slice(0, 10)), hasta = sumarDias(desde, 6);
    out.push(placaLista('agenda', desde, hasta, 0, 'historia', d), placaLista('agenda', desde, hasta, 0, 'feed', d));
  }
  return out;
}

const $ = document.getElementById('placas');
let estado = 'vacio';
try {
  const [d, svg] = await Promise.all([
    fetch(`data/quilmes.json?t=${Date.now()}`).then((r) => r.json()),
    fetch('escudo.svg').then((r) => r.text()),
  ]);
  SVG_ESCUDO = svg;
  const formato = q.get('formato') === 'feed' ? 'feed' : 'historia';
  let html;
  if (q.has('muestra')) html = muestra(d);
  else if (q.has('tipo')) { const h = una(Object.fromEntries(q), d, formato); html = h ? [h] : []; document.body.classList.add('solo'); }
  else {
    // Vista previa del "Hoy juega" del día (o una sola placa con n=, como antes)
    const fecha = q.get('fecha') || hoyAR;
    const ps = partidosDelDia(d, fecha);
    const n = q.has('n') ? Number(q.get('n')) : null;
    if (n != null) document.body.classList.add('solo');
    html = (n == null ? ps : ps.slice(n, n + 1)).flatMap((p) => (n == null ? [placaHoy(p, 'historia'), placaHoy(p, 'feed')] : [placaHoy(p, formato)]));
  }
  $.innerHTML = html.length ? html.join('') : '<p class="vacio">No hay nada para mostrar con estos datos.</p>';
  if (html.length) estado = 'ok';
  await document.fonts.ready;
} catch (e) {
  estado = 'error';
  $.innerHTML = `<p class="vacio">No se pudo armar la placa: ${esc(e.message)}</p>`;
}
document.body.dataset.listo = estado; // aviso para la captura: solo se publica si es "ok"
