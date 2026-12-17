import { NIVELES } from "./datos.js";
import {
  crearPartida, unirsePartida, escucharPartida, guardarOrdenes
} from "./firebase.js";
import { iniciarUI, actualizarUI, detenerUI } from "./ui.js";
import { intentarResolver } from "./turnos.js";

const COLORES = [
  "#b3261e", "#1e5fb3", "#2e7d32", "#7b1fa2", "#e08a00",
  "#00838f", "#5d4037", "#c2185b", "#455a64", "#9e9d24"
];
const app = document.getElementById("app");
let desuscribir = null;
let intervaloTurno = null;
let resolviendo = false;

function mostrarLobby() {
  detenerUI();
  if (desuscribir) desuscribir();
  clearInterval(intervaloTurno);
  document.body.classList.remove("en-juego");
  app.innerHTML = `
    <section class="pantalla activa" id="pantalla-menu">
      <h1>Wars of Kingdoms</h1>
      <p class="sub">Forja tu reino. Conquista el mapa.</p>
      <label for="nombre-reino">Nombre de tu reino
        <input id="nombre-reino" maxlength="24" autocomplete="off" placeholder="Mi reino">
      </label>
      <label for="nivel">Gobierno</label>
      <select id="nivel">
        ${Object.entries(NIVELES).map(([id, n]) =>
          `<option value="${id}">${n.nombre} · ${n.provincias} provincia${n.provincias > 1 ? "s" : ""}</option>`
        ).join("")}
      </select>
      <label>Color del reino</label>
      <div id="colores" class="colores"></div>
      <button id="btn-crear" class="btn">Crear partida</button>
      <label for="codigo">Código para unirse</label>
      <input id="codigo" maxlength="6" autocomplete="off" autocapitalize="characters" placeholder="ABCDEF">
      <button id="btn-unirse" class="btn sec">Unirse a una partida</button>
      <p id="lobby-aviso" class="aviso" role="status"></p>
    </section>`;

  let color = COLORES[0];
  const colores = document.getElementById("colores");
  COLORES.forEach((c, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "color" + (i === 0 ? " sel" : "");
    b.style.background = c;
    b.setAttribute("aria-label", `Color ${c}`);
    b.setAttribute("aria-pressed", String(i === 0));
    b.addEventListener("click", () => {
      color = c;
      colores.querySelectorAll(".color").forEach((otro) => {
        const seleccionado = otro === b;
        otro.classList.toggle("sel", seleccionado);
        otro.setAttribute("aria-pressed", String(seleccionado));
      });
    });
    colores.appendChild(b);
  });

  document.getElementById("btn-crear").addEventListener("click", () => entrar("crear", color));
  document.getElementById("btn-unirse").addEventListener("click", () => entrar("unirse", color));
}

async function entrar(modo, color) {
  const nombre = document.getElementById("nombre-reino").value.trim();
  const nivel = document.getElementById("nivel").value;
  const codigo = document.getElementById("codigo").value.trim().toUpperCase();
  const aviso = document.getElementById("lobby-aviso");
  const botones = [...document.querySelectorAll("#btn-crear, #btn-unirse")];

  if (!nombre) {
    aviso.textContent = "Escribe el nombre de tu reino.";
    return;
  }
  if (modo === "unirse" && !/^[A-HJ-NP-Z]{6}$/.test(codigo)) {
    aviso.textContent = "El código debe tener 6 letras válidas.";
    return;
  }

  const reino = { nombre, nivel, color };
  botones.forEach((b) => { b.disabled = true; });
  aviso.textContent = "Conectando con la partida…";
  try {
    const partida = modo === "crear"
      ? await crearPartida(reino)
      : await unirsePartida(codigo, reino);
    abrirPartida(partida.codigo, partida.uid);
  } catch (e) {
    aviso.textContent = e.message || "No se pudo conectar con Firebase.";
    botones.forEach((b) => { b.disabled = false; });
  }
}

function abrirPartida(codigo, uid) {
  document.body.classList.add("en-juego");
  app.innerHTML = `
    <section class="pantalla activa pantalla-juego" id="pantalla-juego">
      <header class="barra">
        <strong id="hud-reino"></strong>
        <span id="hud-turno">Turno 1</span>
      </header>
      <p id="aviso" class="aviso" role="status"></p>
      <div class="recursos">
        <span><i>Oro</i><b id="r-oro">0</b></span>
        <span><i>Comida</i><b id="r-comida">0</b></span>
        <span><i>Madera</i><b id="r-madera">0</b></span>
        <span><i>Hierro</i><b id="r-hierro">0</b></span>
      </div>
      <div id="mapa" class="mapa"></div>
    </section>`;
  document.getElementById("aviso").textContent = `Partida ${codigo}`;

  iniciarUI(codigo, uid, {
    guardarOrdenes: (ordenes) => guardarOrdenes(codigo, uid, ordenes)
  });

  const actualizarPartida = (p) => {
    if (!p) {
      document.getElementById("aviso").textContent = "La partida ya no está disponible.";
      return;
    }
    const jugador = (p.jugadores || {})[uid];
    if (!jugador) {
      document.getElementById("aviso").textContent = "Tu reino ya no pertenece a esta partida.";
      return;
    }
    document.getElementById("hud-reino").textContent = jugador.nombre;
    document.getElementById("hud-reino").style.color = jugador.color;
    document.getElementById("hud-turno").textContent = `Turno ${p.turno || 1}`;
    for (const [recurso, cantidad] of Object.entries(jugador.recursos || {})) {
      const el = document.getElementById(`r-${recurso}`);
      if (el) el.textContent = cantidad;
    }
    document.getElementById("aviso").textContent =
      `Partida ${codigo} · ${Object.keys(p.jugadores || {}).length}/${p.maxJugadores || 10} jugadores`;
    actualizarUI(p);
    if (!p.terminada) resolverTurno(codigo, uid);
  };

  const resolverTurno = async (codigoPartida, jugadorUid) => {
    if (resolviendo) return;
    resolviendo = true;
    try {
      await intentarResolver(codigoPartida, jugadorUid);
    } catch (e) {
      const estado = document.getElementById("aviso");
      if (estado) estado.textContent = e.message || "No se pudo resolver el turno.";
    } finally {
      resolviendo = false;
    }
  };

  desuscribir = escucharPartida(codigo, actualizarPartida);
  clearInterval(intervaloTurno);
  intervaloTurno = setInterval(() => resolverTurno(codigo, uid), 30000);
}

mostrarLobby();
