// Diseño 1: tipografía grande y líneas, el dibujo de la cancha y la pelota de fondo.
import { MOTIVO, PELOTA, estilo, escudo, icono, esc, largo, PALABRA } from './placa-comun.js';
import { ventanaTabla, rango, balance, textoBalance, SITIO } from './piezas.js';
import { diaCorto, horaDe } from './hoy-datos.js';
import d2 from './placa-d2.js';

function placa(formato, dep, contenido) {
  const fondo = MOTIVO[dep]
    ? `<svg class="motivo" viewBox="0 0 1080 1920" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${MOTIVO[dep]}</svg>
      <svg class="pelota" viewBox="-6 -6 212 212" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PELOTA[dep]}</svg>`
    : `<div class="fondo">${escudo(dep)}</div>`;
  return `<article class="placa ${formato}" data-dep="${esc(dep)}" style="${estilo(dep)}">
      ${fondo}
      ${contenido}
    </article>`;
}
/** Encabezado con el escudo del club siempre a la derecha. */
const cab = (chica, grande = 'Quilmes', dep = 'club') => `<header class="cab"><div><small>${esc(chica)}</small><strong>${esc(grande)}</strong></div>${escudo(dep)}</header>`;
const deporte = (x) => `<div class="dep">${icono(x.deporte)}<div><b>${esc(x.deporteNombre)}</b><span>${esc(x.categoria)}</span></div></div>`;
const pie = (derecha) => `<footer class="pie"><span>${SITIO}</span><span>${esc(derecha)}</span></footer>`;
const datos = (grande, chica, filas) => `<div class="datos">
        <div class="hora">${esc(grande)}${chica ? `<small>${esc(chica)}</small>` : ''}</div>
        <ul>${filas.filter(([, v]) => v).map(([k, v]) => `<li><span>${esc(k)}</span>${esc(v)}</li>`).join('')}</ul>
      </div>`;

// ---------- Tipos de placa ----------
function placaHoy(p, formato) {
  const n = Math.max(largo(p.propio), largo(p.rival));
  const eq = (t, propio) => `<div class="eq${propio ? '' : ' otro'}" style="--n:${n}">${esc(t)}</div>`;
  const [a, b] = p.esLocal ? [eq(p.propio, true), eq(p.rival, false)] : [eq(p.rival, false), eq(p.propio, true)];
  return placa(formato, p.deporte, `
      ${cab('Hoy juega', 'Quilmes', p.deporte)}
      ${deporte(p)}
      <div class="cruce">${a}<div class="vs">contra</div>${b}</div>
      ${datos(p.hora, p.esLocal ? 'De local' : 'De visitante', [['Cancha', p.lugar], ['Torneo', p.torneo]])}
      ${pie(p.diaCorto)}`);
}

function placaResultado(x, formato) {
  const n = Math.max(largo(x.propio), largo(x.rival));
  const fila = (t, goles, propio) => `<div class="fila${propio ? ' propio' : ''}"><span class="eq" style="--n:${n}">${esc(t)}</span><b>${esc(goles)}</b></div>`;
  const filas = x.esLocal ? [fila(x.propio, x.golesPropio, true), fila(x.rival, x.golesRival, false)] : [fila(x.rival, x.golesRival, false), fila(x.propio, x.golesPropio, true)];
  return placa(formato, x.deporte, `
      ${cab('Final del partido', 'Quilmes', x.deporte)}
      ${deporte(x)}
      <div class="marcador">${filas[0]}<div class="vs">${x.esLocal ? 'de local' : 'de visitante'}</div>${filas[1]}</div>
      ${datos(PALABRA[x.res], x.res === 'G' ? 'Quilmes' : '', [['Torneo', x.torneo], ['Cancha', x.lugar]])}
      ${pie(x.diaCorto)}`);
}

function placaJornada(x, formato) {
  const total = x.oro + x.plata + x.bronce;
  return placa(formato, x.deporte, `
      ${cab(x.nombre, 'Quilmes', x.deporte)}
      ${deporte(x)}
      <div class="grande"><b>${esc(x.puesto)}°</b><span>de ${esc(x.equipos)} equipos<br>${esc(x.puntos)} puntos</span></div>
      <ul class="medallas">
        <li><b>${x.oro}</b><span>${x.oro === 1 ? 'oro' : 'oros'}</span></li>
        <li><b>${x.plata}</b><span>${x.plata === 1 ? 'plata' : 'platas'}</span></li>
        <li><b>${x.bronce}</b><span>${x.bronce === 1 ? 'bronce' : 'bronces'}</span></li>
      </ul>
      ${datos(String(total), total === 1 ? 'Medalla' : 'Medallas', [['Torneo', x.competencia], ['Jornada', x.nombre]])}
      ${pie(x.diaCorto)}`);
}

function placaRacha(r, formato) {
  const u = r.ultimo;
  return placa(formato, r.deporte, `
      ${cab('En racha', 'Quilmes', r.deporte)}
      ${deporte(r)}
      <div class="grande racha"><b>${r.valor}</b><span>${esc(r.texto)}</span></div>
      <ol class="forma">${r.ultimos.slice(0, 10).reverse().map((x) => `<li>${esc(x)}</li>`).join('')}</ol>
      ${datos(`${u.golesPropio}-${u.golesRival}`, 'El último', [['Contra', u.rival], ['Torneo', u.torneo]])}
      ${pie(u.diaCorto)}`);
}

function placaTabla(tb, formato) {
  const filas = ventanaTabla(tb, formato === 'feed' ? 7 : 11);
  const q = tb.quilmes;
  const reg = tb.deporte === 'basquet' || tb.deporte === 'tenis' ? `${q.pg ?? 0}G ${q.pp ?? 0}P` : `${q.pg ?? 0}G ${q.pe ?? 0}E ${q.pp ?? 0}P`;
  return placa(formato, tb.deporte, `
      ${cab('Así está la tabla', 'Quilmes', tb.deporte)}
      ${deporte(tb)}
      <table class="tabla"><thead><tr><th></th><th></th><th>PJ</th><th>Pts</th></tr></thead><tbody>
        ${filas.map((f) => `<tr${f.esQuilmes ? ' class="propio"' : ''}><td>${esc(f.pos)}</td><td>${esc(f.equipo)}</td><td>${esc(f.pj ?? '')}</td><td>${esc(f.pts)}</td></tr>`).join('')}
      </tbody></table>
      ${datos(`${q.pos}°`, `de ${tb.total}`, [['Zona', tb.nombre], ['Campaña', `${q.pts} puntos · ${reg}`]])}
      ${pie(tb.competencia)}`);
}

function placaLista({ modo, desde, hasta, pag, total, todos: items, items: parte }, formato) {
  const b = balance(items);
  const sub = modo === 'resumen' && b.partidos
    ? textoBalance(items).replace(/, /g, ' · ')
    : `${items.length} ${items.length === 1 ? 'partido' : 'partidos'}`;
  const fila = (x) => {
    const der = x.tipo === 'jornada' ? `<b>${esc(x.puesto)}°</b>`
      : modo === 'resumen' ? `<b>${x.golesPropio}-${x.golesRival}</b><i class="r-${x.res}">${x.res}</i>`
      : `<b>${esc(x.hora)}</b>`;
    const quien = x.tipo === 'jornada' ? `${x.competencia}` : `vs ${x.rival}`;
    const sobre = x.tipo === 'jornada' ? `${x.deporteNombre} · ${x.nombre}` : `${x.deporteNombre} · ${x.categoria}`;
    return `<li><span class="cuando">${esc(x.diaCorto.split(' ')[0])}<b>${esc(x.diaCorto.split(' ')[1])}</b></span>${icono(x.deporte)}<span class="quien">${esc(quien)}<small>${esc(sobre)}</small></span><span class="der">${der}</span></li>`;
  };
  return placa(formato, 'club', `
      ${cab(modo === 'agenda' ? 'Esta semana juega' : 'La semana pasada de')}
      <div class="sub"><b>${esc(rango(desde, hasta))}</b><span>${esc(sub)}</span></div>
      <ul class="lista">${parte.map(fila).join('')}</ul>
      ${pie(total > 1 ? `${pag + 1} de ${total}` : modo === 'agenda' ? 'Agenda' : 'Resultados')}`);
}

function placaPostergado(x, formato) {
  const n = Math.max(largo(x.propio), largo(x.rival));
  const eq = (t, propio) => `<div class="eq${propio ? '' : ' otro'}" style="--n:${n}">${esc(t)}</div>`;
  const [a, b] = x.esLocal ? [eq(x.propio, true), eq(x.rival, false)] : [eq(x.rival, false), eq(x.propio, true)];
  return placa(formato, x.deporte, `
      ${cab(x.mismoDia ? 'Cambio de horario' : 'Partido postergado', 'Quilmes', x.deporte)}
      ${deporte(x)}
      <div class="cruce">${a}<div class="vs">contra</div>${b}</div>
      ${datos(x.hora, x.mismoDia ? 'Hoy' : x.diaCorto, [['Estaba para el', `${diaCorto(x.antes)} · ${horaDe(x.antes)} h`], ['Torneo', x.torneo]])}
      ${pie(x.diaCorto)}`);
}

export default { temporada: d2.temporada, postergado: placaPostergado, hoy: placaHoy, resultado: placaResultado, jornada: placaJornada, racha: placaRacha, tabla: placaTabla, lista: placaLista };
