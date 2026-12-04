// Partidos en juego. Algunas fuentes (FEBAMBA, por ejemplo) muestran el marcador EN VIVO con el mismo formato que
// el resultado final, sin ninguna marca. Para no tomar un parcial como resultado:
//   1. Mientras no pasó la duración normal del partido desde el inicio, el partido queda "En juego":
//      sin resultado (gl/gv en null) y con el parcial aparte. La página lo muestra como en juego.
//   2. Cada marcador guarda desde cuándo está igual (marcadorDesde). El bot solo publica un resultado que
//      ya no cambió entre dos actualizaciones (ver scripts/lib/plan.js).

const MIN = 60e3;
/** Tiempo desde el inicio hasta que un marcador puede ser el final. */
export const DURACION = { basquet: 135 * MIN, futbol: 120 * MIN, hockey: 100 * MIN, tenis: 0, natacion: 0 };
const DURACION_OTRO = 120 * MIN;

const clave = (p) => `${p.fecha}|${p.local}|${p.visitante}`;

/**
 * Ajusta las secciones recién leídas (las modifica). `anterior` son las secciones de la corrida anterior.
 * @returns cantidad de partidos marcados en juego
 */
export function marcarEnJuego(secciones, anterior = [], ahora = new Date()) {
  const t = ahora.getTime();
  let enJuego = 0;
  for (const sec of secciones) {
    const previos = new Map((anterior.find((s) => s.id === sec.id)?.partidos || []).map((p) => [clave(p), p]));
    for (const p of sec.partidos || []) {
      const conMarcador = p.gl != null && p.gv != null;
      // Desde cuándo está este marcador (el parcial cuenta igual: si sigue igual después del final, ya es firme)
      const marcador = conMarcador ? `${p.gl}-${p.gv}` : p.parcial ? p.parcial.join('-') : null;
      const prev = previos.get(clave(p));
      const marcadorPrev = prev ? (prev.gl != null && prev.gv != null ? `${prev.gl}-${prev.gv}` : prev.parcial ? prev.parcial.join('-') : null) : null;
      if (marcador) p.marcadorDesde = marcador === marcadorPrev && prev?.marcadorDesde ? prev.marcadorDesde : ahora.toISOString();

      if (!conMarcador || !p.fecha) continue;
      const desdeInicio = t - new Date(p.fecha).getTime();
      const dur = DURACION[sec.deporte] ?? DURACION_OTRO;
      if (desdeInicio >= 0 && desdeInicio < dur) {
        p.parcial = [p.gl, p.gv];
        p.gl = null; p.gv = null;
        p.jugado = false;
        p.estado = 'En juego';
        enJuego++;
      } else delete p.parcial;
    }
  }
  return enJuego;
}

/** ¿El marcador ya está firme? (no cambió en al menos `minutos` minutos) */
export const firme = (marcadorDesde, ahora = new Date(), minutos = 12) => !!marcadorDesde && ahora.getTime() - new Date(marcadorDesde).getTime() >= minutos * MIN;
