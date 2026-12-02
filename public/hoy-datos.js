// "Hoy juega Quilmes": qué partidos hay en un día y el texto de la publicación.
// Lo usan la placa (public/placa.js, en el navegador) y el bot (scripts/hoy.js, en Node).

const TZ = 'America/Argentina/Buenos_Aires';
const ES_QUILMES = /^(quilmes|quilmes atl[eé]tico( club)?)$/i;

/** Igual que en la página: mayúsculas → "Título"; Quilmes siempre "Quilmes" (con su letra si es B, C…). */
export function nombre(n) {
  const t = String(n || '').trim();
  if (!t) return '';
  if (ES_QUILMES.test(t)) return 'Quilmes';
  const conLetra = t.match(/^(quilmes(?: atl[eé]tico(?: club)?)?)\s+([A-D])$/i);
  if (conLetra) return `Quilmes ${conLetra[2].toUpperCase()}`;
  if (t !== t.toUpperCase()) return t;
  return t.toLowerCase().split(' ').map((p, i) =>
    p.includes('.') ? p.toUpperCase()
      : i > 0 && ['de', 'del', 'y', 'la', 'las', 'los'].includes(p) ? p
      : p.charAt(0).toUpperCase() + p.slice(1)).join(' ');
}

export const diaDe = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(iso)); // AAAA-MM-DD
export const horaDe = (iso) => new Intl.DateTimeFormat('es-AR', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));
export const diaTexto = (iso) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('es-AR', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.weekday} ${p.day} de ${p.month}`;
};

export const diaCorto = (iso) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('es-AR', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short' }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.weekday} ${p.day} ${p.month}`.replace(/\./g, '');
};

/** Partidos de Quilmes en la fecha (AAAA-MM-DD, hora argentina), uno por placa, ordenados por hora. */
export function partidosDelDia(datos, fecha) {
  const out = [];
  for (const sec of datos.secciones || []) {
    for (const p of sec.partidos || []) {
      if (p.jugado || !p.fecha || diaDe(p.fecha) !== fecha) continue;
      const propio = nombre(p.esLocal ? p.local : p.visitante);
      out.push({
        secId: sec.id,
        deporte: sec.deporte,
        deporteNombre: sec.deporteNombre,
        categoria: sec.titulo,
        propio: /^quilmes/i.test(propio) ? propio : 'Quilmes',
        rival: nombre(p.esLocal ? p.visitante : p.local),
        esLocal: !!p.esLocal,
        fecha: p.fecha,
        hora: horaDe(p.fecha),
        lugar: p.lugar ? nombre(p.lugar) : '',
        torneo: [sec.competencia, p.ronda].filter(Boolean).join(' · '),
        diaTexto: diaTexto(p.fecha),
        diaCorto: diaCorto(p.fecha),
      });
    }
  }
  return out.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.deporte.localeCompare(b.deporte));
}

/** Texto de la publicación del feed. */
export function textoPublicacion(partidos, sitio = 'quilmes-agenda.vercel.app') {
  if (!partidos.length) return '';
  const lineas = partidos.map((p) => {
    const cruce = p.esLocal ? `${p.propio} vs ${p.rival}` : `${p.rival} vs ${p.propio}`;
    return `${p.deporteNombre} · ${p.categoria}\n${cruce}, ${p.hora} h${p.lugar ? ` en ${p.lugar}` : ''}`;
  });
  return `Hoy juega Quilmes, ${partidos[0].diaTexto}.\n\n${lineas.join('\n\n')}\n\nFixture, resultados y tablas de todos los deportes: ${sitio}\n\n#Quilmes #ElDecano #QuilmesAC`;
}
