import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import * as THREE from 'three'
import { Cajas, caja, marco } from './instancias'
import { A0, B0, FONDO_GRADA, NIVEL_CALLE, geometriaFranja, puntoBorde } from './Estadio'
import { alturaCerro as alturaCerroNoche } from './Cerros'

// Lo que rodea al Monumental, como se ve desde el aire: el anillo de pista, los
// estacionamientos con autos, las canchas auxiliares y la ciudad hacia Occidente.
// No es detallado: son cajas instanciadas, lo justo para que se note que hay vida.
//  - Alrededores: de noche, alrededor del estadio (medidas sin escalar).
//  - Afuera: de día, al lado de la explanada, donde aparece Cheva al entrar.

const hash = (n) => {
  const s = Math.sin(n * 127.1) * 43758.5453
  return s - Math.floor(s)
}
const COLORES_AUTO = ['#d9d9d9', '#2b2d33', '#8a1f2e', '#c9c2b0', '#3d5a80', '#b23a48', '#f2f2f2', '#5c5f66']
const COLORES_EDIFICIO = ['#c9bfae', '#d8d2c4', '#a9a39a', '#bfc3c9', '#d2b9a3', '#b7ada0']

// Un auto: chasis oscuro, carrocería y cabina. `e` es el tamaño (1 = medidas del estadio).
function auto(lista, x, z, giro, color, e = 1) {
  const base = marco([x, 0, z], giro, 0, e)
  lista.push(caja(base, [0, 0.08, 0], [1.3, 0.14, 0.64], '#15161a'))
  lista.push(caja(base, [0, 0.27, 0], [1.5, 0.26, 0.62], color))
  lista.push(caja(base, [-0.05, 0.5, 0], [0.8, 0.2, 0.56], '#1e2a36'))
  for (const x of [-0.46, 0.46]) lista.push(caja(base, [x, 0.13, 0], [0.3, 0.26, 0.72], '#0b0b0d')) // llantas
}

// Persona parada, de cajas.
function peaton(lista, x, z, giro, color, e = 1) {
  const base = marco([x, 0, z], giro, 0, e)
  lista.push(caja(base, [0, 0.14, 0], [0.13, 0.28, 0.1], '#22252e'))
  lista.push(caja(base, [0, 0.41, 0], [0.18, 0.26, 0.11], color))
  lista.push(caja(base, [0, 0.61, 0], [0.12, 0.13, 0.12], '#e0b08a'))
}

// Ventanas: una cuadrícula que se estira sobre cada cara del edificio.
function texturaVentanas(noche) {
  const c = document.createElement('canvas')
  c.width = 64
  c.height = 128
  const g = c.getContext('2d')
  g.fillStyle = noche ? '#1d1e25' : '#ffffff'
  g.fillRect(0, 0, 64, 128)
  for (let f = 0; f < 10; f++) {
    for (let col = 0; col < 4; col++) {
      const prendida = hash(f * 13 + col * 7 + 3) < 0.38
      g.fillStyle = noche ? (prendida ? '#ffd98a' : '#101116') : (prendida ? '#8fa3b5' : '#5d6b7a')
      g.fillRect(5 + col * 15, 5 + f * 12.4, 9, 7)
    }
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

// Autos que pasan por una avenida recta. eje: 'x' o 'z'.
function Transito({ eje, carriles, desde, hasta, cantidad, e = 1, luces = false }) {
  const ref = useRef()
  const autos = useMemo(() => Array.from({ length: cantidad }, (_, i) => ({
    carril: carriles[i % carriles.length],
    sentido: i % carriles.length === 0 ? 1 : -1,
    rapidez: (4 + hash(i * 3.3) * 3) * e,
    salida: hash(i * 7.7),
    color: COLORES_AUTO[i % COLORES_AUTO.length],
  })), [cantidad, carriles, e])
  useLayoutEffect(() => {
    const c = new THREE.Color()
    autos.forEach((a, i) => ref.current.setColorAt(i, luces ? c.setRGB(2.2, 2, 1.5) : c.set(a.color)))
    ref.current.instanceColor.needsUpdate = true
  }, [autos, luces])
  const o = useMemo(() => new THREE.Object3D(), [])
  useFrame((state) => {
    const largo = hasta - desde
    autos.forEach((a, i) => {
      const avance = (((a.salida * largo + state.clock.elapsedTime * a.rapidez) % largo) + largo) % largo
      const s = a.sentido > 0 ? desde + avance : hasta - avance
      if (eje === 'x') o.position.set(s, 0.22 * e, a.carril)
      else o.position.set(a.carril, 0.22 * e, s)
      o.rotation.set(0, eje === 'x' ? 0 : Math.PI / 2, 0)
      // de noche solo se ven los faros
      if (luces) o.scale.set(0.45 * e, 0.12 * e, 0.5 * e)
      else o.scale.set(1.5 * e, 0.36 * e, 0.62 * e)
      o.updateMatrix()
      ref.current.setMatrixAt(i, o.matrix)
    })
    ref.current.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, cantidad]} frustumCulled={false}>
      <boxGeometry />
      {luces ? <meshBasicMaterial toneMapped={false} /> : <meshLambertMaterial />}
    </instancedMesh>
  )
}

function texturaCancha() {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 160
  const g = c.getContext('2d')
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#2f7a3d' : '#2a6e37'; g.fillRect(i * 32, 0, 32, 160) }
  g.strokeStyle = 'rgba(255,255,255,0.85)'
  g.lineWidth = 3
  g.strokeRect(8, 8, 240, 144)
  g.beginPath(); g.moveTo(128, 8); g.lineTo(128, 152); g.stroke()
  g.beginPath(); g.arc(128, 80, 22, 0, Math.PI * 2); g.stroke()
  g.strokeRect(8, 48, 34, 64)
  g.strokeRect(214, 48, 34, 64)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

// ---------- De noche, alrededor del estadio ----------
const D_PISTA = FONDO_GRADA + 3.4
// Como en la vista aérea: plaza circular del mural, estacionamiento y la rampa larga
// hacia la avenida de un lado; canchas auxiliares a los costados; cerros detrás.
const LOTES = [[2, 27, 32, 41], [37, 47, 8, 26], [-22, 22, -37, -31]] // el último: estacionamiento interno tras Oriente
const CANCHAS = [[-54, -31, 30, 41], [37, 50, -14, 2]]
const PLAZA = { x: -13, z: 36, radio: 4.2 }
const AVENIDA = { z0: 43.5, z1: 49.5, x0: -110, x1: 110 }

// El recinto abierto frente a Occidente (plaza, playas, canchas) y la avenida: ahí no van casas.
const enRecintoAbierto = (x, z) => (z > 20 && z < AVENIDA.z1 + 1.5 && Math.abs(x) < 57) || CANCHAS.some(([x0, x1, z0, z1]) => x > x0 - 1.5 && x < x1 + 1.5 && z > z0 - 1.5 && z < z1 + 1.5)
function hayBarrioNoche(x, z) {
  if (Math.hypot(x / (A0 + FONDO_GRADA + 9), z / (B0 + FONDO_GRADA + 9)) < 1) return false
  if (enRecintoAbierto(x, z)) return false
  if (x > 55) return false // Norte: canchas, arena y zona industrial
  if (z < -18 && Math.abs(x) < 62) return false // Oriente: vía perimétrica y, enseguida, el cerro
  if (z > AVENIDA.z0 - 1.5 && z < AVENIDA.z1 + 1.5 && Math.abs(x) < AVENIDA.x1 + 2) return false
  if (z > AVENIDA.z1 && z < AVENIDA.z1 + 9 && Math.abs(x) < 52) return false // la cuadra de los edificios
  return alturaCerroNoche(x, z) < 0.3
}

const ARENA = { x: 67, z: 36 }
const CARRILES_BUSES_NOCHE = [[AVENIDA.z0 + 2.35, 1], [AVENIDA.z1 - 2.35, -1]]

export function Alrededores() {
  const { piezas, casas, torres, faroles, terreno, vereda, pista, raya } = useMemo(() => {
    const piezas = []
    let n = 0
    for (const [x0, x1, z0, z1] of LOTES) {
      const aLoLargoDeX = x1 - x0 > z1 - z0
      const [u0, u1, v0, v1] = aLoLargoDeX ? [x0, x1, z0, z1] : [z0, z1, x0, x1]
      for (let v = v0 + 1; v < v1 - 0.5; v += 2.3) {
        for (let u = u0 + 0.6; u < u1 - 0.4; u += 0.8) {
          n++
          if (hash(n * 1.9) < 0.3) continue
          const color = COLORES_AUTO[Math.floor(hash(n * 3.1) * COLORES_AUTO.length)]
          if (aLoLargoDeX) auto(piezas, u, v, Math.PI / 2, color)
          else auto(piezas, v, u, 0, color)
        }
      }
    }
    // el barrio: manzanas de casas bajas alrededor del recinto y hacia Occidente
    const casas = [[], [], [], []]
    const lamparas = []
    const casa = (x, z, ancho, fondo, pisos, y, semilla) => {
      const alto = pisos * 1.35 + 0.15
      casas[pisos - 1].push(caja(marco([x, y, z]), [0, alto / 2 - 0.75, 0], [ancho, alto + 1.5, fondo], COLORES_CASA[Math.floor(hash(semilla * 2.3) * COLORES_CASA.length)]))
      if (hash(semilla * 9.1) < 0.35) piezas.push(caja(marco([x, y + alto, z]), [ancho * 0.2, 0.28, fondo * 0.15], [0.45, 0.55, 0.45], '#101114'))
    }
    let k = 0
    for (let bx = -139.5; bx < 139; bx += 15.5) {
      for (let bz = -136.5; bz < 136; bz += 10.5) {
        let hay = false
        for (const fila of [0, 1]) {
          const z = bz + 1.75 + fila * 3.5
          let x = bx
          while (x < bx + 12) {
            k++
            const ancho = 2 + hash(k * 1.3) * 1.3
            const cx = x + ancho / 2
            x += ancho
            if (!hayBarrioNoche(cx, z) || hash(k * 5.9) < 0.05) continue
            casa(cx, z, ancho - 0.03, 3.5, 1 + Math.floor(hash(k * 3.7) ** 1.5 * 4), 0, k)
            hay = true
          }
        }
        // un poste de luz en la esquina de cada manzana
        if (hay && hayBarrioNoche(bx - 1.2, bz - 1.2)) {
          piezas.push(caja(marco([bx - 1.2, 0, bz - 1.2]), [0, 1.1, 0], [0.07, 2.2, 0.07], '#5a5d66'))
          lamparas.push(caja(marco([bx - 1.2, 0, bz - 1.2]), [0, 2.25, 0], [0.3, 0.07, 0.3]))
        }
      }
    }
    // hacia el Norte: la Arena Monumental junto a la avenida y, más allá, almacenes y fábricas
    piezas.push(caja(marco([ARENA.x, 0, ARENA.z]), [0, 2.4, 0], [15, 4.8, 10], '#2c2e35'))
    piezas.push(caja(marco([ARENA.x, 0, ARENA.z]), [0, 4.9, 0], [15.6, 0.3, 10.6], '#5e1a26'))
    for (let bx = 60; bx < 136; bx += 17) {
      for (let bz = -70; bz < 130; bz += 13) {
        k++
        const x = bx + 7
        const z = bz + 5
        if (Math.abs(x - ARENA.x) < 13 && Math.abs(z - ARENA.z) < 10) continue
        if (z > AVENIDA.z0 - 6 && z < AVENIDA.z1 + 6) continue
        if (alturaCerroNoche(x, z) > 0.3 || hash(k * 2.1) < 0.12) continue
        const alto = 3 + hash(k * 4.3) * 2
        piezas.push(caja(marco([x, 0, z]), [0, alto / 2, 0], [13.5, alto, 9.5], ['#33363d', '#2b3038', '#3a3833'][k % 3]))
        piezas.push(caja(marco([x, 0, z]), [0, alto + 0.12, 0], [13.9, 0.24, 2.2], '#4a4d55')) // cumbrera
        lamparas.push(caja(marco([x, 0, z]), [0, alto * 0.7, 4.8], [0.5, 0.1, 0.1]))
      }
    }
    // unos pocos edificios sobre la avenida, y árboles alrededor del recinto
    const torres = []
    for (const [x, alto] of [[-44, 9], [-20, 12], [9, 8], [30, 11], [47, 9]]) torres.push(caja(marco([x, 0, AVENIDA.z1 + 5.2]), [0, alto / 2, 0], [6.5, alto, 5.5], COLORES_EDIFICIO[Math.abs(x) % COLORES_EDIFICIO.length]))
    for (let i = 0; i < 96; i++) {
      const b = puntoBorde((i / 96) * Math.PI * 2 + 0.03)
      const dd = D_PISTA + 4.2
      const x = b.x + b.nx * dd
      const z = b.z + b.nz * dd
      if (enRecintoAbierto(x, z)) continue
      arbol(piezas, x, z, 0.5)
    }
    // berma central con árboles, la rampa peatonal y los toldos blancos
    const medio = (AVENIDA.z0 + AVENIDA.z1) / 2
    piezas.push(caja(marco([0, 0, medio]), [0, 0.03, 0], [AVENIDA.x1 - AVENIDA.x0, 0.06, 0.7], '#2f4a2c'))
    for (let x = AVENIDA.x0 + 2; x < AVENIDA.x1; x += 3.4) {
      piezas.push(caja(marco([x, 0, medio]), [0, 0.45, 0], [0.12, 0.9, 0.12], '#3b2c20'))
      piezas.push(caja(marco([x, 0, medio], hash(x) * 3), [0, 1.2, 0], [0.9, 0.9, 0.9], '#24402a'))
    }
    piezas.push(caja(marco([-25.5, 0, 35.5], Math.atan2(13, -13)), [0, 0.18, 0], [1.1, 0.36, 19], '#8f897b'))
    for (const [x, z] of [[31, 36], [31, 39.2]]) piezas.push(caja(marco([x, 0, z]), [0, 0.6, 0], [3.4, 1.2, 2.4], '#d9d9d6'))
    const faroles = []
    const postes = []
    for (let i = 0; i < 44; i++) {
      const b = puntoBorde((i / 44) * Math.PI * 2 + 0.07)
      const base = marco([b.x + b.nx * (D_PISTA - 0.3), 0, b.z + b.nz * (D_PISTA - 0.3)], Math.atan2(b.nx, b.nz))
      postes.push(caja(base, [0, 0.9, 0], [0.06, 1.8, 0.06], '#5a5d66'))
      faroles.push(caja(base, [0, 1.8, 0.14], [0.14, 0.05, 0.34]))
    }
    piezas.push(...postes)
    faroles.push(...lamparas)
    return {
      piezas,
      casas,
      torres,
      faroles,
      // todo el terreno de afuera, a nivel de la calle
      terreno: geometriaFranja([FONDO_GRADA + 0.02, -0.01], [FONDO_GRADA + 170, -0.01], 0, Math.PI * 2, 120),
      vereda: geometriaFranja([FONDO_GRADA + 0.3, 0.008], [D_PISTA, 0.008], 0, Math.PI * 2, 200),
      pista: geometriaFranja([D_PISTA, 0.012], [D_PISTA + 2.6, 0.012], 0, Math.PI * 2, 200),
      raya: geometriaFranja([D_PISTA + 1.25, 0.016], [D_PISTA + 1.35, 0.016], 0, Math.PI * 2, 200),
    }
  }, [])
  const ventanas = useMemo(() => texturaVentanas(true), [])
  const fachadas = useMemo(() => [1, 2, 3, 4].map((p) => texturaCasa(p, true)), [])
  const cancha = useMemo(texturaCancha, [])
  const plano = ([x0, x1, z0, z1], y) => ({ position: [(x0 + x1) / 2, y, (z0 + z1) / 2], rotation: [-Math.PI / 2, 0, 0], tam: [x1 - x0, z1 - z0] })
  return (
    <group position={[0, NIVEL_CALLE, 0]}>
      <mesh geometry={terreno}><meshLambertMaterial color="#2a2724" side={THREE.DoubleSide} /></mesh>
      {/* plaza circular del mural */}
      <mesh position={[PLAZA.x, 0.012, PLAZA.z]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[PLAZA.radio, 40]} /><meshLambertMaterial color="#57544d" /></mesh>
      <mesh position={[PLAZA.x, 0.4, PLAZA.z]}><cylinderGeometry args={[PLAZA.radio, PLAZA.radio, 0.8, 40, 1, true, 0.5, Math.PI * 1.5]} /><meshLambertMaterial color="#c9a02c" side={THREE.DoubleSide} /></mesh>
      <mesh geometry={vereda}><meshLambertMaterial color="#4a4741" side={THREE.DoubleSide} /></mesh>
      <mesh geometry={pista}><meshLambertMaterial color="#1c1d21" side={THREE.DoubleSide} /></mesh>
      <mesh geometry={raya}><meshBasicMaterial color="#b89a35" side={THREE.DoubleSide} /></mesh>
      {LOTES.map((l, i) => { const p = plano(l, 0.006); return <mesh key={i} position={p.position} rotation={p.rotation}><planeGeometry args={p.tam} /><meshLambertMaterial color="#24252a" /></mesh> })}
      {CANCHAS.map((l, i) => { const p = plano(l, 0.01); return <mesh key={i} position={p.position} rotation={p.rotation}><planeGeometry args={p.tam} /><meshLambertMaterial map={cancha} /></mesh> })}
      {/* avenida con autos que pasan */}
      <mesh position={[0, 0.006, (AVENIDA.z0 + AVENIDA.z1) / 2]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[AVENIDA.x1 - AVENIDA.x0, AVENIDA.z1 - AVENIDA.z0]} /><meshLambertMaterial color="#1c1d21" /></mesh>
      <Transito eje="x" carriles={[AVENIDA.z0 + 1.2, AVENIDA.z1 - 1.2]} desde={AVENIDA.x0} hasta={AVENIDA.x1} cantidad={22} luces />
      <Buses209 carriles={CARRILES_BUSES_NOCHE} desde={AVENIDA.x0} hasta={AVENIDA.x1} e={0.5} noche />
      <Cajas lista={piezas} />
      <Cajas lista={faroles}><meshBasicMaterial color={[2.2, 2, 1.5]} toneMapped={false} /></Cajas>
      {casas.map((lista, i) => <Casas key={i} lista={lista} mapa={fachadas[i]} noche />)}
      <Casas lista={torres} mapa={ventanas} noche />
    </group>
  )
}

// ---------- De día, afuera de la explanada ----------
// Estas medidas también las usa caminar.js. Van en unidades del mundo.
export const X_REJA = 11 * Math.sin((65 * Math.PI) / 180) // donde está la baranda izquierda de la explanada
export const PUERTA_AFUERA = { z0: 3.2, z1: 5.2 } // hueco de la reja por donde se entra
export const ESTACIONAMIENTO = { x0: -35.3, x1: -10.6, z0: -10, z1: 7.2 }
export const FILAS_AUTOS = { x0: -33.4, x1: -12.2, centros: [-7.6, -3.0, 1.3], medio: 1.65 }
const E = 2.05 // un auto del estadio, a escala de la explanada
const CALLE = { x0: -45.5, x1: -37.5, z0: -13.5, z1: 3.5 } // calle de acceso: de la avenida a la plazuela
const AVENIDA_DIA = { z0: -22.5, z1: -13.5, medio: -18 } // la avenida grande, paralela a la fachada
const CERCO = { x0: -36.4, x1: 50, z: -11 } // reja del recinto
const FIN_FACHADA = { x0: -78, x1: 48, z: 8, alto: 16.45 }
const GRANATE = '#8a1f2e'
const CREMA = '#efe3c4'
const COLORES_CASA = ['#b5653f', '#c9a58a', '#d9cdb8', '#a65a3c', '#e2d6a8', '#9fb3b8', '#d8a48f', '#c7c2b8', '#b87352', '#cfd8c0']

// Los cerros de Ate rodean el estadio por atrás y por los costados: [x, z, alto, radio].
// Solo detrás de Oriente (+z en esta escena): al frente, al Norte y al Sur es ciudad.
const BULTOS = [
  [-75, 128, 58, 52], [0, 136, 76, 60], [72, 128, 66, 54], [-150, 158, 46, 52], [150, 158, 50, 56],
  [-40, 190, 80, 70], [60, 196, 84, 72],
]
const CORTE = Math.exp(-2.24)
function alturaCerro(x, z) {
  let h = 0
  for (const [bx, bz, alto, r] of BULTOS) {
    const d2 = ((x - bx) ** 2 + (z - bz) ** 2) / (r * r)
    if (d2 < 1.4) h += (alto * (Math.exp(-d2 * 1.6) - CORTE)) / (1 - CORTE)
  }
  // quebradas: sin esto quedan como domos lisos
  return h <= 0 ? 0 : h * (0.84 + 0.16 * Math.sin(x * 0.11 + Math.sin(z * 0.07) * 2.2) * Math.cos(z * 0.09 + x * 0.03))
}

function geometriaCerros() {
  const g = new THREE.PlaneGeometry(640, 640, 150, 150)
  g.rotateX(-Math.PI / 2)
  const pos = g.attributes.position
  const colores = new Float32Array(pos.count * 3)
  const tierra = new THREE.Color('#9d9480')
  const roca = new THREE.Color('#7f7665')
  const c = new THREE.Color()
  for (let i = 0; i < pos.count; i++) {
    const h = alturaCerro(pos.getX(i), pos.getZ(i))
    pos.setY(i, h > 0 ? h : -0.6)
    c.copy(tierra).lerp(roca, Math.min(1, h / 55) * 0.7 + hash(i * 0.37) * 0.3)
    colores.set([c.r, c.g, c.b], i * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(colores, 3))
  g.computeVertexNormals()
  return g
}

// Fachada de una casa: ventanas por piso y la puerta abajo.
function texturaCasa(pisos, noche = false) {
  const c = document.createElement('canvas')
  c.width = 64
  c.height = 32 * pisos
  const g = c.getContext('2d')
  g.fillStyle = noche ? '#2b2c33' : '#ffffff'
  g.fillRect(0, 0, c.width, c.height)
  for (let f = 0; f < pisos; f++) {
    const y = f * 32
    g.fillStyle = noche ? '#222329' : '#d6d2c8'
    g.fillRect(0, y, 64, 2)
    const abajo = f === pisos - 1
    for (let col = 0; col < 3; col++) {
      if (abajo && col === 0) { g.fillStyle = noche ? '#17130f' : '#5a4636'; g.fillRect(7, y + 9, 12, 23); continue }
      const clara = hash(pisos * 31 + f * 7 + col) < (noche ? 0.42 : 0.3)
      g.fillStyle = noche ? (clara ? '#ffd98a' : '#0d0e12') : (clara ? '#7f93a3' : '#46525f')
      g.fillRect(6 + col * 20, y + 9, 13, 13)
    }
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

// Cajas con ventanas solo en los costados (el techo queda liso).
function Casas({ lista, mapa, noche = false }) {
  if (!lista.length) return null
  const techo = (i) => i === 2 || i === 3
  return (
    <Cajas lista={lista}>
      {[0, 1, 2, 3, 4, 5].map((i) => (noche
        ? <meshLambertMaterial key={i} attach={`material-${i}`} color={techo(i) ? '#3a3a40' : '#ffffff'} map={techo(i) ? null : mapa} emissiveMap={techo(i) ? null : mapa} emissive={techo(i) ? '#000000' : '#ffffff'} emissiveIntensity={0.85} />
        : <meshLambertMaterial key={i} attach={`material-${i}`} map={techo(i) ? null : mapa} />))}
    </Cajas>
  )
}

function arbol(lista, x, z, e = 1, y = 0) {
  const base = marco([x, y, z], hash(x * 3.1 + z) * 3, 0, e)
  lista.push(caja(base, [0, 1.1, 0], [0.26, 2.2, 0.26], '#5b4330'))
  lista.push(caja(base, [0, 2.9, 0], [2.1, 1.7, 2.1], '#3f6b3a'))
  lista.push(caja(base, [0.15, 3.9, -0.1], [1.3, 0.9, 1.3], '#4f7f45'))
}

function poste(lista, x, z, giro) {
  const base = marco([x, 0, z], giro)
  lista.push(caja(base, [0, 2.6, 0], [0.14, 5.2, 0.14], '#6d7078'))
  lista.push(caja(base, [-0.7, 5.2, 0], [1.6, 0.1, 0.3], '#6d7078'))
}

function bus(lista, x, z, giro, color) {
  const base = marco([x, 0, z], giro, 0, 0.7)
  lista.push(caja(base, [0, 0.35, 0], [8.2, 0.5, 2.1], '#15161a'))
  lista.push(caja(base, [0, 1.6, 0], [8.8, 2.2, 2.3], color))
  lista.push(caja(base, [0, 2.0, 0], [8.2, 0.8, 2.34], '#1e2a36'))
  lista.push(caja(base, [0, 2.78, 0], [8.8, 0.16, 2.3], '#f1efe7'))
}

// Reja del recinto: murito crema y barrotes granates. Va de a a b sobre el eje dado.
function reja(lista, eje, fijo, a, b, huecos = []) {
  for (let s = a; s <= b; s += 0.42) {
    if (huecos.some(([h0, h1]) => s > h0 && s < h1)) continue
    const pos = eje === 'x' ? [s, 0, fijo] : [fijo, 0, s]
    const base = marco(pos)
    lista.push(caja(base, [0, 1.45, 0], [0.07, 1.9, 0.07], GRANATE))
    if (Math.round((s - a) / 0.42) % 10 === 0) lista.push(caja(base, [0, 1.3, 0], [0.34, 2.6, 0.34], CREMA))
  }
  const tramos = []
  let ini = a
  for (const [h0, h1] of [...huecos].sort((p, q) => p[0] - q[0])) { tramos.push([ini, h0]); ini = h1 }
  tramos.push([ini, b])
  for (const [t0, t1] of tramos) {
    const medio = (t0 + t1) / 2
    const largo = t1 - t0
    const base = marco(eje === 'x' ? [medio, 0, fijo] : [fijo, 0, medio])
    const tam = (alto, grueso) => (eje === 'x' ? [largo, alto, grueso] : [grueso, alto, largo])
    lista.push(caja(base, [0, 0.3, 0], tam(0.6, 0.24), CREMA))
    lista.push(caja(base, [0, 2.36, 0], tam(0.08, 0.1), GRANATE))
  }
}

const CARRILES_AUTOS_DIA = [AVENIDA_DIA.medio + 2.3, AVENIDA_DIA.medio - 2.3]
const CARRILES_BUSES_DIA = [[AVENIDA_DIA.medio + 3.5, 1], [AVENIDA_DIA.medio - 3.5, -1]]
const BUSES_CALLE = [[CALLE.x1 - 1.4, -6.5, '#c8323c'], [CALLE.x0 + 1.4, -1.5, '#f1efe7']]
const PUESTOS = [[-18.5, '#c8323c'], [-24.5, '#f2c230'], [-30, '#2f6fb0']]

// Los autos estacionados: la misma lista sirve para dibujarlos y para chocar con ellos.
const CAJONES = []
const AUTOS_DIA = []
{
  let n = 50
  for (const [x0, x1] of [[FILAS_AUTOS.x0, FILAS_AUTOS.x1], [13.5, 46]]) {
    for (let x = x0 + 0.9; x < x1; x += 1.75) {
      CAJONES.push(x)
      for (const z of FILAS_AUTOS.centros) {
        n++
        if (hash(n * 1.9) < 0.28) continue
        AUTOS_DIA.push({ x, z: z + (hash(n * 6.1) - 0.5) * 0.2, giro: (Math.PI / 2) * (hash(n * 8.3) < 0.5 ? 1 : -1), color: COLORES_AUTO[Math.floor(hash(n * 3.1) * COLORES_AUTO.length)] })
      }
    }
  }
}
// Hasta dónde se puede caminar afuera, y lo que no se atraviesa: [x0, x1, z0, z1].
export const LIMITE_AFUERA = { x0: -77, x1: 49.3, z0: AVENIDA_DIA.z1 + 0.3, z1: 7.1 }
export const CAJAS_AFUERA = [
  [CERCO.x0 - 0.3, CERCO.x1 + 0.3, CERCO.z - 0.3, CERCO.z + 0.3], // reja hacia la avenida
  [CERCO.x0 - 0.3, CERCO.x0 + 0.3, CERCO.z - 0.3, -2.6], // reja hacia la calle, con el portón abierto
  [CERCO.x0 - 0.3, CERCO.x0 + 0.3, 2.2, 7.6],
  [CERCO.x0 - 1.35, CERCO.x0 + 0.95, 2.25, 4.55], // caseta
  [-400, CALLE.x0 - 3.1, -7.5, 0.5], // la manzana de casas frente a la calle
  ...AUTOS_DIA.map((a) => [a.x - 0.95, a.x + 0.95, a.z - 1.85, a.z + 1.85]),
  ...BUSES_CALLE.map(([x, z]) => [x - 1.1, x + 1.1, z - 3.4, z + 3.4]),
  ...PUESTOS.map(([x]) => [x - 1.35, x + 1.35, 5.95, 7.6]),
]

// Buses del Corredor Rojo (ruta 209) que pasan por la avenida. carriles: [z, sentido].
function Buses209({ carriles, desde, hasta, e = 1, noche = false }) {
  const refs = useRef([])
  const buses = useMemo(() => carriles.flatMap(([z, sentido], c) => [0, 1].map((i) => ({ z, sentido, salida: (i + c * 0.37) / 2, rapidez: (9 + c * 1.5 + i) * e }))), [carriles, e])
  useFrame((state) => {
    const largo = hasta - desde
    buses.forEach((b, i) => {
      const avance = (b.salida * largo + state.clock.elapsedTime * b.rapidez) % largo
      refs.current[i]?.position.set(b.sentido > 0 ? desde + avance : hasta - avance, 0, b.z)
    })
  })
  const blanco = noche ? '#fff6d8' : '#ffffff'
  return buses.map((b, i) => (
    <group key={i} ref={(g) => { refs.current[i] = g }} rotation={[0, b.sentido > 0 ? 0 : Math.PI, 0]} scale={0.7 * e}>
      <mesh position={[0, 0.35, 0]}><boxGeometry args={[8.4, 0.5, 2.1]} /><meshLambertMaterial color="#15161a" /></mesh>
      {[-2.9, 2.9].map((x) => <mesh key={x} position={[x, 0.42, 0]}><boxGeometry args={[1, 0.84, 2.42]} /><meshLambertMaterial color="#0b0b0d" /></mesh>)}
      <mesh position={[0, 1.7, 0]}><boxGeometry args={[9, 2.3, 2.35]} /><meshLambertMaterial color="#d3121c" /></mesh>
      <mesh position={[0, 2.1, 0]}><boxGeometry args={[8.3, 0.8, 2.39]} />{noche ? <meshBasicMaterial color="#ffe2a0" /> : <meshLambertMaterial color="#1e2a36" />}</mesh>
      <mesh position={[0, 2.92, 0]}><boxGeometry args={[9, 0.14, 2.35]} /><meshLambertMaterial color="#f1efe7" /></mesh>
      {/* letrero de ruta al frente y números a los costados */}
      <mesh position={[4.5, 2.5, 0]}><boxGeometry args={[0.06, 0.5, 1.7]} /><meshBasicMaterial color="#0b0b0d" /></mesh>
      <Text position={[4.54, 2.5, 0]} rotation={[0, Math.PI / 2, 0]} fontSize={0.4} color="#ffb21a" anchorX="center" anchorY="middle" letterSpacing={0.08}>209</Text>
      {[1, -1].map((lado) => (
        <group key={lado} position={[0, 1.15, lado * 1.185]} rotation={[0, lado > 0 ? 0 : Math.PI, 0]}>
          <Text position={[lado * 2.9, 0.05, 0]} fontSize={0.72} color={blanco} anchorX="center" anchorY="middle">209</Text>
          <Text position={[lado * -0.8, 0.05, 0]} fontSize={0.34} color={blanco} anchorX="center" anchorY="middle" letterSpacing={0.1}>CORREDOR ROJO</Text>
        </group>
      ))}
    </group>
  ))
}

// Mirando el estadio desde la avenida, a la izquierda (+x) queda el Norte: canchas
// auxiliares, la Arena Monumental y, más allá, almacenes y fábricas.
const CANCHAS_DIA = [[58, 98, 14, 34], [58, 98, 38, 58]]
const ARENA_DIA = { x: 75, z: -0.5, ancho: 32, fondo: 17, alto: 9 }
const esIndustrial = (x, z) => (x > 104 && z > CERCO.z) || (x > 70 && z < AVENIDA_DIA.z0 - 4)

// ¿Aquí puede haber una manzana de casas? (fuera del recinto, de la avenida y de la calle)
function hayBarrio(x, z) {
  if (z > AVENIDA_DIA.z0 - 4 && z < CERCO.z + 0.5) return false
  if (esIndustrial(x, z) || (x > 50 && z > CERCO.z)) return false
  if (z <= AVENIDA_DIA.z0 - 4) return true
  if (x < -84) return true
  return x < CALLE.x0 - 3.5 && z < 2
}

export function Afuera() {
  const { piezas, casas, torres } = useMemo(() => {
    const piezas = []
    // dos playas de estacionamiento: la de la entrada y otra al otro lado de la explanada
    CAJONES.forEach((x) => FILAS_AUTOS.centros.forEach((z) => piezas.push(caja(marco([x - 0.87, 0, z]), [0, 0.01, 0], [0.07, 0.02, 3.2], '#e8e6df'))))
    AUTOS_DIA.forEach((a) => auto(piezas, a.x, a.z, a.giro, a.color, E))
    // reja del recinto, con el portón de autos abierto hacia la calle
    reja(piezas, 'x', CERCO.z, CERCO.x0, CERCO.x1)
    reja(piezas, 'z', CERCO.x0, CERCO.z, 7.6, [[-2.6, 2.2]])
    reja(piezas, 'z', CERCO.x1, CERCO.z, 7.6)
    piezas.push(caja(marco([CERCO.x0 - 0.2, 0, 3.4]), [0, 1.3, 0], [1.7, 2.6, 1.7], CREMA)) // caseta
    piezas.push(caja(marco([CERCO.x0 - 0.2, 0, 3.4]), [0, 2.7, 0], [2.1, 0.16, 2.1], GRANATE))
    piezas.push(caja(marco([CERCO.x0 - 0.2, 0, 3.4]), [0, 1.7, 0], [1.74, 0.7, 1.2], '#1e2a36'))
    // costados del estadio: la fachada no termina en el aire
    for (const x of [FIN_FACHADA.x0, FIN_FACHADA.x1]) {
      const base = marco([x, 0, FIN_FACHADA.z + 35])
      piezas.push(caja(base, [0, FIN_FACHADA.alto / 2, 0], [1.2, FIN_FACHADA.alto, 70], '#e6dcc4'))
      for (let p = 0; p < 7; p++) piezas.push(caja(base, [x < 0 ? -0.62 : 0.62, 5.4 + p * 1.75, 0], [0.06, 0.62, 70], '#23262d'))
    }

    // calle de acceso: rayas, veredas, postes y árboles
    const xCalle = (CALLE.x0 + CALLE.x1) / 2
    for (let z = CALLE.z0 + 1.5; z <= CALLE.z1 - 1; z += 3.2) piezas.push(caja(marco([xCalle, 0, z]), [0, 0.012, 0], [0.14, 0.02, 1.5], '#f1efe7'))
    for (const x of [CALLE.x1 + 0.55, CALLE.x0 - 0.8]) piezas.push(caja(marco([x, 0, (CERCO.z + 3.5) / 2]), [0, 0.07, 0], [x > xCalle ? 1.1 : 1.6, 0.14, 3.5 - CERCO.z], '#aaa79f'))
    for (const z of [-8, 0]) poste(piezas, CALLE.x1 + 0.5, z, 0)
    for (const z of [-9, -4.5, 0]) arbol(piezas, CALLE.x0 - 0.9, z, 1.15)
    BUSES_CALLE.forEach(([x, z, color]) => bus(piezas, x, z, Math.PI / 2, color))

    // avenida: veredas, berma con árboles, rayas, postes y paraderos
    for (const [z, ancho] of [[AVENIDA_DIA.z1 + 1.15, 2.3], [AVENIDA_DIA.z0 - 1.15, 2.3]]) piezas.push(caja(marco([0, 0, z]), [0, 0.07, 0], [460, 0.14, ancho], '#aaa79f'))
    piezas.push(caja(marco([0, 0, AVENIDA_DIA.medio]), [0, 0.09, 0], [460, 0.18, 1.3], '#6f8a5a'))
    for (let x = -216; x <= 216; x += 9) {
      if (Math.abs(x - xCalle) > 7) arbol(piezas, x + 2, AVENIDA_DIA.medio, 1.25)
      for (const z of [AVENIDA_DIA.medio + 2.3, AVENIDA_DIA.medio - 2.3]) piezas.push(caja(marco([x, 0, z]), [0, 0.012, 0], [3.4, 0.02, 0.13], '#f1efe7'))
    }
    for (let x = -210; x <= 210; x += 21) {
      poste(piezas, x, AVENIDA_DIA.z1 + 0.5, -Math.PI / 2)
      poste(piezas, x + 10, AVENIDA_DIA.z0 - 0.5, Math.PI / 2)
      if (Math.abs(x - xCalle) > 8) arbol(piezas, x + 5, AVENIDA_DIA.z1 + 1.5, 1.05)
      arbol(piezas, x - 4, AVENIDA_DIA.z0 - 1.6, 1.05)
    }
    for (const x of [-22, 24]) { // paraderos
      const base = marco([x, 0, AVENIDA_DIA.z1 + 1.3])
      piezas.push(caja(base, [0, 2.5, 0], [5, 0.12, 1.5], GRANATE))
      piezas.push(caja(base, [0, 1.3, 0.7], [5, 2.3, 0.06], '#9fb3b8'))
      for (const px of [-2.4, 2.4]) piezas.push(caja(base, [px, 1.25, -0.6], [0.08, 2.5, 0.08], '#6d7078'))
      piezas.push(caja(base, [0, 0.5, 0.35], [3.6, 0.1, 0.45], '#8d8f96'))
      peaton(piezas, x - 1, AVENIDA_DIA.z1 + 0.9, Math.PI, CREMA, 1.75)
      peaton(piezas, x + 1.3, AVENIDA_DIA.z1 + 1.0, Math.PI, GRANATE, 1.75)
    }
    // paneles publicitarios sobre la avenida
    for (const [x, color] of [[-2, GRANATE], [58, '#f2c230']]) {
      const base = marco([x, 0, AVENIDA_DIA.z0 - 3])
      piezas.push(caja(base, [0, 4, 0], [0.5, 8, 0.5], '#6d7078'))
      piezas.push(caja(base, [0, 9.6, 0], [11, 4, 0.4], '#f1efe7'))
      piezas.push(caja(base, [0, 9.6, 0.22], [10.5, 3.5, 0.05], color))
    }
    // árboles del recinto, contra la reja
    for (let x = CERCO.x0 + 3; x < CERCO.x1; x += 7.5) if (Math.abs(x) > 12 && x > -29) arbol(piezas, x, CERCO.z + 0.7, 0.95)

    // gente: hinchas que van llegando, y un par de puestos como los de la avenida
    const hinchas = [[-13.5, 4.6, 1.2], [-15.2, 3.7, 1.8], [-19, 5.6, -1.4], [-22.5, 3.3, 0.6], [-31, 4.4, 1.5], [-29.8, 5.2, 1.3], [-12.4, 6.6, 3], [-16.8, 6.7, 2.6], [-26, 6.5, -2.2], [-34.6, 0.5, 1.6], [-34.4, -5.2, 1.9], [-11.4, -1, -1.2],
      [-40, 5.2, 0.4], [-43, 6.1, 2.2], [-50, 5.5, 1], [-52.5, 6.4, -1], [-37.2, -4, 0.2], [-37, -9.2, 3], [-58, 6, 1.4], [-36.9, 1, 1.5], [20, 6.3, 0.3], [27, 5.8, 2], [33.5, 6.6, -1]]
    hinchas.forEach(([x, z, giro], i) => peaton(piezas, x, z, giro, i % 3 === 0 ? GRANATE : i % 3 === 1 ? CREMA : '#f6f3ea', 1.75))
    for (const [x, color] of PUESTOS) {
      const base = marco([x, 0, 6.75])
      piezas.push(caja(base, [0, 0.45, 0], [1.9, 0.9, 0.8], '#f1efe7'))
      piezas.push(caja(base, [0, 2.1, -0.1], [2.3, 0.12, 1.5], color))
      for (const px of [-1.05, 1.05]) piezas.push(caja(base, [px, 1.05, 0.5], [0.06, 2.1, 0.06], '#8d8f96'))
      peaton(piezas, x, 7.25, Math.PI, '#2b2d42', 1.75)
    }
    // arco de ingreso a la explanada
    for (const x of [-X_REJA, X_REJA]) {
      for (const z of [PUERTA_AFUERA.z0 - 0.25, PUERTA_AFUERA.z1 + 0.25]) piezas.push(caja(marco([x, 0, z]), [0, 1.9, 0], [0.5, 3.8, 0.5], GRANATE))
      piezas.push(caja(marco([x, 0, (PUERTA_AFUERA.z0 + PUERTA_AFUERA.z1) / 2]), [0, 3.6, 0], [0.6, 0.8, 3], CREMA))
    }

    // el barrio: manzanas de casas pegadas, de 1 a 4 pisos, con su tanque en el techo
    const casas = [[], [], [], []]
    const casa = (x, z, ancho, fondo, pisos, y, semilla) => {
      const alto = pisos * 2.7 + 0.3
      casas[pisos - 1].push(caja(marco([x, y, z]), [0, alto / 2 - 1.5, 0], [ancho, alto + 3, fondo], COLORES_CASA[Math.floor(hash(semilla * 2.3) * COLORES_CASA.length)]))
      if (hash(semilla * 9.1) < 0.4) piezas.push(caja(marco([x, y + alto, z]), [ancho * 0.2, 0.55, fondo * 0.15], [0.9, 1.1, 0.9], '#1c1d21'))
      if (hash(semilla * 4.7) < 0.3) piezas.push(caja(marco([x, y + alto, z]), [0, 0.45, -fondo * 0.25], [ancho * 0.9, 0.9, 0.12], '#b5653f')) // muro a medio construir
    }
    let k = 0
    for (let bx = -228; bx < 228; bx += 31) {
      for (let bz = -196; bz < 196; bz += 21) {
        for (const fila of [0, 1]) {
          const z = bz + 3.5 + fila * 7
          let x = bx
          while (x < bx + 24) {
            k++
            const ancho = 4 + hash(k * 1.3) * 2.6
            const cx = x + ancho / 2
            x += ancho
            if (!hayBarrio(cx, z) || hash(k * 5.9) < 0.05) continue
            if (alturaCerro(cx, z) > 0.4) continue
            casa(cx, z, ancho - 0.06, 7, 1 + Math.floor(hash(k * 3.7) ** 1.5 * 4), 0, k)
          }
        }
      }
    }
    // Arena Monumental, pegada a la avenida
    const arena = marco([ARENA_DIA.x, 0, ARENA_DIA.z])
    piezas.push(caja(arena, [0, ARENA_DIA.alto / 2, 0], [ARENA_DIA.ancho, ARENA_DIA.alto, ARENA_DIA.fondo], '#3b3d45'))
    piezas.push(caja(arena, [0, ARENA_DIA.alto + 0.3, 0], [ARENA_DIA.ancho + 1, 0.6, ARENA_DIA.fondo + 1], GRANATE))
    piezas.push(caja(arena, [0, 1.6, -ARENA_DIA.fondo / 2 - 0.05], [9, 3.2, 0.1], '#15161a'))
    // rejas de las canchas auxiliares
    for (const [x0, x1, z0, z1] of CANCHAS_DIA) {
      for (let x = x0 - 1; x <= x1 + 1; x += 6) for (const z of [z0 - 1, z1 + 1]) piezas.push(caja(marco([x, 0, z]), [0, 2, 0], [0.12, 4, 0.12], '#7d8088'))
      for (const z of [z0 - 1, z1 + 1]) piezas.push(caja(marco([(x0 + x1) / 2, 0, z]), [0, 4, 0], [x1 - x0 + 2, 0.08, 0.08], '#7d8088'))
    }
    // zona industrial: naves de almacenes y fábricas
    for (let bx = 70; bx < 240; bx += 33) {
      for (let bz = -196; bz < 120; bz += 25) {
        k++
        const x = bx + 13
        const z = bz + 9.5
        if (!esIndustrial(x - 13, z) || (z > AVENIDA_DIA.z0 - 14 && z < CERCO.z + 10) || alturaCerro(x, z) > 0 || hash(k * 2.1) < 0.1) continue
        const alto = 7 + hash(k * 4.3) * 4
        const base = marco([x, 0, z])
        piezas.push(caja(base, [0, alto / 2, 0], [27, alto, 19], ['#b9bcc2', '#9aa7b5', '#c9c2b0', '#a8a39a'][k % 4]))
        piezas.push(caja(base, [0, alto + 0.25, 0], [27.6, 0.5, 4.5], '#7f8690')) // cumbrera
        piezas.push(caja(base, [-6, 2.2, -9.55], [5, 4.4, 0.1], '#3c4048')) // portón
        piezas.push(caja(base, [6, 2.2, 9.55], [5, 4.4, 0.1], '#3c4048'))
      }
    }
    // unos pocos edificios, sobre la avenida
    const torres = []
    for (const [x, alto] of [[-150, 20], [-96, 26], [-64, 17], [36, 22]]) {
      torres.push(caja(marco([x, 0, AVENIDA_DIA.z0 - 9.5]), [0, alto / 2, 0], [13, alto, 11], COLORES_EDIFICIO[Math.abs(x) % COLORES_EDIFICIO.length]))
    }
    return { piezas, casas, torres }
  }, [])
  const ventanas = useMemo(() => texturaVentanas(false), [])
  const fachadas = useMemo(() => [1, 2, 3, 4].map((p) => texturaCasa(p)), [])
  const cerros = useMemo(geometriaCerros, [])
  const cancha = useMemo(texturaCancha, [])
  const xCalle = (CALLE.x0 + CALLE.x1) / 2
  const plano = (x, z, ancho, largo, y, color) => (
    <mesh position={[x, y, z]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[ancho, largo]} /><meshLambertMaterial color={color} /></mesh>
  )
  return (
    <group>
      {/* suelo de la ciudad (tierra y pistas de barrio) y los cerros */}
      {plano(0, 0, 900, 900, -0.04, '#6f6d68')}
      <mesh geometry={cerros}><meshLambertMaterial vertexColors flatShading /></mesh>
      {/* calle de acceso, avenida y plazuela frente a las puertas */}
      {plano(xCalle, (CALLE.z0 + CALLE.z1) / 2, CALLE.x1 - CALLE.x0, CALLE.z1 - CALLE.z0, 0.006, '#4d4e52')}
      {plano(0, (AVENIDA_DIA.z0 + AVENIDA_DIA.z1) / 2, 460, AVENIDA_DIA.z1 - AVENIDA_DIA.z0, 0.005, '#47484c')}
      {plano((FIN_FACHADA.x0 + CERCO.x0) / 2, 5.75, CERCO.x0 - FIN_FACHADA.x0, 4.5, 0.008, '#b3afa5')}
      {CANCHAS_DIA.map(([x0, x1, z0, z1]) => (
        <mesh key={z0} position={[(x0 + x1) / 2, 0.01, (z0 + z1) / 2]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[x1 - x0, z1 - z0]} /><meshLambertMaterial map={cancha} /></mesh>
      ))}
      <Text position={[ARENA_DIA.x, ARENA_DIA.alto - 2.2, ARENA_DIA.z - ARENA_DIA.fondo / 2 - 0.08]} rotation={[0, Math.PI, 0]} fontSize={1.7} color={CREMA} anchorX="center" anchorY="middle" letterSpacing={0.12}>ARENA MONUMENTAL</Text>
      <Transito eje="x" carriles={CARRILES_AUTOS_DIA} desde={-220} hasta={220} cantidad={12} e={E} />
      <Buses209 carriles={CARRILES_BUSES_DIA} desde={-220} hasta={220} />
      <Text position={[X_REJA + 0.32, 3.6, (PUERTA_AFUERA.z0 + PUERTA_AFUERA.z1) / 2]} rotation={[0, Math.PI / 2, 0]} fontSize={0.36} color={GRANATE} anchorX="center" anchorY="middle" letterSpacing={0.12}>INGRESO</Text>
      <Cajas lista={piezas} />
      {casas.map((lista, i) => <Casas key={i} lista={lista} mapa={fachadas[i]} />)}
      <Casas lista={torres} mapa={ventanas} />
      <Text position={[-2, 9.6, AVENIDA_DIA.z0 - 3 + 0.27]} fontSize={1.9} color={CREMA} anchorX="center" anchorY="middle" letterSpacing={0.1}>Y DALE U</Text>
      <Text position={[-X_REJA - 0.32, 3.6, (PUERTA_AFUERA.z0 + PUERTA_AFUERA.z1) / 2]} rotation={[0, -Math.PI / 2, 0]} fontSize={0.36} color={GRANATE} anchorX="center" anchorY="middle" letterSpacing={0.12}>INGRESO</Text>
      <Text position={[-23, 0.03, 4.2]} rotation={[-Math.PI / 2, 0, -Math.PI / 2]} fontSize={0.9} color="#f1efe7" anchorX="center" anchorY="middle" letterSpacing={0.2}>INGRESO</Text>
    </group>
  )
}
