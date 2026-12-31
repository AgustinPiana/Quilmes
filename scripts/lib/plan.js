// Qué tiene que publicar el bot ahora. Función pura: datos + registro de lo publicado + hora → publicaciones pendientes.
//
// Cada placa tiene una clave única. El registro (public/hoy/publicado.json) guarda por clave el id de la historia
// y del posteo, así que nada se publica dos veces aunque el bot corra muchas veces por día.
//
//   Pieza       Cuándo                                          Historia  Posteo
//   hoy         día de partido, 9 a 21 h, antes de que empiece   sí        sí (carrusel)
//   resultado   hasta 30 horas después del partido               sí        sí (carrusel)
//   jornada     natación: hasta 10 días después de la jornada    sí        sí
//   racha       al llegar a 3, 5, 7, 10… ganados / 5, 8, 10… inv sí        sí
//   agenda      lunes de 9 a 21 h: lo que se juega en la semana  sí        sí (carrusel)
//   resumen     lunes desde las 12 h: los resultados de la semana sí       sí (carrusel)
//   tabla       después de cada fecha, con la tabla actualizada  sí        sí
//   postergado  si un partido ya anunciado cambia de día u hora  sí        sí
//   temporada   balance del año de cada equipo, en los días de config (instagram.temporada), uno por día
//   fixture     una sola vez, entre desde y hasta de config       sí        sí (carrusel)
//   saludo      feliz año: una sola vez, entre desde y hasta      sí        sí
//
// Los tipos de config.instagram.reels van al feed como Reel (video) cuando son una sola placa.
import { partidosDelDia, textoPublicacion, diaDe } from '../../public/hoy-datos.js';
import { firme } from './envivo.js';
import {
  sumarDias, diaSemana, lunesDe, esNatacion, reprogramado, resultadosEntre, agendaEntre, racha, esHito, tabla, ultimoJugado,
  textoResultados, textoResumen, textoAgenda, textoRachas, textoTablas, textoPostergados, temporada, temporadaTenis, temporadaTerminada, textoTemporada, seccion, TENIS_POR_PAGINA,
} from '../../public/piezas.js';

const TZ = 'America/Argentina/Buenos_Aires';
const HORA = 3600e3;
/** Filas por placa en las listas (agenda y resumen). */
export const POR_PAGINA = { historia: 8, feed: 5 };
const PRIORIDAD = { postergado: 0, hoy: 1, resultado: 2, racha: 3, agenda: 4, resumen: 5, tabla: 6, temporada: 7, fixture: 8, saludo: 9 };

export const horaAR = (ahora) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' }).format(ahora));

/** Nombre de archivo a partir de la clave. */
export const slug = (clave) => clave.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/**
 * El registro viejo guardaba "Hoy juega" por día: { "2026-11-30": { feed, historias: [...] } }.
 * Esos días se toman como completos.
 */
const hoyViejo = (registro, dia) => !!registro[dia]?.feed;

/** ¿Falta algo de esta placa? */
function faltan(registro, placa) {
  const r = registro[placa.clave] || {};
  return { historia: placa.formatos.includes('historia') && !r.historia, feed: placa.formatos.includes('feed') && !r.feed };
}

function paginas(items, formato) {
  const n = POR_PAGINA[formato];
  return Array.from({ length: Math.ceil(items.length / n) }, (_, i) => i);
}

/**
 * @param datos     public/data/quilmes.json
 * @param registro  public/hoy/publicado.json
 * @param ahora     Date
 * @param opciones  { hoy: 'AAAA-MM-DD' } fuerza solo el "Hoy juega" de ese día (botón manual), sin mirar la hora.
 * @returns {{ dia: string, publicaciones: Array<{ tipo, prioridad, caption, placas: Array<{ clave, archivo, params, formatos }> }> }}
 */
export function planificar(datos, registro = {}, ahora = new Date(), opciones = {}) {
  const dia = opciones.hoy || diaDe(ahora);
  const hora = horaAR(ahora);
  const t = ahora.getTime();
  const pubs = [];
  const agregar = (tipo, caption, placas) => {
    const pendientes = placas.filter((p) => { const f = faltan(registro, p); return f.historia || f.feed; });
    if (pendientes.length) pubs.push({ tipo, prioridad: PRIORIDAD[tipo], caption, placas: pendientes.map((p) => ({ ...p, archivo: slug(p.clave) })) });
  };

  // ---- Hoy juega Quilmes ----
  if (opciones.hoy || (hora >= 9 && hora <= 21)) {
    const partidos = partidosDelDia(datos, dia);
    const falta = opciones.hoy ? partidos : partidos.some((p) => new Date(p.fecha).getTime() > t) ? partidos : [];
    if (falta.length && !hoyViejo(registro, dia)) {
      // Si el posteo del día ya salió (con los partidos que había a la mañana), los que se agreguen después van solo en historia.
      const claves = falta.map((p) => `hoy|${dia}|${p.secId}|${p.fecha}`);
      const yaHayPosteo = claves.some((c) => registro[c]?.feed);
      agregar('hoy', textoPublicacion(falta), falta.map((p, i) => ({
        clave: claves[i],
        params: { tipo: 'hoy', fecha: dia, sec: p.secId, t: p.fecha },
        meta: { sec: p.secId, fecha: p.fecha, rival: p.rival }, // para avisar si después lo reprograman
        formatos: yaHayPosteo && !registro[claves[i]]?.feed ? ['historia'] : ['historia', 'feed'],
      })));
    }
  }
  if (opciones.hoy) return { dia, publicaciones: pubs };

  // De 1 a 8 de la mañana no se publica nada.
  if (hora >= 1 && hora < 9) return { dia, publicaciones: [] };

  // ---- Partido anunciado que después se reprogramó: historia avisando la fecha (u hora) nueva ----
  const anunciados = Object.values(registro).map((r) => r?.partido).filter((m) => m && diaDe(m.fecha) >= sumarDias(dia, -2));
  const movidos = anunciados.map((m) => reprogramado(datos, m)).filter(Boolean);
  agregar('postergado', textoPostergados(movidos), movidos.map((x) => ({
    clave: `postergado|${x.secId}|${x.antes}|${x.fecha}`,
    params: { tipo: 'postergado', sec: x.secId, t: x.fecha, antes: x.antes },
    formatos: ['historia', 'feed'],
  })));

  // ---- Resultados ----
  const recientes = resultadosEntre(datos, sumarDias(dia, -10), dia).filter((x) => {
    const pasaron = t - new Date(x.fecha).getTime();
    // el marcador tiene que estar firme (igual en dos actualizaciones): algunas fuentes muestran el parcial en vivo
    return x.tipo === 'jornada' ? pasaron < 10 * 24 * HORA : pasaron > 0 && pasaron < 30 * HORA && firme(x.marcadorDesde, ahora);
  });
  agregar('resultado', textoResultados(recientes), recientes.map((x) => x.tipo === 'jornada'
    ? { clave: `jornada|${x.secId}|${x.numero}`, params: { tipo: 'jornada', sec: x.secId, numero: x.numero }, formatos: ['historia', 'feed'] }
    : { clave: `resultado|${x.secId}|${x.fecha}`, params: { tipo: 'resultado', sec: x.secId, t: x.fecha }, formatos: ['historia', 'feed'] }));

  // ---- Rachas (solo justo después del partido que la estira) ----
  const rachas = (datos.secciones || []).map(racha).filter((r) => r && esHito(r) && t - new Date(r.ultimo.fecha).getTime() < 30 * HORA && firme(r.ultimo.marcadorDesde, ahora));
  agregar('racha', textoRachas(rachas), rachas.map((r) => ({
    clave: `racha|${r.secId}|${r.tipo}|${r.valor}|${r.ultimo.fecha}`,
    params: { tipo: 'racha', sec: r.secId },
    formatos: ['historia', 'feed'],
  })));

  // ---- Agenda de la semana (lunes) ----
  if (diaSemana(dia) === 1 && hora >= 9 && hora <= 21) {
    const hasta = sumarDias(dia, 6);
    const items = agendaEntre(datos, dia, hasta);
    if (items.length) {
      agregar('agenda', textoAgenda(items, dia, hasta), ['historia', 'feed'].flatMap((f) => paginas(items, f).map((pag) => ({
        clave: `agenda|${dia}|${f}|${pag + 1}`,
        params: { tipo: 'lista', modo: 'agenda', desde: dia, hasta, pag },
        formatos: [f],
      }))));
    }
  }

  // ---- Resumen de la semana que pasó (lunes, desde el mediodía) ----
  if (diaSemana(dia) === 1 && hora >= 12) {
    const desde = sumarDias(lunesDe(dia), -7), hasta = sumarDias(desde, 6);
    const items = resultadosEntre(datos, desde, hasta);
    if (items.length) {
      agregar('resumen', textoResumen(items, desde, hasta), ['historia', 'feed'].flatMap((f) => paginas(items, f).map((pag) => ({
        clave: `resumen|${desde}|${f}|${pag + 1}`,
        params: { tipo: 'lista', modo: 'resumen', desde, hasta, pag },
        formatos: [f],
      }))));
    }
  }

  // ---- Tablas (solo historia), cuando ya incluyen el último partido ----
  const tablas = (datos.secciones || []).filter((s) => !esNatacion(s)).map((s) => ({ s, tb: tabla(s), ult: ultimoJugado(s) }))
    .filter(({ s, tb, ult }) => tb && ult && t - new Date(ult.fecha).getTime() < 30 * HORA && ult.dia >= sumarDias(dia, -2)
      // la liga tiene que haber actualizado la tabla después del partido (si no, es la de antes o la de una fase terminada)
      && s.tablaCambio && new Date(s.tablaCambio).getTime() > new Date(ult.fecha).getTime()
      // y junto con el resultado (que espera el marcador firme): primero el resultado, después la tabla
      && firme(ult.marcadorDesde, ahora));
  agregar('tabla', textoTablas(tablas.map(({ tb }) => tb)), tablas.map(({ s, tb }) => ({
    clave: `tabla|${s.id}|${tb.quilmes.pj ?? tb.quilmes.pts}`,
    params: { tipo: 'tabla', sec: s.id },
    formatos: ['historia', 'feed'],
  })));

  // ---- Serie "Temporada": una entrega por día elegido, en orden, de equipos que ya terminaron ----
  const ct = opciones.config?.temporada;
  if (ct?.orden?.length && dia >= ct.desde && (ct.dias || []).includes(diaSemana(dia)) && hora >= 12) {
    const claveT = (id) => `temporada|${ct.anio}|${id}`;
    // Registros de una entrega (tenis tiene una por página y formato: "temporada|2026|tenis|feed|1")
    const registros = (id) => Object.keys(registro).filter((k) => k === claveT(id) || k.startsWith(`${claveT(id)}|`));
    const completo = (k) => (k.includes('|feed|') ? registro[k].feed : k.includes('|historia|') ? registro[k].historia : registro[k].feed && registro[k].historia);
    const hecha = (id) => registros(id).length > 0 && registros(id).every(completo);
    const empezada = (id) => registros(id).length > 0 && !hecha(id);
    const salioHoy = ct.orden.some((id) => registros(id).some((k) => diaDe(new Date(registro[k].cuando || 0)) === dia));
    const lista = (id) => (id === 'tenis'
      ? (datos.secciones || []).filter((s) => s.deporte === 'tenis').every(temporadaTerminada) && temporadaTenis(datos)
      : seccion(datos, id) && temporadaTerminada(seccion(datos, id)) && temporada(seccion(datos, id)));
    // La próxima que falta; si hoy ya salió una, solo se completa la que haya quedado a medio publicar.
    const id = ct.orden.find((x) => !hecha(x) && (!salioHoy || empezada(x)) && lista(x));
    if (id) {
      const t = lista(id);
      const placas = id === 'tenis'
        ? ['historia', 'feed'].flatMap((f) => Array.from({ length: Math.ceil(t.equipos.length / TENIS_POR_PAGINA[f]) }, (_, pag) => pag).map((pag) => ({ clave: `${claveT(id)}|${f}|${pag + 1}`, params: { tipo: 'temporada', sec: 'tenis', pag }, formatos: [f] })))
        : [{ clave: claveT(id), params: { tipo: 'temporada', sec: id }, formatos: ['historia', 'feed'] }];
      agregar('temporada', textoTemporada(t), placas);
    }
  }

  // ---- Fixture de la temporada nueva: posteo único, programado en config (instagram.fixture) ----
  const fx = opciones.config?.fixture;
  if (fx && t >= new Date(fx.desde).getTime() && t <= new Date(fx.hasta).getTime()) {
    const placaFx = (formato, pag) => ({ clave: `fixture|${fx.anio}|${fx.sec}|${formato}|${pag + 1}`, params: { tipo: 'fixture', anio: fx.anio, sec: fx.sec, pag }, formatos: [formato] });
    agregar('fixture', fx.texto, [placaFx('historia', 0), ...[0, 1, 2].map((pag) => placaFx('feed', pag))]);
  }

  // ---- Saludo de fin de año: posteo único, programado en config (instagram.saludo) ----
  const sl = opciones.config?.saludo;
  if (sl && t >= new Date(sl.desde).getTime() && t <= new Date(sl.hasta).getTime()) {
    agregar('saludo', sl.texto, [{ clave: `saludo|${sl.anio}`, params: { tipo: 'saludo', anio: sl.anio, frase: sl.frase }, formatos: ['historia', 'feed'] }]);
  }

  // Reels: en los tipos elegidos, si el posteo es de una sola placa, va como video
  const reels = opciones.config?.reels || [];
  for (const p of pubs) {
    const feed = p.placas.filter((pl) => pl.formatos.includes('feed'));
    if (reels.includes(p.tipo) && feed.length === 1) feed[0].reel = true;
  }

  return { dia, publicaciones: pubs.sort((a, b) => a.prioridad - b.prioridad) };
}

/** Lo que falta publicar de una placa según el registro actual (se vuelve a mirar justo antes de publicar). */
export { faltan };
