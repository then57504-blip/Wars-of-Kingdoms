const URL_MAPA = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson";

const DATOS = {
  GBR: ["gbr", "Inglaterra", "llanura"],
  IRL: ["irl", "Irlanda", "llanura"],
  NOR: ["nor", "Noruega", "montana"],
  SWE: ["swe", "Suecia", "bosque"],
  FIN: ["fin", "Finlandia", "bosque"],
  DNK: ["dnk", "Dinamarca", "llanura"],
  EST: ["est", "Estonia", "bosque"],
  LVA: ["lva", "Letonia", "bosque"],
  LTU: ["ltu", "Lituania", "llanura"],
  POL: ["pol", "Polonia", "llanura"],
  DEU: ["deu", "Alemania", "bosque"],
  NLD: ["nld", "Paises Bajos", "costa"],
  BEL: ["bel", "Belgica", "llanura"],
  LUX: ["lux", "Luxemburgo", "bosque"],
  FRA: ["fra", "Francia", "llanura"],
  ESP: ["esp", "Espana", "llanura"],
  PRT: ["prt", "Portugal", "costa"],
  ITA: ["ita", "Italia", "montana"],
  CHE: ["che", "Suiza", "montana"],
  AUT: ["aut", "Austria", "montana"],
  CZE: ["cze", "Chequia", "bosque"],
  SVK: ["svk", "Eslovaquia", "montana"],
  HUN: ["hun", "Hungria", "llanura"],
  SVN: ["svn", "Eslovenia", "bosque"],
  HRV: ["hrv", "Croacia", "costa"],
  BIH: ["bih", "Bosnia", "montana"],
  SRB: ["srb", "Serbia", "llanura"],
  MNE: ["mne", "Montenegro", "montana"],
  ALB: ["alb", "Albania", "montana"],
  MKD: ["mkd", "Macedonia", "montana"],
  GRC: ["grc", "Grecia", "costa"],
  BGR: ["bgr", "Bulgaria", "llanura"],
  ROU: ["rou", "Rumania", "llanura"],
  UKR: ["ukr", "Ucrania", "llanura"],
  BLR: ["blr", "Bielorrusia", "bosque"],
  TUR: ["tur", "Turquia", "montana"]
};

export const VECINOS = {
  gbr: ["irl", "fra", "bel", "nld"],
  irl: ["gbr"],
  nor: ["swe", "fin", "dnk"],
  swe: ["nor", "fin", "dnk"],
  fin: ["swe", "nor", "est"],
  dnk: ["deu", "nor", "swe"],
  est: ["lva", "fin"],
  lva: ["est", "ltu", "blr"],
  ltu: ["lva", "pol", "blr"],
  pol: ["deu", "cze", "svk", "ukr", "blr", "ltu"],
  deu: ["dnk", "nld", "bel", "lux", "fra", "che", "aut", "cze", "pol"],
  nld: ["deu", "bel", "gbr"],
  bel: ["fra", "deu", "nld", "lux"],
  lux: ["fra", "deu", "bel"],
  fra: ["gbr", "bel", "lux", "deu", "che", "ita", "esp"],
  esp: ["prt", "fra"],
  prt: ["esp"],
  ita: ["fra", "che", "aut", "svn"],
  che: ["fra", "deu", "aut", "ita"],
  aut: ["deu", "che", "ita", "svn", "cze", "svk", "hun"],
  cze: ["deu", "pol", "svk", "aut"],
  svk: ["cze", "pol", "ukr", "hun", "aut"],
  hun: ["aut", "svk", "ukr", "rou", "srb", "hrv", "svn"],
  svn: ["ita", "aut", "hrv", "hun"],
  hrv: ["svn", "hun", "srb", "bih", "mne"],
  bih: ["hrv", "srb", "mne"],
  srb: ["hun", "rou", "bgr", "mkd", "mne", "bih", "hrv"],
  mne: ["hrv", "bih", "srb", "alb"],
  alb: ["mne", "mkd", "grc"],
  mkd: ["srb", "bgr", "grc", "alb"],
  grc: ["alb", "mkd", "bgr", "tur"],
  bgr: ["srb", "mkd", "grc", "tur", "rou"],
  rou: ["hun", "ukr", "bgr", "srb"],
  ukr: ["pol", "svk", "hun", "rou", "blr"],
  blr: ["pol", "ltu", "lva", "ukr"],
  tur: ["grc", "bgr"]
};

function mercator(lon, lat) {
  const x = lon * Math.PI / 180;
  const y = Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI / 180) / 2));
  return [x, y];
}

export async function cargarGeografia() {
  const res = await fetch(URL_MAPA, { cache: "force-cache" });
  if (!res.ok) throw new Error("No se pudo descargar el mapa (" + res.status + "). Revisa tu conexion.");
  const geo = await res.json();
  const elegidas = [];

  for (const f of geo.features || []) {
    const p = f.properties || {};
    const codigo = String(p.ADM0_A3 || p.ISO_A3 || "").toUpperCase();
    const def = DATOS[codigo];
    if (!def || !f.geometry) continue;
    elegidas.push({ def, geometry: f.geometry });
  }

  if (elegidas.length < 10) throw new Error("El mapa llego incompleto. Intenta de nuevo.");

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const proyectadas = elegidas.map(({ def, geometry }) => {
    const poligonos = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
    const polys = poligonos.map((poly) =>
      poly.map((ring) =>
        ring.map(([lon, lat]) => {
          const [x, y] = mercator(lon, lat);
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          return [x, y];
        })
      )
    );
    return { def, polys };
  });

  const ancho = Math.max(0.0001, maxX - minX);
  const alto = Math.max(0.0001, maxY - minY);
  const escala = Math.min(96 / ancho, 96 / alto);
  const offX = (100 - ancho * escala) / 2;
  const offY = (100 - alto * escala) / 2;
  const sx = (x) => (x - minX) * escala + offX;
  const sy = (y) => (maxY - y) * escala + offY;
  const fmt = (n) => n.toFixed(2);

  return proyectadas.map(({ def, polys }) => {
    let fx0 = Infinity, fy0 = Infinity, fx1 = -Infinity, fy1 = -Infinity;
    const d = polys.map((poly) =>
      poly.map((ring) => {
        let s = "";
        ring.forEach(([x, y], i) => {
          const px = sx(x), py = sy(y);
          if (px < fx0) fx0 = px;
          if (px > fx1) fx1 = px;
          if (py < fy0) fy0 = py;
          if (py > fy1) fy1 = py;
          s += (i ? "L" : "M") + fmt(px) + " " + fmt(py);
        });
        return s + "Z";
      }).join("")
    ).join("");

    return {
      id: def[0],
      nombre: def[1],
      terreno: def[2],
      d,
      lx: (fx0 + fx1) / 2,
      ly: (fy0 + fy1) / 2
    };
  }).sort((a, b) => a.nombre.localeCompare(b.nombre));
}
