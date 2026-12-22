// Junta los datos de todas las fuentes y escribe public/data/quilmes.json.
// Si una fuente falla, conserva lo que había de esa sección y la marca como desactualizada.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { leerAfa } from './sources/afa.js';
import { leerFebamba } from './sources/febamba.js';
import { leerAhba } from './sources/ahba.js';
import { leerPromiedos } from './sources/promiedos.js';
import { leerDatafem } from './sources/datafem.js';
import { leerFenaba } from './sources/fenaba.js';
import { leerAat } from './sources/aat.js';
import { leerFutsal } from './sources/futsal.js';
import { marcarEnJuego } from './lib/envivo.js';
import { guardarArchivo } from './lib/archivo.js';

const RUTA = new URL('../public/data/quilmes.json', import.meta.url);
const config = JSON.parse(await readFile(new URL('../config.json', import.meta.url), 'utf8'));
const zona = config.zonaHoraria;

let anterior = { secciones: [] };
try {
  anterior = JSON.parse(await readFile(RUTA, 'utf8'));
} catch {
  /* primera corrida */
}
const previa = (id) => anterior.secciones?.find((s) => s.id === id);
const ahora = new Date().toISOString();

const secciones = [];
const errores = [];

function agregar(id, resultado) {
  if (resultado.ok) {
    // Cuándo cambió la tabla por última vez: el bot solo publica la tabla si la liga la actualizó después del partido
    // (si la fase terminó y la tabla quedó vieja, no la publica como si fuera la de ahora).
    const vieja = previa(id);
    const tablaCambio = !vieja?.tabla || JSON.stringify(vieja.tabla) !== JSON.stringify(resultado.seccion.tabla)
      ? (vieja ? ahora : null)
      : vieja.tablaCambio ?? null;
    secciones.push({ ...resultado.seccion, actualizado: ahora, desactualizado: false, tablaCambio });
    const s = resultado.seccion;
    console.log(`✔ ${id}: ${s.jornadas ? `${s.jornadas.length} jornadas` : `${s.partidos.length} partidos`}, ${s.tabla?.filas.length ?? 0} equipos en tabla`);
    return;
  }
  errores.push(`${id}: ${resultado.error}`);
  console.error(`✘ ${id}: ${resultado.error}`);
  const vieja = previa(id);
  if (vieja) secciones.push({ ...vieja, desactualizado: true, error: resultado.error });
}

async function intentar(id, fn) {
  try {
    agregar(id, { ok: true, seccion: await fn() });
  } catch (e) {
    agregar(id, { ok: false, error: e.message });
  }
}

await intentar(config.afa.id, () => leerAfa(config.afa, zona));
await intentar(config.reserva.id, () => leerPromiedos(config.reserva, zona));
await intentar(config.femenino.id, () => leerDatafem(config.femenino, zona));
await intentar(config.febamba.id, () => leerFebamba(config.febamba, zona));
// Futsal: mientras Quilmes no figure en la Primera D, no hay sección (y no es un error)
try {
  const s = await leerFutsal(config.futsal);
  if (s) agregar(config.futsal.id, { ok: true, seccion: s });
  else console.log(`… futsal: Quilmes todavía no figura en la Primera D`);
} catch (e) {
  agregar(config.futsal.id, { ok: false, error: e.message });
}
try {
  // "conocidas": los equipos de tenis de la corrida anterior, por si la página del club no responde bien
  const conocidas = anterior.secciones?.filter((x) => x.deporte === 'tenis') || [];
  for (const r of await leerAat({ ...config.tenis, conocidas }, zona, previa)) agregar(r.ok ? r.seccion.id : r.id, r);
} catch (e) {
  // si no se pudo leer la página del club, se conservan las categorías que había
  for (const s of anterior.secciones?.filter((x) => x.deporte === 'tenis') || []) agregar(s.id, { ok: false, error: e.message });
}
await intentar(config.natacion.id, () => leerFenaba(config.natacion, zona, previa(config.natacion.id)));
try {
  for (const r of await leerAhba(config.ahba, zona)) agregar(r.ok ? r.seccion.id : r.id, r);
} catch (e) {
  for (const t of config.ahba.torneos) agregar(t.id, { ok: false, error: e.message });
}

// Marcadores en vivo: hasta que pase la duración del partido no cuentan como resultado (FEBAMBA no distingue parcial de final)
const enJuego = marcarEnJuego(secciones, anterior.secciones || [], new Date(ahora));
if (enJuego) console.log(`… ${enJuego} partido(s) en juego: el marcador todavía no cuenta como resultado.`);

await mkdir(new URL('../public/data/', import.meta.url), { recursive: true });
await writeFile(RUTA, JSON.stringify({ generado: ahora, secciones, errores }, null, 2) + '\n');
// Archivo por año (para consultar la temporada cuando ya pasó). Si falla, no frena la actualización.
try {
  console.log(`Archivo: ${(await guardarArchivo(secciones, new URL('../public/data/archivo/', import.meta.url))).join(', ')}`);
} catch (e) {
  console.error(`✘ archivo: ${e.message}`);
}
console.log(`Listo: ${secciones.length} secciones, ${errores.length} errores.`);

// Falla el proceso solo si no se pudo leer ninguna fuente.
if (secciones.every((s) => s.desactualizado)) process.exit(1);
