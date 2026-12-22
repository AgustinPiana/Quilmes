// Avisos al celular y "instalá la app". Misma idea que Libertadores de Marlboro:
//  - campanita arriba: abre una hoja para activar los avisos y elegir deportes y tipos
//  - en el celular, si la página no está instalada, una hoja sugiere agregarla a la pantalla de inicio
//    (Android: botón Instalar; iPhone: los pasos de Safari, porque ahí los avisos solo andan con la app instalada)

const CLAVE_PUBLICA = 'BAkAPnO1jUqi0WSuFBUIEHM96W72NuCE5FbK73T9zEG5ub19ReL-KgiW3xa_8a_lDKtXuEriLnRvt7t_EVwI1sI';
const DEPORTES = [['futbol', 'Fútbol'], ['basquet', 'Básquet'], ['hockey', 'Hockey'], ['tenis', 'Tenis'], ['natacion', 'Natación']];
const ICONO = {
  futbol: '<defs><clipPath id="pelota-borde"><circle cx="12" cy="12" r="9"/></clipPath></defs><circle cx="12" cy="12" r="9"/><g clip-path="url(#pelota-borde)" fill="currentColor" stroke="none"><path d="M12 8.6L15.23 10.95L14 14.75L10 14.75L8.77 10.95Z"/><path d="M12 6.3L9.24 4.3L10.3 1.05L13.7 1.05L14.76 4.3ZM17.42 10.24L18.48 6.99L21.88 6.99L22.94 10.24L20.18 12.24ZM15.35 16.61L18.75 16.61L19.81 19.86L17.05 21.86L14.29 19.86ZM8.65 16.61L9.71 19.86L6.95 21.86L4.19 19.86L5.25 16.61ZM6.58 10.24L3.82 12.24L1.06 10.24L2.12 6.99L5.52 6.99Z"/></g>',
  basquet: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5v17M6 6c3 3 3 9 0 12M18 6c-3 3-3 9 0 12"/>',
  hockey: '<path d="M15 3.5 9.5 17.5a2.5 2.5 0 0 1-2.4 1.6H4.5"/><circle cx="17.5" cy="18" r="2"/>',
  tenis: '<circle cx="12" cy="12" r="8.5"/><path d="M5 6.5c3 2 3 9 0 11M19 6.5c-3 2-3 9 0 11"/>',
  natacion: '<circle cx="17" cy="6.5" r="2"/><path d="m4 12.5 5-4.5 3.5 2.5L15 8M3 16.5c1.5 0 1.5-1.2 3-1.2s1.5 1.2 3 1.2 1.5-1.2 3-1.2 1.5 1.2 3 1.2 1.5-1.2 3-1.2 1.5 1.2 3 1.2"/>',
};
const ico = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONO[d]}</svg>`;

// ---------- Guardado local (puede no estar disponible: modo privado, etc.) ----------
const ls = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin guardado */ } },
};
const prefsPorDefecto = () => ({ deportes: DEPORTES.map(([d]) => d), tipos: { hoy: true, resultado: true } });
let prefs = ls.get('qac-avisos-prefs', prefsPorDefecto());

// ---------- Estado del celular ----------
const esIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const instalada = () => window.navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const esCelular = () => matchMedia('(max-width: 899px)').matches || /Android|iPhone|iPad/.test(navigator.userAgent);
const soportado = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

/** El registro del service worker (si todavía no está, lo registra). Nunca se queda esperando para siempre. */
async function registro() {
  return (await navigator.serviceWorker.getRegistration()) || navigator.serviceWorker.register('/sw.js');
}

/** iosInstalar | noSoportado | bloqueado | apagado | prendido */
async function estado() {
  if (esIOS() && !instalada()) return 'iosInstalar';
  if (!soportado()) return 'noSoportado';
  if (Notification.permission === 'denied') return 'bloqueado';
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = reg && (await reg.pushManager.getSubscription());
    if (sub && Notification.permission === 'granted') return 'prendido';
  } catch { /* sin service worker todavía */ }
  return 'apagado';
}

function aBytes(b64) {
  const relleno = '='.repeat((4 - (b64.length % 4)) % 4);
  const s = atob((b64 + relleno).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

async function enviarSuscripcion(sub) {
  const r = await fetch('/api/suscripcion', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ subscription: sub.toJSON(), prefs }) });
  if (!r.ok) throw new Error('No se pudo guardar');
}

async function activar() {
  const permiso = await Notification.requestPermission();
  if (permiso !== 'granted') return false;
  await registro();
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: aBytes(CLAVE_PUBLICA) }));
  await enviarSuscripcion(sub);
  return true;
}

async function desactivar() {
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = reg && (await reg.pushManager.getSubscription());
  if (!sub) return;
  fetch('/api/suscripcion', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {});
  await sub.unsubscribe();
}

async function guardarPrefs() {
  ls.set('qac-avisos-prefs', prefs);
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = reg && (await reg.pushManager.getSubscription());
    if (sub) await enviarSuscripcion(sub);
  } catch { /* se guarda la próxima vez */ }
}

// ---------- Hojas (paneles que suben desde abajo) ----------
const hoja = document.createElement('div');
hoja.className = 'hoja-fondo';
hoja.innerHTML = '<div class="hoja" role="dialog" aria-modal="true"><span class="hoja-asa" aria-hidden="true"></span><button class="hoja-cerrar" type="button" aria-label="Cerrar">×</button><div class="hoja-cuerpo"></div></div>';
document.body.append(hoja);
const $cuerpo = hoja.querySelector('.hoja-cuerpo');
const abrir = (html, etiqueta) => { $cuerpo.innerHTML = html; hoja.querySelector('.hoja').setAttribute('aria-label', etiqueta); hoja.classList.add('abierta'); document.documentElement.classList.add('con-hoja'); };
const cerrar = () => { hoja.classList.remove('abierta'); document.documentElement.classList.remove('con-hoja'); };
hoja.addEventListener('click', (e) => { if (e.target === hoja || e.target.closest('.hoja-cerrar') || e.target.closest('[data-cerrar]')) cerrar(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape') cerrar(); });

const escudo = '<svg class="escudo hoja-escudo" aria-hidden="true"><use href="#escudo"/></svg>';
const pasosIOS = `<ol class="hoja-pasos">
    <li>Tocá el botón <b>Compartir</b> de Safari (el cuadrado con la flecha hacia arriba).</li>
    <li>Elegí <b>Agregar a inicio</b>.</li>
    <li>Abrí la Agenda desde el ícono del escudo.</li>
  </ol>`;

function eleccion() {
  // Una fila por opción con su interruptor (prendido / apagado), como en la configuración del celular
  const fila = (attr, on, icono, titulo, detalle = '') => `<label class="hoja-opcion">${icono}<span><b>${titulo}</b>${detalle ? `<small>${detalle}</small>` : ''}</span><input type="checkbox" class="interruptor" ${attr} ${on ? 'checked' : ''}></label>`;
  return `<p class="hoja-titulito">De qué deportes</p>
    <div class="hoja-opciones">${DEPORTES.map(([d, n]) => fila(`data-dep="${d}" aria-label="Avisos de ${n}"`, prefs.deportes.includes(d), ico(d), n)).join('')}</div>
    <p class="hoja-titulito">Qué avisos</p>
    <div class="hoja-opciones">
      ${fila('data-tipo="hoy" aria-label="Avisos de Hoy juega"', prefs.tipos.hoy, '', 'Hoy juega')}
      ${fila('data-tipo="resultado" aria-label="Avisos de resultados"', prefs.tipos.resultado, '', 'Resultados')}
    </div>`;
}

async function panelAvisos() {
  const st = await estado();
  const html = {
    iosInstalar: `${escudo}<h2>Que no se te pase ningún partido</h2>
      <p>En el iPhone, los avisos funcionan con la Agenda instalada en la pantalla de inicio. Son tres pasos:</p>${pasosIOS}
      <p class="hoja-nota">Después, abrila desde el ícono y activá los avisos con la campanita.</p>
      <div class="hoja-botones"><button type="button" class="boton" data-cerrar>Entendido</button></div>`,
    noSoportado: `${escudo}<h2>Este navegador no admite avisos</h2><p>Probá desde Chrome en Android o con la Agenda instalada en el iPhone.</p>
      <div class="hoja-botones"><button type="button" class="boton" data-cerrar>Entendido</button></div>`,
    bloqueado: `${escudo}<h2>Los avisos están bloqueados</h2><p>Los bloqueaste para este sitio. Para volver a activarlos, entrá a la configuración del navegador (o del celular, si la tenés instalada), buscá <b>Notificaciones</b> y permitilas para la Agenda.</p>
      <div class="hoja-botones"><button type="button" class="boton" data-cerrar>Entendido</button></div>`,
    apagado: `${escudo}<h2>Avisos de Quilmes en tu celu</h2>
      <p>Te avisamos cuándo juega Quilmes y cómo salió, de los deportes que elijas.</p>${eleccion()}
      <div class="hoja-botones"><button type="button" class="boton" data-activar>Activar avisos</button></div>`,
    prendido: `<p class="hoja-prendido"><i></i>Avisos activados en este celular</p><h2>Ya estás adentro</h2>
      <p>Cambiá cuando quieras de qué deportes y qué avisos recibís.</p>${eleccion()}
      <div class="hoja-botones"><button type="button" class="boton boton-claro" data-desactivar>Desactivar avisos</button></div>`,
  }[st];
  abrir(html, 'Avisos');
}

$cuerpo.addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (b?.hasAttribute('data-activar')) {
    b.disabled = true; b.textContent = 'Activando…';
    try {
      const ok = await activar();
      ls.set('qac-avisos-prefs', prefs);
      if (ok) { await panelAvisos(); aviso('Listo: te vamos a avisar de cada partido'); } else await panelAvisos();
    } catch { b.disabled = false; b.textContent = 'Activar avisos'; aviso('No se pudo activar. Probá de nuevo.'); }
    marcarCampana();
  }
  if (b?.hasAttribute('data-probar')) {
    b.disabled = true; b.textContent = 'Mandando…';
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = reg && (await reg.pushManager.getSubscription());
      const r = await fetch('/api/suscripcion', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prueba: true, endpoint: sub?.endpoint }) });
      aviso(r.ok ? 'Listo: en unos segundos te llegan dos avisos de ejemplo' : 'No se pudieron mandar. Probá desactivar y activar de nuevo.');
    } catch { aviso('No se pudieron mandar. Probá de nuevo.'); }
    b.disabled = false; b.textContent = 'Mandarme avisos de prueba';
  }
  if (b?.hasAttribute('data-desactivar')) {
    b.disabled = true;
    await desactivar();
    await panelAvisos();
    marcarCampana();
  }
  if (b?.hasAttribute('data-instalar') && pedidoInstalar) {
    pedidoInstalar.prompt();
    await pedidoInstalar.userChoice;
    pedidoInstalar = null;
    cerrar();
  }
});
$cuerpo.addEventListener('change', (e) => {
  const dep = e.target.closest('[data-dep]');
  if (dep) {
    if (!dep.checked && prefs.deportes.length === 1) { dep.checked = true; aviso('Dejá al menos un deporte'); return; }
    prefs.deportes = dep.checked ? [...new Set([...prefs.deportes, dep.dataset.dep])] : prefs.deportes.filter((x) => x !== dep.dataset.dep);
    guardarPrefs();
    return;
  }
  const t = e.target.closest('[data-tipo]');
  if (!t) return;
  prefs.tipos[t.dataset.tipo] = t.checked;
  guardarPrefs();
});

// ---------- Cartelito abajo ----------
const toast = document.createElement('div');
toast.className = 'toast';
toast.setAttribute('role', 'status');
document.body.append(toast);
function aviso(texto) {
  toast.textContent = texto;
  toast.classList.add('visible');
  clearTimeout(aviso.t);
  aviso.t = setTimeout(() => toast.classList.remove('visible'), 2800);
}

// ---------- Campanita ----------
const campana = document.querySelector('[data-avisos]');
async function marcarCampana() {
  if (!campana) return;
  campana.classList.toggle('prendida', (await estado()) === 'prendido');
}
campana?.addEventListener('click', panelAvisos);
marcarCampana();

// ---------- "Instalá la app" ----------
let pedidoInstalar = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); pedidoInstalar = e; });
addEventListener('appinstalled', () => { pedidoInstalar = null; ls.set('qac-instalada', true); });

function ofrecerInstalar() {
  const visto = ls.get('qac-instalar-visto', 0);
  if (instalada() || !esCelular() || Date.now() - visto < 14 * 864e5 || document.documentElement.classList.contains('static')) return;
  if (!esIOS() && !pedidoInstalar) return; // Android sin opción de instalar (o navegador que no lo permite)
  ls.set('qac-instalar-visto', Date.now());
  abrir(`${escudo}<h2>Llevá la Agenda en tu celu</h2>
    <ul class="hoja-lista">
      <li>Se abre como una app, desde el escudo en tu pantalla de inicio.</li>
      <li>Avisos cuando juega Quilmes y con cada resultado.</li>
      <li>No ocupa lugar y se actualiza sola.</li>
    </ul>
    ${esIOS() ? pasosIOS : ''}
    <div class="hoja-botones">
      ${esIOS() ? '<button type="button" class="boton" data-cerrar>Entendido</button>' : '<button type="button" class="boton" data-instalar>Instalar</button><button type="button" class="boton-texto" data-cerrar>Ahora no</button>'}
    </div>`, 'Instalar la Agenda');
}

// Ya instalada: la primera vez que se abre como app, sugerir los avisos (una sola vez)
async function ofrecerAvisos() {
  if (!instalada() || ls.get('qac-avisos-ofrecido', false)) return;
  if ((await estado()) !== 'apagado') return;
  ls.set('qac-avisos-ofrecido', true);
  panelAvisos();
}

setTimeout(() => { if (!document.documentElement.classList.contains('con-hoja')) { ofrecerInstalar(); ofrecerAvisos(); } }, 6000);

// ---------- Sin zoom (como una app) ----------
// Safari en iPhone ignora user-scalable=no: se corta a mano el gesto de pellizcar (el doble toque lo frena touch-action en el CSS).
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
