// Diseño 2 "afiche": titulares condensados (una palabra calada y otra llena), la pelota del deporte con volumen
// como protagonista, curvas en vez de líneas rectas y una banda curva abajo con los datos.
// Solo los colores del club: los tonos de azul y blanco de cada tema (placa-comun.js).
import { TEMA, PELOTA, ICONO, estilo, escudo, icono, esc, PALABRA } from './placa-comun.js';
import { ventanaTabla, rango, textoBalance, destacados, SITIO } from './piezas.js';
import { diaCorto, horaDe } from './hoy-datos.js';

const ANCHO = { historia: 904, feed: 936 }; // ancho útil (sin márgenes)
const K = (f) => (f === 'feed' ? 0.62 : 1);
/** Tamaño de letra para que una palabra condensada entre en el ancho disponible. */
const ajustar = (texto, max, ancho, factor = 0.53) => {
  // El titular va en una sola línea: cuenta el renglón entero, espacios incluidos ("LA SEMANA", no solo "SEMANA")
  const n = Math.max(3, String(texto).length);
  return Math.floor(Math.min(max, ancho / (n * factor)));
};
const VEREDICTO = { G: 'Victoria', E: 'Empate', P: 'Derrota' };

// ---------- Pelota de fútbol de verdad ----------
// Icosaedro truncado (12 pentágonos y 20 hexágonos) llevado a la esfera, girado y proyectado: se dibujan las caras
// que miran al frente, con los pentágonos rellenos. Coordenadas en 0..200 (centro 100, radio 96).
const pelotaFutbol = (() => {
  const f = (1 + Math.sqrt(5)) / 2;
  const V = [];
  for (const a of [-1, 1]) for (const b of [-1, 1]) V.push([0, a, b * f], [a, b * f, 0], [b * f, 0, a]);
  const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  const vecinos = V.map((p, i) => V.map((q, j) => j).filter((j) => j !== i && Math.abs(dist(p, V[j]) - 2) < 1e-6));
  const mezcla = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
  const norm = (p) => { const l = Math.hypot(...p); return [p[0] / l, p[1] / l, p[2] / l]; };
  // Rotación: un pentágono mirando casi de frente, con algo de giro para que se vea en 3D
  const d = norm([0, 1, f]);
  const giros = [['x', Math.atan2(d[1], d[2])], ['z', 0.3], ['x', -0.42], ['y', 0.5]];
  const rotar = (p) => giros.reduce(([x, y, z], [eje, a]) => {
    const c = Math.cos(a), s = Math.sin(a);
    return eje === 'x' ? [x, y * c - z * s, y * s + z * c] : eje === 'y' ? [x * c + z * s, y, -x * s + z * c] : [x * c - y * s, x * s + y * c, z];
  }, p);
  /** Cara: lista de vértices (en 3D); bordes curvos sobre la esfera. */
  const cara = (pts) => {
    const r = pts.map((p) => rotar(norm(p)));
    const centro = rotar(norm(pts.reduce((a, p) => [a[0] + p[0], a[1] + p[1], a[2] + p[2]], [0, 0, 0])));
    const borde = [];
    r.forEach((p, i) => { const q = r[(i + 1) % r.length]; for (let k = 0; k < 6; k++) borde.push(norm(mezcla(p, q, k / 6))); });
    return { z: centro[2], d: `M${borde.map(([x, y]) => `${(100 + 96 * x).toFixed(1)} ${(100 - 96 * y).toFixed(1)}`).join('L')}Z` };
  };
  const ordenar = (centro, pts) => { // vértices de la cara en orden alrededor de su centro
    const c = norm(centro), u = norm(mezcla(pts[0], c, 0).map((v, i) => v - c[i] * (pts[0][0] * c[0] + pts[0][1] * c[1] + pts[0][2] * c[2])));
    const w = [c[1] * u[2] - c[2] * u[1], c[2] * u[0] - c[0] * u[2], c[0] * u[1] - c[1] * u[0]];
    return [...pts].sort((a, b) => Math.atan2(a[0] * w[0] + a[1] * w[1] + a[2] * w[2], a[0] * u[0] + a[1] * u[1] + a[2] * u[2]) - Math.atan2(b[0] * w[0] + b[1] * w[1] + b[2] * w[2], b[0] * u[0] + b[1] * u[1] + b[2] * u[2]));
  };
  const pentagonos = V.map((v, i) => cara(ordenar(v, vecinos[i].map((j) => mezcla(v, V[j], 1 / 3)))));
  const hexagonos = [];
  V.forEach((_, a) => vecinos[a].forEach((b) => vecinos[b].forEach((c) => {
    if (a < b && b < c && vecinos[a].includes(c)) {
      const [A, B, C] = [V[a], V[b], V[c]];
      const pts = [mezcla(A, B, 1 / 3), mezcla(A, B, 2 / 3), mezcla(B, C, 1 / 3), mezcla(B, C, 2 / 3), mezcla(C, A, 1 / 3), mezcla(C, A, 2 / 3)];
      hexagonos.push(cara(ordenar([A[0] + B[0] + C[0], A[1] + B[1] + C[1], A[2] + B[2] + C[2]], pts)));
    }
  })));
  const vis = (x) => x.z > 0.06; // solo las caras que miran al frente (las del borde dejan astillas)
  return `<defs><clipPath id="bola-f"><circle cx="100" cy="100" r="96"/></clipPath></defs><g clip-path="url(#bola-f)">`
    + hexagonos.filter(vis).map((h) => `<path d="${h.d}"/>`).join('')
    + pentagonos.filter(vis).map((p) => `<path d="${p.d}" fill="currentColor"/>`).join('')
    + '</g><circle cx="100" cy="100" r="96"/>';
})();

// ---------- La pelota con volumen ----------
/** cero = true: la bola sola, siempre blanca sobre azul (el cero del saludo de fin de año). */
function pelota(dep, cero = false) {
  const t = (!cero && TEMA[dep]) || TEMA.club;
  const id = `b-${dep}${cero ? '-0' : ''}`;
  // Sobre azul: pelota blanca con costuras azules. Sobre blanco: pelota azul con costuras blancas.
  const [luz, sombra, costura] = t.claro ? ['#4a5ca0', '#141b3d', '#ffffff'] : ['#ffffff', '#aab4dc', t.fondo];
  const defs = `<defs>
      <radialGradient id="${id}-e" cx="34%" cy="28%" r="78%"><stop offset="0" stop-color="${luz}"/><stop offset=".62" stop-color="${luz}" stop-opacity=".93"/><stop offset="1" stop-color="${sombra}"/></radialGradient>
      <radialGradient id="${id}-s" cx="30%" cy="24%" r="85%"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></radialGradient>
      <radialGradient id="${id}-p" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#000" stop-opacity=".35"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
    </defs>`;
  const esfera = (cx, cy, r, dibujo, ancho = 3.2) => `
      <ellipse cx="${cx}" cy="${cy + r * 1.08}" rx="${r * 0.8}" ry="${r * 0.12}" fill="url(#${id}-p)"/>
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${id}-e)"/>
      <g transform="translate(${cx - r} ${cy - r}) scale(${r / 100})" fill="none" stroke="${costura}" stroke-width="${ancho}" stroke-linecap="round" stroke-linejoin="round" style="color:${costura}">${dibujo}</g>
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${id}-s)"/>
      <ellipse cx="${cx - r * 0.38}" cy="${cy - r * 0.42}" rx="${r * 0.2}" ry="${r * 0.11}" transform="rotate(-35 ${cx - r * 0.38} ${cy - r * 0.42})" fill="#fff" opacity="${t.claro ? 0.18 : 0.55}"/>`;
  let cuerpo;
  if (cero && dep !== 'futbol') {
    const hoyo = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="8.5" ry="8.5" fill="${costura}" stroke="none" opacity=".45"/>`;
    const dibujo = {
      hockey: [[100, 100], ...Array.from({ length: 6 }, (_, i) => [100 + 36 * Math.cos(i * 1.0472), 100 + 36 * Math.sin(i * 1.0472)]), ...Array.from({ length: 12 }, (_, i) => [100 + 70 * Math.cos(i * 0.5236 + 0.26), 100 + 70 * Math.sin(i * 0.5236 + 0.26)])].map(([x, y]) => hoyo(x.toFixed(1), y.toFixed(1))).join(''),
      natacion: `<defs><clipPath id="agua"><circle cx="100" cy="100" r="94"/></clipPath></defs><g clip-path="url(#agua)" stroke-width="11">${[56, 86, 116, 146].map((y) => `<path d="M-20 ${y}${' q15 -18 30 0 t30 0'.repeat(4)}"/>`).join('')}</g>`,
    }[dep] || PELOTA[dep];
    cuerpo = esfera(100, 100, 96, dibujo, 5);
  } else if (dep === 'hockey') {
    // Palo cruzado detrás de la bocha (con hoyuelos)
    const hoyos = [[-30, -20], [0, -34], [28, -18], [-14, 8], [16, 10], [-30, 26], [2, 34], [30, 28]].map(([x, y]) => `<circle cx="${100 + x}" cy="${100 + y}" r="5" fill="${costura}" opacity=".5"/>`).join('');
    cuerpo = `<path d="M210 -120 118 150c-10 30-34 48-66 48H-40" fill="none" stroke="${t.texto}" stroke-width="24" stroke-linecap="round" opacity=".9"/>${esfera(150, 150, 70, `<g transform="scale(1)">${hoyos}</g>`, 0)}`;
  } else if (dep === 'natacion') {
    // Ondas en el agua
    cuerpo = [30, 62, 96, 132, 170].map((r, i) => `<circle cx="100" cy="100" r="${r}" fill="none" stroke="${t.texto}" stroke-width="${7 - i}" opacity="${0.9 - i * 0.16}"/>`).join('')
      + `<circle cx="100" cy="100" r="14" fill="${t.texto}"/>`;
  } else {
    cuerpo = esfera(100, 100, 96, dep === 'futbol' ? pelotaFutbol : PELOTA[dep] || '', dep === 'futbol' ? 2.6 : 3.2);
  }
  return `<svg class="bola" viewBox="-60 -60 320 320" aria-hidden="true">${defs}${cuerpo}</svg>`;
}

// ---------- Piezas comunes ----------
function placa(formato, dep, tipo, contenido, { bola = true, banda = 'alta' } = {}) {
  const t = TEMA[dep] || TEMA.club;
  return `<article class="placa d2 ${formato}" data-dep="${esc(dep)}" data-tipo="${tipo}" style="${estilo(dep)};--banda:${t.texto};--banda-texto:${t.fondo}">
      <div class="luz"></div>
      <div class="puntos"></div>
      <svg class="barrido" viewBox="0 0 1080 1920" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><circle cx="1160" cy="1260" r="1020" fill="currentColor" opacity=".05"/><circle cx="1160" cy="1260" r="760" fill="none" stroke="currentColor" stroke-opacity=".09" stroke-width="3"/><circle cx="-120" cy="420" r="300" fill="none" stroke="currentColor" stroke-opacity=".07" stroke-width="3"/></svg>
      ${bola ? pelota(dep) : ''}
      <svg class="ola ${banda}" viewBox="0 0 1080 700" preserveAspectRatio="none" aria-hidden="true"><path d="M0 70C250 10 520 40 760 92S1010 120 1080 60V700H0Z" fill="var(--banda)" opacity=".22"/><path d="M0 150C300 70 600 60 820 112S1020 160 1080 130V700H0Z" fill="var(--banda)"/></svg>
      ${contenido}
    </article>`;
}

const cab = (x) => `<header class="d2-cab">${escudo(x.deporte || 'club')}<div><b>Quilmes Atlético Club</b><span>${x.deporteNombre ? `${icono(x.deporte)}${esc(x.deporteNombre)} · ${esc(x.categoria)}` : esc(x.sub || 'Agenda del Cervecero')}</span></div></header>`;

/** Titular de dos palabras: la primera calada (solo contorno), la segunda llena. */
/** El titular ocupa la columna izquierda: la derecha es de la pelota (salvo en las listas, que no la llevan). */
function titulo(a, b, formato, ancho = 0.6) {
  const w = ANCHO[formato] * ancho, k = K(formato);
  const ta = ajustar(a, 300 * k, w), tb = ajustar(b, 300 * k, w);
  return `<h1 class="d2-titulo"><span class="calado" style="font-size:${ta}px">${esc(a)}</span><span style="font-size:${tb}px">${esc(b)}</span></h1>`;
}

const info = (grande, chica, filas) => `<div class="d2-info">
        <div class="grande">${esc(grande)}${chica ? `<em>${esc(chica)}</em>` : ''}</div>
        <dl>${filas.filter(([, v]) => v).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
      </div>`;
const pie = (der) => `<footer class="d2-pie"><span>${SITIO}</span><span>${esc(der)}</span></footer>`;

// ---------- Tipos ----------
function hoy(p, formato) {
  const w = ANCHO[formato] - 40, k = K(formato);
  const eq = (t, propio) => `<div class="eq${propio ? '' : ' calado'}" style="font-size:${Math.floor(Math.min(190 * k, w / (Math.max(5, String(t).length) * 0.5)))}px">${esc(t)}</div>`;
  const [a, b] = p.esLocal ? [eq(p.propio, true), eq(p.rival, false)] : [eq(p.rival, false), eq(p.propio, true)];
  return placa(formato, p.deporte, 'hoy', `
      ${cab(p)}
      ${titulo('Hoy', 'juega', formato)}
      <div class="d2-cruce">${a}<i class="d2-vs">vs</i>${b}</div>
      ${info(p.hora, p.esLocal ? 'De local' : 'De visitante', [['Cancha', p.lugar], ['Torneo', p.torneo]])}
      ${pie(p.diaCorto)}`);
}

function resultado(x, formato) {
  const k = K(formato);
  const lado = (nombre, goles, propio) => `<div class="lado${propio ? ' propio' : ''}${propio && x.res !== 'P' ? ' gana' : ''}${!propio && x.res === 'P' ? ' gana' : ''}"><b>${esc(goles)}</b><span>${esc(nombre)}</span></div>`;
  const [a, b] = x.esLocal ? [lado(x.propio, x.golesPropio, true), lado(x.rival, x.golesRival, false)] : [lado(x.rival, x.golesRival, false), lado(x.propio, x.golesPropio, true)];
  return placa(formato, x.deporte, 'resultado', `
      ${cab(x)}
      ${titulo('Final', VEREDICTO[x.res], formato)}
      <div class="d2-marcador" style="--t:${Math.round(320 * k)}px">${a}<i>–</i>${b}</div>
      ${info('', x.esLocal ? 'De local' : 'De visitante', [['Torneo', x.torneo], ['Cancha', x.lugar]])}
      ${pie(`${PALABRA[x.res]} ${x.propio}`)}`, { banda: 'media' });
}

function racha(r, formato) {
  const u = r.ultimo;
  return placa(formato, r.deporte, 'racha', `
      ${cab(r)}
      ${titulo('En', 'racha', formato)}
      <div class="d2-racha"><b>${r.valor}</b><div><span>${esc(r.texto)}</span><ol>${r.ultimos.slice(0, 8).reverse().map((x) => `<li class="r-${x}">${esc(x)}</li>`).join('')}</ol></div></div>
      ${info(`${u.golesPropio}-${u.golesRival}`, 'El último', [['Contra', u.rival], ['Torneo', u.torneo]])}
      ${pie(u.diaCorto)}`);
}

function tablaP(tb, formato) {
  const filas = ventanaTabla(tb, formato === 'feed' ? 4 : 6);
  const q = tb.quilmes;
  const reg = tb.deporte === 'basquet' || tb.deporte === 'tenis' ? `${q.pg ?? 0}G ${q.pp ?? 0}P` : `${q.pg ?? 0}G ${q.pe ?? 0}E ${q.pp ?? 0}P`;
  return placa(formato, tb.deporte, 'tabla', `
      ${cab(tb)}
      ${titulo('La', 'tabla', formato)}
      <ol class="d2-tabla"><li class="th"><span></span><span></span><span>PJ</span><span>Pts</span></li>
        ${filas.map((f) => `<li${f.esQuilmes ? ' class="propio"' : ''}><span>${esc(f.pos)}</span><span>${esc(f.equipo)}</span><span>${esc(f.pj ?? '')}</span><span>${esc(f.pts)}</span></li>`).join('')}
      </ol>
      ${info(`${q.pos}°`, `de ${tb.total}`, [['Zona', tb.nombre], ['Campaña', `${q.pts} puntos · ${reg}`]])}
      ${pie(tb.competencia)}`, { bola: true });
}

function jornada(x, formato) {
  const [num, ...resto] = x.nombre.split(' ');
  return placa(formato, x.deporte, 'jornada', `
      ${cab(x)}
      ${titulo(num, resto.join(' ') || 'jornada', formato)}
      <div class="d2-puesto"><b>${esc(x.puesto)}°</b><span>de ${esc(x.equipos)} equipos<br>${esc(x.puntos)} puntos</span></div>
      <ul class="d2-medallas">
        <li><b>${x.oro}</b><span>${x.oro === 1 ? 'Oro' : 'Oros'}</span></li>
        <li><b>${x.plata}</b><span>${x.plata === 1 ? 'Plata' : 'Platas'}</span></li>
        <li><b>${x.bronce}</b><span>${x.bronce === 1 ? 'Bronce' : 'Bronces'}</span></li>
      </ul>
      ${info(String(x.oro + x.plata + x.bronce), 'Medallas', [['Torneo', x.competencia], ['Fecha', x.diaTexto]])}
      ${pie(x.diaCorto)}`);
}

function lista({ modo, desde, hasta, pag, total, todos, items }, formato) {
  const sub = modo === 'resumen' && todos.some((x) => x.tipo === 'partido') ? textoBalance(todos) : `${todos.length} ${todos.length === 1 ? 'partido' : 'partidos'}`;
  const fila = (x) => {
    const [dsem, dnum] = x.diaCorto.split(' ');
    const der = x.tipo === 'jornada' ? `<b>${esc(x.puesto)}°</b>`
      : modo === 'resumen' ? `<b>${x.golesPropio}-${x.golesRival}</b><i class="r-${x.res}">${x.res}</i>`
      : `<b>${esc(x.hora)}</b>`;
    const quien = x.tipo === 'jornada' ? x.competencia : `vs ${x.rival}`;
    const sobre = x.tipo === 'jornada' ? `${x.deporteNombre} · ${x.nombre}` : `${x.deporteNombre} · ${x.categoria}`;
    return `<li><span class="dia"><b>${esc(dnum)}</b>${esc(dsem)}</span>${icono(x.deporte)}<span class="quien"><b style="font-size:${Math.max(26, Math.min(38, Math.floor(500 / (quien.length * 0.56))))}px">${esc(quien)}</b><small>${esc(sobre)}</small></span><span class="der">${der}</span></li>`;
  };
  return placa(formato, 'club', 'lista', `
      ${cab({ sub: rango(desde, hasta) })}
      ${modo === 'agenda' ? titulo('Esta', 'semana', formato, 1) : titulo('La semana', 'pasada', formato, 1)}
      <p class="d2-sub"><b>${esc(rango(desde, hasta))}</b>${esc(sub)}</p>
      <ul class="d2-lista">${items.map(fila).join('')}</ul>
      ${pie(total > 1 ? `${pag + 1} de ${total}` : modo === 'agenda' ? 'Agenda' : 'Resultados')}`, { bola: false, banda: 'baja' });
}

/** Un partido ya anunciado que se pasó de día (o de hora). */
function postergado(x, formato) {
  const w = ANCHO[formato] - 40, k = K(formato);
  const eq = (t, propio) => `<div class="eq${propio ? '' : ' calado'}" style="font-size:${Math.floor(Math.min(170 * k, w / (Math.max(5, String(t).length) * 0.5)))}px">${esc(t)}</div>`;
  const [a, b] = x.esLocal ? [eq(x.propio, true), eq(x.rival, false)] : [eq(x.rival, false), eq(x.propio, true)];
  return placa(formato, x.deporte, 'postergado', `
      ${cab(x)}
      ${x.mismoDia ? titulo('Nuevo', 'horario', formato) : titulo('Nueva', 'fecha', formato)}
      <div class="d2-cruce">${a}<i class="d2-vs">vs</i>${b}</div>
      ${info(x.hora, x.mismoDia ? 'Hoy' : x.diaCorto, [['Estaba para el', `${diaCorto(x.antes)} · ${horaDe(x.antes)} h`], ['Torneo', x.torneo]])}
      ${pie(x.mismoDia ? 'Cambio de horario' : 'Partido postergado')}`);
}

// ---------- Temporada ----------
function temporadaP(t, formato) {
  if (t.tipo === 'tenis') return temporadaTenisP(t, formato);
  if (t.tipo === 'natacion') {
    return placa(formato, t.deporte, 'temporada', `
      ${cab(t)}
      ${titulo('Temporada', t.anio, formato)}
      <div class="d2-puesto"><b>${esc(t.mejorPuesto ?? '–')}°</b><span>mejor puesto<br>por equipos</span></div>
      <ul class="d2-medallas">
        <li><b>${t.oro}</b><span>Oros</span></li>
        <li><b>${t.plata}</b><span>Platas</span></li>
        <li><b>${t.bronce}</b><span>Bronces</span></li>
      </ul>
      ${info(String(t.jornadas), 'Jornadas', [['Torneo', t.competencia], ['Medallas', `${t.oro + t.plata + t.bronce} en total`]])}
      ${pie(`Temporada ${t.anio}`)}`);
  }
  const sinEmpate = t.deporte === 'basquet' || t.deporte === 'tenis';
  const circulos = [['G', t.G, t.G === 1 ? 'Ganado' : 'Ganados'], ...(sinEmpate ? [] : [['E', t.E, t.E === 1 ? 'Empate' : 'Empates']]), ['P', t.P, t.P === 1 ? 'Perdido' : 'Perdidos']];
  const dest = destacados(t).filter(([k]) => k !== 'Invicto').slice(0, 3);
  return placa(formato, t.deporte, 'temporada', `
      ${cab(t)}
      ${titulo('Temporada', t.anio, formato)}
      <div class="d2-puesto">${t.pos ? `<b>${esc(t.pos)}°</b><span>de ${esc(t.total)}<br>${esc(t.zona)}</span>` : `<b>${t.partidos}</b><span>partidos</span>`}</div>
      <ul class="d2-medallas d2-gep">${circulos.map(([r, n, txt]) => `<li class="r-${r}"><b>${n}</b><span>${txt}</span></li>`).join('')}</ul>
      ${info(t.pts != null ? String(t.pts) : String(t.partidos), t.invicto ? 'Invicto' : t.pts != null ? 'Puntos' : 'Partidos', dest)}
      ${pie(`Temporada ${t.anio}`)}`);
}

function temporadaTenisP(t, formato) {
  const fila = (e) => `<li><span class="dia"><b>${esc(e.pos ?? '–')}°</b>de ${esc(e.total ?? '')}</span>${icono('tenis')}<span class="quien"><b style="font-size:${Math.max(26, Math.min(38, Math.floor(500 / (e.categoria.length * 0.56))))}px">${esc(e.categoria)}</b><small>${esc(e.zona)} · ${e.partidos} series</small></span><span class="der"><b>${e.G}-${e.P}</b></span></li>`;
  return placa(formato, 'tenis', 'temporada', `
      ${cab({ deporte: 'tenis', deporteNombre: 'Tenis', categoria: 'Interclub AAT' })}
      ${titulo('Temporada', 'tenis', formato, 1)}
      <p class="d2-sub"><b>${esc(t.anio)}</b>${t.equipos.length} equipos · ${t.G} series ganadas</p>
      <ul class="d2-lista">${t.parte.map(fila).join('')}</ul>
      ${pie(t.paginas > 1 ? `${t.pag + 1} de ${t.paginas}` : `Temporada ${t.anio}`)}`, { bola: false, banda: 'baja' });
}

// ---------- Fixture de la temporada ----------
/** Feed: pag 0 = portada con el debut, 1 y 2 = la primera rueda de a 9. Historia: las 18 fechas juntas. */
function fixture(x, formato) {
  const rueda = x.ida.length;
  if (formato === 'feed' && x.pag === 0) {
    const [debut] = x.ida, casa = x.ida.find((p) => p.local), inter = x.ida.find((p) => p.interzonal);
    const w = ANCHO.feed - 40;
    const eq = (t, propio) => `<div class="eq${propio ? '' : ' calado'}" style="font-size:${Math.floor(Math.min(118, w / (t.length * 0.5)))}px">${esc(t)}</div>`;
    return placa(formato, x.deporte, 'fixture', `
      ${cab(x)}
      ${titulo('Fixture', x.anio, formato)}
      <div class="d2-cruce d2-debut"><p>El debut</p>${debut.local ? eq('Quilmes', true) : eq(debut.rival, false)}<i class="d2-vs">vs</i>${debut.local ? eq(debut.rival, false) : eq('Quilmes', true)}</div>
      ${info(String(x.fechas), 'Fechas', [['Torneo', `${x.competencia} · ${x.zona}`], ['Primer partido de local', `${casa.rival} · fecha ${casa.fecha}`], ['Interzonal', `${inter.rival} · fechas ${inter.fecha} y ${inter.fecha + rueda}`]])}
      ${pie('Deslizá')}`);
  }
  const por = 9, items = formato === 'feed' ? x.ida.slice((x.pag - 1) * por, x.pag * por) : x.ida;
  const fila = (p) => `<li class="${p.local ? 'local' : 'visita'}"><b class="n">${p.fecha}</b><span class="quien"><b>${esc(p.rival)}</b>${p.interzonal ? '<small>Interzonal</small>' : ''}</span><span class="cond">${p.local ? 'Local' : 'Visitante'}</span><span class="vuelta">${p.fecha + rueda}</span></li>`;
  return placa(formato, x.deporte, 'fixture', `
      ${cab(x)}
      <h1 class="d2-titulo d2-fix-t"><span class="calado">Fixture</span><span>${esc(x.anio)}</span></h1>
      <div class="d2-fix-th"><span>Fecha</span><span>Rival</span><span></span><span>Vuelta</span></div>
      <ol class="d2-fix">${items.map(fila).join('')}</ol>
      <p class="d2-fix-nota">En la vuelta se invierte la localía. Días y horarios, a confirmar.</p>
      ${pie(`${x.competencia} · ${x.zona}`)}`, { bola: false, banda: 'baja' });
}

// ---------- Saludo de fin de año ----------
/** "Feliz 2027": el año en dos renglones, con la pelota en lugar del cero. En el Reel la pelota va cambiando de deporte. */
const CEROS = ['futbol', 'basquet', 'tenis', 'hockey', 'natacion', 'futbol'];
function saludo(x, formato) {
  const cifra = (c) => (c === '0' ? `<span class="ceros">${CEROS.map((dep, i) => pelota(dep, true).replace('class="bola" viewBox="-60 -60 320 320"', `class="cero" style="--i:${i}" viewBox="3 3 194 194"`)).join('')}</span>` : `<b>${esc(c)}</b>`);
  const [a, b, c, d] = String(x.anio);
  return placa(formato, 'club', 'saludo', `
      ${cab({ sub: 'Agenda del Cervecero' })}
      <h1 class="d2-saludo" aria-label="Feliz ${esc(x.anio)}"><span class="calado">Feliz</span><span class="fila">${cifra(a)}${cifra(b)}</span><span class="fila">${cifra(c)}${cifra(d)}</span></h1>
      <p class="d2-deseo">${esc(x.frase)}</p>
      ${pie('@agenda.cervecera')}`, { bola: false, banda: 'baja' });
}

// ---------- Destacadas del perfil ----------
/** Portada del círculo de la destacada: solo el ícono del deporte, grande y centrado. */
function portada(x) {
  return `<article class="placa d2 historia portada" data-dep="club" style="${estilo('club')}">
      <div class="luz"></div>
      ${x.deporte === 'futbol'
        // Fútbol: la pelota de verdad (pentágonos y hexágonos), en línea blanca como los otros íconos
        ? `<svg class="ico-portada pelota-portada" viewBox="-8 -8 216 216" aria-hidden="true">${pelotaFutbol}</svg>`
        : `<svg class="ico-portada" viewBox="0 0 24 24" aria-hidden="true">${ICONO[x.deporte] || ''}</svg>`}
    </article>`;
}

const QUE = { natacion: 'Resultados de cada jornada y medallas', tenis: 'Hoy juega, resultados y tablas del Interclub' };
/** Historia de presentación: qué equipos del deporte seguimos. */
function destacada(x, formato) {
  const tenis = x.deporte === 'tenis';
  const edades = tenis ? [...new Set(x.equipos.map((e) => (e.titulo.match(/\+\d+/) || [''])[0]).filter(Boolean))].sort((a, b) => parseInt(a) - parseInt(b)) : [];
  const filas = tenis
    ? `<ul class="d2-chips">${edades.map((e) => `<li>${esc(e)}</li>`).join('')}</ul><p class="d2-nota">Caballeros, todas las categorías del Interclub de la AAT</p>`
    : `<ul class="d2-lista d2-equipos${x.equipos.length > 4 ? ' compacta' : ''}">${x.equipos.map((e) => `<li>${icono(x.deporte)}<span class="quien"><b>${esc(e.titulo)}</b><small>${esc(e.competencia)}</small></span></li>`).join('')}</ul>`;
  return placa(formato, x.deporte, 'destacada', `
      ${cab({ deporte: x.deporte, sub: 'Agenda del Cervecero' })}
      ${titulo('Seguimos', x.deporteNombre, formato, 1)}
      ${filas}
      ${info(String(x.equipos.length), x.equipos.length === 1 ? 'Equipo' : 'Equipos', [['Publicamos', QUE[x.deporte] || 'Hoy juega, resultados, rachas y tablas'], ['Datos', x.fuente.join(' · ')]])}
      ${pie('@agenda.cervecera')}`, { bola: false });
}

// ---------- Portada de la página de Facebook (1640×924; lo importante en la franja del medio) ----------
function portadaFB() {
  const bolas = [['basquet', 'b1'], ['futbol', 'b2'], ['tenis', 'b3'], ['hockey', 'b4']];
  return `<article class="placa d2 portadafb" data-dep="club" style="${estilo('club')};--banda:#fff;--banda-texto:#232f5f">
      <div class="luz"></div>
      <div class="puntos"></div>
      <svg class="barrido" viewBox="0 0 1640 924" preserveAspectRatio="none" aria-hidden="true"><circle cx="1500" cy="700" r="760" fill="currentColor" opacity=".05"/><circle cx="1500" cy="700" r="560" fill="none" stroke="currentColor" stroke-opacity=".1" stroke-width="3"/><circle cx="-80" cy="120" r="320" fill="none" stroke="currentColor" stroke-opacity=".08" stroke-width="3"/></svg>
      ${bolas.map(([dep, c]) => `<div class="pfb-bola ${c}">${pelota(dep)}</div>`).join('')}
      <div class="pfb-texto">
        <header class="d2-cab">${escudo('club')}<div><b>Quilmes Atlético Club</b><span>Agenda del Cervecero</span></div></header>
        <h1 class="d2-titulo"><span class="calado">Todos los partidos</span><span>Todos los deportes</span></h1>
        <p class="pfb-deportes">Fútbol · Básquet · Hockey · Tenis · Natación</p>
        <p class="pfb-web">quilmes-agenda.vercel.app <span>@agenda.cervecera</span></p>
      </div>
    </article>`;
}

export default { hoy, resultado, jornada, racha, tabla: tablaP, lista, postergado, temporada: temporadaP, fixture, saludo, destacada, portada, portadafb: portadaFB };
