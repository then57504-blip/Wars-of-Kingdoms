import { puedePagar, pagar } from "./datos.js";

export const EDIFICIOS = {
  granja: { nombre: "Granja", costo: { oro: 60, madera: 40 }, bono: { comida: 0.3 }, max: 3 },
  aserradero: { nombre: "Aserradero", costo: { oro: 60, madera: 20 }, bono: { madera: 0.3 }, max: 3 },
  mina: { nombre: "Mina", costo: { oro: 80, madera: 40 }, bono: { hierro: 0.4 }, max: 3 },
  mercado: { nombre: "Mercado", costo: { oro: 100, madera: 60 }, bono: { oro: 0.3 }, max: 3 },
  muralla: { nombre: "Muralla", costo: { oro: 90, madera: 60, hierro: 30 }, defensa: 0.2, max: 3 },
  cuartel: { nombre: "Cuartel", costo: { oro: 80, madera: 50, hierro: 20 }, max: 3 }
};

export function nivelEdificio(prov, id) {
  return ((prov && prov.edificios) || {})[id] || 0;
}

export function puedeConstruir(prov, id, recursos) {
  const e = EDIFICIOS[id];
  if (!e) return { ok: false, motivo: "Edificio inválido." };
  const n = nivelEdificio(prov, id);
  if (n >= e.max) return { ok: false, motivo: "Ya está al nivel máximo." };
  if (!puedePagar(recursos, e.costo, n + 1)) return { ok: false, motivo: "Recursos insuficientes." };
  return { ok: true };
}

export function construir(prov, id, recursos) {
  const e = EDIFICIOS[id];
  const n = nivelEdificio(prov, id);
  pagar(recursos, e.costo, n + 1);
  prov.edificios = prov.edificios || {};
  prov.edificios[id] = n + 1;
}

export function bonoProduccion(prov, recurso) {
  let b = 1;
  for (const [id, e] of Object.entries(EDIFICIOS)) {
    if (e.bono && e.bono[recurso]) b += e.bono[recurso] * nivelEdificio(prov, id);
  }
  return b;
}

export function bonoDefensa(prov) {
  return 1 + EDIFICIOS.muralla.defensa * nivelEdificio(prov, "muralla");
}

export function capacidadReclutamiento(prov) {
  return 10 + 10 * nivelEdificio(prov, "cuartel");
}
