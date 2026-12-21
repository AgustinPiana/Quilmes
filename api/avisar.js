// Manda los avisos que correspondan ahora ("Hoy juega", resultados, partidos reprogramados).
// Lo llama la tarea "Actualizar datos" de GitHub después de cada actualización (y se puede llamar a mano).
// No necesita clave: solo avisa lo que sale de los datos públicos y nunca repite un aviso, así que llamarlo de más
// no hace daño. Los datos se leen de GitHub (lo recién actualizado, sin esperar a que se publique el sitio).
import { avisosPendientes, quiere, podarLog } from '../scripts/lib/avisos.js';
import { leer, guardar, listoParaAvisar, webpush, SUBS, LOG } from './_base.js';

const DATOS = 'https://raw.githubusercontent.com/AgustinPiana/Quilmes/main/public/data/quilmes.json';

export default async function handler(req, res) {
  try {
    if (!listoParaAvisar()) return res.status(500).json({ error: 'faltan las claves VAPID' });
    const datos = await (await fetch(`${DATOS}?t=${Date.now()}`, { cache: 'no-store' })).json();
    const log = podarLog(await leer(LOG, {}));
    const avisos = avisosPendientes(datos, log, new Date());
    if (!avisos.length) return res.status(200).json({ avisos: 0 });

    // Se anotan ANTES de mandar: si dos llamadas se pisan, preferimos perder un aviso a mandarlo dos veces.
    const ahora = new Date().toISOString();
    for (const a of avisos) log[a.clave] = { cuando: ahora, ...(a.partido ? { partido: a.partido } : {}) };
    await guardar(LOG, log);

    const subs = await leer(SUBS, []);
    const vencidas = new Set();
    let enviados = 0;
    for (const a of avisos) {
      await Promise.all(subs.filter((s) => quiere(s.prefs, a)).map(async (s) => {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, JSON.stringify({ title: a.title, body: a.body, url: a.url, tag: a.tag }), { TTL: 6 * 3600 });
          enviados++;
        } catch (e) {
          if (e?.statusCode === 404 || e?.statusCode === 410) vencidas.add(s.endpoint); // el celular se dio de baja
        }
      }));
    }
    if (vencidas.size) {
      const frescas = await leer(SUBS, []); // releer antes de escribir para no pisar altas nuevas
      await guardar(SUBS, frescas.filter((s) => !vencidas.has(s.endpoint)));
    }
    return res.status(200).json({ avisos: avisos.map((a) => a.clave), celulares: subs.length, enviados, bajas: vencidas.size });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
