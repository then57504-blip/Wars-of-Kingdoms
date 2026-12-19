import { EDIFICIOS, nivelEdificio } from "./construcciones.js";
import {
  TROPAS, TERRENOS, IMPUESTOS, DURACION_TURNO, MAX_ORDENES,
  TURNOS_TEMPORADA, esc, textoCosto
} from "./datos.js";
import { regionInfo, vecinosDe, dibujarMapa } from "./mapa.js";
import { produccionProvincia } from "./recursos.js";
import {
  TIPOS_TRATADO, proponerTratado, responderTratado, romperTratado, enviarMensaje
} from "./diplomacia.js";
import { renderInforme } from "./informes.js";
import { ranking } from "./victoria.js";
import { sonar, alternarSonido } from "./sonidos.js";

const $ = (id) => document.getElementById(id);
const ctx = { codigo: null, uid: null, p: null, sel: null, tab: "mapa", api: null, turnoVisto: null };
let reloj = null;
let tt = null;
const BTN_TRATADO = { alianza: "Alianza", comercio: "Comercio", paz: "Paz" };

export function iniciarUI(codigo, uid, api) {
  Object.assign(ctx, { codigo, uid, api, p: null, sel: null, tab: "mapa", turnoVisto: null });
  if (!$("panel")) {
    $("mapa").insertAdjacentHTML("afterend", `
      <p class="hint mapa-ayuda">Arrastra para mover - Pellizca o usa + / - para acercar</p>
      <div id="cuenta" class="cuenta"></div>
      <nav id="tabs" class="tabs">
        <button data-tab="mapa" class="on">Provincia</button>
        <button data-tab="ordenes">Ordenes</button>
        <button data-tab="diplo">Diplomacia</button>
        <button data-tab="informe">Informe</button>
        <button data-tab="ranking">Ranking</button>
        <button data-acc="sonido">Sonido</button>
      </nav>
      <p id="toast" class="toast"></p>
      <div id="panel" class="panel"></div>`);
    $("tabs").addEventListener("click", clickTabs);
    $("panel").addEventListener("click", clickPanel);
  }
  $("panel").innerHTML = "";
  marcarTab();
  clearInterval(reloj);
  reloj = setInterval(pintarCuenta, 1000);
}

export function detenerUI() {
  clearInterval(reloj);
  reloj = null;
}

export function actualizarUI(p) {
  const cambioTurno = ctx.turnoVisto !== null && p.turno !== ctx.turnoVisto;
  ctx.p = p;
  ctx.turnoVisto = p.turno;
  pintarMapa();
  pintarCuenta();
  if (cambioTurno) {
    sonar("turno");
    toast("Se resolvio un turno. Revisa tu informe.");
  }
  const f = document.activeElement;
  const escribiendo = f && ["INPUT", "SELECT", "TEXTAREA"].includes(f.tagName) && $("panel").contains(f);
  if (!escribiendo) pintarPanel();
}

function toast(t) {
  const e = $("toast");
  if (!e) return;
  e.textContent = t;
  clearTimeout(tt);
  tt = setTimeout(() => { e.textContent = ""; }, 5000);
}

function marcarTab() {
  $("tabs").querySelectorAll("[data-tab]").forEach((b) =>
    b.classList.toggle("on", b.dataset.tab === ctx.tab)
  );
}

function pintarMapa() {
  dibujarMapa($("mapa"), ctx.p, ctx.uid, ctx.sel, (id) => {
    ctx.sel = id;
    ctx.tab = "mapa";
    sonar("clic");
    marcarTab();
    pintarMapa();
    pintarPanel();
  });
}

function pintarCuenta() {
  const p = ctx.p;
  const c = $("cuenta");
  if (!p || !c) return;
  if (p.terminada) {
    const g = p.jugadores[p.ganador];
    c.textContent = `Partida terminada - Ganador: ${g ? g.nombre : "-"} (${p.motivoVictoria || ""})`;
    return;
  }
  const resto = p.ultimoTurno + DURACION_TURNO - Date.now();
  if (resto <= 0) { c.textContent = "Resolviendo turno..."; return; }
  const m = Math.floor(resto / 60000);
  const s = Math.floor((resto % 60000) / 1000);
  c.textContent = `Turno ${p.turno} de ${TURNOS_TEMPORADA} - Proximo en ${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

const yo = () => ctx.p.jugadores[ctx.uid] || {};
const misOrdenes = () => Object.values((ctx.p.ordenes || {})[ctx.uid] || {});
const nomJugador = (u) => (ctx.p.jugadores[u] ? ctx.p.jugadores[u].nombre : "Desconocido");

function clickTabs(e) {
  const b = e.target.closest("button");
  if (!b) return;
  sonar("clic");
  if (b.dataset.acc === "sonido") {
    const on = alternarSonido();
    b.textContent = on ? "Sonido" : "Mudo";
    return;
  }
  if (b.dataset.tab) {
    ctx.tab = b.dataset.tab;
    marcarTab();
    pintarPanel();
  }
}

async function agregarOrden(o) {
  const l = misOrdenes();
  if (l.length >= MAX_ORDENES) { toast(`Maximo ${MAX_ORDENES} ordenes por turno.`); return; }
  l.push(o);
  await ctx.api.guardarOrdenes(l);
  toast(`Orden anadida (${l.length}/${MAX_ORDENES}).`);
}

async function clickPanel(e) {
  const b = e.target.closest("[data-acc]");
  if (!b) return;
  const a = b.dataset.acc;
  sonar("clic");
  try {
    if (a === "construir") {
      await agregarOrden({ tipo: "construir", provincia: ctx.sel, edificio: $("sel-edificio").value });
    } else if (a === "reclutar") {
      const cantidad = Math.max(1, Math.floor(Number($("num-tropa").value) || 1));
      await agregarOrden({ tipo: "reclutar", provincia: ctx.sel, tropa: $("sel-tropa").value, cantidad });
    } else if (a === "mover") {
      const tropas = {};
      let n = 0;
      Object.keys(TROPAS).forEach((k) => {
        const v = Math.max(0, Math.floor(Number($("mv-" + k).value) || 0));
        tropas[k] = v;
        n += v;
      });
      if (!n) { toast("Indica cuantas tropas mover."); return; }
      await agregarOrden({ tipo: "mover", desde: ctx.sel, hasta: $("sel-destino").value, tropas });
    } else if (a === "revuelta") {
      const oro = Math.max(20, Math.floor(Number($("num-oro").value) || 20));
      await agregarOrden({ tipo: "revuelta", provincia: ctx.sel, oro });
    } else if (a === "impuestos") {
      await agregarOrden({ tipo: "impuestos", nivel: b.dataset.nivel });
    } else if (a === "quitar") {
      const l = misOrdenes();
      l.splice(Number(b.dataset.i), 1);
      await ctx.api.guardarOrdenes(l);
    } else if (a === "proponer") {
      await proponerTratado(ctx.codigo, ctx.p, ctx.uid, b.dataset.a, b.dataset.tipo);
      toast("Propuesta enviada.");
    } else if (a === "aceptar" || a === "rechazar") {
      await responderTratado(ctx.codigo, b.dataset.id, a === "aceptar");
    } else if (a === "romper") {
      await romperTratado(ctx.codigo, ctx.p, b.dataset.id, ctx.uid);
      toast("Tratado roto. Pierdes reputacion.");
    } else if (a === "mensaje") {
      const para = $("msg-para").value;
      const texto = $("msg-texto").value;
      if (para) await enviarMensaje(ctx.codigo, ctx.uid, para, texto);
      $("msg-texto").value = "";
    }
  } catch (err) {
    toast(err.message || "Ocurrio un error.");
  }
}

function pintarPanel() {
  if (!ctx.p || !$("panel")) return;
  const f = { mapa: panelProvincia, ordenes: panelOrdenes, diplo: panelDiplo, informe: panelInforme, ranking: panelRanking }[ctx.tab];
  $("panel").innerHTML = f();
}

function filaTropas(pr) {
  const t = pr.tropas || {};
  return `Infanteria ${t.infanteria || 0} - Caballeria ${t.caballeria || 0} - Arqueros ${t.arqueros || 0}`;
}

function panelProvincia() {
  if (!ctx.sel) return `<p class="hint">Toca una provincia del mapa para ver sus datos y dar ordenes.</p>`;
  const p = ctx.p;
  const r = regionInfo(ctx.sel);
  const pr = p.provincias[ctx.sel] || { id: ctx.sel };
  const dueno = pr.dueno ? p.jugadores[pr.dueno] : null;
  const propia = pr.dueno === ctx.uid;
  const estadoTxt = pr.rebelde && !pr.dueno ? "En manos rebeldes" : dueno ? "Dominio de " + esc(dueno.nombre) : "Sin senor";

  let h = `<h3>${esc(r.nombre)}</h3>
    <p class="meta">${TERRENOS[r.terreno].nombre} - ${estadoTxt}</p>
    <p>${filaTropas(pr)}</p>`;

  if (!propia) {
    return h + `
      <div class="form">
        <label>Financiar revuelta (oro, minimo 20)
          <input id="num-oro" type="number" min="20" step="10" value="50">
        </label>
        <button class="btn sec" data-acc="revuelta">Anadir orden</button>
      </div>
      <p class="hint">Para atacar, selecciona una de tus provincias vecinas y usa "Mover tropas".</p>`;
  }

  const prod = produccionProvincia(pr);
  const ed = Object.entries(EDIFICIOS)
    .filter(([id]) => nivelEdificio(pr, id))
    .map(([id, e]) => `${e.nombre} ${nivelEdificio(pr, id)}`);

  h += `<p>Descontento: ${Math.round(pr.descontento || 0)}/100</p>
    <p>Produce: ${Math.round(prod.oro)} oro, ${Math.round(prod.comida)} comida, ${Math.round(prod.madera)} madera, ${Math.round(prod.hierro)} hierro.</p>
    <p>Edificios: ${ed.length ? ed.join(", ") : "ninguno"}</p>`;

  const optEd = Object.entries(EDIFICIOS).map(([id, e]) => {
    const n = nivelEdificio(pr, id);
    return n >= e.max
      ? `<option value="${id}" disabled>${e.nombre} (maximo)</option>`
      : `<option value="${id}">${e.nombre} nv.${n + 1} - ${textoCosto(e.costo, n + 1)}</option>`;
  }).join("");

  const optTropa = Object.entries(TROPAS)
    .map(([id, t]) => `<option value="${id}">${t.nombre} - ${textoCosto(t.costo)} c/u</option>`)
    .join("");

  const optDest = vecinosDe(ctx.sel).map((id) => {
    const q = p.provincias[id] || {};
    const o = q.dueno === ctx.uid ? "propia" : q.dueno ? esc(nomJugador(q.dueno)) : q.rebelde ? "rebeldes" : "neutral";
    return `<option value="${id}">${regionInfo(id).nombre} (${o})</option>`;
  }).join("");

  return h + `
    <div class="form">
      <label>Construir<select id="sel-edificio">${optEd}</select></label>
      <button class="btn sec" data-acc="construir">Anadir orden</button>
    </div>
    <div class="form">
      <label>Reclutar<select id="sel-tropa">${optTropa}</select></label>
      <label>Cantidad<input id="num-tropa" type="number" min="1" value="5"></label>
      <button class="btn sec" data-acc="reclutar">Anadir orden</button>
    </div>
    <div class="form">
      <label>Mover tropas a<select id="sel-destino">${optDest}</select></label>
      <div class="fila">
        <label>Infanteria<input id="mv-infanteria" type="number" min="0" value="0"></label>
        <label>Caballeria<input id="mv-caballeria" type="number" min="0" value="0"></label>
        <label>Arqueros<input id="mv-arqueros" type="number" min="0" value="0"></label>
      </div>
      <button class="btn sec" data-acc="mover">Anadir orden</button>
    </div>`;
}

function describir(o) {
  const pn = (id) => (regionInfo(id) ? regionInfo(id).nombre : "?");
  if (o.tipo === "impuestos") return `Impuestos ${(IMPUESTOS[o.nivel] || {}).nombre || ""}`.toLowerCase();
  if (o.tipo === "construir") return `Construir ${(EDIFICIOS[o.edificio] || {}).nombre} en ${pn(o.provincia)}`;
  if (o.tipo === "reclutar") return `Reclutar ${o.cantidad} de ${(TROPAS[o.tropa] || {}).nombre} en ${pn(o.provincia)}`;
  if (o.tipo === "revuelta") return `Financiar revuelta en ${pn(o.provincia)} (${o.oro} oro)`;
  if (o.tipo === "mover") {
    const t = o.tropas || {};
    return `Mover ${t.infanteria || 0} inf., ${t.caballeria || 0} cab., ${t.arqueros || 0} arq. de ${pn(o.desde)} a ${pn(o.hasta)}`;
  }
  return "Orden";
}

function panelOrdenes() {
  const l = misOrdenes();
  let h = `<h3>Ordenes (${l.length}/${MAX_ORDENES})</h3>`;
  if (!l.length) h += `<p class="hint">Sin ordenes. Selecciona una provincia propia para anadir.</p>`;
  l.forEach((o, i) => {
    h += `<div class="orden"><span>${esc(describir(o))}</span>
      <button class="mini" data-acc="quitar" data-i="${i}">Quitar</button></div>`;
  });
  const actual = yo().impuestos || "normal";
  h += `<h3>Impuestos</h3><p class="meta">Actuales: ${IMPUESTOS[actual].nombre}</p><div class="fila">`;
  Object.entries(IMPUESTOS).forEach(([k, v]) => {
    h += `<button class="mini" data-acc="impuestos" data-nivel="${k}">${v.nombre}</button>`;
  });
  return h + `</div><p class="hint">Las ordenes se ejecutan cuando se resuelve el turno.</p>`;
}

function panelDiplo() {
  const p = ctx.p;
  const otros = Object.entries(p.jugadores || {}).filter(([u, j]) => u !== ctx.uid && !j.eliminado);
  let h = `<h3>Diplomacia</h3><p class="meta">Tu reputacion: ${yo().reputacion || 0}/100</p>`;
  if (!otros.length) return h + `<p class="hint">Aun no hay otros reinos en la partida.</p>`;

  otros.forEach(([u, j]) => {
    h += `<div class="orden"><span style="color:${esc(j.color)}">${esc(j.nombre)}</span><span class="acciones">`;
    Object.keys(TIPOS_TRATADO).forEach((k) => {
      h += `<button class="mini" data-acc="proponer" data-a="${esc(u)}" data-tipo="${k}">${BTN_TRATADO[k]}</button>`;
    });
    h += `</span></div>`;
  });

  const mios = Object.values(p.tratados || {}).filter(
    (t) => (t.de === ctx.uid || t.a === ctx.uid) && (t.estado === "activo" || t.estado === "propuesto")
  );
  if (mios.length) h += `<h3>Tratados</h3>`;
  mios.forEach((t) => {
    const otro = t.de === ctx.uid ? t.a : t.de;
    const base = `${esc(TIPOS_TRATADO[t.tipo] || t.tipo)} con ${esc(nomJugador(otro))}`;
    if (t.estado === "activo") {
      h += `<div class="orden"><span>${base}</span><button class="mini" data-acc="romper" data-id="${esc(t.id)}">Romper</button></div>`;
    } else if (t.a === ctx.uid) {
      h += `<div class="orden"><span>${base} (propuesto)</span><span class="acciones">
        <button class="mini" data-acc="aceptar" data-id="${esc(t.id)}">Aceptar</button>
        <button class="mini" data-acc="rechazar" data-id="${esc(t.id)}">Rechazar</button></span></div>`;
    } else {
      h += `<div class="orden"><span>${base} (esperando respuesta)</span></div>`;
    }
  });

  const msgs = Object.values(p.mensajes || {})
    .filter((m) => m.de === ctx.uid || m.a === ctx.uid)
    .sort((a, b) => a.t - b.t)
    .slice(-8);
  h += `<h3>Mensajes</h3>`;
  if (!msgs.length) h += `<p class="hint">Sin mensajes.</p>`;
  msgs.forEach((m) => {
    h += `<p class="msg"><b>${esc(nomJugador(m.de))}</b> -> ${esc(nomJugador(m.a))}: ${esc(m.texto)}</p>`;
  });
  const opts = otros.map(([u, j]) => `<option value="${esc(u)}">${esc(j.nombre)}</option>`).join("");
  return h + `<div class="form">
    <label>Para<select id="msg-para">${opts}</select></label>
    <label>Mensaje<input id="msg-texto" maxlength="200"></label>
    <button class="btn sec" data-acc="mensaje">Enviar</button></div>`;
}

function panelInforme() {
  const inf = (ctx.p.informes || {})[ctx.uid];
  return renderInforme(inf);
}

function panelRanking() {
  const p = ctx.p;
  const lista = ranking(p);
  let h = `<h3>Ranking</h3>
    <p class="meta">Turno ${p.turno} de ${TURNOS_TEMPORADA}. Gana quien controle la mitad del mapa o tenga mas prestigio al final.</p><ol class="lista">`;
  lista.forEach((r) => {
    h += `<li><span style="color:${esc(r.color)}">${esc(r.nombre)}</span> - ${r.prestigio} prestigio - ${r.provincias} prov.${r.eliminado ? " (eliminado)" : ""}</li>`;
  });
  return h + `</ol>`;
}
