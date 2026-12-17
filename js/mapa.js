import { NIVELES, totalTropas } from "./datos.js";

const R = (id, nombre, terreno, x, y, v) => ({ id, nombre, terreno, x, y, v });

export const REGIONES = [
  R("escocia", "Escocia", "montana", 22, 10, ["inglaterra", "irlanda", "noruega"]),
  R("irlanda", "Irlanda", "llanura", 9, 20, ["inglaterra"]),
  R("inglaterra", "Inglaterra", "llanura", 25, 24, ["normandia", "flandes"]),
  R("noruega", "Noruega", "montana", 46, 6, ["dinamarca"]),
  R("dinamarca", "Dinamarca", "costa", 50, 17, ["sajonia"]),
  R("flandes", "Flandes", "ciudad", 36, 31, ["normandia", "borgona", "sajonia"]),
  R("normandia", "Normandía", "costa", 25, 38, ["aquitania", "borgona"]),
  R("sajonia", "Sajonia", "bosque", 50, 28, ["baviera", "polonia"]),
  R("polonia", "Polonia", "llanura", 69, 25, ["hungria", "baviera"]),
  R("baviera", "Baviera", "montana", 52, 41, ["hungria", "borgona", "lombardia"]),
  R("hungria", "Hungría", "llanura", 70, 43, ["lombardia"]),
  R("borgona", "Borgoña", "bosque", 38, 47, ["aquitania", "lombardia"]),
  R("aquitania", "Aquitania", "llanura", 23, 55, ["aragon", "castilla"]),
  R("lombardia", "Lombardía", "ciudad", 50, 55, ["roma"]),
  R("roma", "Roma", "ciudad", 54, 69, ["napoles", "aragon"]),
  R("napoles", "Nápoles", "costa", 64, 80, []),
  R("aragon", "Aragón", "costa", 30, 71, ["castilla"]),
  R("castilla", "Castilla", "llanura", 16, 74, ["portugal", "granada"]),
  R("portugal", "Portugal", "costa", 6, 80, ["granada"]),
  R("granada", "Granada", "montana", 18, 92, [])
];

const INFO = {};
const VEC = {};
REGIONES.forEach((r) => { INFO[r.id] = r; VEC[r.id] = new Set(); });
REGIONES.forEach((r) => r.v.forEach((o) => { VEC[r.id].add(o); VEC[o].add(r.id); }));

export const regionInfo = (id) => INFO[id];
export const vecinosDe = (id) => [...VEC[id]];

export function crearProvinciasIniciales() {
  const o = {};
  REGIONES.forEach((r) => {
    o[r.id] = {
      id: r.id,
      dueno: "",
      rebelde: false,
      descontento: 10,
      agitacion: 0,
      tropas: { infanteria: 6, caballeria: 0, arqueros: 2 }
    };
  });
  return o;
}

export function asignarProvincias(provincias, uid, nivel) {
  const cantidad = (NIVELES[nivel] && NIVELES[nivel].provincias) || 1;
  const libres = () => REGIONES.map((r) => r.id).filter((id) => !provincias[id].dueno && !provincias[id].rebelde);
  const disponibles = libres();
  if (!disponibles.length) return [];

  const elegidas = [];
  const cola = [disponibles[Math.floor(Math.random() * disponibles.length)]];

  while (cola.length && elegidas.length < cantidad) {
    const id = cola.shift();
    if (elegidas.includes(id) || provincias[id].dueno) continue;
    elegidas.push(id);
    provincias[id].dueno = uid;
    vecinosDe(id).forEach((v) => {
      if (!provincias[v].dueno && !provincias[v].rebelde && !elegidas.includes(v)) cola.push(v);
    });
  }

  while (elegidas.length < cantidad) {
    const resto = libres();
    if (!resto.length) break;
    const id = resto[Math.floor(Math.random() * resto.length)];
    elegidas.push(id);
    provincias[id].dueno = uid;
  }

  elegidas.forEach((id) => {
    provincias[id].tropas = { infanteria: 10, caballeria: 2, arqueros: 5 };
    provincias[id].descontento = 10;
  });
  return elegidas;
}

function colorSeguro(c) {
  return /^#[0-9a-fA-F]{6}$/.test(c) ? c : "#777777";
}

export function dibujarMapa(contenedor, partida, uid, seleccion, alElegir) {
  const prov = partida.provincias || {};
  const jug = partida.jugadores || {};
  let lineas = "";
  let nodos = "";
  const vistos = new Set();

  REGIONES.forEach((r) => {
    vecinosDe(r.id).forEach((o) => {
      const k = [r.id, o].sort().join("-");
      if (vistos.has(k)) return;
      vistos.add(k);
      const b = INFO[o];
      lineas += `<line x1="${r.x}" y1="${r.y}" x2="${b.x}" y2="${b.y}" class="enlace"/>`;
    });
  });

  REGIONES.forEach((r) => {
    const p = prov[r.id] || {};
    const dueno = p.dueno && jug[p.dueno];
    const color = dueno ? colorSeguro(dueno.color) : p.rebelde ? "#5a0d0d" : "#2a2a2e";
    const clases = ["nodo"];
    if (p.dueno === uid) clases.push("propia");
    if (seleccion === r.id) clases.push("sel");
    if (p.rebelde && !p.dueno) clases.push("rebelde");
    nodos += `<g class="${clases.join(" ")}" data-id="${r.id}">
      <circle cx="${r.x}" cy="${r.y}" r="5.4" fill="${color}"/>
      <text x="${r.x}" y="${r.y + 1.1}" class="t-tropas">${totalTropas(p)}</text>
      <text x="${r.x}" y="${r.y + 9}" class="t-nombre">${r.nombre}</text>
    </g>`;
  });

  contenedor.innerHTML = `<svg viewBox="0 0 80 100" class="svg-mapa">${lineas}${nodos}</svg>`;
  contenedor.querySelectorAll(".nodo").forEach((g) =>
    g.addEventListener("click", () => alElegir(g.dataset.id))
  );
      }
