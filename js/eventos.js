import { RECURSOS, totalTropas } from "./datos.js";
import { regionInfo } from "./mapa.js";
import { resolverCombate } from "./militar.js";

const azar = (a) => a[Math.floor(Math.random() * a.length)];
const nombreProv = (id) => regionInfo(id).nombre;

export function generarEventos(partida) {
  const out = [];
  if (Math.random() > 0.35) return out;

  const uids = Object.keys(partida.jugadores || {}).filter((u) => !partida.jugadores[u].eliminado);
  const propias = Object.values(partida.provincias || {}).filter((p) => p.dueno);
  if (!uids.length || !propias.length) return out;

  const tipo = azar(["plaga", "mala_cosecha", "buena_cosecha", "invasion", "herejia"]);

  if (tipo === "plaga") {
    const p = azar(propias);
    ["infanteria", "caballeria", "arqueros"].forEach((k) => {
      p.tropas[k] = Math.floor((p.tropas[k] || 0) * 0.85);
    });
    p.descontento = Math.min(100, (p.descontento || 0) + 10);
    out.push({ uid: null, texto: `Una plaga azota ${nombreProv(p.id)}: mueren soldados y crece el malestar.` });
  }

  if (tipo === "mala_cosecha") {
    const u = azar(uids);
    const rec = partida.jugadores[u].recursos;
    rec.comida = Math.round((rec.comida || 0) * 0.75);
    out.push({ uid: u, texto: "Mala cosecha: perdiste el 25 % de tu comida almacenada." });
  }

  if (tipo === "buena_cosecha") {
    const u = azar(uids);
    partida.jugadores[u].recursos.comida += 60;
    out.push({ uid: u, texto: "Gran cosecha: recibes 60 de comida." });
  }

  if (tipo === "invasion") {
    const p = azar(propias);
    const t = partida.turno || 1;
    const atq = {
      infanteria: 6 + Math.floor(t / 6),
      caballeria: Math.floor(t / 12),
      arqueros: 2
    };
    const r = resolverCombate(atq, p.tropas, p);
    if (r.gana) {
      p.dueno = "";
      p.rebelde = true;
      p.tropas = r.atq;
      p.descontento = 40;
      out.push({ uid: null, texto: `Invasores bárbaros conquistaron ${nombreProv(p.id)}.` });
    } else {
      p.tropas = r.def;
      out.push({ uid: null, texto: `Los defensores de ${nombreProv(p.id)} rechazaron a unos invasores bárbaros.` });
    }
  }

  if (tipo === "herejia") {
    const p = azar(propias);
    p.descontento = Math.min(100, (p.descontento || 0) + 15);
    out.push({ uid: null, texto: `Una herejía se extiende por ${nombreProv(p.id)} y agita al pueblo.` });
  }

  return out;
}
