// Futsal: Primera D de AFA, desde Paren La Pelota Futsal (parenlapelotafutsal.com.ar).
// La página es de Next.js y trae los datos embebidos (self.__next_f): la tabla ("pts", "pj"…) y los partidos
// fecha por fecha ({ fecha, matches: [{ homeTeam, awayTeam, homeScore, awayScore, status }] }).
// La fuente NO publica días ni horarios: los partidos van como "Fecha N", sin fecha (la página los muestra
// como "A confirmar" y el bot de Instagram no los anuncia, porque no sabe cuándo se juegan).
// Quilmes se busca solo en las zonas de config.futsal.zonas; si todavía no figura, no se muestra nada.
import { fetchText, limpiar } from '../lib/util.js';

const BASE = 'https://parenlapelotafutsal.com.ar';

/** Une los fragmentos de datos de la página (self.__next_f.push([1,"…"])) en un solo texto. */
export function datosEmbebidos(html) {
  return [...html.matchAll(/self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)/g)].map((m) => JSON.parse(`"${m[1]}"`)).join('');
}

/** Saca el arreglo JSON que empieza justo después de `clave` (por ejemplo `"data":` o `"matchs":`). */
function arregloDespuesDe(texto, clave) {
  const i = texto.indexOf(clave);
  if (i < 0) return null;
  let j = texto.indexOf('[', i + clave.length);
  if (j < 0) return null;
  let prof = 0, enTexto = false, escape = false;
  for (let k = j; k < texto.length; k++) {
    const c = texto[k];
    if (enTexto) { if (escape) escape = false; else if (c === '\\') escape = true; else if (c === '"') enTexto = false; continue; }
    if (c === '"') enTexto = true;
    else if (c === '[') prof++;
    else if (c === ']' && --prof === 0) { try { return JSON.parse(texto.slice(j, k + 1)); } catch { return null; } }
  }
  return null;
}

const esQuilmes = (nombre, patron) => new RegExp(patron, 'i').test(limpiar(nombre));
// Cómo marca la fuente cada partido (visto en 2026): jugado = tiene goles numéricos (status "vs" o "gp");
// goles vacíos = por jugar; "susp" = suspendido; rival "Libre" = fecha libre.
const jugadoEn = (m) => m.status !== 'susp' && Number.isFinite(m.homeScore) && Number.isFinite(m.awayScore);

/** Tabla y partidos de Quilmes a partir de los datos embebidos de una zona (null si Quilmes no está ahí). */
export function parseZona(texto, patron) {
  // Tabla: el primer arreglo "data" con filas que tienen "pts" y "equipo"
  let filas = null;
  for (let desde = 0; ; ) {
    const i = texto.indexOf('"data":[', desde);
    if (i < 0) break;
    const arr = arregloDespuesDe(texto.slice(i), '"data":');
    if (Array.isArray(arr) && arr[0]?.equipo != null && arr[0]?.pts != null) { filas = arr; break; }
    desde = i + 8;
  }
  if (!filas?.some((f) => esQuilmes(f.equipo, patron))) return null;
  const tabla = filas
    .slice().sort((a, b) => b.pts - a.pts || b.dg - a.dg || b.gf - a.gf)
    .map((f, i) => ({ pos: i + 1, equipo: limpiar(f.equipo), pts: f.pts, pj: f.pj, pg: f.pg, pe: f.pe, pp: f.pp, gf: f.gf, gc: f.gc, dif: f.dg, esQuilmes: esQuilmes(f.equipo, patron) }));

  const fechas = arregloDespuesDe(texto, '"matchs":') || [];
  const partidos = [];
  for (const { fecha, matches } of fechas) {
    for (const m of matches || []) {
      const local = esQuilmes(m.homeTeam, patron), visita = esQuilmes(m.awayTeam, patron);
      if (!local && !visita) continue;
      if (/^libre$/i.test(limpiar(local ? m.awayTeam : m.homeTeam))) continue; // fecha libre
      const jugado = jugadoEn(m);
      partidos.push({
        fecha: m.date || null, // la fuente no lo publica (si algún día lo hace, se usa)
        ronda: `Fecha ${fecha}`,
        local: limpiar(m.homeTeam), visitante: limpiar(m.awayTeam), esLocal: local,
        gl: jugado ? m.homeScore : null, gv: jugado ? m.awayScore : null,
        jugado, estado: jugado ? 'Finalizado' : m.status === 'susp' ? 'Suspendido' : 'Programado',
        lugar: m.venue || null,
      });
    }
  }
  return { tabla, partidos };
}

export async function leerFutsal(cfg) {
  for (const z of cfg.zonas) {
    const texto = datosEmbebidos(await fetchText(`${BASE}/${z.ruta}`));
    const r = parseZona(texto, cfg.patronEquipo);
    if (!r) continue;
    return {
      id: cfg.id, deporte: cfg.deporte, deporteNombre: cfg.deporteNombre, titulo: cfg.titulo,
      competencia: `${cfg.competencia} · ${z.nombre}`, descripcion: cfg.descripcion, fuente: 'Paren La Pelota Futsal',
      tabla: { nombre: z.nombre, columnas: ['pts', 'pj', 'pg', 'pe', 'pp', 'gf', 'gc', 'dif'], filas: r.tabla },
      partidos: r.partidos,
    };
  }
  return null; // Quilmes todavía no figura en ninguna zona
}
