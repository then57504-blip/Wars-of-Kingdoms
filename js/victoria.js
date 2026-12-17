import { NIVELES, TURNOS_TEMPORADA, PORCENTAJE_VICTORIA, totalTropas } from "./datos.js";
import { REGIONES } from "./mapa.js";

export function calcularPrestigio(partida, uid) {
  const j = partida.jugadores[uid];
  if (!j) return 0;
  const propias = Object.values(partida.provincias || {}).filter((p) => p.dueno === uid);
  let s = propias.length * 10;
  propias.forEach((p) => {
    s += Math.floor(totalTropas(p) / 5);
    Object.values(p.edificios || {}).forEach((n) => { s += n * 2; });
  });
  s += Math.floor(((j.recursos && j.recursos.oro) || 0) / 50);
  s += Math.floor((j.reputacion || 0) / 10);
  s += (NIVELES[j.nivel] && NIVELES[j.nivel].prestigio) || 0;
  return s;
}

export function ranking(partida) {
  const provs = Object.values(partida.provincias || {});
  return Object.entries(partida.jugadores || {})
    .map(([uid, j]) => ({
      uid,
      nombre: j.nombre,
      color: j.color,
      eliminado: !!j.eliminado,
      prestigio: calcularPrestigio(partida, uid),
      provincias: provs.filter((p) => p.dueno === uid).length
    }))
    .sort((a, b) => b.prestigio - a.prestigio);
}

export function comprobarVictoria(partida) {
  const lista = ranking(partida);
  const vivos = lista.filter((r) => !r.eliminado);
  const meta = Math.ceil(REGIONES.length * PORCENTAJE_VICTORIA);

  const dominante = vivos.find((r) => r.provincias >= meta);
  if (dominante) return { ganador: dominante.uid, motivo: "Dominio del mapa" };

  if (lista.length > 1 && vivos.length === 1) {
    return { ganador: vivos[0].uid, motivo: "Último reino en pie" };
  }

  if ((partida.turno || 1) >= TURNOS_TEMPORADA && vivos.length) {
    return { ganador: vivos[0].uid, motivo: "Mayor prestigio al final de la temporada" };
  }
  return null;
    }
