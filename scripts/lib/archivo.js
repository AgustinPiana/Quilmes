// Archivo por temporada: guarda cada equipo en public/data/archivo/<año>.json, para consultarlo cuando arranca la siguiente.
// Se va escribiendo solo en cada actualización; cuando la fuente pasa a los partidos del año nuevo, el año anterior
// queda como estaba. Nunca se borra un equipo y nunca se pisa con menos información que la que ya había.
import { readFile, writeFile, mkdir } from 'node:fs/promises';

/** Año de la temporada: el que tiene más fechas jugadas o programadas. null si todavía no hay ninguna. */
export function anioDe(sec) {
  const cuenta = {};
  for (const x of [...(sec.partidos || []), ...(sec.jornadas || [])]) {
    const a = x.fecha?.slice(0, 4);
    if (a) cuenta[a] = (cuenta[a] || 0) + 1;
  }
  return Object.entries(cuenta).sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0]))[0]?.[0] ?? null;
}

const jugados = (s) => (s.partidos || []).filter((p) => p.jugado).length + (s.jornadas || []).length;
const enTabla = (s) => (s.tabla?.filas || []).reduce((n, f) => n + (Number(f.pj) || Number(f.pts) || 0), 0);

/** Sin los campos de la corrida: así el archivo solo cambia cuando cambian los datos. */
function limpiar(sec) {
  const s = { ...sec };
  for (const k of ['actualizado', 'desactualizado', 'tablaCambio', 'error']) delete s[k];
  return { ...s, partidos: (sec.partidos || []).map((p) => { const q = { ...p }; delete q.marcadorDesde; return q; }) };
}

/** Suma las secciones de hoy a los archivos por año: { 2026: { anio, secciones } } → uno nuevo. */
export function archivar(archivos, secciones) {
  const res = structuredClone(archivos);
  for (const sec of secciones) {
    const anio = anioDe(sec);
    if (!anio || !jugados(sec)) continue; // sin nada jugado todavía no hay qué guardar
    const a = (res[anio] ??= { anio: Number(anio), secciones: [] });
    const i = a.secciones.findIndex((s) => s.id === sec.id);
    const nueva = limpiar(sec);
    if (i < 0) { a.secciones.push(nueva); continue; }
    const vieja = a.secciones[i];
    if (jugados(nueva) < jugados(vieja)) continue; // la fuente se vació o respondió a medias
    if (enTabla(nueva) < enTabla(vieja)) nueva.tabla = vieja.tabla; // la liga ya puso la tabla en cero
    a.secciones[i] = nueva;
  }
  return res;
}

const leer = async (url, d) => {
  try { return JSON.parse(await readFile(url, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return d; throw e; }
};

/** Actualiza los archivos en disco. `carpeta` es una URL terminada en "/". */
export async function guardarArchivo(secciones, carpeta) {
  await mkdir(carpeta, { recursive: true });
  const indice = await leer(new URL('indice.json', carpeta), { anios: [] });
  const anios = [...new Set([...indice.anios.map(String), ...secciones.map(anioDe).filter(Boolean)])];
  const antes = {};
  for (const a of anios) {
    const f = await leer(new URL(`${a}.json`, carpeta), null);
    if (f) antes[a] = f;
  }
  const despues = archivar(antes, secciones);
  for (const [a, f] of Object.entries(despues)) await writeFile(new URL(`${a}.json`, carpeta), JSON.stringify(f, null, 1) + '\n');
  await writeFile(new URL('indice.json', carpeta), JSON.stringify({ anios: Object.keys(despues).map(Number).sort((a, b) => b - a) }) + '\n');
  return Object.keys(despues);
}
