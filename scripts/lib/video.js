// Video de una placa para Reels: abre la placa en modo video, pausa sus animaciones y las recorre cuadro por cuadro
// (así el resultado es fluido y siempre igual, aunque la máquina sea lenta), y arma un MP4 con ffmpeg.
// Formato que pide Instagram para Reels: 9:16, H.264, AAC, 23-60 cuadros por segundo, de 3 a 90 segundos.
import path from 'node:path';
import os from 'node:os';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createRequire } from 'node:module';

const ejecutar = promisify(execFile);

/** ffmpeg del paquete ffmpeg-static; si no está (por ejemplo, si npm no corrió su instalación), el del sistema. */
function ffmpeg() {
  try {
    const p = createRequire(import.meta.url)('ffmpeg-static');
    if (p && existsSync(p)) return p;
  } catch { /* sin el paquete */ }
  return 'ffmpeg';
}

/**
 * @param navegador  navegador de Playwright ya abierto
 * @param url        dirección de la placa (sin ?video, se agrega acá)
 * @param salida     archivo .mp4
 */
export async function grabarVideo(navegador, url, salida, { ancho = 1080, alto = 1920, fps = 30, segundos = 7 } = {}) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'reel-'));
  const pg = await navegador.newPage({ viewport: { width: ancho, height: alto } });
  try {
    await pg.goto(`${url}${url.includes('?') ? '&' : '?'}video=1`);
    await pg.waitForSelector('body[data-listo]', { timeout: 30000 });
    const estado = await pg.evaluate(() => document.body.dataset.listo);
    if (estado !== 'ok') throw new Error(`la placa no se pudo armar (${estado})`);
    await pg.evaluate(() => document.getAnimations().forEach((a) => a.pause()));
    const cuadros = fps * segundos;
    for (let i = 0; i < cuadros; i++) {
      const ms = (i * 1000) / fps;
      await pg.evaluate((t) => document.getAnimations().forEach((a) => { a.currentTime = t; }), ms);
      await pg.screenshot({ path: path.join(dir, `c${String(i).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 92 });
    }
    await ejecutar(ffmpeg(), [
      '-y', '-loglevel', 'error',
      '-framerate', String(fps), '-i', path.join(dir, 'c%04d.jpg'),
      // pista de audio en silencio: algunos clientes de Instagram esperan que el video tenga audio
      '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000',
      '-shortest', '-map', '0:v', '-map', '1:a',
      '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-crf', '20', '-preset', 'medium', '-r', String(fps),
      '-c:a', 'aac', '-b:a', '64k', '-movflags', '+faststart',
      salida,
    ], { maxBuffer: 1 << 24 });
  } finally {
    await pg.close();
    await rm(dir, { recursive: true, force: true });
  }
}
