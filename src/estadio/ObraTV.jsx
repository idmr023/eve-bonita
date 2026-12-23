import { useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { PerspectiveCamera, RenderTexture, Text } from '@react-three/drei'
import * as THREE from 'three'
import { ESCENAS } from '../components/TheaterCurtainScene'

// La obra de teatro de "Nuestra historia", dibujada dentro de la pantalla de la
// tele del museo: es una escena 3D aparte que se pinta en una textura.
// Cada capítulo tiene su decorado; el telón se cierra y se abre entre uno y otro.

const FOV = 32
const D_HUD = 5 // distancia del telón y los rótulos a la cámara
const ALTO_HUD = 2 * D_HUD * Math.tan(THREE.MathUtils.degToRad(FOV / 2))
const ANCHO_HUD = (ALTO_HUD * 16) / 9
const ESCALA_MUNECO = 1.45
const LLEGADA = 1.8 // segundos que tardan en entrar a escena
const LETRAS_POR_SEGUNDO = 24
const GRANATE = '#8a1022'
const ORO = '#f5d67b'
const damp = THREE.MathUtils.damp

// Encuadre de cada capítulo: la cámara se va acercando conforme avanza la historia.
const CAMARAS = [
  { z: 8.6, y: 1.8, mira: 1.7 },
  { z: 8.0, y: 1.7, mira: 1.6 },
  { z: 7.2, y: 1.6, mira: 1.5 },
  { z: 6.4, y: 1.45, mira: 1.35 },
]
const LUCES = [
  { color: '#ffffff', fuerza: 0.95, piso: '#b9c2cf' },
  { color: '#fff1dc', fuerza: 0.95, piso: '#c9a877' },
  { color: '#ffc9a3', fuerza: 0.8, piso: '#5a5d66' },
  { color: '#b9b4ff', fuerza: 0.75, piso: '#2f2745' },
]

// La obra avanza sola: cuando un capítulo termina, avisa para pasar al siguiente.
// Va con el reloj de la propia obra, así no se adelanta si el equipo va lento.
export const EVENTO_SIGUIENTE = 'tv-siguiente'
const PAUSA_FINAL = 5.5 // segundos para leer el globo antes de cerrar el telón

const esIvan = (autor = '') => /iv[aá]n/i.test(autor)

function rectRedondo(w, h, r) {
  const s = new THREE.Shape()
  const x = -w / 2
  const y = -h / 2
  s.moveTo(x + r, y)
  s.lineTo(x + w - r, y)
  s.quadraticCurveTo(x + w, y, x + w, y + r)
  s.lineTo(x + w, y + h - r)
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  s.lineTo(x + r, y + h)
  s.quadraticCurveTo(x, y + h, x, y + h - r)
  s.lineTo(x, y + r)
  s.quadraticCurveTo(x, y, x + r, y)
  return s
}

function formaCorazon() {
  const s = new THREE.Shape()
  s.moveTo(0, -0.9)
  s.bezierCurveTo(-1.6, 0.2, -0.9, 1.3, 0, 0.5)
  s.bezierCurveTo(0.9, 1.3, 1.6, 0.2, 0, -0.9)
  return s
}

// Plano con degradado vertical (cielos de fondo).
function Degradado({ arriba, abajo, ...props }) {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(18, 8, 1, 8)
    const pos = g.attributes.position
    const col = new Float32Array(pos.count * 3)
    const a = new THREE.Color(arriba)
    const b = new THREE.Color(abajo)
    const c = new THREE.Color()
    for (let i = 0; i < pos.count; i++) {
      c.copy(b).lerp(a, (pos.getY(i) + 4) / 8)
      col.set([c.r, c.g, c.b], i * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    return g
  }, [arriba, abajo])
  return <mesh geometry={geo} {...props}><meshBasicMaterial vertexColors /></mesh>
}

// ---------- Muñecos ----------
// lado: -1 entra por la izquierda (Cheva), 1 por la derecha (Iván).
function Muneco({ lado, quien, estado, ropa, acento, pelo, piel, coletas = false }) {
  const raiz = useRef()
  const cuerpo = useRef()
  const brazoI = useRef()
  const brazoD = useRef()
  const piernaI = useRef()
  const piernaD = useRef()
  const ojos = useRef()
  const sonrisa = useRef()
  const boca = useRef()
  const rubor = useRef()
  const version = useRef(-1)

  useFrame((s, dtCrudo) => {
    const e = estado.current[quien]
    const g = raiz.current
    if (!g) return
    const dt = Math.min(dtCrudo, 0.1)
    if (version.current !== estado.current.version) {
      // capítulo nuevo: vuelve a entrar desde fuera del escenario
      version.current = estado.current.version
      g.position.x = lado * 5.4
    }
    const T = s.clock.elapsedTime
    const dx = e.x - g.position.x
    g.position.x += Math.sign(dx) * Math.min(Math.abs(dx), dt * 2.5)
    const camina = Math.abs(dx) > 0.03
    const fase = T * 9 + lado
    g.rotation.y = damp(g.rotation.y, camina ? Math.sign(dx) * 1.25 : e.rot, 7, dt)

    const zancada = camina ? Math.sin(fase) * 0.75 : 0
    piernaI.current.rotation.x = damp(piernaI.current.rotation.x, zancada, 14, dt)
    piernaD.current.rotation.x = damp(piernaD.current.rotation.x, -zancada, 14, dt)
    cuerpo.current.position.y = camina
      ? Math.abs(Math.sin(fase)) * 0.05
      : Math.sin(T * 2 + lado) * 0.012 + (e.habla ? Math.abs(Math.sin(T * 7)) * 0.025 : 0)
    cuerpo.current.rotation.x = damp(cuerpo.current.rotation.x, e.beso ? 0.24 : 0, 4, dt)

    // brazos: [giro al costado, giro al frente]
    let i = [-0.22, 0]
    let d = [0.22, 0]
    if (camina) { i = [-0.15, -zancada * 0.7]; d = [0.15, zancada * 0.7] }
    else if (e.beso) { i = [-0.2, -1.15]; d = [0.2, -1.15] }
    else if (e.saluda) d = [2.55 + Math.sin(T * 10) * 0.32, 0]
    else if (e.habla) d = [0.75 + Math.sin(T * 5) * 0.22, -0.55]
    brazoI.current.rotation.z = damp(brazoI.current.rotation.z, i[0], 10, dt)
    brazoI.current.rotation.x = damp(brazoI.current.rotation.x, i[1], 10, dt)
    brazoD.current.rotation.z = damp(brazoD.current.rotation.z, d[0], 10, dt)
    brazoD.current.rotation.x = damp(brazoD.current.rotation.x, d[1], 10, dt)

    const parpadea = (T * 0.9 + (lado + 1) * 0.8) % 3.4 < 0.13
    ojos.current.scale.y = damp(ojos.current.scale.y, e.beso || parpadea ? 0.12 : 1, 30, dt)
    sonrisa.current.visible = !e.habla
    boca.current.visible = !!e.habla
    boca.current.scale.y = 0.45 + Math.abs(Math.sin(T * 11)) * 0.9
    rubor.current.children.forEach((m) => { m.material.opacity = damp(m.material.opacity, e.beso ? 0.9 : 0.4, 4, dt) })
  })

  return (
    <group ref={raiz} position={[lado * 5.4, 0, 0]} scale={ESCALA_MUNECO}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0]}>
        <circleGeometry args={[0.34, 20]} />
        <meshBasicMaterial color="black" transparent opacity={0.24} depthWrite={false} />
      </mesh>
      <group ref={cuerpo}>
        {[[piernaI, -0.13], [piernaD, 0.13]].map(([ref, x]) => (
          <group key={x} ref={ref} position={[x, 0.36, 0]}>
            <mesh position={[0, -0.16, 0]}><capsuleGeometry args={[0.095, 0.18, 6, 12]} /><meshLambertMaterial color="#27324a" /></mesh>
            <mesh position={[0, -0.31, 0.05]}><boxGeometry args={[0.2, 0.1, 0.3]} /><meshLambertMaterial color="#fff8f0" /></mesh>
          </group>
        ))}
        <mesh position={[0, 0.56, 0]}><capsuleGeometry args={[0.2, 0.3, 8, 18]} /><meshLambertMaterial color={ropa} /></mesh>
        <mesh position={[0, 0.6, 0.165]} rotation={[0.08, 0, 0]}><boxGeometry args={[0.3, 0.07, 0.08]} /><meshLambertMaterial color={acento} /></mesh>
        {[[brazoI, -0.25], [brazoD, 0.25]].map(([ref, x]) => (
          <group key={x} ref={ref} position={[x, 0.74, 0]}>
            <mesh position={[0, -0.17, 0]}><capsuleGeometry args={[0.068, 0.24, 6, 10]} /><meshLambertMaterial color={ropa} /></mesh>
            <mesh position={[0, -0.36, 0]}><sphereGeometry args={[0.075, 12, 10]} /><meshLambertMaterial color={piel} /></mesh>
          </group>
        ))}
        {/* cabeza */}
        <group position={[0, 0.98, 0]}>
          <mesh><sphereGeometry args={[0.28, 28, 22]} /><meshLambertMaterial color={piel} /></mesh>
          <mesh position={[0, 0.06, -0.025]} rotation={[0.14, 0, 0]}>
            <sphereGeometry args={[0.296, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
            <meshLambertMaterial color={pelo} />
          </mesh>
          {coletas && [-1, 1].map((l) => (
            <group key={l}>
              <mesh position={[l * 0.27, -0.24, -0.04]} rotation={[0, 0, l * -0.18]}><capsuleGeometry args={[0.085, 0.42, 6, 10]} /><meshLambertMaterial color={pelo} /></mesh>
              <mesh position={[l * 0.25, 0.0, -0.03]}><sphereGeometry args={[0.05, 10, 8]} /><meshLambertMaterial color={acento} /></mesh>
            </group>
          ))}
          <group ref={ojos} position={[0, 0.0, 0.25]}>
            {[-0.1, 0.1].map((x) => (
              <group key={x} position={[x, 0, 0]}>
                <mesh><sphereGeometry args={[0.046, 14, 12]} /><meshBasicMaterial color="#2b1b12" /></mesh>
                <mesh position={[0.015, 0.02, 0.036]}><sphereGeometry args={[0.015, 8, 8]} /><meshBasicMaterial color="white" /></mesh>
              </group>
            ))}
          </group>
          <mesh ref={sonrisa} position={[0, -0.1, 0.255]} rotation={[0, 0, Math.PI]}>
            <torusGeometry args={[0.065, 0.013, 6, 14, Math.PI]} />
            <meshBasicMaterial color="#8b3a2e" />
          </mesh>
          <mesh ref={boca} position={[0, -0.12, 0.262]} visible={false}>
            <sphereGeometry args={[0.04, 12, 10]} />
            <meshBasicMaterial color="#6b1f24" />
          </mesh>
          <group ref={rubor}>
            {[-0.17, 0.17].map((x) => (
              <mesh key={x} position={[x, -0.07, 0.215]} rotation={[0, x * 3.6, 0]}>
                <circleGeometry args={[0.048, 14]} />
                <meshBasicMaterial color="#ff8fa3" transparent opacity={0.4} depthWrite={false} />
              </mesh>
            ))}
          </group>
          {coletas && [[-0.13, -0.045], [-0.075, -0.06], [0.13, -0.045], [0.075, -0.06]].map(([x, y]) => (
            <mesh key={x} position={[x, y, 0.262 - Math.abs(x) * 0.12]}><sphereGeometry args={[0.012, 6, 6]} /><meshBasicMaterial color="#c6866a" /></mesh>
          ))}
        </group>
      </group>
    </group>
  )
}

// ---------- Decorados ----------
function Lockers() {
  const xs = Array.from({ length: 11 }, (_, i) => -3.45 + i * 0.69)
  return (
    <group>
      <mesh position={[0, 3, -3]}><planeGeometry args={[18, 8]} /><meshLambertMaterial color="#dfe6ee" /></mesh>
      <mesh position={[0, 3.55, -2.98]}><planeGeometry args={[18, 0.3]} /><meshBasicMaterial color="#1b4f9c" /></mesh>
      <Text position={[0, 3.55, -2.96]} fontSize={0.17} color="white" anchorX="center" anchorY="middle" letterSpacing={0.3}>LOCKERS</Text>
      {xs.map((x, i) => (
        <group key={x} position={[x, 0, -2.6]}>
          <mesh position={[0, 1.2, 0]}><boxGeometry args={[0.64, 2.4, 0.5]} /><meshLambertMaterial color={i % 2 ? '#6f8fb5' : '#5f7fa6'} /></mesh>
          {[1.95, 2.03, 2.11].map((y) => (
            <mesh key={y} position={[0, y, 0.255]}><boxGeometry args={[0.36, 0.025, 0.01]} /><meshBasicMaterial color="#3d5674" /></mesh>
          ))}
          <mesh position={[0.2, 1.25, 0.27]}><boxGeometry args={[0.05, 0.16, 0.04]} /><meshLambertMaterial color="#e8edf3" /></mesh>
        </group>
      ))}
      <group position={[0, 0, -1.5]}>
        <mesh position={[0, 0.46, 0]}><boxGeometry args={[2.8, 0.1, 0.5]} /><meshLambertMaterial color="#b98a55" /></mesh>
        {[-1.2, 1.2].map((x) => <mesh key={x} position={[x, 0.22, 0]}><boxGeometry args={[0.08, 0.44, 0.4]} /><meshLambertMaterial color="#4a5060" /></mesh>)}
      </group>
    </group>
  )
}

function Comedor() {
  return (
    <group>
      <mesh position={[0, 3, -3]}><planeGeometry args={[18, 8]} /><meshLambertMaterial color="#f3e3c8" /></mesh>
      <mesh position={[0, 0.5, -2.98]}><planeGeometry args={[18, 1]} /><meshLambertMaterial color="#c98f5a" /></mesh>
      {[-3.4, 0, 3.4].map((x) => (
        <group key={x} position={[x, 2.35, -2.96]}>
          <mesh><planeGeometry args={[2.3, 1.9]} /><meshBasicMaterial color="white" /></mesh>
          <mesh position={[0, 0, 0.01]}><planeGeometry args={[2.1, 1.7]} /><meshBasicMaterial color="#9fd3f7" /></mesh>
          <mesh position={[0.5, 0.35, 0.02]}><circleGeometry args={[0.22, 16]} /><meshBasicMaterial color="white" transparent opacity={0.75} /></mesh>
          <mesh position={[0.25, 0.3, 0.02]}><circleGeometry args={[0.16, 16]} /><meshBasicMaterial color="white" transparent opacity={0.75} /></mesh>
          <mesh position={[0, 0, 0.03]}><boxGeometry args={[0.06, 1.7, 0.02]} /><meshBasicMaterial color="white" /></mesh>
        </group>
      ))}
      <Text position={[0, 3.75, -2.95]} fontSize={0.16} color="#8a5a2b" anchorX="center" anchorY="middle" letterSpacing={0.3}>COMEDOR • PISO 2</Text>
      {[-2.2, 0, 2.2].map((x) => (
        <group key={x} position={[x, 0, -1.2]}>
          <mesh position={[0, 3.9, 0]}><cylinderGeometry args={[0.012, 0.012, 1.2, 6]} /><meshBasicMaterial color="#333" /></mesh>
          <mesh position={[0, 3.25, 0]}><coneGeometry args={[0.3, 0.26, 18, 1, true]} /><meshLambertMaterial color="#d9534f" side={THREE.DoubleSide} /></mesh>
          <mesh position={[0, 3.16, 0]}><sphereGeometry args={[0.09, 12, 10]} /><meshBasicMaterial color="#fff3c4" /></mesh>
        </group>
      ))}
      {/* la mesa con el almuerzo */}
      <group position={[0, 0, -0.75]}>
        <mesh position={[0, 0.8, 0]}><boxGeometry args={[2.2, 0.08, 0.95]} /><meshLambertMaterial color="#f7f3ea" /></mesh>
        {[-0.95, 0.95].map((x) => <mesh key={x} position={[x, 0.4, 0]}><boxGeometry args={[0.08, 0.8, 0.8]} /><meshLambertMaterial color="#9aa3b2" /></mesh>)}
        <mesh position={[-0.5, 0.91, 0.1]}><boxGeometry args={[0.42, 0.14, 0.3]} /><meshLambertMaterial color="#ff8fa3" /></mesh>
        <mesh position={[-0.5, 0.99, 0.1]}><boxGeometry args={[0.44, 0.03, 0.32]} /><meshLambertMaterial color="#ffd1da" /></mesh>
        <mesh position={[0.5, 0.91, 0.1]}><boxGeometry args={[0.42, 0.14, 0.3]} /><meshLambertMaterial color="#5a8fd6" /></mesh>
        <mesh position={[0.5, 0.99, 0.1]}><boxGeometry args={[0.44, 0.03, 0.32]} /><meshLambertMaterial color="#bcd6f5" /></mesh>
        <mesh position={[0, 0.98, -0.15]}><cylinderGeometry args={[0.06, 0.07, 0.3, 12]} /><meshLambertMaterial color="#7bc47f" /></mesh>
      </group>
      {/* microondas */}
      <group position={[4.1, 0, -2.5]}>
        <mesh position={[0, 0.55, 0]}><boxGeometry args={[1.3, 1.1, 0.6]} /><meshLambertMaterial color="#b98a55" /></mesh>
        <mesh position={[0, 1.35, 0]}><boxGeometry args={[0.8, 0.46, 0.45]} /><meshLambertMaterial color="#2a2e3a" /></mesh>
        <mesh position={[-0.1, 1.35, 0.23]}><planeGeometry args={[0.45, 0.3]} /><meshBasicMaterial color="#ffd98a" /></mesh>
      </group>
    </group>
  )
}

function Salida() {
  const ventanas = []
  for (let f = 0; f < 3; f++) for (let c = 0; c < 6; c++) ventanas.push([-2.75 + c * 1.1, 2.15 + f * 0.95, (f * 5 + c * 3) % 4 !== 0])
  return (
    <group>
      <Degradado arriba="#2b2a5a" abajo="#f29b6b" position={[0, 3, -4]} />
      <mesh position={[4.9, 2.9, -3.9]}><circleGeometry args={[0.5, 24]} /><meshBasicMaterial color="#ffd9a0" /></mesh>
      {/* el edificio de la oficina */}
      <group position={[-1.6, 0, -2.9]}>
        <mesh position={[0, 2.6, 0]}><boxGeometry args={[7.2, 5.2, 0.5]} /><meshLambertMaterial color="#39425a" /></mesh>
        {ventanas.map(([x, y, prendida]) => (
          <mesh key={`${x}-${y}`} position={[x, y, 0.26]}><planeGeometry args={[0.8, 0.6]} /><meshBasicMaterial color={prendida ? '#ffd98a' : '#27304a'} /></mesh>
        ))}
        <mesh position={[0, 1.55, 0.3]}><boxGeometry args={[2.6, 0.14, 0.7]} /><meshLambertMaterial color="#1b4f9c" /></mesh>
        <mesh position={[0, 0.75, 0.26]}><planeGeometry args={[1.9, 1.5]} /><meshBasicMaterial color="#bfe6ff" /></mesh>
        <mesh position={[0, 0.75, 0.27]}><boxGeometry args={[0.05, 1.5, 0.02]} /><meshBasicMaterial color="#39425a" /></mesh>
      </group>
      {/* farol */}
      <group position={[3.1, 0, -1.6]}>
        <mesh position={[0, 1.7, 0]}><cylinderGeometry args={[0.04, 0.06, 3.4, 8]} /><meshLambertMaterial color="#22252e" /></mesh>
        <mesh position={[-0.3, 3.35, 0]}><boxGeometry args={[0.7, 0.06, 0.06]} /><meshLambertMaterial color="#22252e" /></mesh>
        <mesh position={[-0.6, 3.25, 0]}><sphereGeometry args={[0.14, 14, 12]} /><meshBasicMaterial color="#fff3c4" /></mesh>
        <mesh position={[-0.6, 3.25, -0.05]}><circleGeometry args={[0.5, 24]} /><meshBasicMaterial color="#ffd98a" transparent opacity={0.22} depthWrite={false} /></mesh>
      </group>
      {/* el puesto de tacos */}
      <group position={[4.6, 0, -2.2]}>
        <mesh position={[0, 0.5, 0]}><boxGeometry args={[1.5, 1, 0.7]} /><meshLambertMaterial color="#2e8b57" /></mesh>
        {[-0.7, 0.7].map((x) => <mesh key={x} position={[x, 1.4, 0.3]}><cylinderGeometry args={[0.025, 0.025, 0.9, 6]} /><meshLambertMaterial color="#ddd" /></mesh>)}
        {[-0.6, -0.3, 0, 0.3, 0.6].map((x, i) => (
          <mesh key={x} position={[x, 1.92, 0.15]} rotation={[0.3, 0, 0]}><boxGeometry args={[0.3, 0.05, 1]} /><meshLambertMaterial color={i % 2 ? '#fff8f0' : '#d9534f'} /></mesh>
        ))}
        <Text position={[0, 0.55, 0.36]} fontSize={0.26} color="#fff3c4" anchorX="center" anchorY="middle" letterSpacing={0.1}>TACOS</Text>
      </group>
    </group>
  )
}

function Noche() {
  const estrellas = useMemo(() => {
    const p = new Float32Array(90 * 3)
    let s = 7
    const azar = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
    for (let i = 0; i < 90; i++) p.set([(azar() - 0.5) * 17, 1.6 + azar() * 5, -3.95], i * 3)
    return p
  }, [])
  const edificios = [[-6.2, 2.4], [-4.9, 3.3], [-3.7, 1.9], [-2.6, 2.8], [-1.2, 1.6], [0.2, 2.2], [1.5, 1.5], [3.9, 2.6], [5.1, 3.4], [6.3, 2.1]]
  const foquitos = Array.from({ length: 15 }, (_, i) => {
    const u = i / 14
    return [-4.6 + u * 9.2, 3.75 - Math.sin(u * Math.PI) * 0.55, ['#ffd98a', '#ff8fa3', '#9fd3f7'][i % 3]]
  })
  return (
    <group>
      <Degradado arriba="#0b1030" abajo="#3a1b4a" position={[0, 3, -4]} />
      <points>
        <bufferGeometry><bufferAttribute attach="attributes-position" args={[estrellas, 3]} /></bufferGeometry>
        <pointsMaterial color="white" size={2.2} sizeAttenuation={false} />
      </points>
      <mesh position={[2.7, 2.85, -3.9]}><circleGeometry args={[0.95, 32]} /><meshBasicMaterial color="#fff3c4" transparent opacity={0.16} depthWrite={false} /></mesh>
      <mesh position={[2.7, 2.85, -3.88]}><circleGeometry args={[0.62, 32]} /><meshBasicMaterial color="#fff6d8" /></mesh>
      {edificios.map(([x, h], i) => (
        <group key={x} position={[x, 0, -3.4]}>
          <mesh position={[0, h / 2, 0]}><boxGeometry args={[1.25, h, 0.3]} /><meshBasicMaterial color="#141733" /></mesh>
          {[0.45, 0.95, 1.45, 1.95, 2.45].filter((y) => y < h - 0.3).map((y, j) => (
            <mesh key={y} position={[((i + j) % 3 - 1) * 0.36, y, 0.16]}><planeGeometry args={[0.16, 0.2]} /><meshBasicMaterial color="#ffd98a" /></mesh>
          ))}
        </group>
      ))}
      {foquitos.map(([x, y, color]) => (
        <mesh key={x} position={[x, y, -1.4]}><sphereGeometry args={[0.06, 10, 8]} /><meshBasicMaterial color={color} /></mesh>
      ))}
      {/* banca del parque */}
      <group position={[0, 0, -1.2]}>
        <mesh position={[0, 0.5, 0]}><boxGeometry args={[2.6, 0.09, 0.55]} /><meshLambertMaterial color="#8a5a3a" /></mesh>
        <mesh position={[0, 0.95, -0.24]}><boxGeometry args={[2.6, 0.55, 0.08]} /><meshLambertMaterial color="#8a5a3a" /></mesh>
        {[-1.15, 1.15].map((x) => <mesh key={x} position={[x, 0.25, 0]}><boxGeometry args={[0.09, 0.5, 0.5]} /><meshLambertMaterial color="#22252e" /></mesh>)}
      </group>
    </group>
  )
}

const DECORADOS = [Lockers, Comedor, Salida, Noche]

function Corazones({ estado }) {
  const grupo = useRef()
  const geo = useMemo(() => new THREE.ShapeGeometry(formaCorazon(), 10), [])
  useFrame((s) => {
    const g = grupo.current
    if (!g) return
    g.visible = estado.current.beso
    if (!g.visible) return
    const T = s.clock.elapsedTime
    g.children.forEach((c, i) => {
      const vida = (T * 0.32 + i / g.children.length) % 1
      c.position.set(Math.sin(T * 1.3 + i * 2.1) * 0.22 + (i % 3 - 1) * 0.3, 1.75 + vida * 1.25, 0.55)
      c.scale.setScalar((0.07 + (i % 3) * 0.025) * Math.sin(vida * Math.PI) ** 0.5)
      c.rotation.z = Math.sin(T * 2 + i) * 0.25
      c.material.opacity = Math.min(1, (1 - vida) * 2.2)
    })
  })
  return (
    <group ref={grupo} visible={false}>
      {['#ff4d7d', '#ff8fa3', '#ff4d7d', '#ffd1da', '#ff6b93', '#ff8fa3', '#ff4d7d'].map((color, i) => (
        <mesh key={i} geometry={geo}><meshBasicMaterial color={color} transparent depthWrite={false} side={THREE.DoubleSide} /></mesh>
      ))}
    </group>
  )
}

// Globo de diálogo sobre quien habla; el texto se va escribiendo.
function Globo({ dialogo, letras, x, ivan }) {
  const lineas = Math.max(1, Math.ceil(dialogo.texto.length / 25))
  const alto = lineas * 0.225 + 0.42
  const forma = useMemo(() => rectRedondo(2.75, alto, 0.16), [alto])
  const cola = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(-0.13, 0); s.lineTo(0.13, 0); s.lineTo(0, -0.2); s.closePath()
    return s
  }, [])
  const cx = THREE.MathUtils.clamp(x, -1.2, 1.2)
  return (
    <group position={[cx, 2.02 + alto / 2, 0.5]}>
      <mesh position={[0.03, -0.03, -0.01]}><shapeGeometry args={[forma]} /><meshBasicMaterial color="black" transparent opacity={0.25} depthWrite={false} /></mesh>
      <mesh key={alto}><shapeGeometry args={[forma]} /><meshBasicMaterial color="#fffaf2" /></mesh>
      <mesh position={[THREE.MathUtils.clamp(x - cx, -1.1, 1.1), -alto / 2 + 0.005, 0]}><shapeGeometry args={[cola]} /><meshBasicMaterial color="#fffaf2" /></mesh>
      <Text position={[-1.2, alto / 2 - 0.12, 0.01]} fontSize={0.105} color={ivan ? '#1f4e8a' : GRANATE} anchorX="left" anchorY="top" letterSpacing={0.14}>
        {dialogo.autor.toUpperCase()}
      </Text>
      <Text position={[-1.2, alto / 2 - 0.3, 0.01]} fontSize={0.168} lineHeight={1.3} maxWidth={2.42} color="#2b1b12" anchorX="left" anchorY="top">
        {dialogo.texto.slice(0, letras)}
      </Text>
    </group>
  )
}

// ---------- Telón (va pegado a la cámara) ----------
function Telon({ telon, fin }) {
  const izq = useRef()
  const der = useRef()
  const cartel = useRef()
  const mitad = ANCHO_HUD / 2 + 0.12
  const [gIzq, gDer, gCenefa] = useMemo(() => {
    const base = new THREE.Color(GRANATE)
    const c = new THREE.Color()
    const lado = (l) => {
      const g = new THREE.PlaneGeometry(mitad, ALTO_HUD, 60, 1)
      g.translate((-l * mitad) / 2, 0, 0) // el borde de afuera queda en el origen
      const pos = g.attributes.position
      const col = new Float32Array(pos.count * 3)
      for (let i = 0; i < pos.count; i++) {
        const u = Math.abs(pos.getX(i)) / mitad
        const pliegue = 0.5 + 0.5 * Math.cos(u * Math.PI * 2 * 8)
        c.copy(base).multiplyScalar(0.5 + 0.6 * pliegue ** 1.4)
        col.set([c.r, c.g, c.b], i * 3)
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3))
      return g
    }
    // cenefa con ondas
    const s = new THREE.Shape()
    const w = ANCHO_HUD + 0.3
    const n = 9
    s.moveTo(-w / 2, 0.2)
    s.lineTo(w / 2, 0.2)
    s.lineTo(w / 2, -0.16)
    for (let i = n - 1; i >= 0; i--) s.quadraticCurveTo(-w / 2 + (i + 0.5) * (w / n), -0.42, -w / 2 + i * (w / n), -0.16)
    s.closePath()
    return [lado(-1), lado(1), new THREE.ShapeGeometry(s, 8)]
  }, [mitad])

  useFrame(() => {
    const k = telon.current
    const suave = k * k * (3 - 2 * k)
    const ancho = 0.15 + 0.85 * suave
    if (izq.current) izq.current.scale.x = ancho
    if (der.current) der.current.scale.x = ancho
    if (cartel.current) cartel.current.visible = fin && k > 0.97
  })

  return (
    <group position={[0, 0, -D_HUD]}>
      {[[izq, gIzq, -1], [der, gDer, 1]].map(([ref, geo, l]) => (
        <group key={l} ref={ref} position={[l * (ANCHO_HUD / 2 + 0.02), 0, 0]}>
          <mesh geometry={geo}><meshBasicMaterial vertexColors /></mesh>
          <mesh position={[(-l * mitad) / 2, -ALTO_HUD / 2 + 0.05, 0.002]}><planeGeometry args={[mitad, 0.05]} /><meshBasicMaterial color="#c89b2c" /></mesh>
        </group>
      ))}
      <group position={[0, ALTO_HUD / 2 - 0.12, 0.01]}>
        <mesh geometry={gCenefa}><meshBasicMaterial color="#6d0c1b" /></mesh>
        <mesh position={[0, 0.145, 0.002]}><planeGeometry args={[ANCHO_HUD + 0.3, 0.05]} /><meshBasicMaterial color="#c89b2c" /></mesh>
      </group>
      <group ref={cartel} position={[0, 0, 0.03]} visible={false}>
        <Text position={[0, 0.3, 0]} fontSize={0.46} color={ORO} anchorX="center" anchorY="middle" outlineWidth={0.012} outlineColor="#3a0810">Continuará…</Text>
        <Text position={[0, -0.14, 0]} fontSize={0.2} color="#ffe9ee" anchorX="center" anchorY="middle" letterSpacing={0.18}>PARA SIEMPRE</Text>
        <Text position={[0, -0.62, 0]} fontSize={0.085} color="#ffe9ee" fillOpacity={0.65} anchorX="center" anchorY="middle" letterSpacing={0.1}>clic para volver a empezar</Text>
      </group>
    </group>
  )
}

// Rótulo del capítulo y puntos de avance (también pegados a la cámara).
// grande: el título a toda pantalla mientras entran; luego queda chico abajo para no tapar el globo.
function Rotulos({ escena, mostrado, total, telon, grande }) {
  const grupo = useRef()
  useFrame(() => { if (grupo.current) grupo.current.visible = telon.current < 0.45 })
  const x0 = -ANCHO_HUD / 2 + 0.55
  const contorno = { outlineWidth: 0.01, outlineColor: '#12060a', outlineOpacity: 0.85 }
  return (
    <group position={[0, 0, -D_HUD + 0.06]}>
      <group ref={grupo} visible={false}>
        {escena && grande && (
          <group position={[x0, ALTO_HUD / 2 - 0.52, 0]}>
            <Text fontSize={0.085} color={ORO} anchorX="left" anchorY="top" letterSpacing={0.28} {...contorno}>{escena.etiqueta.toUpperCase()}</Text>
            <Text position={[0, -0.13, 0]} fontSize={0.21} color="white" anchorX="left" anchorY="top" {...contorno}>{escena.titulo}</Text>
            <Text position={[0, -0.41, 0]} fontSize={0.08} color="#ffe9ee" anchorX="left" anchorY="top" {...contorno}>{escena.lugar}</Text>
          </group>
        )}
        {escena && !grande && (
          <Text position={[x0, -ALTO_HUD / 2 + 0.17, 0]} fontSize={0.075} color={ORO} anchorX="left" anchorY="middle" {...contorno}>
            {`${escena.etiqueta}  •  ${escena.titulo}`}
          </Text>
        )}
        <Text position={[ANCHO_HUD / 2 - 0.55, -ALTO_HUD / 2 + 0.17, 0]} fontSize={0.055} color="white" fillOpacity={0.6} anchorX="right" anchorY="middle" {...contorno}>
          clic: seguir  •  borde izq.: volver
        </Text>
      </group>
      <group position={[0, -ALTO_HUD / 2 + 0.16, 0]}>
        {Array.from({ length: total }, (_, i) => (
          <mesh key={i} position={[(i - (total - 1) / 2) * 0.11, 0, 0]}>
            <circleGeometry args={[i === mostrado ? 0.03 : 0.021, 14]} />
            <meshBasicMaterial color={i === mostrado ? ORO : 'white'} transparent opacity={i === mostrado ? 1 : 0.45} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

// ---------- La obra ----------
function Obra({ capitulo }) {
  const total = ESCENAS.length + 1
  const [mostrado, setMostrado] = useState(capitulo)
  const [letras, setLetras] = useState(0)
  const [besando, setBesando] = useState(false)
  const camara = useRef()
  const luz = useRef()
  const telon = useRef(1) // 1 = cerrado
  const reloj = useRef(0)
  const avisado = useRef(false)
  const estado = useRef({
    version: 0,
    beso: false,
    cheva: { x: -5.4, rot: 0.4, habla: false, saluda: false, beso: false },
    ivan: { x: 5.4, rot: -0.4, habla: false, saluda: false, beso: false },
  })
  const fin = mostrado >= ESCENAS.length
  const escena = ESCENAS[mostrado]
  const i = Math.min(mostrado, ESCENAS.length - 1)
  const Decorado = DECORADOS[i % DECORADOS.length]
  const hablaIvan = esIvan(escena?.dialogo?.autor)

  useFrame((s, dtCrudo) => {
    const dt = Math.min(dtCrudo, 0.1)
    const cerrar = capitulo !== mostrado || fin
    telon.current = THREE.MathUtils.clamp(telon.current + ((cerrar ? 1 : -1) * dt) / 0.8, 0, 1)
    if (capitulo !== mostrado && telon.current >= 1) {
      // con el telón cerrado se cambia el decorado
      reloj.current = 0
      avisado.current = false
      estado.current.version++
      setLetras(0)
      setBesando(false)
      setMostrado(capitulo)
      return
    }
    if ((!cerrar && telon.current < 0.6) || (fin && capitulo === mostrado && telon.current >= 1)) reloj.current += dt
    const dura = fin ? 8 : escena.beso ? 14 : LLEGADA + (escena.dialogo?.texto.length || 0) / LETRAS_POR_SEGUNDO + PAUSA_FINAL
    if (!avisado.current && capitulo === mostrado && reloj.current > dura) {
      avisado.current = true
      window.dispatchEvent(new Event(EVENTO_SIGUIENTE))
    }
    const t = reloj.current
    const e = estado.current
    if (escena) {
      const beso = !!escena.beso && t > 6
      const texto = escena.dialogo?.texto || ''
      const escritas = Math.max(0, Math.min(texto.length, Math.floor((t - LLEGADA) * LETRAS_POR_SEGUNDO)))
      if (escritas !== letras) setLetras(escritas)
      const hablando = t > LLEGADA && escritas < texto.length
      if (beso !== besando) setBesando(beso)
      e.beso = beso
      e.cheva.x = (beso ? -0.72 : escena.cheva.x * 1.2)
      e.ivan.x = (beso ? 0.72 : escena.ivan.x * 1.2)
      e.cheva.rot = beso ? 1.2 : escena.cheva.rot
      e.ivan.rot = beso ? -1.2 : escena.ivan.rot
      e.cheva.habla = hablando && !hablaIvan
      e.ivan.habla = hablando && hablaIvan
      e.cheva.saluda = mostrado === 0 && t > LLEGADA - 0.2 && t < LLEGADA + 3.2
      e.ivan.saluda = mostrado === 0 && t > LLEGADA + 2.6 && t < LLEGADA + 5
      e.cheva.beso = beso
      e.ivan.beso = beso
    }
    const c = camara.current
    if (c) {
      const meta = CAMARAS[i]
      const cerca = e.beso ? 0.8 : 0
      c.position.x = Math.sin(s.clock.elapsedTime * 0.3) * 0.1
      c.position.y = damp(c.position.y, meta.y, 1.5, dt)
      c.position.z = damp(c.position.z, meta.z - cerca, 1.5, dt)
      c.lookAt(0, meta.mira, 0)
    }
    if (luz.current) {
      luz.current.color.lerp(new THREE.Color(LUCES[i].color), Math.min(1, dt * 4))
      luz.current.intensity = damp(luz.current.intensity, LUCES[i].fuerza, 4, dt)
    }
  })

  const globo = escena?.dialogo && letras > 0 && !besando
  return (
    <>
      <color attach="background" args={['#0a0508']} />
      <PerspectiveCamera ref={camara} makeDefault manual aspect={16 / 9} fov={FOV} near={0.5} far={40} position={[0, CAMARAS[i].y, CAMARAS[i].z]}>
        <Telon telon={telon} fin={fin} />
        <Rotulos escena={escena} mostrado={mostrado} total={total} telon={telon} grande={letras === 0 && !besando} />
      </PerspectiveCamera>
      <ambientLight ref={luz} intensity={0.9} />
      <directionalLight position={[2, 6, 7]} intensity={1.1} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[18, 10]} />
        <meshLambertMaterial color={LUCES[i].piso} />
      </mesh>
      <Decorado />
      <Muneco lado={-1} quien="cheva" estado={estado} ropa="#a50044" acento="#f5d67b" pelo="#2b1b12" piel="#ffd9b0" coletas />
      <Muneco lado={1} quien="ivan" estado={estado} ropa="#2b2d42" acento="#ff8fa3" pelo="#111827" piel="#f3c9a0" />
      <Corazones estado={estado} />
      {globo && <Globo dialogo={escena.dialogo} letras={letras} x={(hablaIvan ? escena.ivan.x : escena.cheva.x) * 1.2} ivan={hablaIvan} />}
    </>
  )
}

// La pantalla: un plano cuya textura es la obra.
export default function PantallaObra({ ancho, alto, capitulo }) {
  return (
    <mesh>
      <planeGeometry args={[ancho, alto]} />
      <meshBasicMaterial toneMapped={false}>
        <RenderTexture attach="map" width={1024} height={576} anisotropy={8}>
          <Obra capitulo={capitulo} />
        </RenderTexture>
      </meshBasicMaterial>
    </mesh>
  )
}
