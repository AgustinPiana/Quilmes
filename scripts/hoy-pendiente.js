// ¿Hay que disparar el bot "Hoy juega Quilmes"? Lo usa la tarea "Actualizar datos" (que corre con cron-job.org
// y es confiable) para no depender de los horarios de GitHub, que se saltean seguido.
// Escribe "publicar=si" o "publicar=no" (formato de salida de GitHub Actions) y el motivo.
import { readFile } from 'node:fs/promises';
import { partidosDelDia } from '../public/hoy-datos.js';

const TZ = 'America/Argentina/Buenos_Aires';
const ahora = new Date();
const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(ahora);
const hora = Number(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' }).format(ahora));

const leer = async (f, d) => { try { return JSON.parse(await readFile(new URL(f, import.meta.url), 'utf8')); } catch { return d; } };
const datos = await leer('../public/data/quilmes.json', { secciones: [] });
const registro = await leer('../public/hoy/publicado.json', {});

const partidos = partidosDelDia(datos, hoy);
const hecho = registro[hoy];
let motivo = '';
if (hora < 9 || hora > 21) motivo = `fuera de horario (${hora} h)`;
else if (!partidos.length) motivo = 'hoy no juega Quilmes';
else if (!partidos.some((p) => new Date(p.fecha) > ahora)) motivo = 'los partidos de hoy ya empezaron';
else if (hecho?.feed && (hecho.historias || []).filter(Boolean).length >= partidos.length) motivo = 'ya está publicado';

console.log(`publicar=${motivo ? 'no' : 'si'}`);
console.error(motivo ? `No hace falta publicar: ${motivo}.` : `Hoy juega Quilmes (${partidos.length} partido/s) y falta publicar: disparo el bot.`);
