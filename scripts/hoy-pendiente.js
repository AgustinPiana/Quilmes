// ¿Hay que disparar el bot de Instagram? Lo usa la tarea "Actualizar datos" (que corre con cron-job.org
// y es confiable) para no depender de los horarios de GitHub, que se saltean seguido.
// Escribe "publicar=si" o "publicar=no" (formato de salida de GitHub Actions) y el detalle.
import { readFile } from 'node:fs/promises';
import { planificar } from './lib/plan.js';

const leer = async (f, d) => { try { return JSON.parse(await readFile(new URL(f, import.meta.url), 'utf8')); } catch { return d; } };
const plan = planificar(await leer('../public/data/quilmes.json', { secciones: [] }), await leer('../public/hoy/publicado.json', {}), new Date(), { config: (await leer('../config.json', {})).instagram });

console.log(`publicar=${plan.publicaciones.length ? 'si' : 'no'}`);
console.error(plan.publicaciones.length
  ? `Falta publicar: ${plan.publicaciones.map((p) => `${p.tipo} (${p.placas.length})`).join(', ')}. Disparo el bot.`
  : 'No hay nada pendiente para Instagram.');
