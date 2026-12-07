// Bot de Instagram @agenda.cervecera: "Hoy juega", resultados, rachas, agenda y resumen de la semana, y tablas.
// Qué toca publicar en cada momento lo decide scripts/lib/plan.js.
//
//   node scripts/hoy.js plan                    muestra qué publicaría ahora (sin hacer nada)
//   node scripts/hoy.js generar  [AAAA-MM-DD]   arma las placas pendientes en public/hoy/<día>/ (con Playwright)
//                                               con fecha: solo el "Hoy juega" de ese día, a cualquier hora (botón manual)
//   node scripts/hoy.js publicar                publica lo que armó "generar" (necesita IG_USER_ID e IG_ACCESS_TOKEN)
//   node scripts/hoy.js verificar               prueba las credenciales sin publicar nada
//
// Las imágenes se publican desde su URL pública en GitHub (raw.githubusercontent.com), así que entre
// "generar" y "publicar" la tarea de GitHub sube las placas al repo.
// public/hoy/publicado.json registra lo publicado por placa: nunca se publica dos veces lo mismo.
import http from 'node:http';
import path from 'node:path';
import { readFile, writeFile, mkdir, readdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { planificar, faltan } from './lib/plan.js';
import { sumarDias } from '../public/piezas.js';
import { grabarVideo } from './lib/video.js';
import { hayCredenciales, publicarPosteo, publicarReel, publicarHistoria, verificar, pistaToken, diagnostico, cupo, paginaFB, publicarFotosFB, publicarVideoFB, publicarHistoriaFB } from './lib/instagram.js';

const RAIZ = fileURLToPath(new URL('../public/', import.meta.url));
const REGISTRO = path.join(RAIZ, 'hoy', 'publicado.json');
const PLAN = path.join(RAIZ, '..', '.plan-bot.json'); // queda entre pasos de la misma tarea; no va al repo
const FORMATOS = { historia: [1080, 1920], feed: [1080, 1350] };
const LIMITE_DIARIO = 50; // Instagram: publicaciones por API cada 24 h (un carrusel cuenta como una)
const RESERVA = 3;
const GUARDAR_DIAS = 30; // las placas más viejas se borran del repo (quedan en el historial de git)

const [modo, fechaArg] = process.argv.slice(2);
// Solo para probar: AHORA=2026-11-30T13:05-03:00 simula otro momento.
const ahora = () => (process.env.AHORA ? new Date(process.env.AHORA) : new Date());

const leerJson = async (f, porDefecto) => { try { return JSON.parse(await readFile(f, 'utf8')); } catch { return porDefecto; } };
const guardarJson = async (f, d) => { await mkdir(path.dirname(f), { recursive: true }); await writeFile(f, JSON.stringify(d, null, 2) + '\n'); };
const datos = () => leerJson(path.join(RAIZ, 'data', 'quilmes.json'), { secciones: [] });
const configIG = async () => (await leerJson(path.join(RAIZ, '..', 'config.json'), {})).instagram || {};
const opcionesPlan = async () => ({ ...(fechaArg ? { hoy: fechaArg } : {}), config: await configIG() });

function mostrar(plan) {
  if (!plan.publicaciones.length) { console.log(`${plan.dia}: no hay nada para publicar ahora.`); return; }
  for (const p of plan.publicaciones) {
    console.log(`• ${p.tipo}: ${p.placas.length} placa(s)`);
    for (const pl of p.placas) console.log(`    ${pl.clave}  [${pl.formatos.join(' + ')}]`);
  }
}

async function generar() {
  const plan = planificar(await datos(), await leerJson(REGISTRO, {}), ahora(), await opcionesPlan());
  await rm(PLAN, { force: true });
  await limpiarViejas(plan.dia);
  mostrar(plan);
  if (!plan.publicaciones.length) return;

  // Servidor local de public/ para que la placa cargue datos, fuentes y escudo como en el sitio
  const TIPOS = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
  const srv = http.createServer(async (q, r) => {
    const p = path.join(RAIZ, decodeURIComponent(q.url.split('?')[0]));
    try { const b = await readFile(p); r.writeHead(200, { 'content-type': TIPOS[path.extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); }
  });
  await new Promise((ok) => srv.listen(0, ok));
  const { chromium } = await import('playwright');
  // Diseño de las placas: config.json → instagram.diseno (se puede probar otro con DISENO=2)
  const diseno = String(process.env.DISENO || JSON.parse(await readFile(path.join(RAIZ, '..', 'config.json'), 'utf8')).instagram?.diseno || 1);
  const navegador = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {});
  const carpeta = path.join(RAIZ, 'hoy', plan.dia);
  await mkdir(carpeta, { recursive: true });
  try {
    for (const pub of plan.publicaciones) {
      for (const pl of pub.placas) {
        pl.listas = [];
        for (const formato of pl.formatos) {
          const [ancho, alto] = FORMATOS[formato];
          const pg = await navegador.newPage({ viewport: { width: ancho, height: alto } });
          await pg.goto(`http://localhost:${srv.address().port}/placa.html?${new URLSearchParams({ ...pl.params, formato, diseno })}`);
          await pg.waitForSelector('body[data-listo]', { timeout: 30000 });
          const estado = await pg.evaluate(() => document.body.dataset.listo);
          if (estado === 'ok') {
            await pg.waitForTimeout(300);
            await pg.screenshot({ path: path.join(carpeta, `${pl.archivo}-${formato}.jpg`), type: 'jpeg', quality: 90 });
            pl.listas.push(formato);
          } else console.error(`✘ ${pl.clave} (${formato}): la placa no se pudo armar (${estado}); no se publica.`);
          await pg.close();
        }
        // Reel: la placa de historia (9:16) animada, en video
        if (pl.reel && pl.listas.includes('feed')) {
          try {
            await grabarVideo(navegador, `http://localhost:${srv.address().port}/placa.html?${new URLSearchParams({ ...pl.params, formato: 'historia', diseno })}`, path.join(carpeta, `${pl.archivo}-reel.mp4`));
            pl.listas.push('reel');
          } catch (e) { console.error(`✘ ${pl.clave}: no se pudo grabar el video (${e.message}); va como foto.`); }
        }
      }
    }
  } finally {
    await navegador.close();
    srv.close();
  }
  await guardarJson(PLAN, plan);
  console.log(`Placas en public/hoy/${plan.dia}/`);
}

/** Borra las carpetas de placas de hace más de GUARDAR_DIAS días. */
async function limpiarViejas(dia) {
  const corte = sumarDias(dia, -GUARDAR_DIAS);
  for (const d of await readdir(path.join(RAIZ, 'hoy')).catch(() => [])) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(d) && d < corte) await rm(path.join(RAIZ, 'hoy', d), { recursive: true, force: true });
  }
}

/** Espera a que la imagen esté disponible en su URL pública (recién subida al repo). */
async function disponible(url, intentos = 12) {
  for (let i = 0; i < intentos; i++) {
    const r = await fetch(url, { method: 'HEAD' }).catch(() => null);
    if (r?.ok) return;
    await new Promise((res) => setTimeout(res, 10000));
  }
  throw new Error(`El archivo no está disponible en ${url}`);
}

async function publicar() {
  const plan = await leerJson(PLAN, null);
  if (!plan?.publicaciones?.length) { console.log('No hay placas para publicar.'); return; }
  if (!hayCredenciales()) { console.log('Modo prueba: faltan IG_USER_ID / IG_ACCESS_TOKEN. Las placas quedaron generadas pero no se publicaron.'); return; }

  const repo = process.env.GITHUB_REPOSITORY || 'AgustinPiana/Quilmes';
  const ref = process.env.PLACAS_REF || 'main';
  const base = process.env.PLACAS_BASE_URL || `https://raw.githubusercontent.com/${repo}/${ref}/public/hoy/${plan.dia}/`;
  const url = (pl, formato) => `${base}${pl.archivo}-${formato}.jpg`;
  // Los videos se sirven desde el sitio (Vercel los entrega como video/mp4; GitHub raw no)
  const sitio = process.env.SITIO_URL || 'https://quilmes-agenda.vercel.app';
  const urlVideo = (pl) => `${sitio}/hoy/${plan.dia}/${pl.archivo}-reel.mp4`;

  // Tope de Instagram: si ya se usó casi todo en las últimas 24 h, lo que no entra queda para la próxima corrida.
  let quedan = LIMITE_DIARIO - RESERVA - ((await cupo().catch(() => null)) ?? 0);
  let fallas = 0;
  const registro = await leerJson(REGISTRO, {});
  // Página de Facebook: config.instagram.facebook = true. Si el token no llega a la página, se sigue solo con Instagram.
  let conFacebook = false;
  if ((await configIG()).facebook) {
    try { const p = await paginaFB(); conFacebook = true; console.log(`También se publica en la página de Facebook "${p.nombre}".`); }
    catch (e) { console.error(`✘ Facebook: ${e.message}. Sigo solo con Instagram.`); }
  }
  // Guarda el id publicado; en "Hoy juega" también qué partido se anunció, para avisar si después lo reprograman.
  const anotar = async (pl, campo, id) => {
    const clave = pl.clave;
    registro[clave] = { ...registro[clave], ...(pl.meta ? { partido: pl.meta } : {}), [campo]: id, cuando: new Date().toISOString() };
    await guardarJson(REGISTRO, registro); // después de cada publicación, por si algo falla en el medio
  };

  for (const pub of plan.publicaciones) { // ya vienen por prioridad
    const placas = pub.placas.map((pl) => ({ ...pl, falta: faltan(registro, pl) }));
    // Posteo: un carrusel con las placas de feed (de a 10)
    const feed = placas.filter((pl) => pl.falta.feed && pl.listas?.includes('feed'));
    for (let i = 0; i < feed.length; i += 10) {
      const grupo = feed.slice(i, i + 10);
      if (quedan < 1) { console.log(`… sin cupo de Instagram: el posteo de ${pub.tipo} queda para después.`); break; }
      try {
        let id = null, esVideo = false;
        // Una sola placa con video: Reel. Si Instagram lo rechaza, se publica la foto.
        if (grupo.length === 1 && grupo[0].listas?.includes('reel')) {
          try {
            await disponible(urlVideo(grupo[0]), 30); // el sitio se publica ~1 min después del push
            id = await publicarReel(urlVideo(grupo[0]), pub.caption);
            esVideo = true;
            console.log(`✔ reel ${pub.tipo}: ${id}`);
          } catch (e) { console.error(`✘ reel ${pub.tipo}: ${e.message}. Lo publico como foto.`); }
        }
        const urls = grupo.map((pl) => url(pl, 'feed'));
        if (!id) {
          for (const u of urls) await disponible(u);
          id = await publicarPosteo(urls, pub.caption);
        }
        quedan--;
        for (const pl of grupo) await anotar(pl, 'feed', id);
        console.log(`✔ posteo ${pub.tipo} (${grupo.length} placa/s): ${id}`);
        // Lo mismo en la página de Facebook (si falla, Instagram ya salió: solo se avisa)
        if (conFacebook) {
          try {
            const idFb = esVideo ? await publicarVideoFB(urlVideo(grupo[0]), pub.caption) : await publicarFotosFB(urls, pub.caption);
            for (const pl of grupo) await anotar(pl, 'fb_feed', idFb);
            console.log(`  ✔ también en Facebook: ${idFb}`);
          } catch (e) { console.error(`  ✘ Facebook (posteo ${pub.tipo}): ${e.message}`); }
        }
      } catch (e) { fallas++; console.error(`✘ posteo ${pub.tipo}: ${e.message}`); }
    }
    // Historias: una por placa
    for (const pl of placas.filter((x) => x.falta.historia && x.listas?.includes('historia'))) {
      if (quedan < 1) { console.log(`… sin cupo de Instagram: la historia ${pl.clave} queda para después.`); continue; }
      try {
        await disponible(url(pl, 'historia'));
        const id = await publicarHistoria(url(pl, 'historia'));
        quedan--;
        await anotar(pl, 'historia', id);
        console.log(`✔ historia ${pl.clave}: ${id}`);
        if (conFacebook) {
          try {
            const idFb = await publicarHistoriaFB(url(pl, 'historia'));
            await anotar(pl, 'fb_historia', idFb);
            console.log(`  ✔ historia también en Facebook: ${idFb}`);
          } catch (e) { console.error(`  ✘ Facebook (historia ${pl.clave}): ${e.message}`); }
        }
      } catch (e) { fallas++; console.error(`✘ historia ${pl.clave}: ${e.message}`); }
    }
  }
  if (fallas) process.exitCode = 1;
}

if (modo === 'plan') mostrar(planificar(await datos(), await leerJson(REGISTRO, {}), ahora(), await opcionesPlan()));
else if (modo === 'generar') await generar();
else if (modo === 'publicar') await publicar();
else if (modo === 'verificar') {
  if (!hayCredenciales()) { console.error('Faltan los secretos IG_USER_ID / IG_ACCESS_TOKEN en GitHub.'); process.exit(1); }
  try {
    const v = await verificar();
    console.log(`✔ Credenciales OK: cuenta @${v.username} (id ${v.id}), servidor ${v.host}${v.cupo ? `, publicaciones usadas hoy: ${v.cupo.quota_usage}` : ''}`);
    if (v.distinto) console.log(`  Nota: IG_USER_ID no era el de la cuenta; usé la cuenta ${v.origen}. Podés cambiar el secreto IG_USER_ID por ${v.id} (no es obligatorio: el bot la encuentra solo).`);
    try {
      const p = await paginaFB();
      const d = await diagnostico();
      const puede = /pages_manage_posts/.test(d.permisos);
      console.log(`${puede ? '✔' : '✘'} Página de Facebook: "${p.nombre}" (id ${p.id})${puede ? ', con permiso para publicar' : ' — falta el permiso pages_manage_posts en el token'}`);
    } catch (e) { console.log(`✘ Página de Facebook: ${e.message}`); }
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
else { console.error('Uso: node scripts/hoy.js plan|generar|publicar|verificar [AAAA-MM-DD]'); process.exit(2); }
