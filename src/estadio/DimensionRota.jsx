import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import * as THREE from 'three'
import { ArcoPortal } from './Portales'
import { ALTO_B, ALTO_C, PASO, PUERTA_B, PUERTA_C, ROTA } from './relieveRota'

// La dimensión rota: un pedazo de piso flotando en un cielo que cambia de color, con
// escaleras y puertas que no llevan a ningún lado y cosas del estadio flotando sin sentido.
// Las medidas y las trampas están en relieveRota.

function azar(semilla) {
  let s = semilla
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
}

// Piso de cuadros al que le faltan pedazos (rosado y negro, como cuando falta la textura).
function texturaPiso() {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const g = c.getContext('2d')
  const r = azar(5)
  const n = 16
  const t = 512 / n
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const roto = r() < 0.13
    if (roto) {
      g.fillStyle = '#ff2bd6'; g.fillRect(i * t, j * t, t, t)
      g.fillStyle = '#0a0a0a'; g.fillRect(i * t, j * t, t / 2, t / 2); g.fillRect(i * t + t / 2, j * t + t / 2, t / 2, t / 2)
    } else {
      g.fillStyle = (i + j) % 2 ? '#e9e4ff' : '#6f5bd6'
      g.fillRect(i * t, j * t, t, t)
    }
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.magFilter = THREE.NearestFilter
  return tex
}

const COLORES = ['#ff5d8f', '#ffd23f', '#4dd2ff', '#7dff7a', '#b39bff', '#ff9a4d']

// Tramo de escalones sueltos: desde (x, y, z) avanza en dir ('x', '-x' o 'z'), subiendo o bajando.
function Escalera({ desde, pasos, dir, sube = 1, semilla = 1 }) {
  const lista = useMemo(() => {
    const r = azar(semilla)
    return Array.from({ length: pasos }, (_, i) => {
      const d = (i + 0.5) * PASO.largo
      const y = desde[1] + (sube > 0 ? (i + 1) * PASO.alto : -(i + 1) * PASO.alto)
      const pos = dir === 'x' ? [desde[0] + d, y, desde[2]] : dir === '-x' ? [desde[0] - d, y, desde[2]] : [desde[0], y, desde[2] + d]
      return { pos, color: COLORES[Math.floor(r() * COLORES.length)], chueco: (r() - 0.5) * 0.08 }
    })
  }, [desde, pasos, dir, sube, semilla])
  const largo = dir === 'z' ? [ROTA.ancho * 2, 0.14, PASO.largo * 0.92] : [PASO.largo * 0.92, 0.14, ROTA.ancho * 2]
  return lista.map((e, i) => (
    <mesh key={i} position={[e.pos[0], e.pos[1] - 0.07, e.pos[2]]} rotation={[0, e.chueco, 0]} castShadow receiveShadow>
      <boxGeometry args={largo} /><meshStandardMaterial color={e.color} roughness={0.6} />
    </mesh>
  ))
}

// Marco de puerta con un resplandor adentro.
function Puerta({ position, rotation, color = '#7dff7a', texto }) {
  const luz = useRef()
  useFrame(({ clock }) => { if (luz.current) luz.current.opacity = 0.55 + Math.sin(clock.elapsedTime * 3) * 0.2 })
  return (
    <group position={position} rotation={rotation}>
      {[-1, 1].map((l) => <mesh key={l} position={[l * 0.7, 1.1, 0]}><boxGeometry args={[0.16, 2.2, 0.2]} /><meshStandardMaterial color="#f4f0ff" /></mesh>)}
      <mesh position={[0, 2.26, 0]}><boxGeometry args={[1.56, 0.16, 0.2]} /><meshStandardMaterial color="#f4f0ff" /></mesh>
      <mesh position={[0, 1.1, 0]}><planeGeometry args={[1.24, 2.2]} /><meshBasicMaterial ref={luz} color={color} transparent opacity={0.6} side={THREE.DoubleSide} toneMapped={false} /></mesh>
      {texto && <Text position={[0, 2.62, 0]} fontSize={0.2} color="#ffffff" anchorX="center" outlineWidth={0.012} outlineColor="#11132a">{texto}</Text>}
    </group>
  )
}

function Cartel({ position, rotation, children, color = '#ffd23f' }) {
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 0.9, 0]}><cylinderGeometry args={[0.04, 0.04, 1.8, 8]} /><meshStandardMaterial color="#d8d3ee" /></mesh>
      <mesh position={[0, 1.75, 0]}><boxGeometry args={[1.9, 0.5, 0.06]} /><meshStandardMaterial color={color} /></mesh>
      <Text position={[0, 1.75, 0.04]} fontSize={0.2} color="#11132a" anchorX="center" anchorY="middle" fontWeight={700}>{children}</Text>
      <Text position={[0, 1.75, -0.04]} rotation={[0, Math.PI, 0]} fontSize={0.2} color="#11132a" anchorX="center" anchorY="middle" fontWeight={700}>{children}</Text>
    </group>
  )
}

// Cosas flotando sin ton ni son: arcos, pelotas, conos, cajas sin textura, pedazos de escalera.
function Flotantes({ cantidad }) {
  const grupo = useRef()
  const lista = useMemo(() => {
    const r = azar(77)
    return Array.from({ length: cantidad }, (_, i) => {
      const a = r() * Math.PI * 2
      const d = 14 + r() * 30
      return {
        tipo: i % 6,
        pos: [Math.cos(a) * d, -10 + r() * 34, Math.sin(a) * d],
        giro: [r() * 6, r() * 6, r() * 6],
        vel: [(r() - 0.5) * 0.5, (r() - 0.5) * 0.5, (r() - 0.5) * 0.3],
        tam: 0.7 + r() * 2.2,
        color: COLORES[Math.floor(r() * COLORES.length)],
        fase: r() * 6,
      }
    })
  }, [cantidad])
  useFrame(({ clock }, dt) => {
    grupo.current?.children.forEach((o, i) => {
      const f = lista[i]
      o.rotation.x += f.vel[0] * dt
      o.rotation.y += f.vel[1] * dt
      o.rotation.z += f.vel[2] * dt
      o.position.y = f.pos[1] + Math.sin(clock.elapsedTime * 0.4 + f.fase) * 0.8
    })
  })
  return (
    <group ref={grupo}>
      {lista.map((f, i) => (
        <group key={i} position={f.pos} rotation={f.giro} scale={f.tam}>
          {f.tipo === 0 ? (
            // arco de fútbol
            <>
              {[-1, 1].map((l) => <mesh key={l} position={[l * 1.2, 0, 0]}><boxGeometry args={[0.1, 1.6, 0.1]} /><meshStandardMaterial color="#ffffff" /></mesh>)}
              <mesh position={[0, 0.8, 0]}><boxGeometry args={[2.5, 0.1, 0.1]} /><meshStandardMaterial color="#ffffff" /></mesh>
            </>
          ) : f.tipo === 1 ? (
            <mesh><icosahedronGeometry args={[0.5, 1]} /><meshStandardMaterial color="#ffffff" flatShading /></mesh>
          ) : f.tipo === 2 ? (
            // caja sin textura
            <mesh><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial color={i % 2 ? '#ff2bd6' : '#0a0a0a'} emissive={i % 2 ? '#ff2bd6' : '#000000'} emissiveIntensity={0.35} /></mesh>
          ) : f.tipo === 3 ? (
            // pedacito de escalera que no va a ningún lado
            [0, 1, 2, 3].map((k) => <mesh key={k} position={[k * 0.4 - 0.6, k * 0.25 - 0.4, 0]}><boxGeometry args={[0.4, 0.1, 1]} /><meshStandardMaterial color={f.color} /></mesh>)
          ) : f.tipo === 4 ? (
            <mesh><coneGeometry args={[0.5, 1.4, 7]} /><meshStandardMaterial color={f.color} flatShading /></mesh>
          ) : (
            <mesh><torusGeometry args={[0.6, 0.14, 8, 20]} /><meshStandardMaterial color={f.color} /></mesh>
          )}
        </group>
      ))}
    </group>
  )
}

export default function DimensionRota({ calidad = 'alta' }) {
  const piso = useMemo(texturaPiso, [])
  const fondo = useRef()
  const niebla = useRef()
  const jaula = useRef()
  const color = useMemo(() => new THREE.Color(), [])
  useFrame(({ clock }, dt) => {
    // el cielo va cambiando de color, despacio
    color.setHSL((clock.elapsedTime * 0.02) % 1, 0.55, 0.13)
    fondo.current?.copy(color)
    niebla.current?.color.copy(color)
    if (jaula.current) { jaula.current.rotation.y += dt * 0.03; jaula.current.rotation.x += dt * 0.011 }
  })
  const { mitad, infinita: A, sube: B, baja: C } = ROTA
  return (
    <group>
      <color ref={fondo} attach="background" args={['#1a0f33']} />
      <fog ref={niebla} attach="fog" args={['#1a0f33', 18, 62]} />
      <ambientLight intensity={0.75} />
      <hemisphereLight args={['#ffd9f5', '#2a1a5e', 0.9]} />
      <directionalLight position={[10, 20, 6]} intensity={1.1} />
      <pointLight position={[0, 6, 0]} intensity={40} distance={30} color="#ff9df2" />

      {/* una jaula de alambre enorme alrededor de todo */}
      <mesh ref={jaula}><icosahedronGeometry args={[58, 2]} /><meshBasicMaterial color="#b39bff" wireframe transparent opacity={0.22} fog={false} /></mesh>

      {/* el piso, y una copia de cabeza allá arriba */}
      <mesh position={[0, -0.25, 0]} receiveShadow><boxGeometry args={[mitad * 2, 0.5, mitad * 2]} /><meshStandardMaterial map={piso} roughness={0.7} /></mesh>
      <mesh position={[-22, 15, -20]} rotation={[Math.PI * 0.9, 0.4, 0.2]}><boxGeometry args={[mitad * 2, 0.5, mitad * 2]} /><meshStandardMaterial map={piso} roughness={0.7} /></mesh>

      {/* A: la escalera que no termina */}
      <Escalera desde={[A.desde, 0, 0]} pasos={Math.round(A.dibujada / PASO.largo)} dir="x" semilla={3} />
      {/* B: sube a una puerta que sale abajo */}
      <Escalera desde={[B.desde, 0, 0]} pasos={B.pasos} dir="-x" semilla={9} />
      <mesh position={[PUERTA_B.x + B.descanso / 2, ALTO_B - 0.1, 0]}><boxGeometry args={[B.descanso + 0.6, 0.2, ROTA.ancho * 2]} /><meshStandardMaterial color="#e9e4ff" /></mesh>
      <Puerta position={[PUERTA_B.x, ALTO_B, 0]} rotation={[0, Math.PI / 2, 0]} texto="SALIDA" />
      <Puerta position={[ROTA.salidaPuerta.x, 0, ROTA.salidaPuerta.z]} texto="ENTRADA" />
      {/* C: baja a una puerta que sale arriba */}
      <Escalera desde={[0, 0, C.desde]} pasos={C.pasos} dir="z" sube={-1} semilla={21} />
      <mesh position={[0, ALTO_C - 0.1, PUERTA_C.z - C.descanso / 2]}><boxGeometry args={[ROTA.ancho * 2, 0.2, C.descanso + 0.6]} /><meshStandardMaterial color="#e9e4ff" /></mesh>
      <Puerta position={[0, ALTO_C, PUERTA_C.z]} color="#4dd2ff" texto="ARRIBA" />

      {/* carteles que no ayudan */}
      <Cartel position={[5.5, 0, 2.6]} rotation={[0, -Math.PI / 2, 0]}>YA CASI LLEGAS</Cartel>
      <Cartel position={[-5.6, 0, -2.4]} rotation={[0, Math.PI / 2, 0]} color="#7dff7a">ATAJO (MISMO LUGAR)</Cartel>
      <Cartel position={[2.6, 0, 5.8]} color="#4dd2ff">ABAJO ES ARRIBA</Cartel>
      <Cartel position={[-3, 0, 6.6]} rotation={[0, 0.5, Math.PI]} color="#ff5d8f">ESTAS AQUI</Cartel>
      <Cartel position={[3.4, 0, -3]} rotation={[0, 0.7, 0]}>ESTAS AQUI</Cartel>
      <Cartel position={[-2.6, 0, -1.2]} rotation={[0, -0.9, 0]} color="#b39bff">ESTAS AQUI</Cartel>

      <Flotantes cantidad={calidad === 'baja' ? 28 : 70} />

      {/* la única salida de verdad */}
      <ArcoPortal color="#b39bff" texto="SALA DE PORTALES" position={[ROTA.portal.x, 0, ROTA.portal.z]} />
    </group>
  )
}
