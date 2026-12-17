import { TROPAS, TERRENOS, puedePagar, pagar } from "./datos.js";
import { regionInfo } from "./mapa.js";
import { bonoDefensa, capacidadReclutamiento } from "./construcciones.js";

const TIPOS = Object.keys(TROPAS);
const total = (t) => TIPOS.reduce((s, k) => s + ((t && t[k]) || 0), 0);

function fuerza(propias, rival, modo) {
  const nr = total(rival) || 1;
  let f = 0;
  for (const k of TIPOS) {
    const n = (propias && propias[k]) || 0;
    if (!n) continue;
    const def = TROPAS[k];
    const ventaja = ((rival && rival[def.fuerteContra]) || 0) / nr;
    const desventaja = ((rival && rival[def.debilContra]) || 0) / nr;
    const mult = 1 + 0.5 * ventaja - 0.3 * desventaja;
    f += n * def[modo] * mult;
  }
  return f;
}

function reducir(tropas, fraccion) {
  const out = {};
  TIPOS.forEach((k) => {
    out[k] = Math.max(0, Math.round(((tropas && tropas[k]) || 0) * (1 - fraccion)));
  });
  return out;
}

export function resolverCombate(atacante, defensor, prov) {
  const terreno = TERRENOS[regionInfo(prov.id).terreno].defensa;
  const azarA = 0.9 + Math.random() * 0.2;
  const azarD = 0.9 + Math.random() * 0.2;

  const A = fuerza(atacante, defensor, "ataque") * azarA;
  const D = Math.max(1, fuerza(defensor, atacante, "defensa") * terreno * bonoDefensa(prov) * azarD);
  const tot = A + D;
  const gana = A > D;

  const perdidasAtq = gana ? D / tot : Math.min(0.95, 0.5 + 0.5 * (D / tot));
  const perdidasDef = gana ? 1 : 0.8 * (A / tot);

  return {
    gana,
    A: Math.round(A),
    D: Math.round(D),
    atq: reducir(atacante, perdidasAtq),
    def: reducir(defensor, perdidasDef)
  };
}

export function reclutar(prov, recursos, tipo, cantidad, yaReclutados = 0) {
  if (!TROPAS[tipo]) return { ok: false, motivo: "Tropa inválida." };
  let n = Math.floor(Number(cantidad));
  if (!(n > 0)) return { ok: false, motivo: "Cantidad inválida." };

  const cupo = capacidadReclutamiento(prov) - yaReclutados;
  if (cupo <= 0) return { ok: false, motivo: "Sin capacidad de reclutamiento este turno." };
  n = Math.min(n, cupo);

  while (n > 0 && !puedePagar(recursos, TROPAS[tipo].costo, n)) n--;
  if (n <= 0) return { ok: false, motivo: "Recursos insuficientes." };

  pagar(recursos, TROPAS[tipo].costo, n);
  prov.tropas = prov.tropas || {};
  prov.tropas[tipo] = (prov.tropas[tipo] || 0) + n;
  return { ok: true, cantidad: n };
    }
