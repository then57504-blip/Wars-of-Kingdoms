import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth, signInAnonymously, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getDatabase, ref, get, set, update, onValue } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js";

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
  return new Promise((resolver, rechazar) => {
    onAuthStateChanged(auth, async (usuario) => {
      if (usuario) return resolver(usuario.uid);
      try {
        const cred = await signInAnonymously(auth);
        resolver(cred.user.uid);
      } catch (e) {
        rechazar(e);
      }
    });
  });
}

function generarCodigo() {
  let c = "";
  for (let i = 0; i < 6; i++) c += LETRAS[Math.floor(Math.random() * LETRAS.length)];
  return c;
}

function datosJugador(uid, reino) {
  return {
    uid,
    nombre: reino.nombre,
    nivel: reino.nivel,
    color: reino.color,
    recursos: reino.recursos,
    unido: Date.now()
  };
}

export async function crearPartida(reino) {
  const uid = await iniciarSesion();
  let codigo = generarCodigo();
  for (let i = 0; i < 5; i++) {
    const existe = await get(ref(db, `partidas/${codigo}`));
    if (!existe.exists()) break;
    codigo = generarCodigo();
  }
  await set(ref(db, `partidas/${codigo}`), {
    codigo,
    anfitrion: uid,
    creada: Date.now(),
    turno: 1,
    ultimoTurno: Date.now(),
    maxJugadores: MAX_JUGADORES,
    jugadores: { [uid]: datosJugador(uid, reino) }
  });
  return { codigo, uid };
}

export async function unirsePartida(codigo, reino) {
  const uid = await iniciarSesion();
  codigo = codigo.trim().toUpperCase();
  const snap = await get(ref(db, `partidas/${codigo}`));
  if (!snap.exists()) throw new Error("No existe una partida con ese código.");
  const partida = snap.val();
  const jugadores = partida.jugadores || {};
  if (!jugadores[uid] && Object.keys(jugadores).length >= MAX_JUGADORES) {
    throw new Error("La partida está llena (máximo 10 jugadores).");
  }
  await set(ref(db, `partidas/${codigo}/jugadores/${uid}`), datosJugador(uid, reino));
  return { codigo, uid };
}

export function escucharPartida(codigo, callback) {
  return onValue(ref(db, `partidas/${codigo}`), (snap) => callback(snap.val()));
}

export function guardarRecursos(codigo, uid, recursos) {
  return update(ref(db, `partidas/${codigo}/jugadores/${uid}`), { recursos });
}
