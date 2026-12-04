// Piezas del bot de Instagram además de "Hoy juega": resultados, agenda y resumen de la semana, rachas y tablas.
// Lo usan la placa (public/placa.js, en el navegador) y el bot (scripts/, en Node). Solo datos y textos: nada de HTML.
import { nombre, diaDe, horaDe, diaTexto, diaCorto } from './hoy-datos.js';

export const SITIO = 'quilmes-agenda.vercel.app';
export const ETIQUETAS = '#Quilmes #ElDecano #QuilmesAC';

// ---------- Fechas (días como AAAA-MM-DD, hora argentina) ----------
export const sumarDias = (dia, n) => { const d = new Date(`${dia}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
/** 0 = domingo … 6 = sábado */
export const diaSemana = (dia) => new Date(`${dia}T12:00:00Z`).getUTCDay();
export const lunesDe = (dia) => sumarDias(dia, -((diaSemana(dia) + 6) % 7));
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESES_LARGOS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const dm = (dia) => { const [, m, d] = dia.split('-').map(Number); return { d, m: m - 1 }; };
/** "30 nov – 6 dic" o "1 – 7 dic" */
export function rango(desde, hasta) {
  const a = dm(desde), b = dm(hasta);
  return a.m === b.m ? `${a.d} – ${b.d} ${MESES[b.m]}` : `${a.d} ${MESES[a.m]} – ${b.d} ${MESES[b.m]}`;
}
/** "del 30 de noviembre al 6 de diciembre" */
export function rangoLargo(desde, hasta) {
  const a = dm(desde), b = dm(hasta);
  return a.m === b.m ? `del ${a.d} al ${b.d} de ${MESES_LARGOS[b.m]}` : `del ${a.d} de ${MESES_LARGOS[a.m]} al ${b.d} de ${MESES_LARGOS[b.m]}`;
}

// ---------- Partidos ----------
export const esNatacion = (sec) => Array.isArray(sec.jornadas);
export const seccion = (datos, id) => (datos.secciones || []).find((s) => s.id === id) || null;

export function resultado(p) {
  if (!p.jugado || p.gl == null || p.gv == null) return null;
  const propio = p.esLocal ? p.gl : p.gv, otro = p.esLocal ? p.gv : p.gl;
  return propio > otro ? 'G' : propio < otro ? 'P' : 'E';
}

const base = (sec) => ({ secId: sec.id, deporte: sec.deporte, deporteNombre: sec.deporteNombre, categoria: sec.titulo, competencia: sec.competencia });

/** Un partido listo para mostrar: nombres prolijos, Quilmes siempre como "Quilmes" (o "Quilmes B"…). */
export function itemPartido(sec, p) {
  const n = nombre(p.esLocal ? p.local : p.visitante);
  const r = resultado(p);
  return {
    ...base(sec),
    tipo: 'partido',
    propio: /^quilmes/i.test(n) ? n : 'Quilmes',
    rival: nombre(p.esLocal ? p.visitante : p.local),
    esLocal: !!p.esLocal,
    fecha: p.fecha,
    dia: p.fecha ? diaDe(p.fecha) : null,
    hora: p.fecha ? horaDe(p.fecha) : '',
    diaCorto: p.fecha ? diaCorto(p.fecha) : '',
    diaTexto: p.fecha ? diaTexto(p.fecha) : '',
    lugar: p.lugar ? nombre(p.lugar) : '',
    torneo: [sec.competencia, p.ronda].filter(Boolean).join(' · '),
    ronda: p.ronda || '',
    res: r,
    marcadorDesde: p.marcadorDesde || null,
    golesPropio: r ? (p.esLocal ? p.gl : p.gv) : null,
    golesRival: r ? (p.esLocal ? p.gv : p.gl) : null,
  };
}

/** Una jornada de natación (el resultado de Quilmes en esa fecha del torneo por equipos). */
export function itemJornada(sec, j) {
  return {
    ...base(sec),
    tipo: 'jornada',
    numero: j.numero,
    nombre: j.nombre,
    fecha: j.fecha,
    dia: diaDe(j.fecha),
    diaCorto: diaCorto(j.fecha),
    diaTexto: diaTexto(j.fecha),
    puesto: j.puesto, equipos: j.equipos, puntos: j.puntos,
    oro: j.oro || 0, plata: j.plata || 0, bronce: j.bronce || 0,
  };
}

const enRango = (x, desde, hasta) => x.dia && x.dia >= desde && x.dia <= hasta;
const porFecha = (a, b) => (a.fecha || '').localeCompare(b.fecha || '') || a.deporte.localeCompare(b.deporte);

/** Resultados (partidos jugados y jornadas de natación) entre dos días, inclusive. */
export function resultadosEntre(datos, desde, hasta) {
  const out = [];
  for (const sec of datos.secciones || []) {
    if (esNatacion(sec)) out.push(...sec.jornadas.map((j) => itemJornada(sec, j)).filter((x) => enRango(x, desde, hasta)));
    else out.push(...(sec.partidos || []).filter((p) => resultado(p) && p.fecha).map((p) => itemPartido(sec, p)).filter((x) => enRango(x, desde, hasta)));
  }
  return out.sort(porFecha);
}

/** Partidos por jugar entre dos días, inclusive. */
export function agendaEntre(datos, desde, hasta) {
  const out = [];
  for (const sec of datos.secciones || []) {
    if (esNatacion(sec)) continue;
    out.push(...(sec.partidos || []).filter((p) => !p.jugado && p.fecha).map((p) => itemPartido(sec, p)).filter((x) => enRango(x, desde, hasta)));
  }
  return out.sort(porFecha);
}

/** Jugados de la sección con fecha, del más reciente al más viejo. */
const jugados = (sec) => (sec.partidos || []).filter((p) => resultado(p) && p.fecha).sort((a, b) => b.fecha.localeCompare(a.fecha));

/**
 * Racha buena vigente: victorias seguidas (desde 3) o partidos sin perder (desde 4).
 * Solo las buenas: la cuenta es de hinchas, no publica rachas malas.
 */
export function racha(sec) {
  if (esNatacion(sec)) return null;
  const js = jugados(sec);
  if (!js.length) return null;
  const rs = js.map(resultado);
  const seguidos = (ok) => { let n = 0; for (const r of rs) { if (!ok(r)) break; n++; } return n; };
  const ganados = seguidos((r) => r === 'G');
  const invicto = seguidos((r) => r !== 'P');
  const ultimo = itemPartido(sec, js[0]);
  if (ganados >= 3) return { ...base(sec), tipo: 'ganados', valor: ganados, texto: 'victorias seguidas', ultimos: rs.slice(0, ganados), ultimo };
  if (invicto >= 4) return { ...base(sec), tipo: 'invicto', valor: invicto, texto: 'partidos sin perder', ultimos: rs.slice(0, invicto), ultimo };
  return null;
}

/** Para no publicar la misma racha todas las semanas: solo en estos números (y después cada 5). */
export function esHito({ tipo, valor }) {
  const hitos = tipo === 'ganados' ? [3, 5, 7, 10] : [5, 8, 10];
  return hitos.includes(valor) || (valor > 10 && valor % 5 === 0);
}

/** Tabla de la sección con la fila de Quilmes. */
export function tabla(sec) {
  const filas = sec.tabla?.filas || [];
  const quilmes = filas.find((f) => f.esQuilmes);
  if (esNatacion(sec) || !quilmes) return null;
  return { ...base(sec), nombre: sec.tabla.nombre, filas: filas.map((f) => ({ ...f, equipo: f.esQuilmes ? 'Quilmes' : nombre(f.equipo) })), quilmes, total: filas.length };
}

/** Hasta `n` filas de la tabla, con Quilmes siempre adentro (arriba de todo si está entre los primeros). */
export function ventanaTabla(t, n) {
  if (t.filas.length <= n) return t.filas;
  const i = t.filas.indexOf(t.filas.find((f) => f.esQuilmes));
  const desde = Math.max(0, Math.min(i - Math.floor(n / 2), t.filas.length - n));
  return t.filas.slice(desde, desde + n);
}

/**
 * Un partido que se anunció en "Hoy juega" ({ sec, fecha, rival }) ¿se reprogramó? Devuelve el partido en su
 * fecha nueva (mismo equipo y mismo rival, todavía sin jugar), o null si sigue igual o si no aparece en ningún lado
 * (por las dudas no se avisa nada si el partido simplemente desapareció de la fuente).
 */
export function reprogramado(datos, anunciado) {
  const sec = seccion(datos, anunciado.sec);
  if (!sec || esNatacion(sec)) return null;
  const mismos = (sec.partidos || []).map((p) => itemPartido(sec, p)).filter((x) => x.rival === anunciado.rival);
  if (mismos.some((x) => x.fecha === anunciado.fecha)) return null;
  const nuevo = mismos.filter((x) => !x.res && x.fecha && x.fecha > anunciado.fecha).sort((a, b) => a.fecha.localeCompare(b.fecha))[0];
  if (!nuevo) return null;
  return { ...nuevo, antes: anunciado.fecha, mismoDia: diaDe(nuevo.fecha) === diaDe(anunciado.fecha) };
}

export const ultimoJugado = (sec) => { const p = jugados(sec)[0]; return p ? itemPartido(sec, p) : null; };

// ---------- Textos de las publicaciones ----------
const PALABRA = { G: 'Ganó', E: 'Empató', P: 'Perdió' };
const marcador = (x) => (x.esLocal ? `${x.propio} ${x.golesPropio} – ${x.golesRival} ${x.rival}` : `${x.rival} ${x.golesRival} – ${x.golesPropio} ${x.propio}`);
const lineaResultado = (x) => x.tipo === 'jornada'
  ? `${x.deporteNombre} · ${x.competencia}\n${x.nombre}: puesto ${x.puesto} de ${x.equipos}, ${x.puntos} puntos. Medallas: ${x.oro} de oro, ${x.plata} de plata y ${x.bronce} de bronce.`
  : `${x.deporteNombre} · ${x.categoria}\n${marcador(x)}. ${PALABRA[x.res]} ${x.propio}.`;
/** Agrega el punto final si el texto no termina ya en punto ("S.I.T.A.S."). */
const punto = (t) => (/.$/.test(t) ? t : `${t}.`);
const cierre = `Fixture, resultados y tablas de todos los deportes: ${SITIO}\n\n${ETIQUETAS}`;

export function textoResultados(items) {
  if (!items.length) return '';
  const dias = [...new Set(items.map((x) => x.diaTexto))];
  const cab = dias.length === 1 ? `Así le fue a Quilmes, ${dias[0]}.` : 'Así le fue a Quilmes.';
  return `${cab}\n\n${items.map(lineaResultado).join('\n\n')}\n\n${cierre}`;
}

export function balance(items) {
  const ps = items.filter((x) => x.tipo === 'partido');
  const n = (r) => ps.filter((x) => x.res === r).length;
  return { G: n('G'), E: n('E'), P: n('P'), partidos: ps.length };
}
const plural = (n, uno, muchos) => `${n} ${n === 1 ? uno : muchos}`;
export function textoBalance(items) {
  const b = balance(items);
  return [b.G && plural(b.G, 'ganado', 'ganados'), b.E && plural(b.E, 'empate', 'empates'), b.P && plural(b.P, 'perdido', 'perdidos')].filter(Boolean).join(', ');
}

export function textoResumen(items, desde, hasta) {
  if (!items.length) return '';
  const bal = textoBalance(items);
  return `La semana de Quilmes, ${rangoLargo(desde, hasta)}${bal ? `: ${bal}` : ''}.\n\n${items.map(lineaResultado).join('\n\n')}\n\n${cierre}`;
}

export function textoAgenda(items, desde, hasta) {
  if (!items.length) return '';
  const lineas = items.map((x) => `${x.diaCorto.replace(/^./, (c) => c.toUpperCase())}, ${x.hora} h · ${x.deporteNombre} ${x.categoria}\n${x.esLocal ? `${x.propio} vs ${x.rival}` : `${x.rival} vs ${x.propio}`}`);
  return `Esta semana juega Quilmes, ${rangoLargo(desde, hasta)}.\n\n${lineas.join('\n\n')}\n\n${cierre}`;
}

export function textoRachas(rachas) {
  if (!rachas.length) return '';
  const lineas = rachas.map((r) => `${r.deporteNombre} · ${r.categoria}: ${r.valor} ${r.texto}. El último, ${punto(marcador(r.ultimo))}`);
  return `Quilmes en racha.\n\n${lineas.join('\n\n')}\n\n${cierre}`;
}

export function textoTablas(tablas) {
  if (!tablas.length) return '';
  const lineas = tablas.map((tb) => `${tb.deporteNombre} · ${tb.categoria}: Quilmes está ${tb.quilmes.pos}° de ${tb.total} en ${tb.nombre}, con ${tb.quilmes.pts} puntos.`);
  return `Así están las tablas.\n\n${lineas.join('\n\n')}\n\n${cierre}`;
}

export function textoPostergados(items) {
  if (!items.length) return '';
  const lineas = items.map((x) => {
    const cruce = x.esLocal ? `${x.propio} vs ${x.rival}` : `${x.rival} vs ${x.propio}`;
    return x.mismoDia
      ? `${x.deporteNombre} · ${x.categoria}\n${cruce}: cambió el horario, ahora es a las ${x.hora} h.`
      : `${x.deporteNombre} · ${x.categoria}\n${cruce} se pasó al ${x.diaTexto}, a las ${x.hora} h.`;
  });
  const cab = items.every((x) => x.mismoDia) ? 'Cambio de horario.' : 'Partido reprogramado.';
  return `${cab}\n\n${lineas.join('\n\n')}\n\n${cierre}`;
}
