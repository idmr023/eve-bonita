import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import * as THREE from 'three'

// Portales: un arco con un remolino de luz. Se cruza caminando hacia él.
// La sala de portales es redonda, con dos arcos: el estadio y la isla de Navidad.

export const SALA_PORTALES = { radio: 8.5, anillo: 6.6 }
// A dónde lleva cada arco de la sala: solo dos, uno a cada lado de quien llega.
// "Estadio" deja en la entrada (la explanada), que es donde está su único portal.
export const DESTINOS = [
  { a: 'explanada', nombre: 'ESTADIO', color: '#5df777', ang: -0.6 },
  { a: 'isla', nombre: 'ISLA DE NAVIDAD', color: '#39d6c8', ang: 0.6 },
].map((d) => {
  const { ang } = d
  return { ...d, x: Math.sin(ang) * SALA_PORTALES.anillo, z: -Math.cos(ang) * SALA_PORTALES.anillo }
})

// Remolino: una espiral pintada que gira.
function texturaRemolino() {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 256
  const g = c.getContext('2d')
  const grad = g.createRadialGradient(128, 128, 4, 128, 128, 128)
  grad.addColorStop(0, 'rgba(255,255,255,1)')
  grad.addColorStop(0.35, 'rgba(255,255,255,0.55)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 256, 256)
  g.strokeStyle = 'rgba(255,255,255,0.9)'
  g.lineWidth = 5
  for (let brazo = 0; brazo < 4; brazo++) {
    g.beginPath()
    for (let i = 0; i < 80; i++) {
      const r = 6 + i * 1.5
      const a = brazo * (Math.PI / 2) + i * 0.09
      g.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r)
    }
    g.stroke()
  }
  return new THREE.CanvasTexture(c)
}
let remolino = null

// Fondo de galaxia: una sola imagen pintada (nebulosas y estrellas) que se repite en mosaico.
// Lo que se sale por un borde sigue por el de enfrente, así las uniones no se notan.
function texturaGalaxia() {
  const T = 512
  const c = document.createElement('canvas')
  c.width = T
  c.height = T
  const g = c.getContext('2d')
  let s = 77
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
  g.fillStyle = '#060516'
  g.fillRect(0, 0, T, T)
  const nube = (x, y, radio, color) => {
    for (const dx of [-T, 0, T]) {
      for (const dy of [-T, 0, T]) {
        const grad = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, radio)
        grad.addColorStop(0, color)
        grad.addColorStop(1, 'rgba(0,0,0,0)')
        g.fillStyle = grad
        g.fillRect(x + dx - radio, y + dy - radio, radio * 2, radio * 2)
      }
    }
  }
  const tonos = ['rgba(122,60,220,0.30)', 'rgba(40,110,235,0.26)', 'rgba(232,70,170,0.22)', 'rgba(40,200,210,0.16)']
  for (let i = 0; i < 26; i++) nube(r() * T, r() * T, 60 + r() * 130, tonos[i % tonos.length])
  // brazo de la galaxia: una franja más clara en diagonal
  for (let i = 0; i < 40; i++) { const t = r(); nube(t * T, ((t * T * 0.6 + 120 + (r() - 0.5) * 70) % T + T) % T, 24 + r() * 40, 'rgba(255,230,255,0.09)') }
  for (let i = 0; i < 900; i++) {
    const brillo = r()
    g.fillStyle = `rgba(${brillo > 0.9 ? '255,225,190' : brillo > 0.8 ? '190,215,255' : '255,255,255'},${0.35 + r() * 0.65})`
    const tam = brillo > 0.97 ? 2.4 : brillo > 0.85 ? 1.5 : 0.9
    g.fillRect(r() * T, r() * T, tam, tam)
  }
  for (let i = 0; i < 14; i++) nube(r() * T, r() * T, 5 + r() * 5, 'rgba(255,255,255,0.85)')
  const t = new THREE.CanvasTexture(c)
  t.wrapS = THREE.RepeatWrapping
  t.wrapT = THREE.RepeatWrapping
  t.repeat.set(8, 4)
  t.anisotropy = 8
  t.colorSpace = THREE.SRGBColorSpace
  return t
}
let galaxia = null

export function ArcoPortal({ color = '#9db4ff', texto, escala = 1, ...props }) {
  const disco = useRef()
  const disco2 = useRef()
  const mapa = useMemo(() => (remolino ||= texturaRemolino()), [])
  useFrame((_, dt) => {
    if (disco.current) disco.current.rotation.z -= dt * 1.4
    if (disco2.current) disco2.current.rotation.z += dt * 0.7
  })
  return (
    <group {...props} scale={escala}>
      {/* marco de piedra */}
      {[-1, 1].map((l) => <mesh key={l} position={[l * 0.95, 0.9, 0]} castShadow><boxGeometry args={[0.28, 1.8, 0.32]} /><meshStandardMaterial color="#3b3f52" roughness={0.9} /></mesh>)}
      <mesh position={[0, 1.8, 0]} castShadow><torusGeometry args={[0.95, 0.15, 8, 20, Math.PI]} /><meshStandardMaterial color="#3b3f52" roughness={0.9} /></mesh>
      {/* la luz */}
      <mesh ref={disco} position={[0, 1.25, 0]} scale={[0.85, 1.25, 1]}><circleGeometry args={[1, 32]} /><meshBasicMaterial map={mapa} color={color} transparent opacity={0.95} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} /></mesh>
      <mesh ref={disco2} position={[0, 1.25, 0.01]} scale={[0.6, 0.9, 1]}><circleGeometry args={[1, 32]} /><meshBasicMaterial map={mapa} color="#ffffff" transparent opacity={0.5} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} /></mesh>
      <pointLight position={[0, 1.3, 0.6]} color={color} intensity={6} distance={6} />
      {texto && [0, Math.PI].map((g) => (
        <Text key={g} position={[0, 3.05, 0]} rotation={[0, g, 0]} material-side={THREE.FrontSide} fontSize={0.24} color={color} anchorX="center" anchorY="middle" letterSpacing={0.12} outlineWidth={0.012} outlineColor="#05060f">{texto}</Text>
      ))}
    </group>
  )
}

export default function SalaPortales() {
  const anillos = useRef()
  const cielo = useRef()
  const fondo = useMemo(() => (galaxia ||= texturaGalaxia()), [])
  useFrame((_, dt) => {
    if (anillos.current) anillos.current.rotation.z += dt * 0.15
    if (cielo.current) cielo.current.rotation.y += dt * 0.008 // la galaxia gira muy despacio
  })
  const R = SALA_PORTALES.radio
  return (
    <group>
      <color attach="background" args={['#05060f']} />
      {/* la galaxia: la misma imagen repetida alrededor de toda la sala */}
      <mesh ref={cielo}><sphereGeometry args={[70, 48, 32]} /><meshBasicMaterial map={fondo} side={THREE.BackSide} fog={false} toneMapped={false} /></mesh>
      <ambientLight intensity={0.55} />
      <hemisphereLight args={['#9db4ff', '#1a1030', 0.6]} />
      <pointLight position={[0, 5, 0]} intensity={30} distance={22} color="#c9b8ff" />
      {/* piso flotante con anillos de luz */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><circleGeometry args={[R, 64]} /><meshStandardMaterial color="#1a1c33" roughness={0.35} metalness={0.4} /></mesh>
      <mesh position={[0, -0.6, 0]}><cylinderGeometry args={[R, R * 0.75, 1.2, 64, 1, true]} /><meshStandardMaterial color="#0e0f20" side={THREE.DoubleSide} /></mesh>
      <group ref={anillos} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        {[1.6, 3.4, 5.2].map((r, i) => (
          <mesh key={r}><ringGeometry args={[r, r + 0.07, 64, 1, i, Math.PI * 1.6]} /><meshBasicMaterial color="#b39bff" transparent opacity={0.8} toneMapped={false} /></mesh>
        ))}
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}><ringGeometry args={[R - 0.18, R, 64]} /><meshBasicMaterial color="#b39bff" toneMapped={false} /></mesh>
      <Text position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.34} color="#d8ccff" anchorX="center" anchorY="middle" letterSpacing={0.2}>SALA DE PORTALES</Text>
      {DESTINOS.map((d) => (
        <ArcoPortal key={d.a} color={d.color} texto={d.nombre} position={[d.x, 0, d.z]} rotation={[0, -d.ang, 0]} />
      ))}
    </group>
  )
}
