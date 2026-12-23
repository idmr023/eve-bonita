import { useMemo } from 'react'
import * as THREE from 'three'
import { NIVEL_CALLE } from './Estadio'

// Cerros de Ate detrás del Monumental: áridos, más altos que el estadio y con
// las lucecitas de las casas en las laderas. Rodean Oriente (-z), Norte (+x) y
// Sur (-x); hacia Occidente (+z) se abre la ciudad.
// Medidas sin escalar (va dentro del grupo del estadio).

const R0 = 44 // donde empiezan a subir: el estadio está metido en la falda del cerro
const R1 = 135 // borde de afuera
// Solo hay cerros detrás de Oriente (-z). Norte, Sur y Occidente son ciudad.
const ABIERTO = 2.0 // medio ancho del hueco, centrado en Occidente (radianes)
const T0 = Math.PI / 2 + ABIERTO
const T1 = Math.PI / 2 + Math.PI * 2 - ABIERTO

// Ruido simple y fijo (sin aleatorio) para que los cerros no cambien al recargar.
function hash(n) {
  const s = Math.sin(n * 127.1) * 43758.5453
  return s - Math.floor(s)
}
function ruido1(x) {
  const i = Math.floor(x)
  const f = x - i
  const u = f * f * (3 - 2 * f)
  return hash(i) * (1 - u) + hash(i + 1) * u
}
const suave = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// Altura del cerro en un ángulo y una distancia.
function altura(t, r) {
  const u = (t - T0) / (T1 - T0) // 0..1 a lo largo de la cadena
  const cresta = 38 + 30 * ruido1(u * 9) + 12 * ruido1(u * 23 + 5) + 4 * ruido1(u * 61 + 11)
  const bordes = suave(0, 0.08, u) * suave(1, 0.92, u) // más bajos junto a Occidente
  const subida = suave(R0, R0 + 38, r)
  const pliegues = 0.75 + 0.25 * ruido1(r * 0.12 + u * 40)
  const lejos = 1 - 0.35 * suave(R0 + 50, R1, r)
  return cresta * (0.35 + 0.65 * bordes) * subida * pliegues * lejos
}

// Altura del cerro en un punto (x, z). Lo usa la ciudad para no poner casas dentro del cerro.
export function alturaCerro(x, z) {
  const r = Math.hypot(x, z)
  if (r <= R0) return 0
  let t = Math.atan2(z, x)
  while (t < T0) t += Math.PI * 2
  if (t > T1) return 0 // el hueco hacia Occidente
  return r >= R1 ? 99 : altura(t, r)
}

const PASOS_T = 260
const PASOS_R = 44

function crearCerros() {
  const pos = []
  const col = []
  const idx = []
  const base = new THREE.Color('#4a3d33')
  const alto = new THREE.Color('#8a7560')
  const c = new THREE.Color()
  for (let i = 0; i <= PASOS_T; i++) {
    const t = T0 + ((T1 - T0) * i) / PASOS_T
    for (let j = 0; j <= PASOS_R; j++) {
      const r = R0 + ((R1 - R0) * j) / PASOS_R
      const h = altura(t, r)
      pos.push(Math.cos(t) * r, h, Math.sin(t) * r)
      c.copy(base).lerp(alto, Math.min(1, h / 60) * (0.7 + 0.3 * hash(i * 31 + j)))
      col.push(c.r, c.g, c.b)
    }
  }
  const fila = PASOS_R + 1
  for (let i = 0; i < PASOS_T; i++) {
    for (let j = 0; j < PASOS_R; j++) {
      const a = i * fila + j
      const b = a + fila
      idx.push(a, b, a + 1, a + 1, b, b + 1)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}

// Casitas iluminadas en la parte baja de las laderas.
function crearLuces() {
  const pos = []
  const col = []
  const tonos = ['#ffd9a0', '#ffc27a', '#fff1d6', '#cfe3ff']
  const c = new THREE.Color()
  for (let k = 0; k < 2600; k++) {
    const t = T0 + (T1 - T0) * hash(k * 1.7 + 3)
    const r = R0 + 6 + 45 * Math.pow(hash(k * 2.3 + 7), 1.4)
    const h = altura(t, r)
    if (h < 1 || h > 7) continue // solo al pie: las laderas son roca pelada
    pos.push(Math.cos(t) * (r - 0.4), h + 0.3, Math.sin(t) * (r - 0.4))
    c.set(tonos[k % tonos.length])
    col.push(c.r, c.g, c.b)
  }
  // y la ciudad en el llano alrededor del estadio (más hacia Occidente)
  for (let k = 0; k < 1800; k++) {
    const t = hash(k * 3.1 + 1) * Math.PI * 2
    const r = 30 + (R1 - 30) * hash(k * 5.7 + 2)
    if (altura(t, r) > 1 && !(Math.abs(Math.atan2(Math.sin(t - Math.PI / 2), Math.cos(t - Math.PI / 2))) < ABIERTO)) continue
    pos.push(Math.cos(t) * r, 0.25, Math.sin(t) * r)
    c.set(tonos[(k + 1) % tonos.length])
    col.push(c.r, c.g, c.b)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  return geo
}

export default function Cerros() {
  const cerros = useMemo(crearCerros, [])
  const luces = useMemo(crearLuces, [])
  return (
    <group>
      {/* llano alrededor del estadio */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.03, 0]}>
        <circleGeometry args={[R1 + 5, 64]} />
        <meshStandardMaterial color="#2a2624" roughness={1} />
      </mesh>
      {/* los cerros nacen a nivel de la calle, no del campo (el estadio está hundido) */}
      <group position={[0, NIVEL_CALLE, 0]}>
        <mesh geometry={cerros}>
          <meshStandardMaterial vertexColors roughness={1} fog={false} side={THREE.DoubleSide} />
        </mesh>
        <points geometry={luces}>
          <pointsMaterial vertexColors size={0.55} sizeAttenuation fog={false} transparent opacity={0.9} depthWrite={false} />
        </points>
      </group>
    </group>
  )
}
