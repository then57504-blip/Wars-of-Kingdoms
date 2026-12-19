import { cargarGeografia, VECINOS } from "./geografia.js";
import { NIVELES, totalTropas, esc } from "./datos.js";

export const REGIONES = [];
const INFO = {};
const VEC = {};
let promesa = null;
const vista = { escala: 1, tx: 0, ty: 0 };

export function cargarMapa() {
  if (!promesa) {
    promesa = cargarGeografia().then((lista) => {
      REGIONES.length = 0;
      Object.keys(INFO).forEach((k) => delete INFO[k]);
      Object.keys(VEC).forEach((k) => delete VEC[k]);

      lista.forEach((r) => {
        REGIONES.push(r);
        INFO[r.id] = r;
        VEC[r.id] = new Set();
      });

      Object.entries(VECINOS).forEach(([a, listaVecinos]) => {
        if (!VEC[a]) return;
        listaVecinos.forEach((b) => {
          if (!VEC[b]) return;
          VEC[a].add(b);
          VEC[b].add(a);
        });
      });

      return lista;
    });
  }
  return promesa;
}

export const regionInfo = (id) => INFO[id] || { id, nombre: id, terreno: "llanura" };
export const vecinosDe = (id) => (VEC[id] ? [...VEC[id]] : []);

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
  const prov = (partida && partida.provincias) || {};
  const jug = (partida && partida.jugadores) || {};
  let formas = "";
  let etiquetas = "";

  REGIONES.forEach((r) => {
    const p = prov[r.id] || {};
    const dueno = p.dueno && jug[p.dueno];
    const color = dueno ? colorSeguro(dueno.color) : p.rebelde ? "#5a0d0d" : "#24242a";
    const clases = ["provincia"];
    if (p.dueno === uid) clases.push("propia");
    if (seleccion === r.id) clases.push("sel");
    if (p.rebelde && !p.dueno) clases.push("rebelde");
    formas += `<path class="${clases.join(" ")}" data-id="${r.id}" d="${r.d}" fill="${color}"></path>`;
    etiquetas += `<text x="${r.lx.toFixed(2)}" y="${r.ly.toFixed(2)}" class="t-nombre">${esc(r.nombre)}</text>`;
  });

  contenedor.innerHTML = `<div class="mapa-marco">
    <svg viewBox="0 0 100 100" class="svg-mapa" aria-label="Mapa de Europa">
      <rect x="0" y="0" width="100" height="100" class="mar"></rect>
      <g class="zoom">${formas}${etiquetas}</g>
    </svg>
    <div class="zoom-btns">
      <button type="button" data-z="+" aria-label="Acercar">+</button>
      <button type="button" data-z="-" aria-label="Alejar">-</button>
    </div>
  </div>`;

  const svg = contenedor.querySelector("svg");
  const g = contenedor.querySelector(".zoom");
  const aplicar = () => g.setAttribute("transform", `translate(${vista.tx} ${vista.ty}) scale(${vista.escala})`);
  aplicar();

  const punteros = new Map();
  let inicio = null;
  let movido = false;
  let pinch0 = 0;
  let escala0 = 1;

  svg.addEventListener("pointerdown", (e) => {
    try { svg.setPointerCapture(e.pointerId); } catch (err) { /* sin accion */ }
    punteros.set(e.pointerId, { x: e.clientX, y: e.clientY });
    movido = false;
    if (punteros.size === 1) inicio = { x: e.clientX, y: e.clientY, tx: vista.tx, ty: vista.ty };
    if (punteros.size === 2) {
      const [a, b] = [...punteros.values()];
      pinch0 = Math.hypot(a.x - b.x, a.y - b.y);
      escala0 = vista.escala;
    }
  });

  svg.addEventListener("pointermove", (e) => {
    if (!punteros.has(e.pointerId)) return;
    punteros.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const rect = svg.getBoundingClientRect();

    if (punteros.size === 2) {
      const [a, b] = [...punteros.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch0 > 0) {
        vista.escala = Math.min(6, Math.max(1, escala0 * d / pinch0));
        aplicar();
        movido = true;
      }
      return;
    }

    if (inicio) {
      const dx = (e.clientX - inicio.x) / rect.width * 100;
      const dy = (e.clientY - inicio.y) / rect.height * 100;
      if (Math.abs(e.clientX - inicio.x) + Math.abs(e.clientY - inicio.y) > 6) movido = true;
      vista.tx = inicio.tx + dx;
      vista.ty = inicio.ty + dy;
      aplicar();
    }
  });

  const soltar = (e) => {
    punteros.delete(e.pointerId);
    if (!punteros.size) inicio = null;
  };

  svg.addEventListener("pointerup", (e) => {
    const fueMovido = movido;
    soltar(e);
    if (fueMovido) return;
    const t = e.target.closest("[data-id]");
    if (t) alElegir(t.dataset.id);
  });

  svg.addEventListener("pointercancel", soltar);

  svg.addEventListener("wheel", (e) => {
    e.preventDefault();
    vista.escala = Math.min(6, Math.max(1, vista.escala * (e.deltaY < 0 ? 1.15 : 0.87)));
    aplicar();
  }, { passive: false });

  contenedor.querySelectorAll("[data-z]").forEach((b) => {
    b.addEventListener("click", (ev) => {
      ev.stopPropagation();
      vista.escala = Math.min(6, Math.max(1, vista.escala * (b.dataset.z === "+" ? 1.25 : 0.8)));
      aplicar();
    });
  });
}
