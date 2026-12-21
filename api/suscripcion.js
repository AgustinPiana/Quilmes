// Alta, cambio de preferencias y baja de un celular en los avisos.
//   POST   { subscription, prefs }  → guarda o actualiza este celular
//   DELETE { endpoint }             → lo saca
// Solo se toca la entrada de ese celular (se identifica por su endpoint), nunca la lista entera desde el navegador.
import { leer, guardar, cuerpo, SUBS, listoParaAvisar, webpush } from './_base.js';

const DEPORTES = ['futbol', 'basquet', 'hockey', 'tenis', 'natacion'];
const limpiarPrefs = (p = {}) => ({
  deportes: Array.isArray(p.deportes) ? p.deportes.filter((d) => DEPORTES.includes(d)) : DEPORTES,
  tipos: { hoy: p.tipos?.hoy !== false, resultado: p.tipos?.resultado !== false },
});

export default async function handler(req, res) {
  try {
    const b = cuerpo(req);
    const subs = await leer(SUBS, []);
    if (req.method === 'POST') {
      const s = b.subscription;
      if (!s?.endpoint || !/^https:\/\//.test(s.endpoint) || !s.keys?.p256dh || !s.keys?.auth) return res.status(400).json({ error: 'suscripción inválida' });
      const otras = subs.filter((x) => x.endpoint !== s.endpoint);
      const previa = subs.find((x) => x.endpoint === s.endpoint);
      otras.push({ endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth }, prefs: limpiarPrefs(b.prefs), alta: previa?.alta || new Date().toISOString(), cambio: new Date().toISOString() });
      await guardar(SUBS, otras.slice(-5000));
      // Celular nuevo: un aviso de bienvenida, así se ve en el momento que funciona
      if (!previa && listoParaAvisar()) {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, JSON.stringify({
          title: 'Avisos activados',
          body: 'Te vamos a avisar cuándo juega Quilmes y cómo salió. ¡Vamos Cervecero!',
          url: '/', tag: 'bienvenida',
        }), { TTL: 3600 }).catch(() => {});
      }
      return res.status(200).json({ ok: true });
    }
    // Avisos de prueba: solo al celular que lo pide (tiene que estar suscripto; se identifica por su endpoint)
    if (req.method === 'PUT' && b.prueba) {
      const yo = subs.find((x) => x.endpoint === b.endpoint);
      if (!yo) return res.status(404).json({ error: 'este celular no tiene los avisos activados' });
      if (!listoParaAvisar()) return res.status(500).json({ error: 'faltan las claves de avisos' });
      const ejemplos = [
        { title: 'Hoy juega Quilmes · Básquet', body: 'Lanús vs Quilmes, 20:30 h · Mayores masculino · Microestadio Lanús (aviso de prueba)', url: '/#basquet', tag: 'prueba-hoy' },
        { title: 'Ganó Quilmes · Hockey Damas', body: 'Final: Quilmes 3 – 1 G. y Esgrima B (aviso de prueba)', url: '/#hockey', tag: 'prueba-resultado' },
      ];
      for (const m of ejemplos) await webpush.sendNotification({ endpoint: yo.endpoint, keys: yo.keys }, JSON.stringify(m), { TTL: 600 });
      return res.status(200).json({ ok: true, enviados: ejemplos.length });
    }
    if (req.method === 'DELETE') {
      if (!b.endpoint) return res.status(400).json({ error: 'falta endpoint' });
      const otras = subs.filter((x) => x.endpoint !== b.endpoint);
      if (otras.length !== subs.length) await guardar(SUBS, otras);
      return res.status(200).json({ ok: true });
    }
    res.setHeader('Allow', 'POST, PUT, DELETE');
    return res.status(405).json({ error: 'método no permitido' });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
