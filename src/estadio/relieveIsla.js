// La isla: medidas y relieve. Va aparte (sin dibujos) para que también lo use caminar.js.
// Toda nevada: una laguna y el mar para nadar y bucear, y una colina con el árbol de Navidad.

export const ISLA = {
  radio: 26, // hasta dónde llega el prado antes de bajar a la playa
  orilla: 38, // donde el fondo ya está hondo
  limite: 56, // hasta dónde se puede nadar mar adentro
  laguna: { x: 10, z: 9, radio: 6.5 },
  colina: { x: -15, z: -5, radio: 13, alto: 3.2 },
  arbol: { x: -15, z: -5 },
  // Cabaña a la que se entra: caja de ancho x fondo, con la puerta al medio del lado +z.
  cabana: { x: 9, z: -12, ancho: 7.6, fondo: 6.4, alto: 2.7, puerta: 1.4, muro: 0.22 },
  muelle: { x0: 24, x1: 37, z: -6, ancho: 1.6, alto: 0.55 },
  portal: { x: 5, z: 12 },
  inicio: { x: 0, z: 17 },
}
export const NIVEL_AGUA = 0
const HONDO = -0.6 // a esta altura flota quien nada

const suave = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// Altura del terreno (sin el agua).
export function alturaIsla(x, z) {
  const d = Math.hypot(x, z)
  let h = 0.55 - suave(ISLA.radio, ISLA.orilla, d) * 4.4 // el mar es hondo: se puede bucear
  const { laguna, colina } = ISLA
  h -= (1 - suave(laguna.radio * 0.45, laguna.radio, Math.hypot(x - laguna.x, z - laguna.z))) * 3.2
  h += (1 - suave(0, colina.radio, Math.hypot(x - colina.x, z - colina.z))) * colina.alto
  // lomitas suaves para que el prado no sea plano
  h += Math.sin(x * 0.21) * Math.cos(z * 0.17) * 0.18 * (1 - suave(ISLA.radio - 6, ISLA.radio, d))
  return h
}

// La cabaña: piso plano, y dónde van la mesa, los sillones y la chimenea (para dibujar y para chocar).
const CAB = ISLA.cabana
export const PISO_CABANA = alturaIsla(CAB.x, CAB.z) + 0.3
export const MESA_CABANA = { x: CAB.x, z: CAB.z + 0.5, radio: 0.75 }
export const HOGAR_CABANA = { x: CAB.x, z: CAB.z - CAB.fondo / 2 + 0.55, ancho: 1.8, fondo: 0.9 }
// Cada sillón mira a la mesa: rumbo es hacia dónde queda de frente quien se sienta.
export const SILLONES_CABANA = [[-1.65, 0], [1.65, 0], [-1.1, 1.4], [1.1, 1.4]].map(([dx, dz]) => ({
  x: MESA_CABANA.x + dx, z: MESA_CABANA.z + dz, rumbo: Math.atan2(-dx, -dz), yaw: Math.atan2(-dx, -dz) - Math.PI, enSitio: true,
}))
const enCabana = (x, z) => Math.abs(x - CAB.x) < CAB.ancho / 2 && Math.abs(z - CAB.z) < CAB.fondo / 2
// Paredes (con el hueco de la puerta) y chimenea, como cajas [x0, x1, z0, z1] con un margen para el cuerpo.
const cajasCabana = (m) => {
  const x0 = CAB.x - CAB.ancho / 2
  const x1 = CAB.x + CAB.ancho / 2
  const z0 = CAB.z - CAB.fondo / 2
  const z1 = CAB.z + CAB.fondo / 2
  const p = CAB.puerta / 2 - 0.2
  return [
    [x0 - m, x1 + m, z0 - m, z0 + m], // fondo
    [x0 - m, x0 + m, z0 - m, z1 + m], // izquierda
    [x1 - m, x1 + m, z0 - m, z1 + m], // derecha
    [x0 - m, CAB.x - p, z1 - m, z1 + m], // frente, a la izquierda de la puerta
    [CAB.x + p, x1 + m, z1 - m, z1 + m], // frente, a la derecha
    [HOGAR_CABANA.x - HOGAR_CABANA.ancho / 2 - 0.25, HOGAR_CABANA.x + HOGAR_CABANA.ancho / 2 + 0.25, z0, HOGAR_CABANA.z + HOGAR_CABANA.fondo / 2 + 0.25],
  ]
}
const CAJAS_CABANA = cajasCabana(CAB.muro / 2 + 0.28) // para quien camina
const CAJAS_CAMARA = cajasCabana(CAB.muro / 2 + 0.14) // para la cámara, más ajustadas

// Cámara en 3ª persona: si entre la jugadora (desde) y la cámara hay una pared o el techo
// de la cabaña, la cámara se acerca hasta quedar del mismo lado que ella.
export function camaraIsla(desde, cam) {
  const dx = cam.x - desde.x
  const dy = cam.y - desde.y
  const dz = cam.z - desde.z
  const y0 = PISO_CABANA - 1
  const y1 = PISO_CABANA + CAB.alto + 1.7
  let corte = 1
  for (const [x0, x1, z0, z1] of CAJAS_CAMARA) {
    // por dónde entra el tramo en la caja (si ya empieza dentro, esa caja no cuenta)
    let entra = 0
    let sale = 1
    for (const [o, d, a, b] of [[desde.x, dx, x0, x1], [desde.y, dy, y0, y1], [desde.z, dz, z0, z1]]) {
      if (Math.abs(d) < 1e-9) { if (o < a || o > b) { entra = 2; break } continue }
      const t0 = (a - o) / d
      const t1 = (b - o) / d
      entra = Math.max(entra, Math.min(t0, t1))
      sale = Math.min(sale, Math.max(t0, t1))
    }
    if (entra > 0 && entra <= sale && entra < corte) corte = entra
  }
  // el techo, visto desde adentro
  const techo = PISO_CABANA + CAB.alto - 0.15
  if (enCabana(desde.x, desde.z) && desde.y < techo && cam.y > techo) corte = Math.min(corte, (techo - desde.y) / dy)
  if (corte >= 1) return
  const t = Math.max(0, corte - 0.12 / Math.max(0.5, Math.hypot(dx, dy, dz)))
  cam.x = desde.x + dx * t
  cam.y = desde.y + dy * t
  cam.z = desde.z + dz * t
}
function fueraDeCaja(p, x0, x1, z0, z1) {
  if (p.x <= x0 || p.x >= x1 || p.z <= z0 || p.z >= z1) return
  const lados = [p.x - x0, x1 - p.x, p.z - z0, z1 - p.z]
  const min = Math.min(...lados)
  if (min === lados[0]) p.x = x0
  else if (min === lados[1]) p.x = x1
  else if (min === lados[2]) p.z = z0
  else p.z = z1
}

const enMuelle = (x, z) => x > ISLA.muelle.x0 && x < ISLA.muelle.x1 && Math.abs(z - ISLA.muelle.z) < ISLA.muelle.ancho / 2
// Dónde quedan los pies: sobre el terreno, sobre el muelle, o flotando si está hondo.
export function sueloIsla(p) {
  if (enCabana(p.x, p.z)) return PISO_CABANA
  if (enMuelle(p.x, p.z)) return Math.max(ISLA.muelle.alto, alturaIsla(p.x, p.z))
  return Math.max(HONDO, alturaIsla(p.x, p.z))
}
export const nadaEnIsla = (p) => !enMuelle(p.x, p.z) && alturaIsla(p.x, p.z) < HONDO + 0.08

// Cuánta nieve hay en un punto (0 a 1): la isla entera está nevada (fuera del agua),
// menos dentro de la cabaña, que tiene piso de tablas.
export const nieveEn = (x, z) => (!enCabana(x, z) && alturaIsla(x, z) > -0.1 ? 1 : 0)

// ---- Lo que hay sobre la isla: aquí están sus sitios, para dibujarlo y para chocar con ello ----

// Pinos: [x, z, alto]
export const PINOS = [
  [-22, 4, 3.2], [-25, -3, 3.6], [-21, -13, 3], [-12, -16, 3.4], [-6, -12, 2.8], [-8, 2, 2.6], [-18, 10, 3.3], [-11, 14, 2.9],
  [-27, -10, 3.1], [-4, -20, 3.3], [-23, 13, 2.7], [-14, 5.5, 2.4], [18, 3, 3.1], [22, 13, 2.8], [14, 21, 3.4], [6, 24, 3],
  [-3, 24, 2.7], [21, -14, 3.3], [25, 2, 2.6], [3, -24, 3.5], [15, -20, 2.9], [-9, 22, 3.2], [-2, -8, 2.5], [19, -3, 2.7],
]

export const MUNECOS = [{ x: -8.5, z: 7, giro: 1.2 }, { x: -19, z: -1.5, giro: 0.5 }, { x: 12, z: -4, giro: -0.8 }]
export const FOGATA = { x: -6.5, z: 10.5 }
const AX = ISLA.arbol.x
const AZ = ISLA.arbol.z
export const REGALOS = [
  // al pie del árbol de Navidad
  { x: AX + 2, z: AZ + 1.2, color: '#c81e2e', cinta: '#ffd23f', tam: 0.6, giro: 0.4 },
  { x: AX - 1.8, z: AZ + 1.6, color: '#1f5fae', tam: 0.5, giro: -0.3 },
  { x: AX + 0.4, z: AZ + 2.3, color: '#2f8f57', cinta: '#c81e2e', tam: 0.42, giro: 0.9 },
  { x: AX - 2.4, z: AZ - 0.6, color: '#e0527a', tam: 0.55, giro: 0.2 },
  // sueltos
  { x: -9.8, z: 9, color: '#c81e2e', cinta: '#fff', tam: 0.45, giro: 0.7 },
  { x: 6.5, z: -7.5, color: '#1f5fae', cinta: '#ffd23f', tam: 0.5, giro: 0.3 },
]
// Témpanos que flotan en el mar, siempre en el mismo sitio.
export const TEMPANOS = (() => {
  let s = 31
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
  return Array.from({ length: 14 }, () => {
    const a = r() * Math.PI * 2
    const d = ISLA.orilla + 2 + r() * 14
    return { x: Math.sin(a) * d, z: Math.cos(a) * d, radio: 0.8 + r() * 1.6, giro: r() * 6 }
  })
})()

// Giro del arco del portal de vuelta (lo usa el dibujo) y dónde quedan sus dos columnas.
export const GIRO_PORTAL = -0.5
const COLUMNAS = [-1, 1].map((l) => ({ x: ISLA.portal.x + Math.cos(GIRO_PORTAL) * l * 0.95, z: ISLA.portal.z - Math.sin(GIRO_PORTAL) * l * 0.95 }))

// Todo lo que tiene cuerpo, como círculos: { x, z, radio, alto } (alto desde su base).
const OBSTACULOS = [
  { ...ISLA.arbol, radio: 1, alto: 7 },
  ...PINOS.map(([x, z, alto]) => ({ x, z, radio: alto * 0.2, alto })),
  ...MUNECOS.map((m) => ({ ...m, radio: 0.55, alto: 1.7 })),
  { ...FOGATA, radio: 0.55, alto: 0.6 },
  ...REGALOS.map((g) => ({ x: g.x, z: g.z, radio: g.tam * 0.62, alto: g.tam })),
  ...TEMPANOS.map((t) => ({ x: t.x, z: t.z, radio: t.radio * 0.9, alto: 0.3, flota: true })),
  ...COLUMNAS.map((c) => ({ ...c, radio: 0.2, alto: 1.9 })),
  { x: MESA_CABANA.x, z: MESA_CABANA.z, radio: MESA_CABANA.radio, alto: 0.8, enCasa: true },
  ...SILLONES_CABANA.map((a) => ({ x: a.x, z: a.z, radio: 0.45, alto: 1, enCasa: true })),
]
const CUERPO = 0.28 // radio de quien camina

// ¿Una bola de nieve en (x, y, z) le pegó a algo de la isla (cosas o paredes de la cabaña)?
export function chocaEnIsla(x, y, z) {
  for (const o of OBSTACULOS) {
    if (Math.abs(x - o.x) > o.radio || Math.abs(z - o.z) > o.radio) continue
    if (Math.hypot(x - o.x, z - o.z) > o.radio) continue
    const base = o.enCasa ? PISO_CABANA : o.flota ? NIVEL_AGUA : alturaIsla(o.x, o.z)
    if (y < base + o.alto) return true
  }
  if (y < PISO_CABANA + CAB.alto + 1.6) {
    for (const [x0, x1, z0, z1] of CAJAS_CABANA) if (x > x0 + 0.2 && x < x1 - 0.2 && z > z0 + 0.2 && z < z1 - 0.2) return true
  }
  return enCabana(x, z) && y < PISO_CABANA + 0.06
}

export function limitarIsla(p) {
  const d = Math.hypot(p.x, p.z)
  if (d > ISLA.limite) { p.x *= ISLA.limite / d; p.z *= ISLA.limite / d }
  // la cabaña: paredes y chimenea
  for (const c of CAJAS_CABANA) fueraDeCaja(p, ...c)
  // y todo lo demás que tiene cuerpo
  for (const o of OBSTACULOS) {
    const dx = p.x - o.x
    const dz = p.z - o.z
    const min = o.radio + CUERPO
    if (Math.abs(dx) > min || Math.abs(dz) > min) continue
    const d = Math.hypot(dx, dz)
    if (d < min && d > 1e-6) { p.x = o.x + (dx / d) * min; p.z = o.z + (dz / d) * min }
  }
}
