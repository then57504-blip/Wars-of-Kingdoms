let audio = null;
let activo = true;
let ambiente = null;

function ac() {
  if (!audio) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    audio = new C();
  }
  if (audio.state === "suspended") audio.resume();
  return audio;
}

function tono(freq, dur, tipo = "sine", vol = 0.08, retraso = 0) {
  if (!activo) return;
  const a = ac();
  if (!a) return;
  const o = a.createOscillator();
  const g = a.createGain();
  const t = a.currentTime + retraso;
  o.type = tipo;
  o.frequency.value = freq;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(a.destination);
  o.start(t);
  o.stop(t + dur);
}

export function sonar(tipo) {
  if (tipo === "clic") tono(520, 0.08, "triangle", 0.06);
  if (tipo === "turno") {
    tono(196, 0.5, "sawtooth", 0.05);
    tono(147, 0.9, "sawtooth", 0.05, 0.2);
  }
  if (tipo === "batalla") {
    tono(90, 0.4, "square", 0.06);
    tono(70, 0.6, "square", 0.06, 0.15);
  }
  if (tipo === "victoria") {
    [392, 494, 587, 784].forEach((f, i) => tono(f, 0.4, "triangle", 0.07, i * 0.18));
  }
}

export function iniciarAmbiente() {
  if (!activo || ambiente) return;
  const a = ac();
  if (!a) return;
  const g = a.createGain();
  g.gain.value = 0.015;
  g.connect(a.destination);
  const osc = [55, 82.4].map((f) => {
    const o = a.createOscillator();
    o.type = "sawtooth";
    o.frequency.value = f;
    o.connect(g);
    o.start();
    return o;
  });
  ambiente = { g, osc };
}

export function detenerAmbiente() {
  if (!ambiente) return;
  ambiente.osc.forEach((o) => { try { o.stop(); } catch (e) { /* ya detenido */ } });
  ambiente = null;
}

export function alternarSonido() {
  activo = !activo;
  if (activo) iniciarAmbiente();
  else detenerAmbiente();
  return activo;
}

export const sonidoActivo = () => activo;
