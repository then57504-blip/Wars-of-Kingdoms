import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import {
  getAuth, signInAnonymously, onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import {
  getDatabase, ref, get, set, update, onValue, push, runTransaction
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js";
import { NIVELES } from "./datos.js";
import { asignarProvincias, crearProvinciasIniciales } from "./mapa.js";

const firebaseConfig = {
  apiKey: "AIzaSyAC-EnWgw26eK6m42Y5q5roUmPPNkob9XE",
  authDomain: "wars-of-kingdoms.firebaseapp.com",
  databaseURL: "https://wars-of-kingdoms-default-rtdb.firebaseio.com",
  projectId: "wars-of-kingdoms",
  storageBucket: "wars-of-kingdoms.firebasestorage.app",
  messagingSenderId: "703186625220",
  appId: "1:703186625220:web:a3ffaefc3f040c239b9f91"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

const LETRAS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
export const MAX_JUGADORES = 10;

export function iniciarSesion() {
  if (auth.currentUser) return Promise.resolve(auth.currentUser.uid);
  return new Promise((resolver, rechazar) => {
    let desuscribir;
    desuscribir = onAuthStateChanged(auth, async (usuario) => {
      if (desuscribir) desuscribir();
      if (usuario) {
        resolver(usuario.uid);
        return;
      }
      try {
        const cred = await signInAnonymously(auth);
        resolver(cred.user.uid);
      } catch (e) {
        rechazar(e);
      }
    }, rechazar);
  });
}

function generarCodigo() {
  let c = "";
  for (let i = 0; i < 6; i++) c += LETRAS[Math.floor(Math.random() * LETRAS.length)];
  return c;
}

function datosJugador(uid, reino) {
  const nivel = NIVELES[reino.nivel];
  if (!nivel) throw new Error("Nivel de gobierno inválido.");
  return {
    uid,
    nombre: reino.nombre,
    nivel: reino.nivel,
    color: reino.color,
    recursos: { ...nivel.recursos },
    unido: Date.now()
  };
}

export async function crearPartida(reino) {
  const uid = await iniciarSesion();
  const jugador = datosJugador(uid, reino);

  for (let intento = 0; intento < 10; intento++) {
    const codigo = generarCodigo();
    const provincias = crearProvinciasIniciales();
    asignarProvincias(provincias, uid, reino.nivel);
    const result = await runTransaction(ref(db, `partidas/${codigo}`), (actual) => {
      if (actual !== null) return;
      const ahora = Date.now();
      return {
        codigo,
        anfitrion: uid,
        creada: ahora,
        turno: 1,
        ultimoTurno: ahora,
        maxJugadores: MAX_JUGADORES,
        provincias,
        jugadores: { [uid]: jugador },
        tratados: {},
        mensajes: {},
        ordenes: {}
      };
    });
    if (result.committed) return { codigo, uid };
  }
  throw new Error("No se pudo generar un código de partida único. Inténtalo de nuevo.");
}

export async function unirsePartida(codigo, reino) {
  const uid = await iniciarSesion();
  codigo = codigo.trim().toUpperCase();
  if (!/^[A-HJ-NP-Z]{6}$/.test(codigo)) {
    throw new Error("El código debe tener 6 letras válidas.");
  }
  const jugador = datosJugador(uid, reino);
  const result = await runTransaction(ref(db, `partidas/${codigo}`), (partida) => {
    if (!partida || partida.terminada) return;
    partida.jugadores = partida.jugadores || {};
    if (partida.jugadores[uid]) return partida;
    if (Object.keys(partida.jugadores).length >= (partida.maxJugadores || MAX_JUGADORES)) return;

    if (!partida.provincias || !Object.keys(partida.provincias).length) {
      partida.provincias = crearProvinciasIniciales();
    }
    if (!asignarProvincias(partida.provincias, uid, reino.nivel).length) return;
    partida.jugadores[uid] = jugador;
    return partida;
  });
  if (!result.committed) {
    const partida = result.snapshot.val();
    if (!partida) throw new Error("No existe una partida con ese código.");
    if (partida.terminada) throw new Error("Esta partida ya terminó.");
    if (Object.keys(partida.jugadores || {}).length >= (partida.maxJugadores || MAX_JUGADORES)) {
      throw new Error("La partida está llena (máximo 10 jugadores).");
    }
    throw new Error("No quedan provincias libres para un nuevo reino.");
  }
  return { codigo, uid };
}

export function escucharPartida(codigo, callback) {
  return onValue(ref(db, `partidas/${codigo}`), (snap) => callback(snap.val()));
}

export function guardarRecursos(codigo, uid, recursos) {
  return update(ref(db, `partidas/${codigo}/jugadores/${uid}`), { recursos });
}

export function guardarOrdenes(codigo, uid, ordenes) {
  return set(ref(db, `partidas/${codigo}/ordenes/${uid}`), ordenes);
}

export async function leerPartida(codigo) {
  const snap = await get(ref(db, `partidas/${codigo}`));
  return snap.exists() ? snap.val() : null;
}

export async function bloquearPartida(codigo, uid) {
  const result = await runTransaction(ref(db, `partidas/${codigo}/bloqueo`), (actual) => {
    if (actual && Date.now() - actual.t < 120000) return;
    return { uid, t: Date.now() };
  });
  return result.committed;
}

export function actualizar(codigo, cambios) {
  return update(ref(db, `partidas/${codigo}`), cambios);
}

export async function agregar(codigo, ruta, dato) {
  const nuevo = push(ref(db, `partidas/${codigo}/${ruta}`));
  await set(nuevo, dato);
  return nuevo.key;
}
