export const DURACION_TURNO = 60 * 60 * 1000;
export const MAX_ORDENES = 5;
export const MAX_TURNOS_ATRASADOS = 24;
export const TURNOS_TEMPORADA = 168;
export const PORCENTAJE_VICTORIA = 0.5;
export const MAX_JUGADORES = 10;

export const RECURSOS = ["oro", "comida", "madera", "hierro"];

export const NIVELES = {
  senor: {
    nombre: "Señor de provincia",
    provincias: 1,
    recursos: { oro: 150, comida: 150, madera: 80, hierro: 40 },
    produccion: 1,
    descontento: 0.7,
    reputacion: 50,
    prestigio: 0
  },
  rey: {
    nombre: "Rey",
    provincias: 3,
    recursos: { oro: 250, comida: 250, madera: 150, hierro: 80 },
    produccion: 1.1,
    descontento: 1,
    reputacion: 50,
    prestigio: 0
  },
  dinastia: {
    nombre: "Dinastía",
    provincias: 2,
    recursos: { oro: 400, comida: 200, madera: 100, hierro: 60 },
    produccion: 1,
    descontento: 1,
    reputacion: 70,
    prestigio: 20
  }
};

export const TERRENOS = {
  llanura: { nombre: "Llanura", defensa: 1, produccion: { oro: 5, comida: 12, madera: 4, hierro: 1 } },
  bosque: { nombre: "Bosque", defensa: 1.15, produccion: { oro: 3, comida: 5, madera: 12, hierro: 1 } },
  montana: { nombre: "Montaña", defensa: 1.3, produccion: { oro: 4, comida: 3, madera: 3, hierro: 10 } },
  costa: { nombre: "Costa", defensa: 1, produccion: { oro: 10, comida: 7, madera: 4, hierro: 1 } },
  ciudad: { nombre: "Ciudad", defensa: 1.2, produccion: { oro: 14, comida: 5, madera: 2, hierro: 3 } }
};

export const IMPUESTOS = {
  bajo: { nombre: "Bajos", oro: 0.7, descontento: -3 },
  normal: { nombre: "Normales", oro: 1, descontento: 0 },
  alto: { nombre: "Altos", oro: 1.5, descontento: 5 }
};

export const TROPAS = {
  infanteria: {
    nombre: "Infantería",
    costo: { oro: 20, comida: 10 },
    ataque: 5,
    defensa: 6,
    mantenimiento: 0.2,
    fuerteContra: "caballeria",
    debilContra: "arqueros"
  },
  caballeria: {
    nombre: "Caballería",
    costo: { oro: 50, comida: 20, hierro: 10 },
    ataque: 9,
    defensa: 4,
    mantenimiento: 0.3,
    fuerteContra: "arqueros",
    debilContra: "infanteria"
  },
  arqueros: {
    nombre: "Arqueros",
    costo: { oro: 30, madera: 15 },
    ataque: 6,
    defensa: 3,
    mantenimiento: 0.2,
    fuerteContra: "infanteria",
    debilContra: "caballeria"
  }
};

export function puedePagar(recursos, costo, mult = 1) {
  return Object.entries(costo).every(([k, v]) => (recursos[k] || 0) >= Math.ceil(v * mult));
}

export function pagar(recursos, costo, mult = 1) {
  for (const [k, v] of Object.entries(costo)) {
    recursos[k] = (recursos[k] || 0) - Math.ceil(v * mult);
  }
}

export function textoCosto(costo, mult = 1) {
  return Object.entries(costo).map(([k, v]) => Math.ceil(v * mult) + " " + k).join(", ");
}

export function totalTropas(prov) {
  const t = (prov && prov.tropas) || {};
  return Object.keys(TROPAS).reduce((s, k) => s + (t[k] || 0), 0);
}

export function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}
