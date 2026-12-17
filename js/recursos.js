import { TERRENOS, IMPUESTOS, NIVELES, TROPAS, RECURSOS } from "./datos.js";
import { regionInfo } from "./mapa.js";
import { bonoProduccion } from "./construcciones.js";

export function produccionProvincia(prov) {
  const base = TERRENOS[regionInfo(prov.id).terreno].produccion;
  const out = {};
  RECURSOS.forEach((k) => { out[k] = base[k] * bonoProduccion(prov, k); });
  return out;
}

export function mantenimientoTropas(prov) {
  let c = 0;
  const t = prov.tropas || {};
  for (const [k, def] of Object.entries(TROPAS)) c += (t[k] || 0) * def.mantenimiento;
  return c;
}

export function calcularProduccion(partida, uid) {
  const neto = { oro: 0, comida: 0, madera: 0, hierro: 0 };
  const j = partida.jugadores && partida.jugadores[uid];
  if (!j) return neto;
  const imp = IMPUESTOS[j.impuestos || "normal"] || IMPUESTOS.normal;
  const bono = (NIVELES[j.nivel] && NIVELES[j.nivel].produccion) || 1;

  for (const prov of Object.values(partida.provincias || {})) {
    if (prov.dueno !== uid) continue;
    const p = produccionProvincia(prov);
    neto.oro += p.oro * imp.oro * bono;
    neto.comida += p.comida * bono;
    neto.madera += p.madera * bono;
    neto.hierro += p.hierro * bono;
    neto.comida -= mantenimientoTropas(prov);
  }
  RECURSOS.forEach((k) => { neto[k] = Math.round(neto[k]); });
  return neto;
}

export function aplicarProduccion(partida, uid) {
  const j = partida.jugadores[uid];
  const neto = calcularProduccion(partida, uid);
  const rec = j.recursos;
  const hambre = (rec.comida || 0) + neto.comida < 0;
  RECURSOS.forEach((k) => {
    rec[k] = Math.max(0, Math.round((rec[k] || 0) + neto[k]));
  });
  return { neto, hambre };
    }
