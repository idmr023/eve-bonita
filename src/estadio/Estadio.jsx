import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html, Text, useCursor } from '@react-three/drei'
import * as THREE from 'three'
import { useCountdown } from '../hooks/useCountdown'
import { getProximoDomingo1630 } from '../data/contenido'
import { Copias, marco } from './instancias'

// Estadio estilizado, inspirado en el Monumental: dos bandejas de gradas en crema
// y granate con la franja de palcos en medio, todo alrededor de un campo de juego.

// Borde interior de las gradas: un "rectángulo redondeado" (superelipse).
// Tamaño de todo el estadio. Las medidas de abajo son sin escalar; el grupo
// del estadio, los límites para caminar y las vistas de cámara se multiplican por esto.
export const ESCALA_ESTADIO = 2.5

export const A0 = 13.5
export const B0 = 9.5
const EXP = 4

const COLORES = {
  muro: '#d8d0bf',
  crema: '#cfc7b2',
  crema2: '#c4bca6',
  contraCrema: '#a39b87',
  // toda la tribuna es crema/gris, como en el Monumental real
  asiento: '#c4bdab',
  asiento2: '#b9b2a0',
  contraAsiento: '#989282',
  granate: '#8a1f2e',
  granate2: '#741826',
  contraGranate: '#4e111b',
  palcos: '#cfc6b3',
  fachada: '#c4b99f',
}

function puntoSuperelipse(t, a = A0, b = B0) {
  const c = Math.cos(t)
  const s = Math.sin(t)
  return [a * Math.sign(c) * Math.abs(c) ** (2 / EXP), b * Math.sign(s) * Math.abs(s) ** (2 / EXP)]
}

// Punto del borde y su normal hacia afuera del estadio.
export function puntoBorde(t) {
  const [x, z] = puntoSuperelipse(t)
  const e = 1e-3
  const [x1, z1] = puntoSuperelipse(t - e)
  const [x2, z2] = puntoSuperelipse(t + e)
  const tx = x2 - x1
  const tz = z2 - z1
  const l = Math.hypot(tx, tz) || 1
  return { x, z, nx: tz / l, nz: -tx / l }
}

// Anillo de palcos, como en el Monumental: 22 edificios de 7 pisos que rodean
// el estadio por encima de las tribunas.
export const NIVELES_PALCOS = 7
export const EDIFICIOS_PALCOS = 22
export const ALTO_PALCOS = NIVELES_PALCOS * 0.6
const FONDO_PALCOS = 2.6
const ALTA = { d: 0, h: 0 } // dónde arranca la bandeja alta (se llena al armar el perfil)

// Corte transversal de la tribuna: lista de tramos (distancia al borde, altura).
const PERFIL = (() => {
  const tramos = []
  let d = 0
  let h = 0
  const linea = (nd, nh, color) => {
    tramos.push({ a: [d, h], b: [nd, nh], c: new THREE.Color(COLORES[color]) })
    d = nd
    h = nh
  }
  linea(0, 0.7, 'muro')
  linea(0.4, 0.7, 'muro')
  for (let i = 0; i < 9; i++) { // primera bandeja
    linea(d, h + 0.32, 'contraAsiento')
    linea(d + 0.48, h, i % 2 ? 'asiento' : 'asiento2')
  }
  linea(d + 0.3, h, 'muro') // pasillo entre bandejas
  linea(d, h + 0.5, 'muro')
  linea(d + 0.5, h, 'muro')
  ALTA.d = d
  ALTA.h = h
  for (let i = 0; i < 13; i++) { // segunda bandeja
    linea(d, h + 0.4, 'contraCrema')
    linea(d + 0.46, h, i % 2 ? 'crema' : 'crema2')
  }
  linea(d + 0.3, h, 'muro')
  linea(d, h + ALTO_PALCOS, 'palcos') // frente de los edificios de palcos
  linea(d + FONDO_PALCOS, h, 'muro') // azotea
  linea(d, 0, 'fachada') // fachada exterior
  return tramos
})()

export const FONDO_GRADA = PERFIL[PERFIL.length - 1].a[0] // ~11.8
const TRAMO_PALCOS = PERFIL.find((s) => s.c.equals(new THREE.Color(COLORES.palcos)))
export const D_PALCOS = TRAMO_PALCOS.a[0]
export const H_PALCOS = TRAMO_PALCOS.a[1]
export const ALTO_GRADA = PERFIL[PERFIL.length - 2].b[1] // azotea de los palcos
// El Monumental está hundido: la calle queda casi a la altura del primer piso de
// palcos, así que por fuera solo se ven los edificios saliendo del suelo.
export const NIVEL_CALLE = H_PALCOS - 0.7

// ---------- Reparto en 22 edificios ----------
// Los edificios se separan por núcleos de escaleras. Sus límites se guardan como
// ángulos (T_NUCLEOS) para que el frente y la fachada de atrás coincidan.
const N_ARCO = 2400
const puntoAnillo = (t, d) => {
  const b = puntoBorde(t)
  return { x: b.x + b.nx * d, z: b.z + b.nz * d, nx: b.nx, nz: b.nz }
}
function arcos(d) {
  const s = [0]
  let a = puntoAnillo(0, d)
  for (let i = 1; i <= N_ARCO; i++) {
    const p = puntoAnillo((i / N_ARCO) * Math.PI * 2, d)
    s.push(s[i - 1] + Math.hypot(p.x - a.x, p.z - a.z))
    a = p
  }
  return s
}
function indiceEn(s, v) {
  const largo = s[N_ARCO]
  v = ((v % largo) + largo) % largo
  let lo = 0
  let hi = N_ARCO
  while (lo < hi) {
    const m = (lo + hi) >> 1
    if (s[m] < v) lo = m + 1
    else hi = m
  }
  return lo
}
// El corrimiento de 0.25 evita que un núcleo caiga justo en el centro de una tribuna.
export const T_NUCLEOS = (() => {
  const s = arcos(D_PALCOS)
  return Array.from({ length: EDIFICIOS_PALCOS }, (_, k) => (indiceEn(s, ((k + 0.25) * s[N_ARCO]) / EDIFICIOS_PALCOS) / N_ARCO) * Math.PI * 2)
})()
// Puntos repartidos parejo dentro de cada edificio, a distancia d del borde del campo.
// Devuelve una lista por edificio; cada punto trae su posición y la normal hacia afuera.
export function repartirEnEdificios(d, ancho, margen) {
  const s = arcos(d)
  const iDe = (t) => Math.round((t / (Math.PI * 2)) * N_ARCO)
  return T_NUCLEOS.map((tA, k) => {
    const sA = s[iDe(tA)]
    const sB = k + 1 < EDIFICIOS_PALCOS ? s[iDe(T_NUCLEOS[k + 1])] : s[N_ARCO] + s[iDe(T_NUCLEOS[0])]
    const util = sB - sA - 2 * margen
    const n = Math.max(1, Math.floor(util / ancho))
    return Array.from({ length: n }, (_, j) => puntoAnillo((indiceEn(s, sA + margen + ((j + 0.5) * util) / n) / N_ARCO) * Math.PI * 2, d))
  })
}

function geometriaSector(t0, t1, pasos = 48) {
  const muestras = Array.from({ length: pasos + 1 }, (_, i) => puntoBorde(t0 + ((t1 - t0) * i) / pasos))
  const pos = []
  const col = []
  const v = (m, [d, h]) => [m.x + m.nx * d, h, m.z + m.nz * d]
  for (let i = 0; i < pasos; i++) {
    const m0 = muestras[i]
    const m1 = muestras[i + 1]
    for (const s of PERFIL) {
      const a0 = v(m0, s.a)
      const a1 = v(m1, s.a)
      const b1 = v(m1, s.b)
      const b0 = v(m0, s.b)
      pos.push(...a0, ...a1, ...b1, ...a0, ...b1, ...b0)
      for (let k = 0; k < 6; k++) col.push(s.c.r, s.c.g, s.c.b)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  geo.computeVertexNormals()
  return geo
}

// Franja que sigue la curva del estadio entre dos puntos del corte (distancia al borde, altura).
// Sirve para techos, barandas, veredas... u va a lo largo, v de "a" a "b".
export function geometriaFranja(a, b, t0 = 0, t1 = Math.PI * 2, pasos = 160) {
  const pos = []
  const uv = []
  const v = (m, [d, h]) => [m.x + m.nx * d, h, m.z + m.nz * d]
  let anterior = puntoBorde(t0)
  for (let i = 0; i < pasos; i++) {
    const m1 = puntoBorde(t0 + ((t1 - t0) * (i + 1)) / pasos)
    const a0 = v(anterior, a)
    const a1 = v(m1, a)
    const b1 = v(m1, b)
    const b0 = v(anterior, b)
    pos.push(...a0, ...a1, ...b1, ...a0, ...b1, ...b0)
    const u0 = i / pasos
    const u1 = (i + 1) / pasos
    uv.push(u0, 0, u1, 0, u1, 1, u0, 0, u1, 1, u0, 1)
    anterior = m1
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geo.computeVertexNormals()
  return geo
}

const Q = Math.PI / 4
const HUECO = 0.012 // pasillo entre tribunas
export const SECTORES = [
  { zona: 'musica', t0: -Q, t1: Q },
  { zona: 'agenda', t0: Q, t1: 3 * Q },
  { zona: 'cartas', t0: 3 * Q, t1: 5 * Q },
  { zona: null, t0: 5 * Q, t1: 7 * Q }, // Oriente: solo gradas
]

// Etiqueta flotante y clicable sobre una zona.
export function Etiqueta({ zona, posicion, onElegir, visible = true }) {
  if (!visible || !zona) return null
  return (
    <Html position={posicion} center zIndexRange={[20, 0]}>
      <button
        type="button"
        onClick={() => onElegir(zona.id)}
        className="whitespace-nowrap rounded-full bg-white/90 px-3 py-1.5 text-left text-xs shadow-lg ring-1 ring-black/5 transition hover:scale-105 hover:bg-white"
      >
        <span className="mr-1">{zona.icono}</span>
        <b className="font-ui text-tinta">{zona.nombre}</b>
        <span className="block text-[10px] uppercase tracking-wider text-tinta/50">{zona.lugar}</span>
      </button>
    </Html>
  )
}

// Cuando se arrastra la cámara, el clic no cuenta.
const esClic = (e) => e.delta <= 4

function Sector({ t0, t1, zona, onElegir }) {
  const geo = useMemo(() => geometriaSector(t0 + HUECO, t1 - HUECO), [t0, t1])
  const [encima, setEncima] = useState(false)
  useCursor(encima)
  return (
    <mesh
      geometry={geo}
      userData={{ zona }}
      onClick={(e) => { if (!esClic(e) || !zona) return; e.stopPropagation(); onElegir(zona) }}
      onPointerOver={(e) => { e.stopPropagation(); setEncima(!!zona) }}
      onPointerOut={() => setEncima(false)}
    >
      <meshLambertMaterial vertexColors side={THREE.DoubleSide} emissive="#ff8fa3" emissiveIntensity={encima ? 0.22 : 0} />
    </mesh>
  )
}

// Las texturas pintadas se guardan: al volver al estadio no se vuelven a pintar.
const guardadas = {}
const guardada = (nombre, crear) => () => (guardadas[nombre] ||= crear())

function texturaCampo() {
  const W = 2048
  const H = 1365
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')
  // franjas del corte, a lo largo y (más suaves) a lo ancho
  for (let i = 0; i < 14; i++) {
    g.fillStyle = i % 2 ? '#2f7a3d' : '#2a6e37'
    g.fillRect((i * W) / 14, 0, W / 14 + 1, H)
  }
  for (let i = 0; i < 9; i += 2) {
    g.fillStyle = 'rgba(0,0,0,0.07)'
    g.fillRect(0, (i * H) / 9, W, H / 9)
  }
  // hebras de pasto: rayitas claras y oscuras para que no se vea liso
  for (let i = 0; i < 70000; i++) {
    const claro = Math.random() < 0.5
    g.fillStyle = claro ? `rgba(150,215,120,${0.05 + Math.random() * 0.09})` : `rgba(8,40,16,${0.05 + Math.random() * 0.1})`
    g.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 1.5, 2 + Math.random() * 4)
  }
  // zonas gastadas frente a los arcos y en el centro
  for (const [x, y, r] of [[W * 0.07, H / 2, 95], [W * 0.93, H / 2, 95], [W / 2, H / 2, 70]]) {
    const d = g.createRadialGradient(x, y, 0, x, y, r)
    d.addColorStop(0, 'rgba(120,105,60,0.22)')
    d.addColorStop(1, 'rgba(120,105,60,0)')
    g.fillStyle = d
    g.fillRect(x - r, y - r, r * 2, r * 2)
  }
  const m = W / 30 // margen
  const fw = W - 2 * m
  const fh = H - 2 * m
  const px = fw / 105 // píxeles por metro
  g.strokeStyle = 'rgba(255,255,255,0.92)'
  g.lineWidth = 6
  g.strokeRect(m, m, fw, fh)
  g.beginPath(); g.moveTo(W / 2, m); g.lineTo(W / 2, H - m); g.stroke()
  g.beginPath(); g.arc(W / 2, H / 2, 9.15 * px, 0, Math.PI * 2); g.stroke()
  g.fillStyle = 'white'
  g.beginPath(); g.arc(W / 2, H / 2, 8, 0, Math.PI * 2); g.fill()
  for (const lado of [0, 1]) {
    const x = lado ? W - m : m
    const dir = lado ? -1 : 1
    const area = (largo, ancho) => g.strokeRect(lado ? x - largo * px : x, H / 2 - (ancho * px) / 2, largo * px, ancho * px)
    area(16.5, 40.3)
    area(5.5, 18.3)
    g.beginPath(); g.arc(x + dir * 11 * px, H / 2, 8, 0, Math.PI * 2); g.fill()
    g.beginPath()
    g.arc(x + dir * 11 * px, H / 2, 9.15 * px, lado ? Math.PI - 0.93 : -0.93, lado ? Math.PI + 0.93 : 0.93)
    g.stroke()
  }
  for (const [cx, cy, a0] of [[m, m, 0], [W - m, m, Math.PI / 2], [W - m, H - m, Math.PI], [m, H - m, -Math.PI / 2]]) {
    g.beginPath(); g.arc(cx, cy, 1 * px, a0, a0 + Math.PI / 2); g.stroke()
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

// Relieve del pasto: ruido en grises que se repite.
function texturaRelieve() {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 256
  const g = c.getContext('2d')
  g.fillStyle = '#808080'
  g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 9000; i++) {
    const v = Math.floor(70 + Math.random() * 120)
    g.fillStyle = `rgb(${v},${v},${v})`
    g.fillRect(Math.random() * 256, Math.random() * 256, 1.5, 3)
  }
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(26, 17)
  return tex
}

// Banderín de córner: se mueve con el viento.
function Banderin({ position, fase = 0 }) {
  const tela = useRef()
  const forma = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(0, 0)
    s.lineTo(0.26, -0.07)
    s.lineTo(0, -0.16)
    s.closePath()
    return s
  }, [])
  useFrame((state) => {
    if (tela.current) tela.current.rotation.y = Math.sin(state.clock.elapsedTime * 3.2 + fase) * 0.55 + fase
  })
  return (
    <group position={position}>
      <mesh position={[0, 0.375, 0]}><cylinderGeometry args={[0.012, 0.012, 0.75, 6]} /><meshStandardMaterial color="#f2f2f2" /></mesh>
      <mesh ref={tela} position={[0, 0.74, 0]} castShadow><shapeGeometry args={[forma]} /><meshStandardMaterial color="#8a1f2e" side={THREE.DoubleSide} /></mesh>
    </group>
  )
}

function Campo() {
  const tex = useMemo(guardada('campo', texturaCampo), [])
  const relieve = useMemo(guardada('relieve', texturaRelieve), [])
  // Vereda de cemento entre el pasto y el muro de las tribunas.
  const vereda = useMemo(() => geometriaFranja([-1.15, 0.004], [0, 0.004]), [])
  const suelo = useMemo(() => {
    const forma = new THREE.Shape()
    for (let i = 0; i <= 128; i++) {
      const [x, z] = puntoSuperelipse((i / 128) * Math.PI * 2)
      // La forma se dibuja en el plano xy y luego se gira; z pasa a -y.
      if (i === 0) forma.moveTo(x, -z)
      else forma.lineTo(x, -z)
    }
    return new THREE.ShapeGeometry(forma)
  }, [])
  return (
    <group>
      <mesh geometry={suelo} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <meshStandardMaterial color="#24592e" roughness={1} bumpMap={relieve} bumpScale={0.6} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[24, 16]} />
        <meshStandardMaterial map={tex} roughness={0.92} bumpMap={relieve} bumpScale={0.6} />
      </mesh>
      <mesh geometry={vereda} receiveShadow>
        <meshStandardMaterial color="#8f8b82" roughness={0.95} side={THREE.DoubleSide} />
      </mesh>
      <Arco x={11.2} />
      <Arco x={-11.2} />
      {[[11.2, 7.2], [-11.2, 7.2], [11.2, -7.2], [-11.2, -7.2]].map(([x, z], i) => <Banderin key={i} position={[x, 0, z]} fase={i * 1.7} />)}
    </group>
  )
}

// Malla del arco: una cuadrícula blanca sobre transparente.
let mallaBase = null
function texturaMalla(ancho, alto) {
  if (!mallaBase) {
    const c = document.createElement('canvas')
    c.width = 64
    c.height = 64
    const g = c.getContext('2d')
    g.strokeStyle = 'rgba(255,255,255,0.95)'
    g.lineWidth = 5
    g.strokeRect(0, 0, 64, 64)
    mallaBase = new THREE.CanvasTexture(c)
    mallaBase.wrapS = mallaBase.wrapT = THREE.RepeatWrapping
    mallaBase.colorSpace = THREE.SRGBColorSpace
    mallaBase.anisotropy = 8
  }
  const t = mallaBase.clone()
  t.repeat.set(ancho / 0.09, alto / 0.09)
  t.needsUpdate = true
  return t
}
function Red({ tam, ...props }) {
  const tex = useMemo(() => texturaMalla(tam[0], tam[1]), [tam[0], tam[1]])
  return (
    <mesh {...props}>
      <planeGeometry args={tam} />
      <meshBasicMaterial map={tex} transparent opacity={0.75} depthWrite={false} side={THREE.DoubleSide} />
    </mesh>
  )
}

function Arco({ x }) {
  const dir = Math.sign(x)
  const ancho = 3
  const alto = 1
  const fondo = 0.9
  const palo = 0.06
  const blanco = <meshStandardMaterial color="white" roughness={0.4} />
  return (
    <group position={[x, 0, 0]}>
      <mesh position={[0, alto / 2, ancho / 2]} castShadow><cylinderGeometry args={[palo, palo, alto, 10]} />{blanco}</mesh>
      <mesh position={[0, alto / 2, -ancho / 2]} castShadow><cylinderGeometry args={[palo, palo, alto, 10]} />{blanco}</mesh>
      <mesh position={[0, alto, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[palo, palo, ancho + palo * 2, 10]} />{blanco}</mesh>
      {/* parantes de atrás, que sostienen la red */}
      {[ancho / 2, -ancho / 2].map((z) => (
        <mesh key={z} position={[dir * fondo, alto / 2, z]}><cylinderGeometry args={[0.02, 0.02, alto, 6]} /><meshStandardMaterial color="#c9ccd2" /></mesh>
      ))}
      <Red tam={[ancho, alto]} position={[dir * fondo, alto / 2, 0]} rotation={[0, Math.PI / 2, 0]} />
      <Red tam={[fondo, ancho]} position={[(dir * fondo) / 2, alto, 0]} rotation={[-Math.PI / 2, 0, 0]} />
      <Red tam={[fondo, alto]} position={[(dir * fondo) / 2, alto / 2, ancho / 2]} />
      <Red tam={[fondo, alto]} position={[(dir * fondo) / 2, alto / 2, -ancho / 2]} />
    </group>
  )
}

// Degradado para los haces de luz: fuerte junto al reflector y se pierde hacia el campo.
let degradadoHaz = null
function texturaHaz() {
  if (!degradadoHaz) {
    const c = document.createElement('canvas')
    c.width = 4
    c.height = 128
    const g = c.getContext('2d')
    const d = g.createLinearGradient(0, 0, 0, 128)
    d.addColorStop(0, '#ffffff')
    d.addColorStop(0.35, '#555555')
    d.addColorStop(1, '#000000')
    g.fillStyle = d
    g.fillRect(0, 0, 4, 128)
    degradadoHaz = new THREE.CanvasTexture(c)
  }
  return degradadoHaz
}

// Torre de iluminación: el reflector alumbra de verdad el campo (y hace sombra).
function Torre({ t, sombra, mapa = 2048 }) {
  const b = puntoBorde(t)
  const d = FONDO_GRADA + 1.2
  const x = b.x + b.nx * d
  const z = b.z + b.nz * d
  const alto = 19
  const giro = Math.atan2(-x, -z)
  const haz = useMemo(texturaHaz, [])
  // El haz baja desde el reflector hacia el centro del campo.
  const caida = Math.atan2(Math.hypot(x, z), alto)
  const largoHaz = 17
  const focos = useMemo(() => {
    const l = []
    for (let f = 0; f < 3; f++) for (let c = 0; c < 6; c++) l.push({ matriz: marco([-1.05 + c * 0.42, 0.42 - f * 0.42, 0.12]) })
    return l
  }, [])
  return (
    <group position={[x, 0, z]} rotation={[0, giro, 0]}>
      <mesh position={[0, alto / 2, 0]}><cylinderGeometry args={[0.18, 0.32, alto, 8]} /><meshStandardMaterial color="#9aa0ad" metalness={0.5} roughness={0.4} /></mesh>
      <group position={[0, alto + 0.6, 0.2]} rotation={[0.45, 0, 0]}>
        <mesh><boxGeometry args={[2.8, 1.5, 0.22]} /><meshStandardMaterial color="#3a3f4a" metalness={0.4} roughness={0.5} /></mesh>
        <Copias lista={focos} forma={<circleGeometry args={[0.17, 12]} />}>
          <meshStandardMaterial color="#fffbe8" emissive="#fff3cf" emissiveIntensity={3.2} toneMapped={false} />
        </Copias>
      </group>
      <spotLight
        position={[0, alto + 0.6, 0.5]}
        angle={0.8}
        penumbra={0.55}
        decay={0}
        intensity={1.15}
        color="#fff4dc"
        castShadow={sombra}
        shadow-mapSize={[mapa, mapa]}
        shadow-focus={0.5}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
        shadow-camera-near={20}
        shadow-camera-far={170}
      />
      <mesh
        position={[0, alto + 0.6 - (Math.cos(caida) * largoHaz) / 2, 0.3 + (Math.sin(caida) * largoHaz) / 2]}
        rotation={[-caida, 0, 0]}
      >
        <coneGeometry args={[5, largoHaz, 28, 1, true]} />
        <meshBasicMaterial color="#fff1c9" alphaMap={haz} transparent opacity={0.085} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} fog={false} />
      </mesh>
    </group>
  )
}
function Marcador({ zona, onElegir }) {
  const objetivo = useMemo(() => getProximoDomingo1630(), [])
  const t = useCountdown(objetivo)
  const [encima, setEncima] = useState(false)
  useCursor(encima)
  const dos = (n) => String(n).padStart(2, '0')
  const x = -(A0 + FONDO_GRADA) + 0.4
  return (
    <group
      position={[x, ALTO_GRADA + 3.1, 0]}
      rotation={[0, Math.PI / 2, 0]}
      userData={{ zona, alcance: 30 * ESCALA_ESTADIO / 2 }}
      onClick={(e) => { if (!esClic(e)) return; e.stopPropagation(); onElegir(zona) }}
      onPointerOver={(e) => { e.stopPropagation(); setEncima(true) }}
      onPointerOut={() => setEncima(false)}
    >
      <mesh position={[-3.2, -2.3, -0.3]}><boxGeometry args={[0.3, 3, 0.3]} /><meshStandardMaterial color="#555b66" /></mesh>
      <mesh position={[3.2, -2.3, -0.3]}><boxGeometry args={[0.3, 3, 0.3]} /><meshStandardMaterial color="#555b66" /></mesh>
      <mesh><boxGeometry args={[9, 3.6, 0.4]} /><meshStandardMaterial color={encima ? '#2a1d33' : '#14151f'} /></mesh>
      <mesh position={[0, 1.55, 0.21]}><planeGeometry args={[9, 0.5]} /><meshStandardMaterial color="#8a1f2e" /></mesh>
      <Text position={[0, 1.55, 0.23]} fontSize={0.32} color="#efe3c4" anchorX="center" anchorY="middle" letterSpacing={0.15}>
        Y DALE U • FALTA POCO PARA VERNOS
      </Text>
      <Text position={[0, 0.15, 0.23]} fontSize={1.05} color="#F5D67B" anchorX="center" anchorY="middle">
        {t.done ? '¡HOY NOS VEMOS!' : `${t.d}d ${dos(t.h)}:${dos(t.m)}:${dos(t.s)}`}
      </Text>
      <Text position={[0, -1.15, 0.23]} fontSize={0.36} color="#FF8FA3" anchorX="center" anchorY="middle">
        IVÁN  vs  CHEVA  •  siempre empate en amor
      </Text>
    </group>
  )
}

function Clicable({ zona, onElegir, alcance, children, ...props }) {
  const [encima, setEncima] = useState(false)
  useCursor(encima)
  return (
    <group
      {...props}
      userData={{ zona, alcance }}
      onClick={(e) => { if (!esClic(e)) return; e.stopPropagation(); onElegir(zona) }}
      onPointerOver={(e) => { e.stopPropagation(); setEncima(true) }}
      onPointerOut={() => setEncima(false)}
      scale={encima ? 1.06 : 1}
    >
      {children}
    </group>
  )
}

function Tunel(props) {
  return (
    <Clicable {...props}>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <cylinderGeometry args={[1.1, 1.1, 2.4, 24, 1, true, Math.PI / 2, Math.PI]} />
        <meshStandardMaterial color="#8a1f2e" side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0, -1.15]}>
        <torusGeometry args={[1.1, 0.1, 8, 24, Math.PI]} />
        <meshStandardMaterial color="#efe3c4" />
      </mesh>
      {/* cartel: por el túnel se llega a todo lo de adentro */}
      <mesh position={[0, 1.5, -1.17]} rotation={[0, Math.PI, 0]}><planeGeometry args={[2.6, 0.34]} /><meshStandardMaterial color="#1b1d24" side={THREE.DoubleSide} /></mesh>
      <Text position={[0, 1.5, -1.19]} rotation={[0, Math.PI, 0]} fontSize={0.15} color="#F5D67B" anchorX="center" anchorY="middle" letterSpacing={0.06}>
        CAMERINO • MUSEO • PALCOS
      </Text>
    </Clicable>
  )
}

function Banca(props) {
  return (
    <Clicable {...props}>
      <mesh position={[0, 0.2, 0]}><boxGeometry args={[3, 0.4, 0.6]} /><meshStandardMaterial color="#8a1f2e" /></mesh>
      <mesh position={[0, 0.5, 0.25]}><boxGeometry args={[3, 0.4, 0.1]} /><meshStandardMaterial color="#efe3c4" /></mesh>
      <mesh position={[0, 0.55, -0.05]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.65, 0.65, 3.1, 20, 1, true, 0, Math.PI]} />
        <meshStandardMaterial color="#cfe8ff" transparent opacity={0.35} side={THREE.DoubleSide} />
      </mesh>
    </Clicable>
  )
}

// Cabina de transmisión: decoración.
function Cabina(props) {
  return (
    <group {...props}>
      <mesh><boxGeometry args={[6, 1.6, 1.6]} /><meshStandardMaterial color="#d8d0bf" /></mesh>
      <mesh position={[0, 0.1, -0.81]}><planeGeometry args={[5.4, 0.9]} /><meshStandardMaterial color="#9fd3ff" emissive="#9fd3ff" emissiveIntensity={0.5} side={THREE.DoubleSide} /></mesh>
    </group>
  )
}

// Letras grandes pintadas con los asientos de una bandeja (como "7 DE AGOSTO 1924").
// Bandeja baja: escalones de 0.48 x 0.32 desde (0.4, 0.7). Alta: 0.46 x 0.4 desde encima de los palcos.
export const BANDEJAS = {
  baja: { d0: 0.4, h0: 0.7, paso: 0.48, sube: 0.32, fila: 4.5, filas: 9 },
  alta: { d0: ALTA.d, h0: ALTA.h, paso: 0.46, sube: 0.4, fila: 6, filas: 13 },
}
// Estrella de cinco puntas, para la fila de estrellas pintada sobre las letras.
function formaEstrella(radio) {
  const s = new THREE.Shape()
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2
    const r = i % 2 ? radio * 0.42 : radio
    if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    else s.moveTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  s.closePath()
  return s
}

function LetrasGrada({ texto, t, bandeja, color, tam = 1.15, estrellas = 0 }) {
  const estrella = useMemo(() => formaEstrella(0.3), [])
  const g = BANDEJAS[bandeja]
  const b = puntoBorde(t)
  const d = g.d0 + g.paso * g.fila
  const h = g.h0 + g.sube * (g.fila + 1) + 0.05
  const inclinacion = Math.PI / 2 - Math.atan2(g.sube, g.paso)
  return (
    <group position={[b.x + b.nx * d, h, b.z + b.nz * d]} rotation={[0, Math.atan2(-b.nx, -b.nz), 0]}>
      <Text position={[0, 0.08, 0]} rotation={[-inclinacion, 0, 0]} fontSize={tam} letterSpacing={0.06} color={color} outlineWidth={tam * 0.035} outlineColor={color} anchorX="center" anchorY="middle">
        {texto}
      </Text>
      {/* fila de estrellas, dos gradas más arriba */}
      <group rotation={[-inclinacion, 0, 0]}>
        {Array.from({ length: estrellas }, (_, i) => (
          <mesh key={i} position={[(i - (estrellas - 1) / 2) * 0.95, 1.38, 0.06]}>
            <shapeGeometry args={[estrella]} />
            <meshBasicMaterial color={color} side={THREE.DoubleSide} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

// Escudo de la U pintado con los asientos (Trinchera Norte).
function escudo(ancho, alto) {
  const w = ancho / 2
  const s = new THREE.Shape()
  s.moveTo(-w, alto / 2)
  s.lineTo(w, alto / 2)
  s.lineTo(w, -alto * 0.1)
  s.quadraticCurveTo(w, -alto * 0.42, 0, -alto / 2)
  s.quadraticCurveTo(-w, -alto * 0.42, -w, -alto * 0.1)
  s.closePath()
  return s
}
function EscudoGrada({ t, bandeja }) {
  const g = BANDEJAS[bandeja]
  const b = puntoBorde(t)
  const d = g.d0 + g.paso * g.fila
  const h = g.h0 + g.sube * (g.fila + 1) + 0.05
  const inclinacion = Math.PI / 2 - Math.atan2(g.sube, g.paso)
  const [fuera, borde, dentro] = useMemo(() => [escudo(4.4, 4.4), escudo(4.0, 4.0), escudo(3.6, 3.6)], [])
  return (
    <group position={[b.x + b.nx * d, h, b.z + b.nz * d]} rotation={[0, Math.atan2(-b.nx, -b.nz), 0]}>
      <group rotation={[-inclinacion, 0, 0]}>
        <mesh><shapeGeometry args={[fuera]} /><meshStandardMaterial color="#8a1f2e" side={THREE.DoubleSide} /></mesh>
        <mesh position={[0, 0, 0.01]}><shapeGeometry args={[borde]} /><meshStandardMaterial color="#efe3c4" side={THREE.DoubleSide} /></mesh>
        <mesh position={[0, 0, 0.02]}><shapeGeometry args={[dentro]} /><meshStandardMaterial color="#8a1f2e" side={THREE.DoubleSide} /></mesh>
        <Text position={[0, 0.15, 0.04]} fontSize={3.1} fontWeight={700} color="#efe3c4" anchorX="center" anchorY="middle">U</Text>
      </group>
    </group>
  )
}

// Las cabinas: 7 pisos por edificio, unas con luz y otras no.
function Palcos() {
  const { encendidos, apagados, barandas } = useMemo(() => {
    const alto = ALTO_PALCOS / NIVELES_PALCOS
    const encendidos = []
    const apagados = []
    const barandas = []
    repartirEnEdificios(D_PALCOS - 0.01, 0.84, 0.62).forEach((cabinas, e) => {
      cabinas.forEach((b, i) => {
        const p = { x: b.x, z: b.z, giro: Math.atan2(-b.nx, -b.nz) }
        for (let n = 0; n < NIVELES_PALCOS; n++) {
          // detrás del palco de la deudora (sobresale en Occidente) no hacen falta
          if (n < 3 && b.z > B0 && Math.abs(b.x) < 4.3) continue
          // Mezcla fija (no aleatoria) para que no cambie al recargar.
          const lista = (i * 7 + n * 3 + e * 5) % 5 < 2 ? encendidos : apagados
          lista.push({ ...p, y: H_PALCOS + alto * n + alto * 0.56 })
          barandas.push({ ...p, y: H_PALCOS + alto * n + 0.1 })
        }
      })
    })
    return { encendidos, apagados, barandas }
  }, [])
  return (
    <>
      <Cabinas lista={encendidos} tam={[0.72, 0.36]}>
        <meshStandardMaterial color="#ffe2b0" emissive="#ffcf87" emissiveIntensity={1.5} toneMapped={false} />
      </Cabinas>
      <Cabinas lista={apagados} tam={[0.72, 0.36]}>
        <meshStandardMaterial color="#27303f" roughness={0.15} metalness={0.4} />
      </Cabinas>
      <Cabinas lista={barandas} tam={[0.84, 0.07]} separacion={0.02}>
        <meshStandardMaterial color="#8a1f2e" />
      </Cabinas>
    </>
  )
}

function Cabinas({ lista, tam, separacion = 0.01, children }) {
  const ref = useRef()
  useEffect(() => {
    const o = new THREE.Object3D()
    lista.forEach((p, i) => {
      o.position.set(p.x - Math.sin(p.giro) * -separacion, p.y, p.z - Math.cos(p.giro) * -separacion)
      o.rotation.set(0, p.giro, 0)
      o.updateMatrix()
      ref.current.setMatrixAt(i, o.matrix)
    })
    ref.current.instanceMatrix.needsUpdate = true
    ref.current.computeBoundingSphere()
  }, [lista, separacion])
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, lista.length]}>
      <planeGeometry args={tam} />
      {children}
    </instancedMesh>
  )
}

export default function Estadio({ zonas, onElegir, mostrarEtiquetas, calidad = 'alta', children }) {
  const etiquetaSector = (s) => {
    const b = puntoBorde((s.t0 + s.t1) / 2)
    return [b.x + b.nx * 6, ALTO_GRADA - 3, b.z + b.nz * 6]
  }
  return (
    <group scale={ESCALA_ESTADIO}>
      <Campo />
      {SECTORES.map((s) => (
        <group key={s.t0}>
          <Sector t0={s.t0} t1={s.t1} zona={s.zona} onElegir={onElegir} />
          <Etiqueta zona={zonas[s.zona]} posicion={etiquetaSector(s)} onElegir={onElegir} visible={mostrarEtiquetas} />
        </group>
      ))}
      {/* Las cuatro torres alumbran; hacen sombra dos opuestas (una sola, y más chica, en calidad baja). */}
      {[Q, 3 * Q, 5 * Q, 7 * Q].map((t, i) => <Torre key={t} t={t} sombra={calidad === 'alta' ? i % 2 === 0 : i === 0} mapa={calidad === 'alta' ? 2048 : 1024} />)}

      <Marcador zona="cuenta" onElegir={onElegir} />
      <Etiqueta zona={zonas.cuenta} posicion={[-(A0 + FONDO_GRADA) + 0.6, ALTO_GRADA + 5.6, 0]} onElegir={onElegir} visible={mostrarEtiquetas} />

      <Tunel zona="fotos" onElegir={onElegir} position={[3.5, 0, B0 - 1.2]} />
      <Etiqueta zona={zonas.fotos} posicion={[3.5, 2.6, B0 - 1.2]} onElegir={onElegir} visible={mostrarEtiquetas} />

      <Banca zona="horarios" onElegir={onElegir} position={[-5, 0, B0 - 0.7]} />
      <Etiqueta zona={zonas.horarios} posicion={[-6.8, 2.2, B0 - 0.7]} onElegir={onElegir} visible={mostrarEtiquetas} />

      <Cabina position={[0, ALTO_GRADA + 0.8, B0 + FONDO_GRADA - 0.4]} />

      <Palcos />
      {/* Sur: la fecha de fundación (arriba, porque abajo están las pancartas). Norte: el escudo. */}
      <LetrasGrada texto="7 DE AGOSTO 1924" t={Math.PI} bandeja="alta" color="#8a1f2e" tam={0.95} estrellas={9} />
      <LetrasGrada texto="CHEVA 10" t={1.5 * Math.PI} bandeja="alta" color="#8a1f2e" estrellas={5} />
      <EscudoGrada t={0} bandeja="baja" />
      {children}
    </group>
  )
}
