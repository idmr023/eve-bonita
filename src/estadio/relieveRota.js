// La dimensión rota: a donde se cae quien salta al vacío desde la sala de portales.
// Aquí nada lleva a ningún lado: una escalera que nunca termina, puertas que devuelven
// al pie de la misma escalera y un borde por el que se cae... de vuelta al mismo piso.
// Este archivo tiene las medidas (para dibujar) y las reglas (para caminar).

export const PASO = { largo: 0.5, alto: 0.25 } // cada escalón
export const ROTA = {
  mitad: 8, // el piso es un cuadrado de -8 a 8
  ancho: 1.2, // medio ancho de las escaleras
  vacio: -80,
  // A: sube hacia +x y no se acaba nunca (al pasar de "vuelta" se retrocede un tramo sin que se note)
  infinita: { desde: 8, dibujada: 46, vuelta: 32, tramo: 8 },
  // B: sube hacia -x hasta un descanso con una puerta... que sale al pie de la misma escalera
  sube: { desde: -8, pasos: 12, descanso: 2.4 },
  // C: baja hacia +z hasta otra puerta... que sale arriba de la escalera B
  baja: { desde: 8, pasos: 12, descanso: 2.4 },
  salidaPuerta: { x: -6.2, z: 3.2 }, // por dónde se sale al cruzar la puerta de B
  portal: { x: 0, z: -6.3 }, // el arco de vuelta a la sala de portales
  caida: 24, // desde qué alto se aparece
}

const { mitad, ancho, infinita: A, sube: B, baja: C } = ROTA
const B_FIN = B.desde - B.pasos * PASO.largo // donde empieza el descanso de B
const C_FIN = C.desde + C.pasos * PASO.largo
export const ALTO_B = B.pasos * PASO.alto
export const ALTO_C = -C.pasos * PASO.alto
export const PUERTA_B = { x: B_FIN - B.descanso, y: ALTO_B, z: 0 }
export const PUERTA_C = { x: 0, y: ALTO_C, z: C_FIN + C.descanso }
const escalon = (d) => (Math.floor(d / PASO.largo) + 1) * PASO.alto

// A qué altura está el piso en un punto (muy abajo donde no hay nada).
export function sueloRota(p) {
  const { x, z } = p
  if (Math.abs(x) <= mitad && Math.abs(z) <= mitad) return 0
  if (Math.abs(z) <= ancho) {
    if (x > mitad && x <= A.desde + A.dibujada) return escalon(x - A.desde)
    if (x < -mitad && x >= B_FIN) return Math.min(ALTO_B, escalon(B.desde - x))
    if (x < B_FIN && x >= PUERTA_B.x - 0.4) return ALTO_B
  }
  if (Math.abs(x) <= ancho) {
    if (z > mitad && z <= C_FIN) return Math.max(ALTO_C, -escalon(z - C.desde))
    if (z > C_FIN && z <= PUERTA_C.z + 0.4) return ALTO_C
  }
  return ROTA.vacio
}

// Las trampas del lugar. Devuelve true cuando movió de golpe a quien camina
// (para que la cámara salte con él en vez de perseguirlo).
export function limitarRota(p) {
  // cayó al vacío: vuelve a caer del cielo sobre el mismo piso
  if (p.y < -26) {
    p.set((Math.random() - 0.5) * 8, ROTA.caida, (Math.random() - 0.5) * 8)
    return true
  }
  // la escalera infinita: se sube y se sube, y siempre falta lo mismo
  if (p.x > A.desde + A.vuelta && Math.abs(p.z) <= ancho + 0.3) {
    p.x -= A.tramo
    p.y -= (A.tramo / PASO.largo) * PASO.alto
    return true
  }
  // la puerta de arriba de B: sale al pie de la misma escalera
  if (p.x < PUERTA_B.x + 0.25 && Math.abs(p.z) <= ancho && p.y > ALTO_B - 0.5 && p.y < ALTO_B + 2) {
    p.set(ROTA.salidaPuerta.x, 0, ROTA.salidaPuerta.z + 0.9)
    return true
  }
  // la puerta de abajo de C: sale arriba de B (y de ahí, otra vez abajo)
  if (p.z > PUERTA_C.z - 0.25 && Math.abs(p.x) <= ancho && p.y < ALTO_C + 2 && p.y > ALTO_C - 0.5) {
    p.set(B_FIN - 0.6, ALTO_B, 0)
    return true
  }
  const lim = 60
  p.x = Math.max(-lim, Math.min(lim, p.x))
  p.z = Math.max(-lim, Math.min(lim, p.z))
  return false
}
