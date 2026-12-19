import {
  iniciarSesion, crearPartida, unirsePartida, escucharPartida,
  actualizar, leerPartida, PALETA
} from "./firebase.js";
import { MAX_JUGADORES, DURACION_TURNO, NIVELES, RECURSOS, esc } from "./datos.js";
import { iniciarUI, actualizarUI, detenerUI } from "./ui.js";
import { intentarResolver } from "./turnos.js";
import { calcularProduccion } from "./recursos.js";
import { iniciarAmbiente, detenerAmbiente } from "./sonidos.js";
import { cargarMapa } from "./mapa.js";

const $ = (id) => document.getElementById(id);
const NOMBRES = { oro: "Oro", comida: "Comida", madera: "Madera", hierro: "Hierro" };
const estado = { uid: null, codigo: null, partida: null };
let modo = "crear";
let color = PALETA[0];
let detener = null;
let reloj = null;
let resolviendo = false;
let mapaListo = false;

const opcionesNivel = Object.entries(NIVELES)
  .map(([k, n]) => `<option value="${k}">${n.nombre} - ${n.provincias} prov.</option>`)
  .join("");

$("app").innerHTML = `
<div class="marco">
  <header class="cabecera">
    <h1>Wars of Kingdoms</h1>
    <p>Forja tu reino. Quiebra a tus rivales.</p>
  </header>

  <section id="pantalla-menu" class="pantalla activa">
    <p id="carga-mapa" class="aviso">Cargando mapa...</p>
    <button class="btn" data-modo="crear">Crear partida</button>
    <button class="btn sec" data-modo="unir">Unirse con codigo</button>
    <button class="btn sec" id="btn-continuar" style="display:none"></button>
  </section>

  <section id="pantalla-form" class="pantalla">
    <h2 id="form-titulo"></h2>
    <p id="form-error" class="error"></p>
    <label id="campo-codigo">Codigo de la partida
      <input id="in-codigo" maxlength="5" autocapitalize="characters" autocomplete="off">
    </label>
    <label>Nombre del reino
      <input id="in-nombre" maxlength="24" autocomplete="off">
    </label>
    <label>Gobiernas como
      <select id="in-nivel">${opcionesNivel}</select>
    </label>
    <div id="paleta" class="paleta"></div>
    <button id="btn-confirmar" class="btn">Confirmar</button>
    <button class="btn sec" data-ir="menu">Volver</button>
  </section>

  <section id="pantalla-juego" class="pantalla">
    <div class="hud">
      <div id="hud-reino" class="hud-reino"></div>
      <div id="hud-recursos" class="hud-recursos"></div>
    </div>
    <div id="mapa" class="mapa"></div>
    <p id="aviso" class="aviso"></p>
    <button id="btn-salir" class="btn sec">Salir al menu</button>
  </section>
</div>`;

function mostrar(id) {
  document.querySelectorAll(".pantalla").forEach((s) => s.classList.toggle("activa", s.id === id));
}

function pintarPaleta() {
  $("paleta").innerHTML = PALETA.map(
    (c) => `<button type="button" data-color="${c}" class="${c === color ? "on" : ""}" style="background:${c}" aria-label="Color"></button>`
  ).join("");
}
$("paleta").addEventListener("click", (e) => {
  const b = e.target.closest("[data-color]");
  if (!b) return;
  color = b.dataset.color;
  pintarPaleta();
});
pintarPaleta();

document.querySelectorAll("[data-modo]").forEach((b) =>
  b.addEventListener("click", () => {
    if (!mapaListo) {
      $("carga-mapa").textContent = "El mapa aun se esta cargando. Espera un momento.";
      return;
    }
    modo = b.dataset.modo;
    $("form-titulo").textContent = modo === "crear" ? "Crear partida" : "Unirse a una partida";
    $("campo-codigo").style.display = modo === "crear" ? "none" : "block";
    $("form-error").textContent = "";
    mostrar("pantalla-form");
  })
);

document.querySelectorAll("[data-ir]").forEach((b) =>
  b.addEventListener("click", () => mostrar("pantalla-" + b.dataset.ir))
);

$("btn-confirmar").addEventListener("click", async () => {
  const err = $("form-error");
  err.textContent = "";
  if (!mapaListo) { err.textContent = "El mapa aun se esta cargando."; return; }
  const nombre = $("in-nombre").value.trim();
  if (nombre.length < 2) { err.textContent = "Escribe un nombre de reino (minimo 2 letras)."; return; }

  const reino = { nombre, nivel: $("in-nivel").value, color };
  const btn = $("btn-confirmar");
  btn.disabled = true;
  try {
    const uid = await sesion;
    let codigo;
    if (modo === "crear") {
      codigo = await crearPartida(uid, reino);
    } else {
      codigo = $("in-codigo").value.trim().toUpperCase();
      if (codigo.length < 4) throw new Error("Escribe el codigo de la partida.");
      await unirsePartida(codigo, uid, reino);
    }
    entrar(codigo);
  } catch (e) {
    err.textContent = e.message || "No se pudo completar la accion.";
  } finally {
    btn.disabled = false;
  }
});

$("btn-continuar").addEventListener("click", () => {
  const c = localStorage.getItem("wok-codigo");
  if (c) entrar(c);
});

$("btn-salir").addEventListener("click", salir);

function salir() {
  if (detener) { detener(); detener = null; }
  clearInterval(reloj);
  detenerUI();
  detenerAmbiente();
  mostrar("pantalla-menu");
}

function guardarOrdenes(lista) {
  return actualizar(estado.codigo, {
    [`ordenes/${estado.uid}`]: lista.length ? lista : null
  });
}

function entrar(codigo) {
  if (!mapaListo) return;
  estado.codigo = codigo;
  estado.partida = null;
  localStorage.setItem("wok-codigo", codigo);
  mostrar("pantalla-juego");
  iniciarAmbiente();
  iniciarUI(codigo, estado.uid, { guardarOrdenes });

  if (detener) detener();
  detener = escucharPartida(codigo, (p) => {
    if (!p) { $("aviso").textContent = "Esta partida ya no existe."; return; }
    estado.partida = p;
    const yo = p.jugadores && p.jugadores[estado.uid];
    if (!yo) { $("aviso").textContent = "No formas parte de esta partida."; return; }
    pintarHud(p, yo);
    const n = Object.keys(p.jugadores).length;
    const prod = calcularProduccion(p, estado.uid);
    const txt = RECURSOS.map((k) => `${prod[k] >= 0 ? "+" : ""}${prod[k]} ${k}`).join(", ");
    $("aviso").textContent = `Codigo ${codigo} - ${n}/${MAX_JUGADORES} reinos - Por turno: ${txt}`;
    actualizarUI(p);
    revisarTurno();
  });

  clearInterval(reloj);
  reloj = setInterval(revisarTurno, 15000);
}

function pintarHud(p, yo) {
  $("hud-reino").innerHTML =
    `<strong style="color:${esc(yo.color)}">${esc(yo.nombre)}</strong><span>Turno ${p.turno}</span>`;
  const r = yo.recursos || {};
  $("hud-recursos").innerHTML = RECURSOS
    .map((k) => `<span>${NOMBRES[k]} <b>${Math.round(r[k] || 0)}</b></span>`)
    .join("");
}

async function revisarTurno() {
  const p = estado.partida;
  if (resolviendo || !p || p.terminada) return;
  if (Date.now() - p.ultimoTurno < DURACION_TURNO) return;
  resolviendo = true;
  try {
    await intentarResolver(estado.codigo, estado.uid);
  } catch (e) {
    console.error(e);
    $("aviso").textContent = "Error al resolver el turno: " + (e.message || e);
  } finally {
    resolviendo = false;
  }
}

const sesion = iniciarSesion().then((u) => { estado.uid = u; return u; });
sesion.catch((e) => {
  $("app").insertAdjacentHTML("beforeend", `<p class="error">No se pudo iniciar sesion: ${esc(e.message)}</p>`);
});

cargarMapa()
  .then(() => {
    mapaListo = true;
    const c = $("carga-mapa");
    if (c) c.textContent = "";
  })
  .catch((e) => {
    const c = $("carga-mapa");
    if (c) c.textContent = "No se pudo cargar el mapa: " + (e.message || e);
  });

sesion.then(async (uid) => {
  const c = localStorage.getItem("wok-codigo");
  if (!c) return;
  const p = await leerPartida(c);
  if (p && p.jugadores && p.jugadores[uid] && !p.terminada) {
    const b = $("btn-continuar");
    b.textContent = "Continuar partida " + c;
    b.style.display = "block";
  }
}).catch(() => {});
