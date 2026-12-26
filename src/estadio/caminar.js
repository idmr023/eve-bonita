import { A0, B0, ESCALA_ESTADIO as S } from './Estadio'
import { MESA_LUDO, PALCO, PUERTA_PALCO } from './PalcoDeudora'
import { COLUMNAS, FACHADA_Z, MONOLITO, MURAL, RAMPA } from './Explanada'
import { CAJAS_AFUERA, LIMITE_AFUERA, PUERTA_AFUERA } from './Ciudad'
import { ROTA, limitarRota, sueloRota } from './relieveRota'
import { ISLA, alturaIsla, camaraIsla, limitarIsla, nadaEnIsla, sueloIsla } from './relieveIsla'
import { DESTINOS, SALA_PORTALES } from './Portales'

// Límites para caminar en cada lugar y por dónde se pasa a otro.
// Las medidas del estadio van sin escalar y se multiplican por S.

const limite = (v, min, max) => Math.min(max, Math.max(min, v))

function empujarFueraDeCirculo(p, cx, cz, r) {
  const dx = p.x - cx
  const dz = p.z - cz
  const d = Math.hypot(dx, dz)
  if (d < r && d > 1e-6) {
    p.x = cx + (dx / d) * r
    p.z = cz + (dz / d) * r
  }
}

// Vallas LED a ras de campo: una larga frente a Oriente y dos tramos detrás de cada arco
// (con hueco al medio). pos y largo sin escalar; giro: hacia dónde mira la pantalla.
export const VALLAS = [
  { pos: [0, -7.8], giro: 0, largo: 21 },
  ...[1, -1].flatMap((lado) => [4.4, -4.4].map((z) => ({ pos: [lado * 12.35, z], giro: (-lado * Math.PI) / 2, largo: 5 }))),
]
export const CAJAS_VALLAS = VALLAS.map((v) => {
  const [x, z] = v.pos
  const mx = (v.giro ? 0 : v.largo / 2) + 0.2
  const mz = (v.giro ? v.largo / 2 : 0) + 0.2
  return [(x - mx) * S, (x + mx) * S, (z - mz) * S, (z + mz) * S]
})

// El bombo va sobre el muro de la Trinchera Norte (ya no estorba detrás del arco).
export const BOMBO = { x: A0 + 0.2, y: 0.7, z: 0 }
// Tablero para armar el partido, al lado de la boca del túnel.
export const TABLERO = { x: 1.6, z: 7.6 }

// Saca el punto de una caja por la cara más cercana.
export function empujarFueraDeCaja(p, x0, x1, z0, z1) {
  if (p.x <= x0 || p.x >= x1 || p.z <= z0 || p.z >= z1) return
  const lados = [p.x - x0, x1 - p.x, p.z - z0, z1 - p.z]
  const m = Math.min(...lados)
  if (m === lados[0]) p.x = x0
  else if (m === lados[1]) p.x = x1
  else if (m === lados[2]) p.z = z0
  else p.z = z1
}

export function limitarEstadio(p) {
  for (const c of CAJAS_VALLAS) empujarFueraDeCaja(p, ...c)
  // banca de suplentes y fixture (solo se llega desde el campo)
  if (p.x > -9.9 * S && p.x < -3.2 * S && p.z > 8.1 * S) p.z = 8.1 * S
  // tablero del partido
  empujarFueraDeCirculo(p, TABLERO.x * S, TABLERO.z * S, 0.5 * S)
  // muro perimetral de las tribunas
  const k = ((Math.abs(p.x) / (A0 * S)) ** 4 + (Math.abs(p.z) / (B0 * S)) ** 4) ** 0.25
  if (k > 0.965) {
    p.x *= 0.965 / k
    p.z *= 0.965 / k
  }
}

function limitarCamerino(p) {
  p.x = limite(p.x, -6.3, 6.3)
  p.z = limite(p.z, -2.6, 4.05)
}

function limitarPalco(p) {
  empujarFueraDeCirculo(p, MESA_LUDO.x * S, MESA_LUDO.z * S, MESA_LUDO.radio * S)
  p.x = limite(p.x, (PALCO.x0 + 0.15) * S, (PALCO.x1 - 0.1) * S)
  p.z = limite(p.z, (PALCO.z0 + 0.14) * S, (PALCO.z1 - 0.12) * S)
}

function limitarMuseo(p) {
  p.x = limite(p.x, -5.4, 4.9)
  p.z = limite(p.z, -3.0, 3.1)
  // pedestal de la copa del centro
  empujarFueraDeCirculo(p, 0, 0.3, 0.9)
}

// Afuera se camina libre: explanada, las dos playas, la calle de acceso, la plazuela y la
// vereda de la avenida. No se atraviesan rejas, barandas, autos, buses, puestos ni el mural.
const X_BARANDA = MURAL.radio * Math.sin((65 * Math.PI) / 180)
const Z_BARANDA = MURAL.cz - MURAL.radio * Math.cos((65 * Math.PI) / 180)
const BARANDAS = [-X_BARANDA, X_BARANDA].flatMap((x) => [
  [x - 0.35, x + 0.35, Z_BARANDA - 0.3, PUERTA_AFUERA.z0 - 0.2],
  [x - 0.35, x + 0.35, PUERTA_AFUERA.z1 + 0.2, FACHADA_Z],
])
function limitarExplanada(p) {
  p.x = limite(p.x, LIMITE_AFUERA.x0, LIMITE_AFUERA.x1)
  p.z = limite(p.z, LIMITE_AFUERA.z0, Math.min(LIMITE_AFUERA.z1, FACHADA_Z - 0.9))
  for (const c of CAJAS_AFUERA) empujarFueraDeCaja(p, ...c)
  for (const c of BARANDAS) empujarFueraDeCaja(p, ...c)
  // pared curva del mural: no se cruza ni desde adentro ni desde atrás
  const d = Math.hypot(p.x - MURAL.cx, p.z - MURAL.cz)
  if (p.z < Z_BARANDA + 0.3 && Math.abs(d - MURAL.radio) < 0.9 && d > 1e-6) {
    const r = d < MURAL.radio ? MURAL.radio - 0.9 : MURAL.radio + 0.9
    p.x = MURAL.cx + ((p.x - MURAL.cx) / d) * r
    p.z = MURAL.cz + ((p.z - MURAL.cz) / d) * r
  }
  empujarFueraDeCirculo(p, MONOLITO.x, MONOLITO.z, MONOLITO.radio)
  empujarFueraDeCirculo(p, RAMPA.x, RAMPA.z, RAMPA.radio + 0.45)
  COLUMNAS.forEach((c) => empujarFueraDeCirculo(p, c.x, c.z, 0.6))
}

// Arco de la explanada que lleva a la sala de portales (junto a donde se aparece al entrar).
export const PORTAL_EXPLANADA = { x: -13, z: 6.3 }
const cercaDe = (p, o, r = 0.9) => Math.hypot(p.x - o.x, p.z - o.z) < r

// Cada lugar: cómo se limita, a qué altura está el piso, qué suena al pisar
// y qué parte del piso lleva a otro lugar.
export const LUGARES = {
  estadio: {
    limitar: limitarEstadio,
    superficie: 'pasto',
    salidas: [{ a: 'camerino', si: (p) => p.x > 2.6 * S && p.x < 4.4 * S && p.z > (B0 - 1.3) * S }],
  },
  palco: {
    limitar: limitarPalco,
    suelo: PALCO.piso * S,
    salidas: [{ a: 'camerino', si: (p) => p.x > (PALCO.x1 - 0.14) * S && p.z > PUERTA_PALCO.z0 * S && p.z < PUERTA_PALCO.z1 * S }],
  },
  camerino: {
    limitar: limitarCamerino,
    salidas: [
      { a: 'estadio', si: (p) => p.z > 3.95 && Math.abs(p.x) < 1.1 },
      { a: 'museo', si: (p) => p.x > 6.2 && p.z > 2.2 && p.z < 3.8 },
      { a: 'banos', si: (p) => p.x > 6.2 && p.z > -1.8 && p.z < -0.2 },
      // pasillo con la escalera a los palcos (pared izquierda)
      { a: 'palco', si: (p) => p.x < -6.2 && p.z > -1.8 && p.z < -0.2 },
    ],
  },
  banos: {
    limitar: (p) => { p.x = limite(p.x, -4.2, 3.75); p.z = limite(p.z, -2.3, 3.0) },
    salidas: [{ a: 'camerino', si: (p) => p.x < -4.1 && Math.abs(p.z) < 0.75 }],
  },
  museo: {
    limitar: limitarMuseo,
    salidas: [
      // Se cruza la sala de lado a lado: la explanada queda al oeste y el camerino al este.
      { a: 'camerino', si: (p) => p.x > 4.85 && p.z > 1.9 && p.z < 3.3 },
      { a: 'explanada', si: (p) => p.x < -5.3 && p.z > 1.7 },
    ],
  },
  explanada: {
    limitar: limitarExplanada,
    salidas: [
      { a: 'museo', si: (p) => p.z > FACHADA_Z - 1 && Math.abs(p.x) < 1 },
      { a: 'portales', si: (p) => cercaDe(p, PORTAL_EXPLANADA) },
    ],
  },
  // Sala redonda con un arco hacia cada lugar: se cruza caminando.
  portales: {
    limitar: (p) => {
      const d = Math.hypot(p.x, p.z)
      // el borde no tiene baranda: se puede saltar al vacío
      const max = SALA_PORTALES.radio + 9
      if (d > max) { p.x *= max / d; p.z *= max / d }
    },
    sueloEn: (p) => (Math.hypot(p.x, p.z) <= SALA_PORTALES.radio + 0.1 ? 0 : -80),
    salidas: [
      ...DESTINOS.map((d) => ({ a: d.a, si: (p) => p.y > -0.5 && cercaDe(p, d, 1) })),
      // quien cae al vacío va a parar a la dimensión rota
      { a: 'rota', si: (p) => p.y < -14 },
    ],
  },
  // La dimensión rota: escaleras y puertas que no llevan a ningún lado.
  rota: {
    limitar: limitarRota,
    camaraLibre: true,
    sueloEn: sueloRota,
    salidas: [{ a: 'portales', si: (p) => p.y < 0.6 && cercaDe(p, ROTA.portal) }],
  },
  // La isla tiene relieve (sueloEn) y agua honda donde se nada (nadaEn).
  isla: {
    limitar: limitarIsla,
    camara: camaraIsla,
    sueloEn: sueloIsla,
    nadaEn: nadaEnIsla,
    fondoEn: (p) => alturaIsla(p.x, p.z), // hasta dónde se puede bajar buceando
    superficie: 'pasto',
    salidas: [{ a: 'portales', si: (p) => cercaDe(p, ISLA.portal) }],
  },
}

// Dónde aparece Cheva al llegar. "destino<origen" cuando depende de dónde viene.
export const INICIOS = {
  estadio: { pos: [3.5 * S, 0, 6.2 * S], yaw: 0 },
  camerino: { pos: [0, 0, 2.6], yaw: 0 },
  // desde el museo se llega mirando hacia la puerta del túnel
  'camerino<museo': { pos: [5.3, 0, 3], yaw: 1.76 },
  museo: { pos: [4.0, 0, 2.6], yaw: Math.PI / 2 },
  'museo<explanada': { pos: [-4.5, 0, 2.4], yaw: -Math.PI / 2 },
  explanada: { pos: [0, 0, FACHADA_Z - 2], yaw: 0 },
  // al abrir la página: afuera, en el estacionamiento, mirando el arco de ingreso a la explanada
  'explanada<inicio': { pos: [-15, 0, (PUERTA_AFUERA.z0 + PUERTA_AFUERA.z1) / 2], yaw: -Math.PI / 2 }, // justo frente al arco de INGRESO
  palco: { pos: [(PALCO.x1 - 0.5) * S, PALCO.piso * S, (PUERTA_PALCO.z0 + 0.3) * S], yaw: 0.6 },
  banos: { pos: [-3.4, 0, 0], yaw: -Math.PI / 2 },
  'camerino<banos': { pos: [5.3, 0, -1], yaw: Math.PI / 2 },
  'camerino<palco': { pos: [-5.3, 0, -1], yaw: -Math.PI / 2 },
  portales: { pos: [0, 0, 0.5], yaw: 0 },
  rota: { pos: [0, ROTA.caida, 3], yaw: 0 }, // se llega cayendo
  isla: { pos: [ISLA.inicio.x, alturaIsla(ISLA.inicio.x, ISLA.inicio.z), ISLA.inicio.z], yaw: 0 },
  'explanada<portales': { pos: [-16, 0, 4.2], yaw: -Math.PI / 2 },
}

export const inicioDe = (lugar, desde) => INICIOS[`${lugar}<${desde}`] || INICIOS[lugar]
