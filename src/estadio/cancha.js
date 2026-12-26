import { A0, B0, ESCALA_ESTADIO as S } from './Estadio'
import { CAJAS_VALLAS, VALLAS, empujarFueraDeCaja } from './caminar'

// La cancha para jugar: medidas (ya en unidades del mundo), lo que estorba a la pelota
// y dónde está cada recogebolas y cada portero. Lo mueve Pelota; lo dibuja GenteDeJuego.

export const RADIO = 0.15
export const LINEA_GOL = 11.2 * S // línea de fondo
export const BANDA = 7.2 * S // línea de banda
export const MEDIO_ARCO = 1.5 * S
export const ALTO_ARCO = 1 * S
export const FONDO_ARCO = 0.9 * S
export const PALO = 0.06 * S
export const MURO = 0.95 // la pelota rebota un poco antes que el límite para caminar (0.965)
export const FONDO_BANCA = 8.1 * S

// Fases de la pelota: en juego, se fue (un recogebolas va por ella), la lleva el recogebolas,
// va por el aire hacia quien saca, la tiene el portero.
export const JUEGO = 0
export const FUERA = 1
export const RECOGE = 2
export const SAQUE = 3
export const PORTERO = 4

export const dentroDelCampo = (p) => Math.abs(p.x) <= LINEA_GOL + RADIO && Math.abs(p.z) <= BANDA + RADIO

// Gente quieta al borde del campo (sin escalar): la pelota rebota en ellos.
export const FOTOGRAFOS = [1, -1].flatMap((lado) => [-4.7, -3.8, -2.9, 2.5, 3.4, 4.3, 5.2].map((z, i) => ({ pos: [lado * 11.85, z], color: i % 2 ? '#3d6fb0' : '#6b7280' })))
export const CAMAROGRAFOS = [[0.6, 7.8], [11.95, 6.2], [-11.95, -6.2]]
export const GENTE_FIJA = [
  ...FOTOGRAFOS.map((f) => ({ x: f.pos[0] * S, z: f.pos[1] * S, r: 0.32, alto: 0.4 * S })),
  ...CAMAROGRAFOS.map(([x, z]) => ({ x: x * S, z: z * S, r: 0.36, alto: 0.55 * S })),
]

// Vallas LED, para la pelota: [x0, x1, z0, z1] y hasta qué altura tapan.
export const VALLAS_PELOTA = VALLAS.map((v) => {
  const [x, z] = v.pos
  const mx = v.giro ? 0.09 : v.largo / 2 + 0.03
  const mz = v.giro ? v.largo / 2 + 0.03 : 0.09
  return [(x - mx) * S, (x + mx) * S, (z - mz) * S, (z + mz) * S]
})
export const ALTO_VALLA = 0.56 * S

// Dónde espera cada recogebolas (sin escalar) y a qué distancia del arco se para el portero.
const CASAS = [[-7, -7.45], [0, -7.45], [7, -7.45], [-11.9, 6.4], [11.9, -6.4], [9.8, 7.7], [-1.6, 7.75]]
export const X_PORTERO = LINEA_GOL - 0.8

export const cancha = {
  // para el aviso en pantalla: si la pelota está al alcance y cuánto va de carga (-1: no se carga)
  hud: { cerca: false, carga: -1 },
  recogebolas: CASAS.map(([x, z]) => ({ x: x * S, y: 0, z: z * S, casa: [x * S, z * S], rumbo: Math.atan2(-x, -z), vel: 0, brazos: 0, inclina: 0 })),
  // 0: arco Norte (+x), 1: arco Sur
  porteros: [1, -1].map((lado) => ({ lado, x: lado * X_PORTERO, y: 0, z: 0, rumbo: lado > 0 ? -Math.PI / 2 : Math.PI / 2, vel: 0, brazos: 0, inclina: 0, reac: 0, meta: 0, atento: false, tSuelta: 0 })),
}

// Los recogebolas tampoco atraviesan las vallas ni el muro.
export function limitarGente(p) {
  for (const c of CAJAS_VALLAS) empujarFueraDeCaja(p, ...c)
  const k = ((Math.abs(p.x) / (A0 * S)) ** 4 + (Math.abs(p.z) / (B0 * S)) ** 4) ** 0.25
  if (k > 0.975) {
    p.x *= 0.975 / k
    p.z *= 0.975 / k
  }
}
