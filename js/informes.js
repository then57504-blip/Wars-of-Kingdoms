import { esc } from "./datos.js";

export function renderInforme(inf) {
  if (!inf || !inf.lineas) {
    return `<p class="hint">Aún no hay informes. Aparecerán cuando se resuelva el primer turno.</p>`;
  }
  const lineas = Object.values(inf.lineas);
  return `<h3>Informe del turno ${esc(inf.turno)}</h3>
    <ul class="lista chico">${lineas.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>`;
}

export function fusionar(acum, nuevo) {
  const out = { ...acum };
  for (const [uid, inf] of Object.entries(nuevo || {})) {
    const previas = out[uid] ? out[uid].lineas : [];
    out[uid] = { turno: inf.turno, lineas: [...previas, ...inf.lineas].slice(-30) };
  }
  return out;
}
