import {
  MAX_ORDENES, DURACION_TURNO, MAX_TURNOS_ATRASADOS,
  IMPUESTOS, TROPAS, RECURSOS
} from "./datos.js";
import { regionInfo, vecinosDe } from "./mapa.js";
import { aplicarProduccion } from "./recursos.js";
import { puedeConstruir, construir, EDIFICIOS } from "./construcciones.js";
import { reclutar, resolverCombate } from "./militar.js";
import {
  actualizarDescontento, comprobarRebeliones, guarnicionRebelde, financiarRevuelta
} from "./insurgencia.js";
import { generarEventos } from "./eventos.js";
import { tratadoActivoEntre, romperPorTraicion, bonosComercio } from "./diplomacia.js";
import { calcularPrestigio, comprobarVictoria } from "./victoria.js";
import { fusionar } from "./informes.js";
import { leerPartida, bloquearPartida, actualizar } from "./firebase.js";

const clon = (o) => JSON.parse(JSON.stringify(o));

export function resolverUnTurno(p) {
  p.jugadores = p.jugadores || {};
  p.provincias = p.provincias || {};
  p.tratados = p.tratados || {};
  Object.values(p.provincias).forEach((pr) => {
    pr.tropas = Object.assign({ infanteria: 0, caballeria: 0, arqueros: 0 }, pr.tropas);
  });
  Object.values(p.jugadores).forEach((j) => {
    j.recursos = Object.assign({ oro: 0, comida: 0, madera: 0, hierro: 0 }, j.recursos);
  });

  const inf = {};
  const log = (u, t) => { (inf[u] = inf[u] || []).push(t); };
  const activos = () => Object.keys(p.jugadores).filter((u) => !p.jugadores[u].eliminado);
  const nom = (u) => (p.jugadores[u] && p.jugadores[u].nombre) || "Desconocido";
  const pn = (id) => regionInfo(id).nombre;
  const reclutados = {};

  const ordenes = {};
  activos().forEach((u) => {
    ordenes[u] = Object.values((p.ordenes || {})[u] || {})
      .filter((o) => o && o.tipo)
      .slice(0, MAX_ORDENES);
  });

  const fase = (tipo, fn) => {
    activos()
      .sort(() => Math.random() - 0.5)
      .forEach((u) => {
        ordenes[u].filter((o) => o.tipo === tipo).forEach((o) => {
          try { fn(u, o); } catch (e) { console.error(e); }
        });
      });
  };

  fase("impuestos", (u, o) => {
    if (!IMPUESTOS[o.nivel]) return;
    p.jugadores[u].impuestos = o.nivel;
    log(u, `Decretaste impuestos ${IMPUESTOS[o.nivel].nombre.toLowerCase()}.`);
  });

  fase("construir", (u, o) => {
    const pr = p.provincias[o.provincia];
    if (!pr || pr.dueno !== u) return;
    const rec = p.jugadores[u].recursos;
    const r = puedeConstruir(pr, o.edificio, rec);
    if (!r.ok) { log(u, `No se pudo construir en ${pn(pr.id)}: ${r.motivo}`); return; }
    construir(pr, o.edificio, rec);
    log(u, `Construiste ${EDIFICIOS[o.edificio].nombre} en ${pn(pr.id)}.`);
  });

  fase("reclutar", (u, o) => {
    const pr = p.provincias[o.provincia];
    if (!pr || pr.dueno !== u) return;
    const r = reclutar(pr, p.jugadores[u].recursos, o.tropa, o.cantidad, reclutados[pr.id] || 0);
    if (!r.ok) { log(u, `No se pudo reclutar en ${pn(pr.id)}: ${r.motivo}`); return; }
    reclutados[pr.id] = (reclutados[pr.id] || 0) + r.cantidad;
    log(u, `Reclutaste ${r.cantidad} de ${TROPAS[o.tropa].nombre.toLowerCase()} en ${pn(pr.id)}.`);
  });

  fase("revuelta", (u, o) => {
    const pr = p.provincias[o.provincia];
    const oro = Math.floor(Number(o.oro));
    if (!pr || pr.dueno === u || !(oro >= 20)) return;
    const rec = p.jugadores[u].recursos;
    if (rec.oro < oro) { log(u, "No tenías oro suficiente para financiar la revuelta."); return; }
    rec.oro -= oro;
    financiarRevuelta(pr, oro);
    log(u, `Financiaste agitadores en ${pn(pr.id)} (${oro} de oro).`);
  });

  fase("mover", (u, o) => {
    const d = p.provincias[o.desde];
    const h = p.provincias[o.hasta];
    if (!d || !h || d.dueno !== u || !vecinosDe(d.id).includes(h.id)) return;

    const env = {};
    let n = 0;
    Object.keys(TROPAS).forEach((k) => {
      const pedido = Math.floor(Number(o.tropas && o.tropas[k]) || 0);
      const q = Math.max(0, Math.min(pedido, d.tropas[k] || 0));
      env[k] = q;
      n += q;
    });
    if (!n) return;
    Object.keys(env).forEach((k) => { d.tropas[k] -= env[k]; });

    if (h.dueno === u) {
      Object.keys(env).forEach((k) => { h.tropas[k] = (h.tropas[k] || 0) + env[k]; });
      log(u, `Tropas trasladadas a ${pn(h.id)}.`);
      return;
    }

    const rival = h.dueno;
    if (rival) {
      const t = tratadoActivoEntre(p, u, rival, ["alianza", "paz"]);
      if (t) {
        romperPorTraicion(p, t, u);
        log(u, `Traicionaste a ${nom(rival)}: tu reputación cae.`);
        log(rival, `¡${nom(u)} rompió el pacto y te atacó!`);
      }
    }

    const r = resolverCombate(env, h.tropas, h);
    if (r.gana) {
      h.dueno = u;
      h.rebelde = false;
      h.tropas = r.atq;
      h.descontento = 50;
      log(u, `Conquistaste ${pn(h.id)} (${r.A} contra ${r.D}).`);
      if (rival) log(rival, `Perdiste ${pn(h.id)} ante ${nom(u)}.`);
    } else {
      h.tropas = r.def;
      log(u, `Fuiste rechazado en ${pn(h.id)} (${r.A} contra ${r.D}).`);
      if (rival) log(rival, `Repeliste a ${nom(u)} en ${pn(h.id)}.`);
    }
  });

  const comercio = bonosComercio(p);
  activos().forEach((u) => {
    const { neto, hambre } = aplicarProduccion(p, u);
    log(u, "Producción: " + RECURSOS.map((k) => `${neto[k] >= 0 ? "+" : ""}${neto[k]} ${k}`).join(", ") + ".");

    if (comercio[u]) {
      p.jugadores[u].recursos.oro += comercio[u];
      log(u, `Tus tratados comerciales rinden +${comercio[u]} de oro.`);
    }
    if (hambre) {
      Object.values(p.provincias).forEach((pr) => {
        if (pr.dueno !== u) return;
        Object.keys(TROPAS).forEach((k) => { pr.tropas[k] = Math.floor((pr.tropas[k] || 0) * 0.9); });
      });
      log(u, "Hambruna: parte de tus tropas desertó.");
    }
    actualizarDescontento(p, u, hambre).forEach((t) => log(u, t));
    comprobarRebeliones(p, u).forEach((t) => log(u, t));
  });

  guarnicionRebelde(p);

  generarEventos(p).forEach((e) => {
    if (e.uid) log(e.uid, e.texto);
    else activos().forEach((u) => log(u, e.texto));
  });

  activos().forEach((u) => {
    const tiene = Object.values(p.provincias).some((x) => x.dueno === u);
    if (!tiene) {
      p.jugadores[u].eliminado = true;
      log(u, "Tu reino ha caído. Quedas eliminado.");
    } else {
      p.jugadores[u].reputacion = Math.min(100, (p.jugadores[u].reputacion || 0) + 1);
    }
  });

  Object.keys(p.jugadores).forEach((u) => {
    p.jugadores[u].prestigio = calcularPrestigio(p, u);
  });

  p.turno = (p.turno || 1) + 1;
  p.ordenes = {};

  const v = comprobarVictoria(p);
  if (v) {
    p.terminada = true;
    p.ganador = v.ganador;
    p.motivoVictoria = v.motivo;
    Object.keys(p.jugadores).forEach((u) =>
      log(u, `Partida terminada: ganó ${nom(v.ganador)} (${v.motivo}).`)
    );
  }

  p.informes = {};
  Object.keys(p.jugadores).forEach((u) => {
    p.informes[u] = { turno: p.turno - 1, lineas: inf[u] && inf[u].length ? inf[u] : ["Sin novedades."] };
  });
  return p;
}

export async function intentarResolver(codigo, uid) {
  const previa = await leerPartida(codigo);
  if (!previa || previa.terminada) return false;
  if (Math.floor((Date.now() - previa.ultimoTurno) / DURACION_TURNO) < 1) return false;
  if (!(await bloquearPartida(codigo, uid))) return false;

  try {
    const fresca = await leerPartida(codigo);
    if (!fresca || fresca.terminada) return false;
    const pendientes = Math.min(
      Math.floor((Date.now() - fresca.ultimoTurno) / DURACION_TURNO),
      MAX_TURNOS_ATRASADOS
    );
    if (pendientes < 1) return false;

    let p = clon(fresca);
    let acum = {};
    for (let i = 0; i < pendientes && !p.terminada; i++) {
      p = resolverUnTurno(p);
      p.ultimoTurno = (p.ultimoTurno || 0) + DURACION_TURNO;
      acum = fusionar(acum, p.informes);
    }
    if (Date.now() - p.ultimoTurno >= DURACION_TURNO) p.ultimoTurno = Date.now();

    const cambios = {
      turno: p.turno,
      ultimoTurno: p.ultimoTurno,
      provincias: p.provincias,
      informes: acum,
      ordenes: null,
      bloqueo: null,
      terminada: !!p.terminada,
      ganador: p.ganador || "",
      motivoVictoria: p.motivoVictoria || ""
    };
    Object.keys(p.jugadores).forEach((u) => {
      const j = p.jugadores[u];
      cambios[`jugadores/${u}/recursos`] = j.recursos;
      cambios[`jugadores/${u}/reputacion`] = j.reputacion || 0;
      cambios[`jugadores/${u}/prestigio`] = j.prestigio || 0;
      cambios[`jugadores/${u}/impuestos`] = j.impuestos || "normal";
      cambios[`jugadores/${u}/eliminado`] = !!j.eliminado;
    });
    Object.values(p.tratados || {}).forEach((t) => {
      const antes = fresca.tratados && fresca.tratados[t.id];
      if (antes && antes.estado !== t.estado) cambios[`tratados/${t.id}/estado`] = t.estado;
    });

    await actualizar(codigo, cambios);
    return true;
  } finally {
    try { await actualizar(codigo, { bloqueo: null }); } catch (e) { /* sin acción */ }
  }
}
