const COLORES = ["#b3261e", "#1e5fb3", "#2e7d32", "#7b1fa2", "#e08a00", "#00838f", "#5d4037", "#c2185b", "#455a64", "#9e9d24"];

const estado = {
  nombre: "",
  nivel: null,
  color: COLORES[0],
  recursos: { oro: 100, comida: 100, madera: 50, hierro: 20 },
  turno: 1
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

document.querySelectorAll("[data-ir]").forEach(b =>
  b.addEventListener("click", () => mostrar(b.dataset.ir))
);

document.querySelectorAll(".tarjeta").forEach(t =>
  t.addEventListener("click", () => {
    document.querySelectorAll(".tarjeta").forEach(x => x.classList.remove("sel"));
    t.classList.add("sel");
    estado.nivel = t.dataset.nivel;
  })
);

document.getElementById("btn-confirmar").addEventListener("click", () => {
  const nombre = document.getElementById("nombre-reino").value.trim();
  if (!nombre) return alert("Escribe el nombre de tu reino.");
  if (!estado.nivel) return alert("Elige tu nivel de gobierno.");
  estado.nombre = nombre;
  pintarHud();
  document.getElementById("aviso").textContent = "Tu reino está listo. Próximo paso: Firebase y mapa.";
  mostrar("juego");
});

pintarColores();
