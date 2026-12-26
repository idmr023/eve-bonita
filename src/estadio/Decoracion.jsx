import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import * as THREE from 'three'
import { A0, B0, puntoBorde } from './Estadio'
import { BOMBO, TABLERO } from './caminar'
import { usePartido } from '../lib/partido'
import { nombreDe } from '../lib/multi'
import { useCountdown } from '../hooks/useCountdown'
import { getProximoDomingo1630 } from '../data/contenido'

// Todo esto va dentro del grupo del estadio: las medidas son sin escalar.
// Los alcances (userData.alcance) sí van en unidades del mundo.

const CREMA = '#efe3c4'
const GRANATE = '#8a1f2e'
const ORO = '#d4a93a'

// Mira hacia el campo desde un punto del borde.
const giroHaciaCampo = (b) => Math.atan2(-b.nx, -b.nz)

// Lugares del muro donde ya hay algo (túnel, sala de prensa, banca, fixture, bombo).
const OCUPADOS = [[3.5, B0], [6.8, B0], [-5, B0], [-8.6, B0], [A0, 0]]

// Tableros LED del muro que rodea el campo (como en el Monumental): van pasando
// las razones y frases, cambiando cada pocos segundos.
export function Trapos({ frases }) {
  const [turno, setTurno] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setTurno((t) => t + 1), 6000)
    return () => clearInterval(id)
  }, [])
  const trapos = useMemo(() => {
    const libres = []
    for (let i = 0; i < 28; i++) {
      const b = puntoBorde((i / 28) * Math.PI * 2 + 0.05)
      if (OCUPADOS.some(([x, z]) => Math.hypot(b.x - x, b.z - z) < 3)) continue
      libres.push(b)
    }
    return libres.map((b) => ({
      pos: [b.x - b.nx * 0.04, 0.36, b.z - b.nz * 0.04],
      giro: giroHaciaCampo(b),
    }))
  }, [])
  if (!frases.length) return null
  return trapos.map((x, i) => {
    const texto = frases[(i + turno) % frases.length]
    const granate = (i + turno) % 2 === 0
    return (
      <group key={i} position={x.pos} rotation={[0, x.giro, 0]}>
        <mesh position={[0, 0, -0.04]}><boxGeometry args={[2.4, 0.66, 0.06]} /><meshStandardMaterial color="#0b0d14" /></mesh>
        <mesh><planeGeometry args={[2.3, 0.56]} /><meshStandardMaterial color={granate ? '#3a0a12' : '#0f1424'} emissive={granate ? '#5a0f1c' : '#101830'} emissiveIntensity={0.6} /></mesh>
        <Text position={[0, 0, 0.01]} fontSize={0.12} maxWidth={2.15} textAlign="center" color={granate ? '#ffd9a0' : '#ff8fa3'} anchorX="center" anchorY="middle" outlineWidth={0.004} outlineColor={granate ? '#ffb347' : '#ff4d6d'}>
          {texto.toUpperCase()}
        </Text>
      </group>
    )
  })
}

// Altura del escalón de la primera bandeja a cierta distancia del muro.
const alturaFila = (d) => 0.7 + 0.32 * (Math.floor((d - 0.4) / 0.48) + 1)

// Pancartas en la Tribuna Sur con las cartitas: se acercan y se leen.
export function Pancartas({ cartas }) {
  const lista = cartas.slice(0, 5)
  return lista.map((carta, i) => {
    const t = Math.PI + (lista.length > 1 ? (i / (lista.length - 1) - 0.5) * 0.75 : 0)
    const b = puntoBorde(t)
    const d = 2.2
    const h = alturaFila(d)
    return (
      <group key={carta.id || i} position={[b.x + b.nx * d, h, b.z + b.nz * d]} rotation={[0, giroHaciaCampo(b), 0]} userData={{ carta, alcance: 7 }}>
        {[-0.85, 0.85].map((x) => (
          <mesh key={x} position={[x, 0.55, -0.02]}><cylinderGeometry args={[0.025, 0.025, 1.1, 6]} /><meshStandardMaterial color="#8b6b4a" /></mesh>
        ))}
        <mesh position={[0, 0.6, 0]}><planeGeometry args={[1.9, 0.9]} /><meshStandardMaterial color="white" side={THREE.DoubleSide} /></mesh>
        <mesh position={[0, 0.98, 0.005]}><planeGeometry args={[1.9, 0.12]} /><meshStandardMaterial color={carta.color || '#FF8FA3'} /></mesh>
        <Text position={[0, 0.62, 0.01]} fontSize={0.14} maxWidth={1.7} textAlign="center" color="#2B2D42" anchorX="center" anchorY="middle">
          {carta.titulo}
        </Text>
        <Text position={[0, 0.25, 0.01]} fontSize={0.075} color="#FF8FA3" anchorX="center" anchorY="middle">
          acércate para leerla
        </Text>
      </group>
    )
  })
}

// Bombo de la Trinchera Norte: cada golpe cambia la canción. Va sobre el muro, fuera del campo.
export function Bombo({ sonando }) {
  const tambor = useRef()
  useFrame((state) => {
    if (!tambor.current) return
    const t = state.clock.elapsedTime
    const s = sonando ? 1 + Math.max(0, Math.sin(t * 9)) * 0.06 : 1
    tambor.current.scale.set(s, s, s)
  })
  return (
    <group position={[BOMBO.x, BOMBO.y, BOMBO.z]} rotation={[0, -Math.PI / 2, 0]} userData={{ accion: 'bombo', alcance: 9 }}>
      <group ref={tambor} position={[0, 0.48, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.36, 0.36, 0.32, 28]} /><meshStandardMaterial color={GRANATE} roughness={0.5} /></mesh>
        {[-0.165, 0.165].map((z) => (
          <group key={z}>
            <mesh position={[0, 0, z]} rotation={[z > 0 ? 0 : Math.PI, 0, 0]}><circleGeometry args={[0.34, 28]} /><meshStandardMaterial color={CREMA} /></mesh>
            <mesh position={[0, 0, z]}><torusGeometry args={[0.36, 0.025, 8, 28]} /><meshStandardMaterial color={ORO} metalness={0.6} roughness={0.3} /></mesh>
          </group>
        ))}
        <Text position={[0, 0, 0.17]} fontSize={0.12} color={GRANATE} anchorX="center" anchorY="middle">U</Text>
      </group>
      {[-0.2, 0.2].map((x) => (
        <mesh key={x} position={[x, 0.15, 0]} rotation={[0, 0, x > 0 ? -0.3 : 0.3]}><cylinderGeometry args={[0.02, 0.02, 0.35, 6]} /><meshStandardMaterial color="#555b66" /></mesh>
      ))}
      {/* banderas */}
      {[-0.75, 0.75].map((x, i) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh position={[0, 0.8, 0]}><cylinderGeometry args={[0.02, 0.02, 1.6, 6]} /><meshStandardMaterial color="#d8d0bf" /></mesh>
          <mesh position={[0.3, 1.35, 0]}><planeGeometry args={[0.6, 0.4]} /><meshStandardMaterial color={i ? CREMA : GRANATE} side={THREE.DoubleSide} /></mesh>
        </group>
      ))}
      <Text position={[0, 1.05, 0]} fontSize={0.12} color="#F5D67B" anchorX="center" anchorY="middle" outlineWidth={0.008} outlineColor="#2B2D42">
        {sonando ? '♪ toca para cambiar ♪' : 'toca el bombo'}
      </Text>
    </group>
  )
}

// Tablero junto al túnel: desde aquí se arma el partido (quién defiende cada arco) y se ve cómo va.
export function TableroPartido() {
  const p = usePartido()
  return (
    <group position={[TABLERO.x, 0, TABLERO.z]} rotation={[0, Math.PI, 0]} userData={{ accion: 'partido', alcance: 9 }}>
      {[-0.4, 0.4].map((x) => (
        <mesh key={x} position={[x, 0.3, 0]}><cylinderGeometry args={[0.025, 0.025, 0.6, 8]} /><meshStandardMaterial color="#555b66" /></mesh>
      ))}
      <mesh position={[0, 0.78, 0]}><boxGeometry args={[1.05, 0.66, 0.06]} /><meshStandardMaterial color="#14151f" /></mesh>
      <mesh position={[0, 1.02, 0.032]}><planeGeometry args={[1.05, 0.18]} /><meshStandardMaterial color={GRANATE} /></mesh>
      <Text position={[0, 1.02, 0.036]} fontSize={0.09} color={CREMA} anchorX="center" anchorY="middle" letterSpacing={0.08}>
        {p.lado ? 'PARTIDO EN JUEGO' : 'INICIAR PARTIDO'}
      </Text>
      <Text position={[0, 0.8, 0.036]} fontSize={p.lado ? 0.2 : 0.3} color="#F5D67B" anchorX="center" anchorY="middle">
        {p.lado ? `${p.cheva} - ${p.ivan}` : '⚽'}
      </Text>
      <Text position={[0, 0.58, 0.036]} fontSize={0.06} color="#FF8FA3" anchorX="center" anchorY="middle" maxWidth={0.98} textAlign="center">
        {p.lado ? `${nombreDe('cheva')} vs ${nombreDe('ivan')}` : 'clic aquí (o tecla P)'}
      </Text>
    </group>
  )
}

// Zona mixta: el fondo de prensa con micrófono, al lado del túnel. Solo decoración.
export function ZonaMixta() {
  const logos = useMemo(() => {
    const l = []
    for (let f = 0; f < 4; f++) for (let c = 0; c < 4; c++) l.push([-0.96 + c * 0.64 + (f % 2) * 0.32, 1.12 - f * 0.28, (f + c) % 2])
    return l
  }, [])
  return (
    <group position={[6.8, 0, B0 - 0.55]} rotation={[0, Math.PI, 0]}>
      <mesh position={[0, 0.7, 0]}><planeGeometry args={[2.6, 1.3]} /><meshStandardMaterial color="white" side={THREE.DoubleSide} /></mesh>
      {logos.map(([x, y, g], i) => (
        <Text key={i} position={[x, y, 0.01]} fontSize={0.07} color={g ? GRANATE : '#FF8FA3'} anchorX="center" anchorY="middle">
          {g ? 'IVÁN ♥ CHEVA' : 'SALA DE PRENSA'}
        </Text>
      ))}
      <group position={[0.4, 0, 0.55]}>
        <mesh position={[0, 0.45, 0]}><cylinderGeometry args={[0.015, 0.015, 0.9, 6]} /><meshStandardMaterial color="#2B2D42" /></mesh>
        <mesh position={[0, 0.02, 0]}><cylinderGeometry args={[0.15, 0.15, 0.03, 16]} /><meshStandardMaterial color="#2B2D42" /></mesh>
        <mesh position={[0, 0.95, 0]}><sphereGeometry args={[0.06, 12, 12]} /><meshStandardMaterial color="#333" /></mesh>
      </group>
      <Text position={[0, 1.5, 0.01]} fontSize={0.1} color="#F5D67B" anchorX="center" anchorY="middle" outlineWidth={0.006} outlineColor="#2B2D42">
        sala de prensa
      </Text>
    </group>
  )
}

// Fixture de la semana junto a la banca: horas libres de los dos por día.
export function Fixture({ dias }) {
  return (
    <group position={[-8.6, 0, B0 - 0.75]} rotation={[0, Math.PI, 0]} userData={{ zona: 'horarios' }}>
      {[-0.95, 0.95].map((x) => (
        <mesh key={x} position={[x, 0.5, -0.03]}><cylinderGeometry args={[0.03, 0.03, 1, 6]} /><meshStandardMaterial color="#9aa0ad" /></mesh>
      ))}
      <mesh position={[0, 1.15, -0.02]}><boxGeometry args={[2.2, 1.05, 0.04]} /><meshStandardMaterial color="#1b2333" /></mesh>
      {/* Todo con texto 3D: así no se ve a través de las paredes ni desde lejos. */}
      <group position={[0, 1.15, 0.005]}>
        <Text position={[0, 0.42, 0]} fontSize={0.075} color="#F5D67B" anchorX="center" anchorY="middle" letterSpacing={0.2}>FIXTURE DE LA SEMANA</Text>
        <Text position={[0, 0.33, 0]} fontSize={0.045} color="#a9b1c6" anchorX="center" anchorY="middle">horas libres de los dos • cada una es un partido por jugar</Text>
        {dias.map((d, i) => (
          <group key={d.fecha} position={[(i - 3) * 0.295, -0.08, 0]}>
            <mesh><planeGeometry args={[0.27, 0.62]} /><meshBasicMaterial color={d.esHoy ? '#FF8FA3' : '#2c3650'} /></mesh>
            <Text position={[0, 0.22, 0.003]} fontSize={0.055} color="white" anchorX="center" anchorY="middle">{String(d.dia).toUpperCase()}</Text>
            <Text position={[0, 0.04, 0.003]} fontSize={0.15} color="white" anchorX="center" anchorY="middle" fontWeight={700}>{String(d.numero)}</Text>
            <Text position={[0, -0.2, 0.003]} fontSize={0.075} color={d.libres ? '#7CFC9A' : '#7c869c'} anchorX="center" anchorY="middle" fontWeight={700}>{`${d.libres}h`}</Text>
          </group>
        ))}
      </group>
    </group>
  )
}

// Fuegos artificiales sobre el estadio cuando la cuenta regresiva llega a cero.
const COLORES_FUEGO = ['#FF8FA3', '#F5D67B', '#efe3c4', '#8a1f2e', '#7EB8A2', '#C9A0DC']
function Estallido({ retraso }) {
  const puntos = useRef()
  const datos = useMemo(() => {
    const n = 140
    const vel = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3().randomDirection().multiplyScalar(2.5 + Math.random() * 1.5)
      vel.set([v.x, v.y, v.z], i * 3)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
    return { n, vel, geo, origen: new THREE.Vector3() }
  }, [])
  useFrame((state) => {
    const ciclo = 2.4
    const t = (state.clock.elapsedTime + retraso) % ciclo
    if (t < 0.05) {
      datos.origen.set((Math.random() - 0.5) * 22, 15 + Math.random() * 6, (Math.random() - 0.5) * 14)
      puntos.current.material.color.set(COLORES_FUEGO[Math.floor(Math.random() * COLORES_FUEGO.length)])
    }
    const pos = datos.geo.attributes.position
    for (let i = 0; i < datos.n; i++) {
      pos.setXYZ(i,
        datos.origen.x + datos.vel[i * 3] * t,
        datos.origen.y + datos.vel[i * 3 + 1] * t - 1.6 * t * t,
        datos.origen.z + datos.vel[i * 3 + 2] * t)
    }
    pos.needsUpdate = true
    puntos.current.material.opacity = Math.max(0, 1 - t / ciclo)
  })
  return (
    <points ref={puntos} geometry={datos.geo}>
      <pointsMaterial size={0.25} transparent depthWrite={false} />
    </points>
  )
}

export function Fuegos() {
  const objetivo = useMemo(() => getProximoDomingo1630(), [])
  const t = useCountdown(objetivo)
  if (!t.done) return null
  return [0, 0.6, 1.2, 1.8].map((r) => <Estallido key={r} retraso={r} />)
}
