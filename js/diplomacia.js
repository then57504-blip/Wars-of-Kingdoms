import { actualizar, agregar } from "./firebase.js";

export const TIPOS_TRATADO = {
  alianza: "Alianza",
  comercio: "Tratado comercial",
  paz: "Pacto de no agresión"
};

export function tratadoActivoEntre(p, a, b, tipos = Object.keys(TIPOS_TRATADO)) {
  return Object.values(p.tratados || {}).find(
    (t) =>
      t.estado === "activo" &&
      tipos.includes(t.tipo) &&
      ((t.de === a && t.a === b) || (t.de === b && t.a === a))
  );
}

export function romperPorTraicion(p, tratado, uid) {
  p.tratados[tratado.id].estado = "roto";
  const j = p.jugadores[uid];
  j.reputacion = Math.max(0, (j.reputacion || 0) - 30);
}

export function bonosComercio(p) {
  const out = {};
  Object.values(p.tratados || {}).forEach((t) => {
    if (t.estado !== "activo" || t.tipo !== "comercio") return;
    const x = p.jugadores[t.de];
    const y = p.jugadores[t.a];
    if (!x || !y || x.eliminado || y.eliminado) return;
    out[t.de] = (out[t.de] || 0) + 8;
    out[t.a] = (out[t.a] || 0) + 8;
  });
  return out;
}

export async function proponerTratado(codigo, p, de, a, tipo) {
  if (!TIPOS_TRATADO[tipo]) throw new Error("Tratado inválido.");
  if ((p.jugadores[de].reputacion || 0) < 30) {
    throw new Error("Tu reputación es demasiado baja para proponer tratados.");
  }
  if (tratadoActivoEntre(p, de, a, [tipo])) throw new Error("Ya existe ese tratado.");
  const pendiente = Object.values(p.tratados || {}).find(
    (t) => t.estado === "propuesto" && t.tipo === tipo && t.de === de && t.a === a
  );
  if (pendiente) throw new Error("Ya hiciste esa propuesta.");

  const id = de.slice(0, 5) + a.slice(0, 5) + Date.now().toString(36);
  await actualizar(codigo, {
    [`tratados/${id}`]: { id, tipo, de, a, estado: "propuesto", turno: p.turno || 1 }
  });
}

export async function responderTratado(codigo, id, aceptar) {
  await actualizar(codigo, { [`tratados/${id}/estado`]: aceptar ? "activo" : "rechazado" });
}

export async function romperTratado(codigo, p, id, uid) {
  const rep = (p.jugadores[uid].reputacion || 0) - 15;
  await actualizar(codigo, {
    [`tratados/${id}/estado`]: "roto",
    [`jugadores/${uid}/reputacion`]: Math.max(0, rep)
  });
}

export async function enviarMensaje(codigo, de, a, texto) {
  const limpio = String(texto || "").trim().slice(0, 200);
  if (!limpio) return;
  await agregar(codigo, "mensajes", { de, a, texto: limpio, t: Date.now() });
    }
