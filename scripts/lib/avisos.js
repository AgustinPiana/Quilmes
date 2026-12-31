// Avisos al celular (notificaciones push). Qué avisar y con qué texto: usa el mismo planificador que el bot de
// Instagram (scripts/lib/plan.js), así los horarios, el "marcador firme" y los partidos reprogramados son iguales.
//
//   tipo       cuándo                                         preferencia del celular
//   hoy        día de partido, desde las 9 y antes de empezar  tipos.hoy
//   postergado un partido anunciado cambia de día u hora       tipos.hoy
//   resultado  cuando termina el partido (marcador firme)       tipos.resultado
//   saludo     mensaje único, entre desde y hasta (SALUDOS)     a todos
//
// `log` es el registro de avisos ya mandados ({ clave: { cuando, partido? } }); nunca se avisa dos veces lo mismo.
import { planificar } from './plan.js';
import { partidosDelDia, diaCorto, horaDe } from '../../public/hoy-datos.js';
import { seccion, itemPartido, itemJornada, reprogramado } from '../../public/piezas.js';

/** Mensajes únicos para todos los celulares: salen una sola vez, entre desde y hasta. */
export const SALUDOS = [{
  clave: 'saludo|2027', desde: '2026-12-31T16:55:00-03:00', hasta: '2026-12-31T23:59:00-03:00',
  title: '¡Feliz 2027, Cervecero! 💙🤍', body: 'Gracias por seguir la Agenda este año. Nos vemos en la cancha.', url: '/',
}];

const PALABRA = { G: 'Ganó Quilmes', E: 'Empate', P: 'Perdió Quilmes' };
const cruce = (x) => (x.esLocal ? `${x.propio} vs ${x.rival}` : `${x.rival} vs ${x.propio}`);
const marcador = (x) => (x.esLocal ? `${x.propio} ${x.golesPropio} – ${x.golesRival} ${x.rival}` : `${x.rival} ${x.golesRival} – ${x.golesPropio} ${x.propio}`);

/** Arma el aviso de una placa del plan, o null si ya no corresponde. */
function aviso(pl, datos) {
  const p = pl.params;
  const sec = p.sec ? seccion(datos, p.sec) : null;
  if (p.tipo === 'hoy') {
    const x = partidosDelDia(datos, p.fecha).find((y) => y.secId === p.sec && y.fecha === p.t);
    if (!x) return null;
    return {
      tipo: 'hoy', deporte: x.deporte, partido: pl.meta || null,
      title: `Hoy juega Quilmes · ${x.deporteNombre}`,
      body: `${cruce(x)}, ${x.hora} h · ${x.categoria}${x.lugar ? ` · ${x.lugar}` : ''}`,
      url: `/#${x.deporte}`,
    };
  }
  if (p.tipo === 'resultado') {
    const y = sec?.partidos.find((z) => z.fecha === p.t);
    if (!y) return null;
    const x = itemPartido(sec, y);
    return {
      tipo: 'resultado', deporte: x.deporte,
      title: `${PALABRA[x.res]} · ${x.deporteNombre} ${x.categoria}`,
      body: `Final: ${marcador(x)}`,
      url: `/#${x.deporte}`,
    };
  }
  if (p.tipo === 'jornada') {
    const j = sec?.jornadas?.find((z) => String(z.numero) === String(p.numero));
    if (!j) return null;
    const x = itemJornada(sec, j);
    return {
      tipo: 'resultado', deporte: x.deporte,
      title: `Natación · ${x.nombre}`,
      body: `Quilmes terminó ${x.puesto}° de ${x.equipos} · ${x.oro} oros, ${x.plata} platas y ${x.bronce} bronces`,
      url: '/#natacion',
    };
  }
  if (p.tipo === 'postergado') {
    const y = sec?.partidos.find((z) => z.fecha === p.t);
    const x = y && reprogramado(datos, { sec: p.sec, fecha: p.antes, rival: itemPartido(sec, y).rival });
    if (!x) return null;
    return {
      tipo: 'hoy', deporte: x.deporte,
      title: `${x.mismoDia ? 'Cambio de horario' : 'Partido reprogramado'} · ${x.deporteNombre}`,
      body: `${cruce(x)} pasa al ${diaCorto(x.fecha)}, ${horaDe(x.fecha)} h (estaba para el ${diaCorto(p.antes)})`,
      url: `/#${x.deporte}`,
    };
  }
  return null;
}

/**
 * Avisos que faltan mandar ahora.
 * @returns {Array<{ clave, tipo, deporte, title, body, url, tag, partido }>}
 */
export function avisosPendientes(datos, log = {}, ahora = new Date()) {
  // El planificador mira "lo ya publicado": para los avisos, lo ya avisado cuenta como publicado en todos lados.
  const registro = Object.fromEntries(Object.entries(log).map(([k, v]) => [k, { feed: 'x', historia: 'x', ...(v.partido ? { partido: v.partido } : {}) }]));
  const plan = planificar(datos, registro, ahora, {});
  const out = [];
  for (const pub of plan.publicaciones) {
    if (!['hoy', 'resultado', 'postergado'].includes(pub.tipo)) continue;
    for (const pl of pub.placas) {
      if (log[pl.clave]) continue;
      const a = aviso(pl, datos);
      if (a) out.push({ clave: pl.clave, tag: pl.clave, ...a });
    }
  }
  for (const { desde, hasta, ...s } of SALUDOS) {
    if (!log[s.clave] && ahora >= new Date(desde) && ahora <= new Date(hasta)) out.push({ tipo: 'saludo', tag: s.clave, ...s });
  }
  return out;
}

/** ¿Este celular quiere este aviso? prefs = { deportes: [...], tipos: { hoy, resultado } }; sin prefs, todo. */
export function quiere(prefs, a) {
  if (!prefs || a.tipo === 'saludo') return true;
  if (Array.isArray(prefs.deportes) && !prefs.deportes.includes(a.deporte)) return false;
  if (prefs.tipos && prefs.tipos[a.tipo] === false) return false;
  return true;
}

/** Saca del registro lo de hace más de 40 días (para que no crezca para siempre). */
export function podarLog(log, ahora = new Date()) {
  const corte = ahora.getTime() - 40 * 864e5;
  return Object.fromEntries(Object.entries(log).filter(([, v]) => new Date(v.cuando || 0).getTime() >= corte));
}
