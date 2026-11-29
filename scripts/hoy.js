// Bot "Hoy juega Quilmes": una placa por partido del día, en historia y en el feed de Instagram.
//
//   node scripts/hoy.js generar  [AAAA-MM-DD]   arma las placas en public/hoy/<fecha>/ (con Playwright)
//   node scripts/hoy.js publicar [AAAA-MM-DD]   las publica (necesita IG_USER_ID e IG_ACCESS_TOKEN)
//   node scripts/hoy.js verificar               prueba las credenciales sin publicar nada
//
// Las imágenes se publican desde su URL pública en GitHub (raw.githubusercontent.com), así que entre
// "generar" y "publicar" la tarea de GitHub sube las placas al repo.
// public/hoy/publicado.json registra lo publicado: nunca se publica dos veces lo mismo.
import http from 'node:http';
import path from 'node:path';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { partidosDelDia, textoPublicacion } from '../public/hoy-datos.js';
import { hayCredenciales, publicarPosteo, publicarHistoria, verificar, pistaToken, diagnostico } from './lib/instagram.js';

const RAIZ = fileURLToPath(new URL('../public/', import.meta.url));
const REGISTRO = path.join(RAIZ, 'hoy', 'publicado.json');
const FORMATOS = { historia: [1080, 1920], feed: [1080, 1350] };

const [modo, fechaArg] = process.argv.slice(2);
const fecha = fechaArg || new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date());
const carpeta = path.join(RAIZ, 'hoy', fecha);

const leerJson = async (f, porDefecto) => { try { return JSON.parse(await readFile(f, 'utf8')); } catch { return porDefecto; } };
const guardarJson = async (f, d) => { await mkdir(path.dirname(f), { recursive: true }); await writeFile(f, JSON.stringify(d, null, 2) + '\n'); };

async function generar() {
  const datos = JSON.parse(await readFile(path.join(RAIZ, 'data', 'quilmes.json'), 'utf8'));
  const partidos = partidosDelDia(datos, fecha);
  if (!partidos.length) { console.log(`${fecha}: no juega Quilmes. No hay nada para publicar.`); return; }
  const registro = await leerJson(REGISTRO, {});
  if (registro[fecha]?.feed && registro[fecha]?.historias?.length === partidos.length) { console.log(`${fecha}: ya está publicado.`); return; }

  // Servidor local de public/ para que la placa cargue datos, fuentes y escudo como en el sitio
  const TIPOS = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
  const srv = http.createServer(async (q, r) => {
    const p = path.join(RAIZ, decodeURIComponent(q.url.split('?')[0]));
    try { const b = await readFile(p); r.writeHead(200, { 'content-type': TIPOS[path.extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); }
  });
  await new Promise((ok) => srv.listen(0, ok));
  const { chromium } = await import('playwright');
  const navegador = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {});
  await mkdir(carpeta, { recursive: true });
  try {
    for (const [formato, [ancho, alto]] of Object.entries(FORMATOS)) {
      const pg = await navegador.newPage({ viewport: { width: ancho, height: alto } });
      for (let n = 0; n < partidos.length; n++) {
        await pg.goto(`http://localhost:${srv.address().port}/placa.html?fecha=${fecha}&n=${n}&formato=${formato}`);
        await pg.waitForSelector('body[data-listo]', { timeout: 30000 });
        await pg.waitForTimeout(300);
        await pg.screenshot({ path: path.join(carpeta, `${n + 1}-${formato}.jpg`), type: 'jpeg', quality: 92 });
      }
      await pg.close();
    }
  } finally {
    await navegador.close();
    srv.close();
  }
  await guardarJson(path.join(carpeta, 'info.json'), { fecha, caption: textoPublicacion(partidos), partidos });
  console.log(`${fecha}: ${partidos.length} placa(s) en public/hoy/${fecha}/`);
  for (const p of partidos) console.log(`  ${p.hora} ${p.deporteNombre} ${p.categoria}: ${p.esLocal ? `${p.propio} vs ${p.rival}` : `${p.rival} vs ${p.propio}`}`);
}

/** Espera a que la imagen esté disponible en su URL pública (recién subida al repo). */
async function disponible(url) {
  for (let i = 0; i < 12; i++) {
    const r = await fetch(url, { method: 'HEAD' }).catch(() => null);
    if (r?.ok) return;
    await new Promise((res) => setTimeout(res, 10000));
  }
  throw new Error(`La imagen no está disponible en ${url}`);
}

async function publicar() {
  const info = await leerJson(path.join(carpeta, 'info.json'), null);
  if (!info) { console.log(`${fecha}: no hay placas generadas.`); return; }
  if (!hayCredenciales()) { console.log('Modo prueba: faltan IG_USER_ID / IG_ACCESS_TOKEN. Las placas quedaron generadas pero no se publicaron.'); return; }

  const repo = process.env.GITHUB_REPOSITORY || 'AgustinPiana/Quilmes';
  const ref = process.env.PLACAS_REF || 'main';
  const base = process.env.PLACAS_BASE_URL || `https://raw.githubusercontent.com/${repo}/${ref}/public/hoy/${fecha}/`;
  const url = (n, formato) => `${base}${n}-${formato}.jpg`;
  const total = info.partidos.length;

  const registro = await leerJson(REGISTRO, {});
  const hecho = (registro[fecha] ??= { historias: [] });
  let fallas = 0;

  if (!hecho.feed) {
    try {
      const urls = Array.from({ length: Math.min(total, 10) }, (_, i) => url(i + 1, 'feed'));
      for (const u of urls) await disponible(u);
      hecho.feed = await publicarPosteo(urls, info.caption);
      console.log(`✔ posteo publicado (${urls.length} placa/s): ${hecho.feed}`);
    } catch (e) { fallas++; console.error(`✘ posteo: ${e.message}`); }
  }
  for (let n = 1; n <= total; n++) {
    if (hecho.historias[n - 1]) continue;
    try {
      await disponible(url(n, 'historia'));
      hecho.historias[n - 1] = await publicarHistoria(url(n, 'historia'));
      console.log(`✔ historia ${n}/${total}: ${hecho.historias[n - 1]}`);
    } catch (e) { fallas++; console.error(`✘ historia ${n}: ${e.message}`); }
  }
  hecho.cuando = new Date().toISOString();
  await guardarJson(REGISTRO, registro);
  if (fallas) process.exitCode = 1;
}

if (modo === 'generar') await generar();
else if (modo === 'publicar') await publicar();
else if (modo === 'verificar') {
  if (!hayCredenciales()) { console.error('Faltan los secretos IG_USER_ID / IG_ACCESS_TOKEN en GitHub.'); process.exit(1); }
  try {
    const v = await verificar();
    console.log(`✔ Credenciales OK: cuenta @${v.username} (id ${v.id}), servidor ${v.host}${v.cupo ? `, publicaciones usadas hoy: ${v.cupo.quota_usage}` : ''}`);
    if (v.distinto) console.log(`  Nota: IG_USER_ID no era el de la cuenta; usé la cuenta ${v.origen}. Podés cambiar el secreto IG_USER_ID por ${v.id} (no es obligatorio: el bot la encuentra solo).`);
  } catch (e) {
    console.error(`✘ Instagram rechazó las credenciales (${pistaToken()}): ${e.message}`);
    const d = await diagnostico();
    console.error('\nDiagnóstico del token:');
    console.error(`  Usuario:  ${d.quien}`);
    console.error(`  Permisos: ${d.permisos}`);
    if (d.faltan.length) console.error(`  FALTAN:   ${d.faltan.join(', ')} → volvé a generar el token tildando esos permisos`);
    console.error(`  Páginas:  ${d.paginas}`);
    process.exit(1);
  }
}
else { console.error('Uso: node scripts/hoy.js generar|publicar|verificar [AAAA-MM-DD]'); process.exit(2); }
