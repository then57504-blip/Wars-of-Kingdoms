import { IMPUESTOS, NIVELES, totalTropas } from "./datos.js";
import { regionInfo } from "./mapa.js";

const nombreProv = (id) => regionInfo(id).nombre;

export function actualizarDescontento(partida, uid, hambre) {
  const j = partida.jugadores[uid];
  const imp = IMPUESTOS[j.impuestos || "normal"] || IMPUESTOS.normal;
  const factor = (NIVELES[j.nivel] && NIVELES[j.nivel].descontento) ?? 1;
  const mensajes = [];

  for (const p of Object.values(partida.provincias || {})) {
    if (p.dueno !== uid) continue;
    const actual = p.descontento || 0;
    let delta = imp.descontento > 0 ? imp.descontento * factor : imp.descontento;
    if (hambre) delta += 6 * factor;
    if (totalTropas(p) >= 15) delta -= 1;
    if (delta === 0 && actual > 15) delta = -1;

    if (p.agitacion) {
      delta += p.agitacion;
      mensajes.push(`Agitadores desconocidos inquietan a ${nombreProv(p.id)}.`);
      p.agitacion = 0;
    }
    p.descontento = Math.max(0, Math.min(100, actual + delta));
  }
  return mensajes;
}

export function comprobarRebeliones(partida, uid) {
  const mensajes = [];
  for (const p of Object.values(partida.provincias || {})) {
    if (p.dueno !== uid) continue;
    const d = p.descontento || 0;
    if (d < 75) continue;
    if (Math.random() >= (d - 70) / 100) continue;

    const t = p.tropas || {};
    p.tropas = {
      infanteria: Math.round((t.infanteria || 0) * 0.5) + 8,
      caballeria: Math.round((t.caballeria || 0) * 0.5),
      arqueros: Math.round((t.arqueros || 0) * 0.5)
    };
    p.dueno = "";
    p.rebelde = true;
    p.descontento = 40;
    p.agitacion = 0;
    mensajes.push(`¡${nombreProv(p.id)} se alzó en rebelión y se perdió el control!`);
  }
  return mensajes;
}

export function guarnicionRebelde(partida) {
  for (const p of Object.values(partida.provincias || {})) {
    if (p.rebelde && !p.dueno) {
      p.tropas = p.tropas || { infanteria: 0, caballeria: 0, arqueros: 0 };
      if ((p.tropas.infanteria || 0) < 20) p.tropas.infanteria = (p.tropas.infanteria || 0) + 1;
      p.agitacion = 0;
    }
  }
}

export function financiarRevuelta(prov, oro) {
  prov.agitacion = (prov.agitacion || 0) + Math.floor(oro / 10);
}
