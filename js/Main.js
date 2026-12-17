import { crearPartida, unirsePartida, escucharPartida } from "./firebase.js";

const COLORES = ["#b3261e", "#1e5fb3", "#2e7d32", "#7b1fa2", "#e08a00", "#00838f", "#5d4037", "#c2185b", "#455a64", "#9e9d24"];

const estado = {
  nombre: "",
  nivel: null,
  color: COLORES[0],
  recursos: { oro: 100, comida: 100, madera: 50, hierro: 20 },
  turno: 1,
  codigo: null,
  uid: null,
  modo: "crear"
};

function mostrar(id) {
  document.querySelectorAll(".pantalla").forEach(p => p.classList.remove("activa"));
  document.getElementById("pantalla-" + id).classList.add("activa");
  window.scrollTo(0, 0);
}

function pintarColores() {
  const caja = document.getElementById("colores");
  caja.innerHTML = "";
  COLORES.forEach(c => {
    const b = document.createElement("button");
    b.className = "color" + (c === estado.color ? " sel" : "");
    b.style.background = c;
    b.setAttribute("aria-label", "Color " + c);
    b.addEventListener("click", () => { estado.color = c; pintarColores(); });
    caja.appendChild(b);
  });
}

function pintarHud() {
  document.getElementById("hud-reino").textContent = estado.nombre;
  document.getElementById("hud-reino").style.color = estado.color;
  document.getElementById("hud-turno").textContent = "Turno " + estado.turno;
  for (const k in estado.recursos) {
    document.getElementById("r-" + k).textContent = estado.recursos[k];
  }
}

function aviso(texto) {
  document.getElementById("aviso").textContent = texto;
}

function entrarAlJuego() {
  pintarHud();
  mostrar("juego");
  escucharPartida(estado.codigo, (p) => {
    if (!p) return;
    estado.turno = p.turno;
    const yo = p.jugadores && p.jugadores[estado.uid];
    if (yo) estado.recursos = yo.recursos;
    const n = p.jugadores ? Object.keys(p.jugadores).length : 0;
    pintarHud();
    aviso("Partida " + estado.codigo + " · " + n + "/10 jugadores");
  });
}

document.querySelectorAll("[data-ir]").forEach(b =>
  b.addEventListener("click", () => {
    const destino = b.dataset.ir;
    if (destino === "crear") estado.modo = "crear";
    if (destino === "menu") estado.modo = "crear";
    mostrar(destino);
  })
);

document.querySelectorAll(".tarjeta").forEach(t =>
  t.addEventListener("click", () => {
    document.querySelectorAll(".tarjeta").forEach(x => x.classList.remove("sel"));
    t.classList.add("sel");
    estado.nivel = t.dataset.nivel;
  })
);

document.getElementById("btn-confirmar").addEventListener("click", async () => {
  const nombre = document.getElementById("nombre-reino").value.trim();
  if (!nombre) return alert("Escribe el nombre de tu reino.");
  if (!estado.nivel) return alert("Elige tu nivel de gobierno.");
  estado.nombre = nombre;
  const btn = document.getElementById("btn-confirmar");
  btn.disabled = true;
  try {
    if (estado.modo === "unirse") {
      const codigo = document.getElementById("codigo").value;
      const r = await unirsePartida(codigo, estado);
      estado.codigo = r.codigo;
      estado.uid = r.uid;
    } else {
      const r = await crearPartida(estado);
      estado.codigo = r.codigo;
      estado.uid = r.uid;
    }
    entrarAlJuego();
  } catch (e) {
    alert(e.message || "No se pudo conectar. Revisa tu configuración de Firebase.");
  } finally {
    btn.disabled = false;
  }
});

document.getElementById("btn-unirse").addEventListener("click", () => {
  const codigo = document.getElementById("codigo").value.trim();
  if (codigo.length !== 6) {
    document.getElementById("aviso-unirse").textContent = "El código tiene 6 letras.";
    return;
  }
  document.getElementById("aviso-unirse").textContent = "";
  estado.modo = "unirse";
  mostrar("crear");
});

pintarColores();
