// Publicación en Instagram con la API oficial (gratuita) de Meta. Adaptado de keepbot (lib/instagram.ts).
// Necesita una cuenta profesional y estas variables:
//   IG_USER_ID       ID de la cuenta de Instagram
//   IG_ACCESS_TOKEN  token (de usuario del sistema, que no vence, o de "Instagram login")
//   IG_API_HOST      (opcional) el servidor sale solo del token: IGAA… → graph.instagram.com, EAA… → graph.facebook.com

// Token y ID tal como se pegaron, sin espacios, saltos de línea ni comillas que se cuelen al copiar.
const limpio = (v) => String(v || '').trim().replace(/^["']|["']$/g, '').replace(/\s+/g, '');
const token = () => limpio(process.env.IG_ACCESS_TOKEN);
const usuario = () => limpio(process.env.IG_USER_ID);
// El servidor sale del propio token: "IGAA…" es de "inicio de sesión de Instagram" (graph.instagram.com);
// "EAA…" es de Facebook / usuario del sistema (graph.facebook.com). IG_API_HOST solo se usa si el token no lo dice.
const HOST = () => {
  if (/^IG/.test(token())) return 'graph.instagram.com';
  if (/^EA/.test(token())) return 'graph.facebook.com';
  return limpio(process.env.IG_API_HOST).replace(/^https?:\/\//, '').replace(/\/.*$/, '') || 'graph.facebook.com';
};
const API = () => `https://${HOST()}/v23.0`;

export const hayCredenciales = () => !!(usuario() && token());

async function ig(path, { method = 'GET', body } = {}) {
  const r = await fetch(`${API()}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token()}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json();
  if (!r.ok || data.error) throw new Error(`Instagram (${HOST()}) ${path.replace(usuario(), '<cuenta>')}: ${data.error?.message || r.statusText}`);
  return data;
}

/**
 * ID de la cuenta de Instagram a usar. Si IG_USER_ID no es una cuenta de Instagram (pasa seguido que se pegue
 * el de la página de Facebook, la app o el usuario del sistema), la busca: la cuenta vinculada a esa página
 * o, si no, la primera cuenta de Instagram a la que tiene acceso el token.
 */
let resuelta = null;
export async function cuentaIG() {
  if (resuelta) return resuelta;
  const id = usuario();
  const intentar = async (p) => { try { return await ig(p); } catch { return null; } };
  let c = await intentar(`/${id}?fields=id,username`);
  if (c?.username) return (resuelta = { id: c.id, username: c.username, origen: 'IG_USER_ID' });
  if (HOST() === 'graph.facebook.com') {
    c = await intentar(`/${id}?fields=name,instagram_business_account{id,username}`);
    if (c?.instagram_business_account) return (resuelta = { ...c.instagram_business_account, origen: `vinculada a la página "${c.name}"` });
    const paginas = (await intentar('/me/accounts?fields=name,instagram_business_account{id,username}'))?.data || [];
    const p = paginas.find((x) => x.instagram_business_account);
    if (p) return (resuelta = { ...p.instagram_business_account, origen: `vinculada a la página "${p.name}"` });
  }
  const meta = await intentar(`/${id}?metadata=1&fields=id`);
  const tipo = meta?.metadata?.type ? ` (Meta dice que ese ID es de tipo "${meta.metadata.type}")` : '';
  throw new Error(`IG_USER_ID no es una cuenta de Instagram${tipo} y no encontré ninguna cuenta de Instagram vinculada al token. Revisá que la cuenta esté asignada al usuario del sistema (Asignar activos → Cuentas de Instagram) o vinculada a una página.`);
}

/** Instagram procesa cada imagen antes de poder publicarla. */
async function esperar(id, { intentos = 20, cada = 3000 } = {}) {
  for (let i = 0; i < intentos; i++) {
    const { status_code } = await ig(`/${id}?fields=status_code`);
    if (status_code === 'FINISHED') return;
    if (status_code === 'ERROR' || status_code === 'EXPIRED') throw new Error(`El contenedor ${id} quedó en estado ${status_code}`);
    await new Promise((r) => setTimeout(r, cada));
  }
  throw new Error(`El contenedor ${id} tardó demasiado en procesarse`);
}

async function publicarContenedor(creationId, espera) {
  await esperar(creationId, espera);
  const { id } = await ig(`/${(await cuentaIG()).id}/media_publish`, { method: 'POST', body: { creation_id: creationId } });
  return id;
}

/** Posteo en el feed: 1 imagen o carrusel (2 a 10). Las URLs tienen que ser JPEG públicos. */
export async function publicarPosteo(urls, caption) {
  if (!urls.length || urls.length > 10) throw new Error('Un posteo lleva entre 1 y 10 imágenes');
  const base = `/${(await cuentaIG()).id}/media`;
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
  const { id } = await ig(`/${(await cuentaIG()).id}/media`, { method: 'POST', body: { image_url: url, media_type: 'STORIES' } });
  return publicarContenedor(id);
}

/** Prueba las credenciales sin publicar: devuelve la cuenta y cuántas publicaciones le quedan hoy (Meta permite 50 por día). */
export async function verificar() {
  const cuenta = await cuentaIG();
  let cupo = null;
  try { cupo = (await ig(`/${cuenta.id}/content_publishing_limit?fields=quota_usage,config`)).data?.[0] || null; } catch { /* no todas las cuentas lo informan */ }
  return { host: HOST(), ...cuenta, cupo, distinto: cuenta.id !== usuario() };
}

/** Pista para diagnosticar sin mostrar el secreto: cómo empieza el token y cuánto mide. */
export const pistaToken = () => `token "${token().slice(0, 4)}…" de ${token().length} caracteres, servidor ${HOST()}`;

/** Qué ve el token: quién es, qué permisos tiene y a qué páginas / cuentas de Instagram accede. Sin datos secretos. */
export async function diagnostico() {
  const intentar = async (p) => { try { return await ig(p); } catch (e) { return { error: e.message.replace(/^Instagram ([^)]*) /, '') }; } };
  const yo = await intentar('/me?fields=id,name');
  const permisos = await intentar('/me/permissions');
  const paginas = await intentar('/me/accounts?fields=name,instagram_business_account{id,username}');
  const otorgados = (permisos.data || []).filter((p) => p.status === 'granted').map((p) => p.permission);
  return {
    quien: yo.error ? `(no se pudo leer: ${yo.error})` : `${yo.name || 'sin nombre'} (id ${yo.id})`,
    permisos: permisos.error ? `(no se pudo leer: ${permisos.error})` : otorgados.join(', ') || '(ninguno)',
    faltan: ['instagram_basic', 'instagram_content_publish'].filter((p) => !permisos.error && !otorgados.includes(p)),
    paginas: paginas.error ? `(no se pudo leer: ${paginas.error})`
      : (paginas.data || []).map((p) => `${p.name}${p.instagram_business_account ? ` → Instagram @${p.instagram_business_account.username} (id ${p.instagram_business_account.id})` : ' → sin Instagram vinculado'}`).join('; ') || '(ninguna)',
  };
}

/** Cuántas publicaciones por API se usaron en las últimas 24 h (Meta permite 50). null si no se pudo saber. */
export async function cupo() {
  try { return (await ig(`/${(await cuentaIG()).id}/content_publishing_limit?fields=quota_usage`)).data?.[0]?.quota_usage ?? null; } catch { return null; }
}

/**
 * Reel (video): sale en la pestaña de Reels y también en el feed (share_to_feed).
 * El video tiene que ser un MP4 público; Instagram lo procesa antes de publicarlo (puede tardar unos minutos).
 */
export async function publicarReel(videoUrl, caption, { portadaMs = 5000 } = {}) {
  const { id } = await ig(`/${(await cuentaIG()).id}/media`, {
    method: 'POST',
    body: { media_type: 'REELS', video_url: videoUrl, caption, share_to_feed: true, thumb_offset: portadaMs },
  });
  return publicarContenedor(id, { intentos: 60, cada: 5000 });
}

// ---------- Página de Facebook ----------
// El mismo token (usuario del sistema con pages_show_list, pages_read_engagement y pages_manage_posts) da acceso a la
// página; para publicar en ella se usa el token propio de la página, que se pide a /me/accounts.
// FB_PAGE_NAME (opcional) elige la página si el token ve más de una; si no, la primera.
let pagina = null;
export async function paginaFB() {
  if (pagina) return pagina;
  const r = await fetch(`https://graph.facebook.com/v23.0/me/accounts?fields=id,name,access_token`, { headers: { Authorization: `Bearer ${token()}` } });
  const d = await r.json();
  if (!r.ok || d.error) throw new Error(`Facebook /me/accounts: ${d.error?.message || r.statusText}`);
  const nombre = limpio(process.env.FB_PAGE_NAME).toLowerCase();
  const p = (d.data || []).find((x) => !nombre || x.name.toLowerCase() === nombre) || null;
  if (!p) throw new Error('el token no tiene acceso a ninguna página de Facebook');
  return (pagina = { id: p.id, nombre: p.name, token: p.access_token });
}

async function fb(path, body) {
  const pg = await paginaFB();
  const r = await fetch(`https://graph.facebook.com/v23.0/${pg.id}${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${pg.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const d = await r.json();
  if (!r.ok || d.error) throw new Error(`Facebook ${path}: ${d.error?.message || r.statusText}`);
  return d;
}

/** Posteo en la página: una foto, o varias en una misma publicación. */
export async function publicarFotosFB(urls, mensaje) {
  if (urls.length === 1) return (await fb('/photos', { url: urls[0], message: mensaje, published: true })).post_id;
  const ids = [];
  for (const url of urls) ids.push((await fb('/photos', { url, published: false })).id);
  return (await fb('/feed', { message: mensaje, attached_media: ids.map((id) => ({ media_fbid: id })) })).id;
}

/** Video en la página (el mismo MP4 del Reel). */
export async function publicarVideoFB(url, mensaje) {
  return (await fb('/videos', { file_url: url, description: mensaje })).id;
}

/** Historia de la página con una imagen. */
export async function publicarHistoriaFB(url) {
  const { id } = await fb('/photos', { url, published: false });
  const d = await fb('/photo_stories', { photo_id: id });
  return d.post_id || id;
}
