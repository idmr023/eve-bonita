import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Sky } from '@react-three/drei'
import * as THREE from 'three'
import { FOGATA, GIRO_PORTAL, HOGAR_CABANA, ISLA, MUNECOS, PINOS, REGALOS, TEMPANOS, MESA_CABANA, NIVEL_AGUA, PISO_CABANA, SILLONES_CABANA, alturaIsla } from './relieveIsla'
import { ArcoPortal } from './Portales'
import BolasDeNieve from './BolasDeNieve'

// La isla de Navidad: toda nevada, rodeada de mar y con una laguna para nadar y bucear.
// Pinos con nieve y luces, una colina con el árbol de Navidad, cabaña, muñecos de nieve,
// fogata y muelle. El relieve sale de alturaIsla(), el mismo que usa quien camina.

// Números "al azar" que salen siempre iguales, para que las dos pantallas vean la misma isla.
function azar(semilla) {
  let s = semilla
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
}
const sobre = (x, z, extra = 0) => [x, alturaIsla(x, z) + extra, z]

// ---- Texturas pintadas (se repiten sin que se note la unión) ----

function lienzo(tam, pintar, { repetir = 1, color = true } = {}) {
  const c = document.createElement('canvas')
  c.width = tam
  c.height = tam
  pintar(c.getContext('2d'), tam)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = THREE.RepeatWrapping
  t.wrapT = THREE.RepeatWrapping
  t.repeat.set(repetir, repetir)
  t.anisotropy = 8
  if (color) t.colorSpace = THREE.SRGBColorSpace
  return t
}
// Mancha suave que, si se sale por un borde, sigue por el de enfrente.
function mancha(g, tam, x, y, r, color) {
  for (const dx of [-tam, 0, tam]) {
    for (const dy of [-tam, 0, tam]) {
      const grad = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r)
      grad.addColorStop(0, color)
      grad.addColorStop(1, 'rgba(255,255,255,0)')
      g.fillStyle = grad
      g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2)
    }
  }
}
// Nieve: blanca, con sombras azuladas muy suaves y brillitos de escarcha.
function pintarNieve(g, tam) {
  const r = azar(11)
  g.fillStyle = '#f4f8fd'
  g.fillRect(0, 0, tam, tam)
  for (let i = 0; i < 90; i++) mancha(g, tam, r() * tam, r() * tam, 30 + r() * 80, r() > 0.5 ? 'rgba(196,216,236,0.22)' : 'rgba(255,255,255,0.5)')
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.9)' : 'rgba(176,200,226,0.35)'
    g.fillRect(r() * tam, r() * tam, 1 + r() * 1.6, 1 + r() * 1.6)
  }
}
// Relieve de la nieve y del agua, en grises (claro = alto).
function pintarRelieve(g, tam, { semilla, cantidad, radio }) {
  const r = azar(semilla)
  g.fillStyle = '#808080'
  g.fillRect(0, 0, tam, tam)
  for (let i = 0; i < cantidad; i++) mancha(g, tam, r() * tam, r() * tam, radio * (0.5 + r()), r() > 0.5 ? 'rgba(255,255,255,0.28)' : 'rgba(0,0,0,0.26)')
}
function pintarMadera(g, tam) {
  const r = azar(5)
  g.fillStyle = '#8f6b45'
  g.fillRect(0, 0, tam, tam)
  for (let i = 0; i < 260; i++) {
    g.strokeStyle = `rgba(${r() > 0.5 ? '60,38,20' : '190,150,105'},${0.12 + r() * 0.22})`
    g.lineWidth = 1 + r() * 2
    const y = r() * tam
    g.beginPath()
    g.moveTo(0, y)
    g.bezierCurveTo(tam * 0.3, y + (r() - 0.5) * 10, tam * 0.7, y + (r() - 0.5) * 10, tam, y)
    g.stroke()
  }
  // juntas entre tablas
  g.fillStyle = 'rgba(40,24,12,0.75)'
  for (let i = 0; i < 8; i++) g.fillRect((i / 8) * tam, 0, 3, tam)
}
// Ramas de pino: verde oscuro con agujas.
function pintarPino(g, tam) {
  const r = azar(9)
  g.fillStyle = '#1c5f34'
  g.fillRect(0, 0, tam, tam)
  for (let i = 0; i < 2200; i++) {
    const x = r() * tam
    const y = r() * tam
    g.strokeStyle = r() > 0.55 ? 'rgba(70,150,88,0.55)' : 'rgba(8,40,20,0.6)'
    g.lineWidth = 1
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + (r() - 0.5) * 8, y + 6 + r() * 8)
    g.stroke()
  }
}

let texturas = null
function usarTexturas() {
  return useMemo(() => (texturas ||= {
    nieve: lienzo(512, pintarNieve, { repetir: 46 }),
    nieveCerca: lienzo(512, pintarNieve, { repetir: 2 }),
    relieveNieve: lienzo(512, (g, t) => pintarRelieve(g, t, { semilla: 4, cantidad: 240, radio: 26 }), { repetir: 46, color: false }),
    relieveAgua: lienzo(512, (g, t) => pintarRelieve(g, t, { semilla: 8, cantidad: 150, radio: 44 }), { repetir: 60, color: false }),
    madera: lienzo(256, pintarMadera, { repetir: 1 }),
    pino: lienzo(256, pintarPino, { repetir: 2 }),
  }), [])
}

// ---- Terreno y agua ----

function Terreno() {
  const tex = usarTexturas()
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(190, 190, 220, 220)
    g.rotateX(-Math.PI / 2)
    const pos = g.attributes.position
    const colores = new Float32Array(pos.count * 3)
    const c = new THREE.Color()
    const nieve = new THREE.Color('#ffffff')
    const sombra = new THREE.Color('#dfeaf6')
    const hielo = new THREE.Color('#c8e4f2')
    const fondo = new THREE.Color('#5f9db6')
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const z = pos.getZ(i)
      const h = alturaIsla(x, z)
      pos.setY(i, h)
      // arriba nieve; en la orilla, hielo; bajo el agua, el fondo se va poniendo azul
      if (h > 0.25) c.copy(nieve).lerp(sombra, 0.5 + 0.5 * Math.sin(x * 0.35) * Math.cos(z * 0.3))
      else if (h > -0.2) c.copy(hielo).lerp(nieve, (h + 0.2) / 0.45)
      else c.copy(hielo).lerp(fondo, Math.min(1, (-0.2 - h) / 2.2))
      colores[i * 3] = c.r
      colores[i * 3 + 1] = c.g
      colores[i * 3 + 2] = c.b
    }
    g.setAttribute('color', new THREE.BufferAttribute(colores, 3))
    g.computeVertexNormals()
    return g
  }, [])
  useEffect(() => () => geo.dispose(), [geo])
  return (
    <mesh geometry={geo} receiveShadow>
      <meshStandardMaterial vertexColors map={tex.nieve} bumpMap={tex.relieveNieve} bumpScale={0.6} roughness={0.82} />
    </mesh>
  )
}

function Agua() {
  const tex = usarTexturas()
  const ref = useRef()
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (ref.current) ref.current.position.y = NIVEL_AGUA + Math.sin(t * 0.9) * 0.035
    // las ondas se deslizan despacio
    tex.relieveAgua.offset.set(t * 0.012, t * 0.008)
  })
  return (
    <mesh ref={ref} rotation={[-Math.PI / 2, 0, 0]}>
      <circleGeometry args={[220, 64]} />
      <meshStandardMaterial color="#2aa9cf" transparent opacity={0.74} roughness={0.08} metalness={0.25} bumpMap={tex.relieveAgua} bumpScale={0.9} side={THREE.DoubleSide} />
    </mesh>
  )
}

// Con los ojos bajo el agua todo se ve azul y cercano.
function BajoElAgua() {
  const bajo = useRef(null)
  useFrame(({ camera, scene }) => {
    const ahora = camera.position.y < NIVEL_AGUA - 0.03
    if (ahora === bajo.current || !scene.fog || !scene.background?.isColor) return
    bajo.current = ahora
    scene.fog.color.set(ahora ? '#0e6f8f' : '#dcecf7')
    scene.fog.near = ahora ? 0.5 : 55
    scene.fog.far = ahora ? 20 : 200
    scene.background.set(ahora ? '#0e6f8f' : '#bcdcf2')
  })
  return null
}

// Témpanos de hielo flotando cerca de la orilla.
function Tempanos() {
  return TEMPANOS.map((t, i) => (
    <mesh key={i} position={[t.x, NIVEL_AGUA + 0.06, t.z]} rotation={[0, t.giro, 0]}><cylinderGeometry args={[t.radio, t.radio * 0.8, 0.32, 7]} /><meshStandardMaterial color="#eaf5fb" roughness={0.35} /></mesh>
  ))
}

// ---- Cosas de la isla ----

const LUCES = ['#ff4d6d', '#ffd23f', '#4dd2ff', '#7dff7a', '#ff9df2']

function Pino({ x, z, alto = 3, luces = false }) {
  const tex = usarTexturas()
  return (
    <group position={sobre(x, z)}>
      <mesh position={[0, alto * 0.14, 0]}><cylinderGeometry args={[0.14, 0.18, alto * 0.28, 8]} /><meshStandardMaterial color="#6b4a2b" map={tex.madera} roughness={1} /></mesh>
      {[0, 1, 2].map((i) => {
        const r = alto * (0.42 - i * 0.1)
        return (
          <group key={i} position={[0, alto * (0.42 + i * 0.24), 0]}>
            <mesh castShadow><coneGeometry args={[r, alto * 0.42, 14]} /><meshStandardMaterial map={tex.pino} roughness={0.95} /></mesh>
            {/* nieve encima de cada piso */}
            <mesh position={[0, alto * 0.09, 0]}><coneGeometry args={[r * 0.72, alto * 0.26, 14]} /><meshStandardMaterial color="#ffffff" map={tex.nieveCerca} roughness={0.9} /></mesh>
            {luces && [0, 1, 2, 3, 4].map((k) => {
              const a = (k / 5) * Math.PI * 2 + i
              return <mesh key={k} position={[Math.sin(a) * r * 0.78, -alto * 0.15, Math.cos(a) * r * 0.78]}><sphereGeometry args={[0.07, 8, 8]} /><meshBasicMaterial color={LUCES[(k + i) % LUCES.length]} toneMapped={false} /></mesh>
            })}
          </group>
        )
      })}
    </group>
  )
}

function Regalo({ x, z, color, cinta = '#ffffff', tam = 0.5, giro = 0 }) {
  return (
    <group position={sobre(x, z, tam / 2)} rotation={[0, giro, 0]}>
      <mesh castShadow><boxGeometry args={[tam, tam, tam]} /><meshStandardMaterial color={color} roughness={0.45} /></mesh>
      <mesh><boxGeometry args={[tam * 1.02, tam * 1.02, tam * 0.16]} /><meshStandardMaterial color={cinta} roughness={0.3} /></mesh>
      <mesh><boxGeometry args={[tam * 0.16, tam * 1.02, tam * 1.02]} /><meshStandardMaterial color={cinta} roughness={0.3} /></mesh>
      <mesh position={[0, tam * 0.58, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[tam * 0.14, tam * 0.045, 8, 14]} /><meshStandardMaterial color={cinta} /></mesh>
    </group>
  )
}

// El árbol grande, en lo alto de la colina: luces que parpadean, estrella y regalos al pie.
function ArbolNavidad() {
  const tex = usarTexturas()
  const { x, z } = ISLA.arbol
  const luces = useRef()
  const estrella = useRef()
  const bolas = useMemo(() => {
    const r = azar(7)
    const lista = []
    for (let i = 0; i < 60; i++) {
      const t = r() // 0 abajo, 1 arriba
      const a = r() * Math.PI * 2
      const radio = (1 - t) * 2.2 + 0.12
      lista.push({ p: [Math.sin(a) * radio, 1.5 + t * 6, Math.cos(a) * radio], color: LUCES[i % LUCES.length], fase: r() * 6 })
    }
    return lista
  }, [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    luces.current?.children.forEach((m, i) => { m.scale.setScalar(0.75 + 0.45 * Math.max(0, Math.sin(t * 2.4 + bolas[i].fase))) })
    if (estrella.current) estrella.current.rotation.y = t * 0.8
  })
  return (
    <>
      <group position={sobre(x, z)}>
        <mesh position={[0, 0.8, 0]}><cylinderGeometry args={[0.35, 0.45, 1.6, 12]} /><meshStandardMaterial color="#6b4a2b" map={tex.madera} roughness={1} /></mesh>
        {[0, 1, 2, 3].map((i) => (
          <group key={i} position={[0, 2.4 + i * 1.45, 0]}>
            <mesh castShadow><coneGeometry args={[2.5 - i * 0.55, 2.4, 18]} /><meshStandardMaterial map={tex.pino} roughness={0.95} /></mesh>
            <mesh position={[0, 0.55, 0]}><coneGeometry args={[(2.5 - i * 0.55) * 0.6, 1.3, 18]} /><meshStandardMaterial color="#ffffff" map={tex.nieveCerca} roughness={0.9} /></mesh>
          </group>
        ))}
        <group ref={luces}>
          {bolas.map((b, i) => <mesh key={i} position={b.p}><sphereGeometry args={[0.11, 10, 10]} /><meshBasicMaterial color={b.color} toneMapped={false} /></mesh>)}
        </group>
        <mesh ref={estrella} position={[0, 8.1, 0]}><octahedronGeometry args={[0.45, 0]} /><meshBasicMaterial color="#ffe066" toneMapped={false} /></mesh>
        <pointLight position={[0, 8, 0]} color="#ffe066" intensity={18} distance={18} />
        <pointLight position={[0, 3, 2.6]} color="#ff9d6b" intensity={10} distance={10} />
      </group>
    </>
  )
}

function MunecoDeNieve({ x, z, giro = 0 }) {
  const tex = usarTexturas()
  const blanco = <meshStandardMaterial color="#ffffff" map={tex.nieveCerca} roughness={0.9} />
  return (
    <group position={sobre(x, z)} rotation={[0, giro, 0]}>
      <mesh position={[0, 0.5, 0]} castShadow><sphereGeometry args={[0.55, 24, 20]} />{blanco}</mesh>
      <mesh position={[0, 1.25, 0]} castShadow><sphereGeometry args={[0.4, 24, 20]} />{blanco}</mesh>
      <mesh position={[0, 1.82, 0]} castShadow><sphereGeometry args={[0.28, 24, 20]} />{blanco}</mesh>
      <mesh position={[0, 1.8, 0.32]} rotation={[Math.PI / 2, 0, 0]}><coneGeometry args={[0.05, 0.28, 10]} /><meshStandardMaterial color="#ff7a1a" /></mesh>
      {[-1, 1].map((l) => <mesh key={l} position={[l * 0.1, 1.9, 0.25]}><sphereGeometry args={[0.035, 8, 8]} /><meshStandardMaterial color="#111" /></mesh>)}
      {[0.1, -0.1, -0.3].map((y) => <mesh key={y} position={[0, 1.25 + y, 0.38]}><sphereGeometry args={[0.04, 8, 8]} /><meshStandardMaterial color="#111" /></mesh>)}
      {/* bufanda de la U y gorro */}
      <mesh position={[0, 1.58, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.25, 0.07, 10, 20]} /><meshStandardMaterial color="#7A1F2B" roughness={1} /></mesh>
      <mesh position={[0, 2.2, 0]}><coneGeometry args={[0.24, 0.45, 14]} /><meshStandardMaterial color="#c81e2e" /></mesh>
      <mesh position={[0, 2.43, 0]}><sphereGeometry args={[0.07, 10, 10]} /><meshStandardMaterial color="#fff" /></mesh>
      {[-1, 1].map((l) => <mesh key={l} position={[l * 0.6, 1.35, 0]} rotation={[0, 0, l * -1.0]}><cylinderGeometry args={[0.02, 0.03, 0.7, 6]} /><meshStandardMaterial color="#5b3d24" /></mesh>)}
    </group>
  )
}

function Fogata({ x, z }) {
  const tex = usarTexturas()
  const luz = useRef()
  const llama = useRef()
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (luz.current) luz.current.intensity = 14 + Math.sin(t * 11) * 3 + Math.sin(t * 23) * 2
    if (llama.current) llama.current.scale.set(1 + Math.sin(t * 13) * 0.12, 1 + Math.sin(t * 9) * 0.2, 1 + Math.cos(t * 11) * 0.12)
  })
  return (
    <group position={sobre(x, z)}>
      {[0, 1, 2, 3].map((i) => <mesh key={i} position={[0, 0.1, 0]} rotation={[0, (i / 4) * Math.PI, Math.PI / 2 - 0.25]}><cylinderGeometry args={[0.07, 0.07, 0.9, 8]} /><meshStandardMaterial color="#5a3a22" map={tex.madera} /></mesh>)}
      <mesh ref={llama} position={[0, 0.45, 0]}><coneGeometry args={[0.25, 0.7, 10]} /><meshBasicMaterial color="#ff9a2e" toneMapped={false} /></mesh>
      <mesh position={[0, 0.35, 0]}><coneGeometry args={[0.15, 0.4, 10]} /><meshBasicMaterial color="#ffe27a" toneMapped={false} /></mesh>
      <pointLight ref={luz} position={[0, 0.8, 0]} color="#ff9a4d" distance={12} />
      {[[-1.3, 0.2], [1.2, 0.5], [0.1, -1.4]].map(([dx, dz], i) => (
        <mesh key={i} position={[dx, 0.2, dz]} rotation={[0, i * 1.3, Math.PI / 2]}><cylinderGeometry args={[0.2, 0.2, 1.1, 12]} /><meshStandardMaterial map={tex.madera} roughness={1} /></mesh>
      ))}
    </group>
  )
}

// Humo de la chimenea: bolitas grises que suben, se agrandan y se apagan.
function Humo({ position }) {
  const grupo = useRef()
  const N = 12
  useFrame(({ clock }) => {
    grupo.current?.children.forEach((m, i) => {
      const t = (clock.elapsedTime * 0.22 + i / N) % 1
      m.position.set(Math.sin(t * 5 + i) * 0.25 * t + t * 0.9, t * 3.6, Math.cos(t * 4 + i * 2) * 0.2 * t)
      m.scale.setScalar(0.22 + t * 0.75)
      m.material.opacity = 0.55 * (1 - t) * Math.min(1, t * 8)
    })
  })
  return (
    <group ref={grupo} position={position}>
      {Array.from({ length: N }, (_, i) => <mesh key={i}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#d9dde3" transparent opacity={0} depthWrite={false} roughness={1} /></mesh>)}
    </group>
  )
}

function Sillon({ asiento }) {
  // se dibuja mirando a +z y se gira hacia la mesa
  return (
    <group position={[asiento.x, PISO_CABANA, asiento.z]} rotation={[0, asiento.rumbo, 0]} userData={{ accion: 'sentarse', asiento, alcance: 3 }}>
      <mesh position={[0, 0.2, 0]} castShadow><boxGeometry args={[0.85, 0.4, 0.8]} /><meshStandardMaterial color="#8a1f2e" roughness={0.95} /></mesh>
      <mesh position={[0, 0.62, -0.34]} castShadow><boxGeometry args={[0.85, 0.75, 0.2]} /><meshStandardMaterial color="#7a1a28" roughness={0.95} /></mesh>
      {[-1, 1].map((l) => <mesh key={l} position={[l * 0.42, 0.42, 0.02]}><boxGeometry args={[0.16, 0.42, 0.78]} /><meshStandardMaterial color="#7a1a28" roughness={0.95} /></mesh>)}
      <mesh position={[0, 0.43, 0.05]}><boxGeometry args={[0.66, 0.08, 0.62]} /><meshStandardMaterial color="#F1E6C8" roughness={1} /></mesh>
    </group>
  )
}

// Cabaña de troncos a la que se entra: mesa con sillones para sentarse, fogata en la
// chimenea y humo saliendo por arriba. Sus medidas y choques están en relieveIsla.
function Cabana() {
  const tex = usarTexturas()
  const { x, z, ancho, fondo, alto, puerta, muro } = ISLA.cabana
  const luz = useRef()
  const llama = useRef()
  const troncos = useMemo(() => { const t = tex.madera.clone(); t.rotation = Math.PI / 2; t.repeat.set(1.5, 3); t.needsUpdate = true; return t }, [tex])
  const tablas = useMemo(() => { const t = tex.madera.clone(); t.repeat.set(4, 1); t.needsUpdate = true; return t }, [tex])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (luz.current) luz.current.intensity = 16 + Math.sin(t * 11) * 3 + Math.sin(t * 23) * 2
    if (llama.current) llama.current.scale.set(1 + Math.sin(t * 13) * 0.12, 1 + Math.sin(t * 9) * 0.22, 1 + Math.cos(t * 11) * 0.12)
  })
  const pared = <meshStandardMaterial map={troncos} roughness={1} />
  const lado = (ancho - puerta) / 2
  const hx = HOGAR_CABANA.x - x
  const hz = HOGAR_CABANA.z - z
  const caida = Math.atan2(1.5, fondo / 2 + 0.5) // inclinación del techo
  const largoTecho = Math.hypot(1.5, fondo / 2 + 0.5)
  return (
    <>
      <group position={[x, PISO_CABANA, z]}>
        {/* base de piedra y piso de tablas */}
        <mesh position={[0, -0.75, 0]}><boxGeometry args={[ancho + 0.3, 1.5, fondo + 0.3]} /><meshStandardMaterial color="#8b8f98" roughness={1} /></mesh>
        <mesh position={[0, 0.005, 0]} receiveShadow><boxGeometry args={[ancho, 0.02, fondo]} /><meshStandardMaterial map={tablas} roughness={0.9} /></mesh>
        <mesh position={[0, 0.02, 0.5]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[2.2, 32]} /><meshStandardMaterial color="#7A1F2B" roughness={1} /></mesh>
        {/* paredes: fondo, lados y frente con el hueco de la puerta */}
        <mesh position={[0, alto / 2, -fondo / 2]} castShadow><boxGeometry args={[ancho, alto, muro]} />{pared}</mesh>
        {[-1, 1].map((l) => <mesh key={l} position={[l * ancho / 2, alto / 2, 0]} castShadow><boxGeometry args={[muro, alto, fondo]} />{pared}</mesh>)}
        {[-1, 1].map((l) => <mesh key={l} position={[l * (puerta / 2 + lado / 2), alto / 2, fondo / 2]} castShadow><boxGeometry args={[lado, alto, muro]} />{pared}</mesh>)}
        <mesh position={[0, alto - 0.25, fondo / 2]}><boxGeometry args={[puerta, 0.5, muro]} />{pared}</mesh>
        {/* ventanas encendidas a los lados de la puerta y en los costados */}
        {[-1, 1].map((l) => <mesh key={l} position={[l * (puerta / 2 + lado / 2), 1.45, fondo / 2 + muro / 2 + 0.01]}><planeGeometry args={[1, 0.8]} /><meshBasicMaterial color="#ffd27a" toneMapped={false} /></mesh>)}
        {[-1, 1].map((l) => <mesh key={l} position={[l * (ancho / 2 + muro / 2 + 0.01), 1.45, 0.6]} rotation={[0, l * Math.PI / 2, 0]}><planeGeometry args={[1.1, 0.8]} /><meshBasicMaterial color="#ffd27a" toneMapped={false} /></mesh>)}
        {/* techo a dos aguas, nevado, con los triángulos de los costados */}
        {[-1, 1].map((l) => (
          <mesh key={l} position={[0, alto + 0.75, l * (fondo / 4 + 0.25)]} rotation={[l * caida, 0, 0]} castShadow>
            <boxGeometry args={[ancho + 0.9, 0.2, largoTecho + 0.25]} /><meshStandardMaterial color="#ffffff" map={tex.nieveCerca} roughness={0.9} />
          </mesh>
        ))}
        {[-1, 1].map((l) => (
          <mesh key={l} position={[l * ancho / 2, alto, 0]} rotation={[0, Math.PI / 2, 0]} scale={[fondo / 2, 1.5, 1]}>
            <shapeGeometry args={[TRIANGULO]} /><meshStandardMaterial map={tex.madera} side={THREE.DoubleSide} roughness={1} />
          </mesh>
        ))}
        {/* chimenea: hogar de piedra con la fogata, y el tiro hasta arriba del techo */}
        <group position={[hx, 0, hz]}>
          <mesh position={[0, 0.12, 0]}><boxGeometry args={[HOGAR_CABANA.ancho, 0.24, HOGAR_CABANA.fondo]} /><meshStandardMaterial color="#6f737c" roughness={1} /></mesh>
          {[-1, 1].map((l) => <mesh key={l} position={[l * (HOGAR_CABANA.ancho / 2 - 0.15), 0.85, 0]}><boxGeometry args={[0.3, 1.25, HOGAR_CABANA.fondo]} /><meshStandardMaterial color="#7c8089" roughness={1} /></mesh>)}
          <mesh position={[0, 1.6, 0]}><boxGeometry args={[HOGAR_CABANA.ancho, 0.3, HOGAR_CABANA.fondo]} /><meshStandardMaterial color="#6f737c" roughness={1} /></mesh>
          <mesh position={[0, alto / 2 + 1.75, -0.12]} castShadow><boxGeometry args={[0.9, alto + 1.1, 0.6]} /><meshStandardMaterial color="#7c8089" roughness={1} /></mesh>
          {[0, 1, 2].map((i) => <mesh key={i} position={[0, 0.32, 0.05]} rotation={[0, i * 1.05, Math.PI / 2]}><cylinderGeometry args={[0.07, 0.07, 0.8, 8]} /><meshStandardMaterial color="#4a2f1b" map={tex.madera} /></mesh>)}
          <mesh ref={llama} position={[0, 0.62, 0.05]}><coneGeometry args={[0.24, 0.62, 10]} /><meshBasicMaterial color="#ff9a2e" toneMapped={false} /></mesh>
          <mesh position={[0, 0.52, 0.05]}><coneGeometry args={[0.14, 0.36, 10]} /><meshBasicMaterial color="#ffe27a" toneMapped={false} /></mesh>
          <pointLight ref={luz} position={[0, 0.9, 0.9]} color="#ff9a4d" distance={11} />
          <Humo position={[0, alto + 2.35, -0.12]} />
        </group>
        <pointLight position={[0, alto - 0.3, 0.8]} color="#ffd9a0" intensity={7} distance={9} />
        {/* mesa redonda con una tacita para cada uno */}
        <group position={[MESA_CABANA.x - x, 0, MESA_CABANA.z - z]}>
          <mesh position={[0, 0.36, 0]}><cylinderGeometry args={[0.09, 0.14, 0.72, 10]} /><meshStandardMaterial map={tex.madera} roughness={1} /></mesh>
          <mesh position={[0, 0.74, 0]} castShadow><cylinderGeometry args={[MESA_CABANA.radio, MESA_CABANA.radio, 0.07, 28]} /><meshStandardMaterial map={tex.madera} roughness={0.8} /></mesh>
          {[-1, 1].map((l) => <mesh key={l} position={[l * 0.3, 0.84, 0.1]}><cylinderGeometry args={[0.06, 0.05, 0.12, 12]} /><meshStandardMaterial color={l < 0 ? '#e0527a' : '#1f5fae'} /></mesh>)}
          <mesh position={[0, 0.83, -0.2]}><coneGeometry args={[0.1, 0.24, 8]} /><meshStandardMaterial color="#1f6b3a" /></mesh>
        </group>
        {/* guirnalda de luces sobre la puerta */}
        {Array.from({ length: 13 }, (_, i) => <mesh key={i} position={[-ancho / 2 + 0.4 + i * ((ancho - 0.8) / 12), alto - 0.12 - Math.sin((i / 12) * Math.PI) * 0.18, fondo / 2 + muro / 2 + 0.06]}><sphereGeometry args={[0.06, 8, 8]} /><meshBasicMaterial color={LUCES[i % LUCES.length]} toneMapped={false} /></mesh>)}
      </group>
      {SILLONES_CABANA.map((a) => <Sillon key={`${a.x}${a.z}`} asiento={a} />)}
    </>
  )
}
const TRIANGULO = (() => { const s = new THREE.Shape(); s.moveTo(-1, 0); s.lineTo(1, 0); s.lineTo(0, 1); s.closePath(); return s })()

function Muelle() {
  const tex = usarTexturas()
  const { x0, x1, z, ancho, alto } = ISLA.muelle
  const largo = x1 - x0
  const tablas = useMemo(() => { const t = tex.madera.clone(); t.repeat.set(6, 1); t.needsUpdate = true; return t }, [tex])
  return (
    <group position={[(x0 + x1) / 2, alto, z]}>
      <mesh position={[0, -0.06, 0]} castShadow><boxGeometry args={[largo, 0.12, ancho]} /><meshStandardMaterial map={tablas} roughness={1} /></mesh>
      {Array.from({ length: 7 }, (_, i) => [-1, 1].map((l) => (
        <mesh key={`${i}${l}`} position={[-largo / 2 + 0.4 + i * ((largo - 0.8) / 6), -1.6, l * (ancho / 2 - 0.1)]}><cylinderGeometry args={[0.09, 0.09, 3.6, 8]} /><meshStandardMaterial color="#6b4a2b" map={tex.madera} roughness={1} /></mesh>
      )))}
    </group>
  )
}

// Nieve que cae sobre toda la isla.
function Nevada({ cantidad = 1400 }) {
  const { geo, vel } = useMemo(() => {
    const r = azar(3)
    const pos = new Float32Array(cantidad * 3)
    const v = new Float32Array(cantidad)
    for (let i = 0; i < cantidad; i++) {
      pos[i * 3] = (r() - 0.5) * 90
      pos[i * 3 + 1] = r() * 16
      pos[i * 3 + 2] = (r() - 0.5) * 90
      v[i] = 0.7 + r() * 0.9
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    return { geo: g, vel: v }
  }, [cantidad])
  useEffect(() => () => geo.dispose(), [geo])
  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const p = geo.attributes.position
    const t = clock.elapsedTime
    for (let i = 0; i < cantidad; i++) {
      let y = p.getY(i) - vel[i] * dt
      if (y < 0) y += 16
      p.setY(i, y)
      p.setX(i, p.getX(i) + Math.sin(t + i) * dt * 0.25)
    }
    p.needsUpdate = true
  })
  return <points geometry={geo}><pointsMaterial color="#ffffff" size={0.13} sizeAttenuation transparent opacity={0.9} depthWrite={false} /></points>
}

export default function Isla({ calidad = 'alta', estado, activo }) {
  return (
    <group>
      <color attach="background" args={['#bcdcf2']} />
      <fog attach="fog" args={['#dcecf7', 55, 200]} />
      <Sky sunPosition={[60, 26, 40]} turbidity={5} rayleigh={0.45} mieCoefficient={0.006} mieDirectionalG={0.85} distance={700} />
      <hemisphereLight args={['#f1f8ff', '#a9c4dc', 1.05]} />
      <ambientLight intensity={0.3} />
      <directionalLight position={[60, 55, 40]} intensity={1.6} color="#fff1dc" />

      <BajoElAgua />
      <BolasDeNieve estado={estado} activo={activo} />
      <Terreno />
      <Agua />
      <Tempanos />
      <Muelle />
      <Cabana />
      {PINOS.map(([x, z, a], i) => <Pino key={`${x}${z}`} x={x} z={z} alto={a} luces={i % 2 === 0} />)}
      <ArbolNavidad />
      {MUNECOS.map((m) => <MunecoDeNieve key={`${m.x}${m.z}`} {...m} />)}
      <Fogata x={FOGATA.x} z={FOGATA.z} />
      {REGALOS.map((r) => <Regalo key={`${r.x}${r.z}`} {...r} />)}
      <Nevada cantidad={calidad === 'baja' ? 500 : 1400} />

      {/* el portal de vuelta */}
      <ArcoPortal color="#b39bff" texto="SALA DE PORTALES" position={sobre(ISLA.portal.x, ISLA.portal.z)} rotation={[0, GIRO_PORTAL, 0]} />
    </group>
  )
}
