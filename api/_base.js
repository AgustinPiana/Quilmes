// Lo que comparten las funciones de avisos (los archivos con _ no son endpoints en Vercel).
// Los datos viven en la base de Supabase que comparte con Libertadores, en claves propias "agenda-*".
// Claves en las variables de entorno de Vercel: SUPABASE_URL, SUPABASE_KEY, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY.
import webpush from 'web-push';

export const SUBS = 'agenda-push-subs';
export const LOG = 'agenda-avisos-log';

const cab = () => ({ apikey: process.env.SUPABASE_KEY, Authorization: `Bearer ${process.env.SUPABASE_KEY}` });

export async function leer(clave, porDefecto) {
  const r = await fetch(`${process.env.SUPABASE_URL}/rest/v1/kv_store?key=eq.${encodeURIComponent(clave)}&select=value`, { headers: cab() });
  if (!r.ok) throw new Error(`base: no se pudo leer ${clave} (${r.status})`);
  const filas = await r.json();
  return filas.length ? JSON.parse(filas[0].value) : porDefecto;
}

export async function guardar(clave, valor) {
  const r = await fetch(`${process.env.SUPABASE_URL}/rest/v1/kv_store`, {
    method: 'POST',
    headers: { ...cab(), 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates' },
    body: JSON.stringify({ key: clave, value: JSON.stringify(valor) }),
  });
  if (!r.ok) throw new Error(`base: no se pudo guardar ${clave} (${r.status})`);
}

export function listoParaAvisar() {
  if (!process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) return false;
  webpush.setVapidDetails('https://quilmes-agenda.vercel.app', process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);
  return true;
}

export { webpush };

/** Cuerpo del pedido como objeto (Vercel lo parsea si viene como JSON, pero por las dudas). */
export function cuerpo(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  try { return JSON.parse(req.body || '{}'); } catch { return {}; }
}
