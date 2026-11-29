// Publicación en Instagram con la API oficial (gratuita) de Meta. Adaptado de keepbot (lib/instagram.ts).
// Necesita una cuenta profesional y estas variables:
//   IG_USER_ID       ID de la cuenta de Instagram
//   IG_ACCESS_TOKEN  token (de usuario del sistema, que no vence, o de "Instagram login")
//   IG_API_HOST      graph.facebook.com (por defecto) o graph.instagram.com si el token es de "Instagram login"

const HOST = () => process.env.IG_API_HOST || 'graph.facebook.com';
const API = () => `https://${HOST()}/v23.0`;
const usuario = () => process.env.IG_USER_ID;

export const hayCredenciales = () => !!(process.env.IG_USER_ID && process.env.IG_ACCESS_TOKEN);

async function ig(path, { method = 'GET', body } = {}) {
  const r = await fetch(`${API()}${path}`, {
    method,
    headers: { Authorization: `Bearer ${process.env.IG_ACCESS_TOKEN}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json();
  if (!r.ok || data.error) throw new Error(`Instagram ${path}: ${data.error?.message || r.statusText}`);
  return data;
}

/** Instagram procesa cada imagen antes de poder publicarla. */
async function esperar(id) {
  for (let i = 0; i < 20; i++) {
    const { status_code } = await ig(`/${id}?fields=status_code`);
    if (status_code === 'FINISHED') return;
    if (status_code === 'ERROR' || status_code === 'EXPIRED') throw new Error(`El contenedor ${id} quedó en estado ${status_code}`);
    await new Promise((r) => setTimeout(r, 3000));
  }
  throw new Error(`El contenedor ${id} tardó demasiado en procesarse`);
}

async function publicarContenedor(creationId) {
  await esperar(creationId);
  const { id } = await ig(`/${usuario()}/media_publish`, { method: 'POST', body: { creation_id: creationId } });
  return id;
}

/** Posteo en el feed: 1 imagen o carrusel (2 a 10). Las URLs tienen que ser JPEG públicos. */
export async function publicarPosteo(urls, caption) {
  if (!urls.length || urls.length > 10) throw new Error('Un posteo lleva entre 1 y 10 imágenes');
  const base = `/${usuario()}/media`;
  if (urls.length === 1) {
    const { id } = await ig(base, { method: 'POST', body: { image_url: urls[0], caption } });
    return publicarContenedor(id);
  }
  const hijos = [];
  for (const url of urls) hijos.push((await ig(base, { method: 'POST', body: { image_url: url, is_carousel_item: true } })).id);
  for (const id of hijos) await esperar(id);
  const { id } = await ig(base, { method: 'POST', body: { media_type: 'CAROUSEL', children: hijos.join(','), caption } });
  return publicarContenedor(id);
}

/** Una historia por imagen (las historias no llevan texto: todo va en la placa). */
export async function publicarHistoria(url) {
  const { id } = await ig(`/${usuario()}/media`, { method: 'POST', body: { image_url: url, media_type: 'STORIES' } });
  return publicarContenedor(id);
}

/** Prueba las credenciales sin publicar: devuelve la cuenta y cuántas publicaciones le quedan hoy (Meta permite 50 por día). */
export async function verificar() {
  const cuenta = await ig(`/${usuario()}?fields=id,username`);
  let cupo = null;
  try { cupo = (await ig(`/${usuario()}/content_publishing_limit?fields=quota_usage,config`)).data?.[0] || null; } catch { /* no todas las cuentas lo informan */ }
  return { host: HOST(), ...cuenta, cupo };
}
