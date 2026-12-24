import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { A0, B0, BANDEJAS, ESCALA_ESTADIO, puntoBorde } from './Estadio'
import { VALLAS } from './caminar'
import { TELE } from './PalcoDeudora'
import { telon } from './Fiesta'
import { TELE_SONIDO, ambienteTribuna, sonarAbucheoTele, sonarPitoTele, sonarRugido } from './sonidos'
import { Cajas, caja, marco } from './instancias'

// La atmósfera del partido: cielo, vallas LED, papelitos, bengalas, banderas,
// la gente que trabaja al borde del campo y el murmullo de la tribuna.
// Medidas sin escalar (va dentro del grupo del estadio), salvo SonidoTribuna.

const GRANATE = '#8a1f2e'
const CREMA = '#efe3c4'
const giroHaciaCampo = (b) => Math.atan2(-b.nx, -b.nz)

// ---------- Cielo ----------
// Cúpula con degradado: negro azulado arriba y el resplandor de Lima hacia Occidente (+z).
export function Cielo() {
  const geo = useMemo(() => {
    const g = new THREE.SphereGeometry(172, 40, 20)
    const pos = g.attributes.position
    const col = new Float32Array(pos.count * 3)
    const cenit = new THREE.Color('#060714')
    const horizonte = new THREE.Color('#1c1d3d')
    const ciudad = new THREE.Color('#6b3f4a')
    const c = new THREE.Color()
    const base = new THREE.Color()
    for (let i = 0; i < pos.count; i++) {
      const y = Math.max(0, pos.getY(i) / 172)
      const haciaCiudad = Math.max(0, pos.getZ(i) / 172) ** 1.5
      base.copy(horizonte).lerp(ciudad, haciaCiudad)
      c.copy(base).lerp(cenit, Math.min(1, y * 2.2) ** 0.6)
      col.set([c.r, c.g, c.b], i * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    return g
  }, [])
  return (
    <group>
      <mesh geometry={geo} renderOrder={-10}>
        <meshBasicMaterial vertexColors side={THREE.BackSide} fog={false} depthWrite={false} />
      </mesh>
      {/* luna */}
      <mesh position={[-78, 92, -112]}>
        <sphereGeometry args={[4.2, 24, 24]} />
        <meshBasicMaterial color={[1.7, 1.65, 1.5]} fog={false} toneMapped={false} />
      </mesh>
    </group>
  )
}

// ---------- Vallas LED ----------
const ALTO_VALLA = 0.5
const LARGO_TEXTURA = 16 // la textura (32:1) cubre 16 de largo con 0.5 de alto

function texturaVallas(frases) {
  const W = 4096
  const H = 128
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')
  const estilos = [['#7a1423', '#ffe9b8'], ['#0c1020', '#ff8fa3'], ['#efe3c4', '#7a1423'], ['#11131c', '#f5d67b']]
  g.font = 'bold 78px system-ui, sans-serif'
  g.textBaseline = 'middle'
  g.textAlign = 'center'
  let x = 0
  for (let i = 0; x < W; i++) {
    const texto = frases[i % frases.length].toUpperCase()
    let ancho = Math.ceil(g.measureText(texto).width) + 150
    if (W - (x + ancho) < 420) ancho = W - x // el último tramo llena lo que queda
    const [fondo, letra] = estilos[i % estilos.length]
    g.fillStyle = fondo
    g.fillRect(x, 0, ancho, H)
    g.fillStyle = letra
    g.fillText(texto, x + ancho / 2, H / 2 + 4, ancho - 40)
    x += ancho
  }
  // trama de puntos, como un tablero LED de verdad
  g.fillStyle = 'rgba(0,0,0,0.22)'
  for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1)
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = THREE.RepeatWrapping
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

export function VallasLED({ frases = [] }) {
  const tex = useMemo(() => texturaVallas(['Iván ♥ Cheva', 'Y dale U', 'Monumental de Cheva', 'Siempre empate en amor', ...frases.slice(0, 6)]), [frases])
  useEffect(() => () => tex.dispose(), [tex])
  const geos = useMemo(() => VALLAS.map((v, i) => {
    const geo = new THREE.PlaneGeometry(v.largo, ALTO_VALLA)
    const uv = geo.attributes.uv
    for (let k = 0; k < uv.count; k++) uv.setX(k, i * 0.37 + (uv.getX(k) * v.largo) / LARGO_TEXTURA)
    return geo
  }), [])
  useFrame((_, dt) => { tex.offset.x = (tex.offset.x + dt * 0.035) % 1 })
  return VALLAS.map((v, i) => (
    <group key={i} position={[v.pos[0], 0, v.pos[1]]} rotation={[0, v.giro, 0]}>
      <mesh position={[0, ALTO_VALLA / 2 + 0.03, -0.05]}><boxGeometry args={[v.largo + 0.06, ALTO_VALLA + 0.06, 0.08]} /><meshStandardMaterial color="#0b0d14" roughness={0.6} /></mesh>
      <mesh geometry={geos[i]} position={[0, ALTO_VALLA / 2 + 0.03, 0]}>
        <meshBasicMaterial map={tex} color={[1.5, 1.5, 1.5]} toneMapped={false} />
      </mesh>
    </group>
  ))
}

// ---------- Trinchera Norte: papelitos, bengalas y banderas ----------
const COLORES_PAPEL = [CREMA, GRANATE, '#ffffff', '#f5d67b']
export function Papelitos({ sonando }) {
  const puntos = useRef()
  const datos = useMemo(() => {
    const n = 700
    const pos = new Float32Array(n * 3)
    const col = new Float32Array(n * 3)
    const vel = new Float32Array(n * 2) // caída y fase del vaivén
    const c = new THREE.Color()
    for (let i = 0; i < n; i++) {
      pos.set([A0 - 2 + Math.random() * 13, Math.random() * 15, (Math.random() - 0.5) * 17], i * 3)
      c.set(COLORES_PAPEL[i % COLORES_PAPEL.length])
      col.set([c.r, c.g, c.b], i * 3)
      vel.set([0.7 + Math.random() * 0.9, Math.random() * 6.28], i * 2)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
    return { n, vel, geo }
  }, [])
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = state.clock.elapsedTime
    const pos = datos.geo.attributes.position
    for (let i = 0; i < datos.n; i++) {
      let y = pos.getY(i) - datos.vel[i * 2] * dt
      if (y < 0.05) y = 13 + Math.random() * 3
      const f = datos.vel[i * 2 + 1]
      pos.setXYZ(i, pos.getX(i) + Math.sin(t * 1.3 + f) * 0.25 * dt, y, pos.getZ(i) + Math.cos(t * 1.1 + f) * 0.25 * dt)
    }
    pos.needsUpdate = true
    // Sin bombo caen pocos; cuando suena, llueven.
    datos.geo.setDrawRange(0, sonando ? datos.n : 180)
  })
  return (
    <points ref={puntos} geometry={datos.geo} frustumCulled={false}>
      <pointsMaterial vertexColors size={0.11} sizeAttenuation transparent opacity={0.95} depthWrite={false} />
    </points>
  )
}

function texturaHumo() {
  const c = document.createElement('canvas')
  c.width = 64
  c.height = 64
  const g = c.getContext('2d')
  const d = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  d.addColorStop(0, 'rgba(255,255,255,1)')
  d.addColorStop(0.5, 'rgba(255,255,255,0.35)')
  d.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = d
  g.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(c)
}

// Dónde se prenden las bengalas: (ángulo en la tribuna, bandeja, fila).
const BENGALAS = [[-0.42, 'baja', 6], [0.42, 'baja', 6], [0.02, 'alta', 1], [-0.22, 'alta', 7], [0.25, 'alta', 9]]
const POR_BENGALA = 16
export function Bengalas() {
  const humo = useMemo(texturaHumo, [])
  const focos = useMemo(() => BENGALAS.map(([t, bandeja, fila]) => {
    const g = BANDEJAS[bandeja]
    const b = puntoBorde(t)
    const d = g.d0 + g.paso * (fila + 0.5)
    return new THREE.Vector3(b.x + b.nx * d, g.h0 + g.sube * (fila + 1) + 0.62, b.z + b.nz * d)
  }), [])
  const datos = useMemo(() => {
    const n = focos.length * POR_BENGALA
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
    return { n, geo }
  }, [focos])
  const chispas = useRef([])
  useFrame((state) => {
    const t = state.clock.elapsedTime
    const pos = datos.geo.attributes.position
    const col = datos.geo.attributes.color
    for (let i = 0; i < datos.n; i++) {
      const foco = focos[Math.floor(i / POR_BENGALA)]
      const k = i % POR_BENGALA
      // vida de 0 a 1: sube, se abre y se apaga
      const vida = (t * 0.22 + k / POR_BENGALA + i * 0.013) % 1
      const abre = vida * 1.6
      pos.setXYZ(i,
        foco.x + Math.sin(i * 12.9 + t * 0.4) * abre - vida * 1.2,
        foco.y + vida * 5.5,
        foco.z + Math.cos(i * 7.3 + t * 0.3) * abre)
      const brillo = Math.sin(Math.min(1, vida * 6) * Math.PI / 2) * (1 - vida) ** 1.5 * 0.5
      // rojo encendido abajo, gris rosado arriba
      col.setXYZ(i, brillo * (1 - vida * 0.35), brillo * (0.18 + vida * 0.35), brillo * (0.16 + vida * 0.38))
    }
    pos.needsUpdate = true
    col.needsUpdate = true
    chispas.current.forEach((m, i) => { if (m) m.scale.setScalar(0.8 + Math.sin(t * 23 + i * 2) * 0.25) })
  })
  return (
    <group>
      <points geometry={datos.geo} frustumCulled={false}>
        <pointsMaterial map={humo} vertexColors size={3.4} sizeAttenuation transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </points>
      {focos.map((f, i) => (
        <group key={i} position={f}>
          <mesh ref={(m) => { chispas.current[i] = m }}>
            <sphereGeometry args={[0.07, 10, 10]} />
            <meshBasicMaterial color={[4, 0.9, 0.6]} toneMapped={false} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

// Banderas grandes que flamean en la Norte.
const BANDERAS = [[-0.6, 'baja', 2, GRANATE], [-0.28, 'baja', 4, CREMA], [0.3, 'baja', 3, GRANATE], [0.58, 'baja', 5, CREMA], [-0.12, 'alta', 3, CREMA], [0.14, 'alta', 5, GRANATE], [0.5, 'alta', 8, CREMA]]
const SEG = [14, 6]
const bajoTelon = []
export function Banderas() {
  const astas = useRef([])
  const { geos, base } = useMemo(() => {
    const geos = BANDERAS.map(() => new THREE.PlaneGeometry(1.5, 0.95, SEG[0], SEG[1]).translate(0.75, 0, 0))
    return { geos, base: geos[0].attributes.position.array.slice() }
  }, [])
  useFrame((state) => {
    const t = state.clock.elapsedTime
    geos.forEach((geo, i) => {
      const pos = geo.attributes.position
      for (let k = 0; k < pos.count; k++) {
        const x = base[k * 3]
        const y = base[k * 3 + 1]
        // la tela ondea más lejos del asta
        pos.setZ(k, Math.sin(x * 5 - t * 7 + i * 1.9 + y * 2) * 0.1 * x)
        pos.setY(k, y + Math.sin(x * 3 - t * 5 + i) * 0.03 * x)
      }
      pos.needsUpdate = true
      geo.computeVertexNormals()
      const asta = astas.current[i]
      if (!asta) return
      asta.rotation.z = Math.sin(t * 1.6 + i * 2.1) * 0.38
      // las que quedan bajo el telón se guardan mientras está desplegado
      if (bajoTelon[i]) {
        const alto = Math.max(0, 1 - telon.abierto * 2.5)
        asta.visible = alto > 0.01
        asta.scale.setScalar(Math.max(0.01, alto))
      }
    })
  })
  return BANDERAS.map(([t, bandeja, fila, color], i) => {
    const g = BANDEJAS[bandeja]
    const b = puntoBorde(t)
    const d = g.d0 + g.paso * (fila + 0.5)
    // el telón cubre la bandeja alta de la Norte (que está en +x), centrado en z = 0
    bajoTelon[i] = bandeja === 'alta' && b.x > 0 && Math.abs(b.z + b.nz * d) < telon.ancho / 2 + 1.2
    return (
      <group key={i} position={[b.x + b.nx * d, g.h0 + g.sube * (fila + 1) + 0.25, b.z + b.nz * d]} rotation={[0, giroHaciaCampo(b), 0]}>
        <group ref={(m) => { astas.current[i] = m }}>
          <mesh position={[0, 1.1, 0]}><cylinderGeometry args={[0.018, 0.018, 2.2, 6]} /><meshStandardMaterial color="#d8d0bf" /></mesh>
          <mesh geometry={geos[i]} position={[0, 1.7, 0]}>
            <meshStandardMaterial color={color} side={THREE.DoubleSide} roughness={0.8} />
          </mesh>
          {/* franja del otro color, para que no sea un trapo liso */}
          <mesh position={[0.02, 1.7, 0]} scale={[1, 0.3, 1]} geometry={geos[i]}>
            <meshStandardMaterial color={color === GRANATE ? CREMA : GRANATE} side={THREE.DoubleSide} roughness={0.8} polygonOffset polygonOffsetFactor={-2} />
          </mesh>
        </group>
      </group>
    )
  })
}

// ---------- Gente al borde del campo ----------
// Fotógrafos, recogebolas y camarógrafos: todos hechos de cajas en una sola malla.
const PIEL = '#e0b08a'
const OSCURO = '#22252e'
function persona(piezas, [x, z], { color, sentado = false, camara = null, escala = 0.85 }) {
  // siempre mirando al centro del campo
  const base = marco([x, 0, z], Math.atan2(-x, -z), 0, escala)
  const piernas = sentado ? 0.06 : 0.28
  if (sentado) piezas.push(caja(base, [0, 0.03, 0.08], [0.15, 0.06, 0.26], OSCURO))
  else piezas.push(caja(base, [0, 0.14, 0], [0.13, 0.28, 0.1], OSCURO))
  piezas.push(caja(base, [0, piernas + 0.13, 0], [0.18, 0.26, 0.11], color))
  piezas.push(caja(base, [0, piernas + 0.33, 0], [0.12, 0.13, 0.12], PIEL))
  if (camara === 'foto') {
    piezas.push(caja(base, [0, piernas + 0.3, 0.13], [0.09, 0.07, 0.06], '#15161b'))
    piezas.push(caja(base, [0, piernas + 0.3, 0.25], [0.06, 0.06, 0.2], '#e8e8e8'))
  }
  if (camara === 'tv') {
    piezas.push(caja(base, [0, 0.24, 0.24], [0.03, 0.48, 0.03], '#555b66'))
    piezas.push(caja(base, [0, 0.01, 0.24], [0.22, 0.02, 0.22], '#555b66'))
    piezas.push(caja(base, [0, 0.55, 0.26], [0.13, 0.13, 0.32], '#1b1d24'))
    piezas.push(caja(base, [0, 0.55, 0.46], [0.08, 0.08, 0.1], '#0a0a0c'))
  }
}

const FOTOGRAFOS = [1, -1].flatMap((lado) => [-4.7, -3.8, -2.9, 2.5, 3.4, 4.3, 5.2].map((z, i) => ({ pos: [lado * 11.85, z], color: i % 2 ? '#3d6fb0' : '#6b7280' })))
const RECOGEBOLAS = [[-7, -7.45], [0, -7.45], [7, -7.45], [-11.9, 6.4], [11.9, -6.4], [9.8, 7.7], [-1.6, 7.75]]
const CAMAROGRAFOS = [[0.6, 7.8], [11.95, 6.2], [-11.95, -6.2]]
export function GenteDeCancha() {
  const piezas = useMemo(() => {
    const l = []
    FOTOGRAFOS.forEach((f) => persona(l, f.pos, { color: f.color, sentado: true, camara: 'foto' }))
    RECOGEBOLAS.forEach((p) => persona(l, p, { color: '#ff8a3d', escala: 0.72 }))
    CAMAROGRAFOS.forEach((p) => persona(l, p, { color: '#2b2d42', camara: 'tv' }))
    return l
  }, [])
  return <Cajas lista={piezas} />
}

// ---------- Sonido ----------
// Qué tan fuerte se oye la tribuna según dónde estás; cada tanto, una ovación.
export function SonidoTribuna({ lugar, aereo, estado, sonando }) {
  const reloj = useRef({ ajuste: 0, ovacion: 12, pito: 5, abucheo: 14 })
  useFrame((_, dt) => {
    const r = reloj.current
    r.ajuste += dt
    if (r.ajuste < 0.2) return
    const paso = r.ajuste
    r.ajuste = 0
    // en los salones apenas se cuela; por los portales ya no se oye nada
    let nivel = lugar === 'portales' || lugar === 'isla' || lugar === 'rota' ? 0 : 0.06
    const afuera = lugar === 'estadio'
    if (afuera) {
      if (aereo) nivel = 0.6
      else {
        // en el centro del campo se oye menos que pegado a la tribuna
        const p = estado.current.pos
        const k = ((Math.abs(p.x) / (A0 * ESCALA_ESTADIO)) ** 4 + (Math.abs(p.z) / (B0 * ESCALA_ESTADIO)) ** 4) ** 0.25
        nivel = 0.55 + 0.45 * Math.min(1, k)
      }
    }
    let tele = 0
    if (lugar === 'palco') {
      nivel = 0 // el ventanal está cerrado: no entra la bulla
      // lo que sí se oye es la tele, más fuerte mientras más cerca
      const p = estado.current.pos
      const d = Math.hypot(p.x - TELE.x * ESCALA_ESTADIO, p.z - TELE.z * ESCALA_ESTADIO)
      tele = Math.max(0, 1 - d / TELE_SONIDO.alcance) ** 1.6
    }
    ambienteTribuna(nivel, sonando, tele)
    r.ovacion -= paso
    if (r.ovacion < 0) {
      r.ovacion = 16 + Math.random() * 26
      // en el palco la ovación solo sale por la tele
      if (afuera || tele > 0) sonarRugido(0.45 + Math.random() * 0.3)
    }
    // por la tele, cada tanto: el pito del árbitro y algún abucheo
    if (tele > 0) {
      r.pito -= paso
      if (r.pito < 0) { r.pito = 7 + Math.random() * 14; sonarPitoTele() }
      r.abucheo -= paso
      if (r.abucheo < 0) { r.abucheo = 18 + Math.random() * 24; sonarAbucheoTele() }
    }
  })
  useEffect(() => () => ambienteTribuna(0), [])
  return null
}
