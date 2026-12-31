// Lo que comparten los diseños de placa: temas (solo azules y blanco), dibujos de cancha, pelotas, íconos,
// escudo, y qué dato muestra cada placa según su dirección.
import { partidosDelDia } from './hoy-datos.js';
import {
  seccion, itemPartido, itemJornada, reprogramado, temporada, temporadaTenis, TENIS_POR_PAGINA, resultadosEntre, agendaEntre, racha, tabla, ultimoJugado, sumarDias, lunesDe,
} from './piezas.js';

export const POR_PAGINA = { historia: 8, feed: 5 }; // igual que scripts/lib/plan.js

// ---------- Temas por deporte ----------
// Solo los colores del club: azules (en distintos tonos) y blanco. Cada deporte se distingue por su tono,
// por el dibujo de su cancha (muy tenue) y por su pelota o elemento característico.
export const TEMA = {
  futbol: { fondo: '#232f5f', texto: '#ffffff', tenue: '#a9b2d6', linea: 'rgba(255,255,255,.2)' },
  basquet: { fondo: '#ffffff', texto: '#232f5f', tenue: '#6e789e', linea: 'rgba(35,47,95,.16)', claro: true },
  hockey: { fondo: '#141b3d', texto: '#ffffff', tenue: '#9ea8cf', linea: 'rgba(255,255,255,.18)' },
  tenis: { fondo: '#edf0f7', texto: '#232f5f', tenue: '#68739b', linea: 'rgba(35,47,95,.16)', claro: true },
  natacion: { fondo: '#2e4386', texto: '#ffffff', tenue: '#b4c0e6', linea: 'rgba(255,255,255,.2)' },
  club: { fondo: '#232f5f', texto: '#ffffff', tenue: '#a9b2d6', linea: 'rgba(255,255,255,.2)' },
};
export const estilo = (dep) => { const t = TEMA[dep] || TEMA.club; return `--fondo:${t.fondo};--texto:${t.texto};--tenue:${t.tenue};--linea:${t.linea}`; };

// Dibujo de la cancha, sobre un lienzo de 1080×1920 (en el posteo se recorta al centro).
const L = 'fill="none" stroke="currentColor" stroke-width="6"';
export const MOTIVO = {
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
export const PELOTA = {
  futbol: pelotaFutbol,
  basquet: '<circle cx="100" cy="100" r="96"/><path d="M4 100h192M100 4v192M38 26c34 40 34 108 0 148M162 26c-34 40-34 108 0 148"/>',
  hockey: '<path d="M138 6 84 150c-7 19-22 30-42 30H22" stroke-width="12"/><path d="M138 6 84 150c-7 19-22 30-42 30H22" stroke-width="5" stroke="var(--fondo)"/><circle cx="150" cy="172" r="20"/><circle cx="144" cy="166" r="2.5" fill="currentColor"/><circle cx="156" cy="170" r="2.5" fill="currentColor"/><circle cx="148" cy="179" r="2.5" fill="currentColor"/>',
  tenis: '<circle cx="100" cy="100" r="96"/><path d="M22 44c46 24 46 88 0 112M178 44c-46 24-46 88 0 112"/>',
  natacion: '<circle cx="140" cy="62" r="16"/><path d="M30 112l52-34 34 22 40-24"/><path d="M8 140c16 0 16-10 32-10s16 10 32 10 16-10 32-10 16 10 32 10 16-10 32-10 16 10 32 10M8 172c16 0 16-10 32-10s16 10 32 10 16-10 32-10 16 10 32 10 16-10 32-10 16 10 32 10"/>',
};

export const ICONO = {
  futbol: '<defs><clipPath id="pelota-borde"><circle cx="12" cy="12" r="9"/></clipPath></defs><circle cx="12" cy="12" r="9"/><g clip-path="url(#pelota-borde)" fill="currentColor" stroke="none"><path d="M12 8.6L15.23 10.95L14 14.75L10 14.75L8.77 10.95Z"/><path d="M12 6.3L9.24 4.3L10.3 1.05L13.7 1.05L14.76 4.3ZM17.42 10.24L18.48 6.99L21.88 6.99L22.94 10.24L20.18 12.24ZM15.35 16.61L18.75 16.61L19.81 19.86L17.05 21.86L14.29 19.86ZM8.65 16.61L9.71 19.86L6.95 21.86L4.19 19.86L5.25 16.61ZM6.58 10.24L3.82 12.24L1.06 10.24L2.12 6.99L5.52 6.99Z"/></g>',
  basquet: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5v17M6 6c3 3 3 9 0 12M18 6c-3 3-3 9 0 12"/>',
  hockey: '<path d="M15 3.5 9.5 17.5a2.5 2.5 0 0 1-2.4 1.6H4.5"/><circle cx="17.5" cy="18" r="2"/>',
  tenis: '<circle cx="12" cy="12" r="8.5"/><path d="M5 6.5c3 2 3 9 0 11M19 6.5c-3 2-3 9 0 11"/>',
  natacion: '<circle cx="17" cy="6.5" r="2"/><path d="m4 12.5 5-4.5 3.5 2.5L15 8M3 16.5c1.5 0 1.5-1.2 3-1.2s1.5 1.2 3 1.2 1.5-1.2 3-1.2 1.5 1.2 3 1.2 1.5-1.2 3-1.2 1.5 1.2 3 1.2"/>',
};
export const icono = (dep) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${ICONO[dep] || ''}</svg>`;

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const largo = (t) => Math.max(5, ...String(t).split(/\s+/).map((w) => w.length));
export const PALABRA = { G: 'Ganó', E: 'Empató', P: 'Perdió' };

// ---------- Piezas comunes ----------
let SVG_ESCUDO = '';
export const ponerEscudo = (svg) => { SVG_ESCUDO = svg; };
/** Escudo con los colores del tema: blanco con letras del color de fondo sobre azul; el original sobre claro. */
export function escudo(dep) {
  const t = TEMA[dep] || TEMA.club;
  const svg = t.claro ? SVG_ESCUDO.replace(/#FDFDFE/gi, t.fondo) : SVG_ESCUDO.replace(/#232F5F/gi, '#FFFFFF').replace(/#FDFDFE/gi, t.fondo);
  return svg.replace('<svg', '<svg class="escudo"');
}


// ---------- Qué muestra cada placa ----------
/** Lista de la semana (agenda o resumen), ya paginada. */
export function lista(d, modo, desde, hasta, pag, formato) {
  const todos = modo === 'agenda' ? agendaEntre(d, desde, hasta) : resultadosEntre(d, desde, hasta);
  const por = POR_PAGINA[formato];
  return { modo, desde, hasta, pag, total: Math.max(1, Math.ceil(todos.length / por)), todos, items: todos.slice(pag * por, pag * por + por) };
}

/** A partir de la dirección (tipo, sec, t…) devuelve { tipo, x } con el dato a mostrar, o null. */
export function resolver(p, d, formato) {
  const sec = p.sec ? seccion(d, p.sec) : null;
  let x = null;
  switch (p.tipo) {
    case 'hoy': x = partidosDelDia(d, p.fecha).find((y) => (!p.sec || y.secId === p.sec) && (!p.t || y.fecha === p.t)); break;
    case 'resultado': { const y = sec?.partidos.find((z) => z.fecha === p.t); x = y && itemPartido(sec, y); break; }
    case 'jornada': { const j = sec?.jornadas?.find((z) => String(z.numero) === String(p.numero)); x = j && itemJornada(sec, j); break; }
    case 'racha': x = sec && racha(sec); break;
    case 'tabla': x = sec && tabla(sec); break;
    case 'portadafb': x = {}; break;
    case 'destacada': case 'portada': {
      // Destacadas de Instagram: qué equipos de cada deporte seguimos
      const secs = (d.secciones || []).filter((s) => s.deporte === p.dep);
      if (secs.length) x = { deporte: p.dep, deporteNombre: secs[0].deporteNombre, equipos: secs.map((s) => ({ titulo: s.titulo, competencia: s.competencia })), fuente: [...new Set(secs.map((s) => s.fuente).filter(Boolean))] };
      break;
    }
    case 'temporada': {
      if (p.sec === 'tenis') { const t = temporadaTenis(d); const por = TENIS_POR_PAGINA[formato], pag = Number(p.pag || 0); x = t && { ...t, pag, paginas: Math.ceil(t.equipos.length / por), parte: t.equipos.slice(pag * por, pag * por + por) }; }
      else x = sec && temporada(sec);
      break;
    }
    case 'postergado': { const y = sec?.partidos.find((z) => z.fecha === p.t); x = y && reprogramado(d, { sec: p.sec, fecha: p.antes, rival: itemPartido(sec, y).rival }); break; }
    case 'fixture': x = d.fixture && sec && { ...d.fixture, deporte: sec.deporte, deporteNombre: sec.deporteNombre, categoria: sec.titulo, competencia: sec.competencia, pag: Number(p.pag || 0) }; break;
    case 'saludo': x = p.anio && { anio: p.anio, frase: p.frase || '' }; break;
    case 'lista': x = lista(d, p.modo, p.desde, p.hasta, Number(p.pag || 0), formato); break;
  }
  return x ? { tipo: p.tipo, x } : null;
}

/** Vista previa: un ejemplo de cada tipo y deporte con los datos actuales (aunque hoy no toque publicarlos). */
export function muestra(d, hoy) {
  const out = []; // [tipo, dato, formato]
  const visto = new Set();
  for (const sec of d.secciones) {
    if (visto.has(sec.deporte)) continue;
    if (sec.jornadas) {
      const j = sec.jornadas.at(-1);
      if (j) { out.push(['jornada', itemJornada(sec, j), 'historia'], ['jornada', itemJornada(sec, j), 'feed']); visto.add(sec.deporte); }
      continue;
    }
    const u = ultimoJugado(sec);
    if (!u) continue;
    visto.add(sec.deporte);
    const comoHoy = { ...u, res: null };
    out.push(['hoy', comoHoy, 'historia'], ['resultado', u, 'historia']);
    out.push(['racha', racha(sec) || { ...u, deporte: sec.deporte, deporteNombre: sec.deporteNombre, categoria: sec.titulo, valor: 3, texto: 'victorias seguidas (ejemplo)', ultimos: ['G', 'G', 'G'], ultimo: u }, 'historia']);
    const tb = tabla(sec);
    if (tb) out.push(['tabla', tb, 'historia']);
    out.push(['hoy', comoHoy, 'feed'], ['resultado', u, 'feed']);
  }
  const ult = d.secciones.flatMap((s) => (s.partidos || []).filter((p) => p.jugado && p.fecha)).map((p) => p.fecha).sort().at(-1);
  if (ult) {
    const desde = lunesDe(ult.slice(0, 10)), hasta = sumarDias(desde, 6);
    for (const f of ['historia', 'feed']) out.push(['lista', lista(d, 'resumen', desde, hasta, 0, f), f]);
  }
  const prox = d.secciones.flatMap((s) => (s.partidos || []).filter((p) => !p.jugado && p.fecha && p.fecha.slice(0, 10) >= hoy)).map((p) => p.fecha).sort()[0];
  if (prox) {
    const desde = lunesDe(prox.slice(0, 10)), hasta = sumarDias(desde, 6);
    for (const f of ['historia', 'feed']) out.push(['lista', lista(d, 'agenda', desde, hasta, 0, f), f]);
  }
  return out;
}
