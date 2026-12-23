import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import * as THREE from 'three'
import { TINTES, espejo } from './espejo'

// Baños y duchas del camerino. En la pared del fondo está el espejo mágico:
// enciende la cámara real y deja probar colores de pelo.

export const BANO = { ancho: 9, fondo: 7, alto: 3.4 }
const GRANATE = '#8a1f2e'
const CREMA = '#efe3c4'

function azulejos(color, junta, n = 8) {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  g.fillStyle = junta
  g.fillRect(0, 0, 128, 128)
  g.fillStyle = color
  const t = 128 / n
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) g.fillRect(i * t + 1, j * t + 1, t - 2, t - 2)
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function Ducha({ position }) {
  return (
    <group position={position}>
      <mesh position={[0, 2.6, 0.05]}><cylinderGeometry args={[0.12, 0.12, 0.05, 16]} /><meshStandardMaterial color="#c9ced8" metalness={0.8} roughness={0.2} /></mesh>
      <mesh position={[0, 2.75, -0.05]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.02, 0.02, 0.25, 8]} /><meshStandardMaterial color="#c9ced8" metalness={0.8} /></mesh>
      {[-0.65, 0.65].map((x) => (
        <mesh key={x} position={[x, 1.2, 0.5]}><boxGeometry args={[0.05, 2.4, 1]} /><meshStandardMaterial color="#e9eef2" /></mesh>
      ))}
      <mesh position={[0.25, 1.35, 1]}><planeGeometry args={[0.8, 2.3]} /><meshStandardMaterial color={GRANATE} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, 2.55, 1]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.015, 0.015, 1.3, 8]} /><meshStandardMaterial color="#c9ced8" metalness={0.8} /></mesh>
    </group>
  )
}

function Boton({ texto, accion, activo, apuntado, ...props }) {
  const resaltado = apuntado === accion
  return (
    <group {...props} userData={{ accion }}>
      <mesh><planeGeometry args={[0.62, 0.17]} /><meshStandardMaterial color={resaltado ? '#ff8fa3' : activo ? '#2D6A4F' : '#2b2d42'} /></mesh>
      <Text position={[0, 0, 0.005]} fontSize={0.055} color={resaltado ? '#2b0c12' : 'white'} anchorX="center" anchorY="middle">{texto}</Text>
    </group>
  )
}

export default function Banos({ apuntado }) {
  const e = espejo()
  const est = useSyncExternalStore(e.suscribir, e.leer, e.leer)
  const { ancho, fondo, alto } = BANO
  const pared = useMemo(() => { const t = azulejos('#f4f6f8', '#d5dbe1'); t.repeat.set(ancho / 1.2, alto / 1.2); return t }, [ancho, alto])
  const piso = useMemo(() => { const t = azulejos('#3a3f4a', '#2a2e36', 4); t.repeat.set(ancho / 1.5, fondo / 1.5); return t }, [ancho, fondo])

  // Al salir del baño se apaga la cámara.
  useEffect(() => () => e.apagar(), [e])
  useFrame(() => e.cuadro())

  const sel = apuntado?.accion
  const tinteApuntado = apuntado?.tinte?.id
  return (
    <group>
      <color attach="background" args={['#0d0e12']} />
      <ambientLight intensity={0.55} />
      <hemisphereLight args={['#ffffff', '#3a3f4a', 0.5]} />
      {[-2.5, 0, 2.5].map((x) => <pointLight key={x} position={[x, alto - 0.3, 0]} intensity={9} distance={8} color="#f3f7ff" />)}
      <pointLight position={[ancho / 2 - 1, 2.2, 0]} intensity={4} distance={3} color="#fff1d6" />

      {/* piso, techo y paredes de azulejo */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[ancho, fondo]} /><meshStandardMaterial map={piso} roughness={0.4} /></mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, alto, 0]}><planeGeometry args={[ancho, fondo]} /><meshStandardMaterial color="#e9eef2" /></mesh>
      <mesh position={[0, alto / 2, -fondo / 2]}><planeGeometry args={[ancho, alto]} /><meshStandardMaterial map={pared} /></mesh>
      <mesh position={[0, alto / 2, fondo / 2]} rotation={[0, Math.PI, 0]}><planeGeometry args={[ancho, alto]} /><meshStandardMaterial map={pared} /></mesh>
      <mesh position={[-ancho / 2, alto / 2, 0]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[fondo, alto]} /><meshStandardMaterial map={pared} /></mesh>
      <mesh position={[ancho / 2, alto / 2, 0]} rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[fondo, alto]} /><meshStandardMaterial map={pared} /></mesh>
      {/* franja granate */}
      {[[0, -fondo / 2 + 0.01, 0, ancho], [0, fondo / 2 - 0.01, Math.PI, ancho]].map(([x, z, r, w]) => (
        <mesh key={z} position={[x, 1.1, z]} rotation={[0, r, 0]}><planeGeometry args={[w, 0.12]} /><meshStandardMaterial color={GRANATE} /></mesh>
      ))}

      {/* duchas en la pared del fondo */}
      {[-2.6, -1.2, 0.2].map((x) => <Ducha key={x} position={[x, 0, -fondo / 2]} />)}
      <Text position={[-1.2, 3.0, -fondo / 2 + 0.02]} fontSize={0.2} color={GRANATE} anchorX="center" anchorY="middle" letterSpacing={0.15}>DUCHAS</Text>

      {/* banca en el medio */}
      <mesh position={[-0.8, 0.45, 0.8]}><boxGeometry args={[3, 0.12, 0.5]} /><meshStandardMaterial color="#b88a5a" /></mesh>
      {[-2, 0.4].map((x) => <mesh key={x} position={[x, 0.22, 0.8]}><boxGeometry args={[0.1, 0.44, 0.4]} /><meshStandardMaterial color="#6b7280" /></mesh>)}

      {/* puertas de los baños en la pared de adelante */}
      {[-2.4, -1.2, 0, 1.2].map((x) => (
        <group key={x} position={[x, 0, fondo / 2 - 0.02]} rotation={[0, Math.PI, 0]}>
          <mesh position={[0, 1.05, 0]}><planeGeometry args={[1, 2.1]} /><meshStandardMaterial color={x === 0 ? CREMA : GRANATE} /></mesh>
          <Text position={[0, 1.7, 0.01]} fontSize={0.22} color={x === 0 ? GRANATE : CREMA} anchorX="center" anchorY="middle">U</Text>
        </group>
      ))}

      {/* puerta de vuelta al camerino (pared izquierda) */}
      <group position={[-ancho / 2 + 0.02, 0, 0]} rotation={[0, Math.PI / 2, 0]} userData={{ accion: 'volverCamerino' }}>
        <mesh position={[0, 1.3, 0]}><planeGeometry args={[1.5, 2.6]} /><meshStandardMaterial color="#14151f" /></mesh>
        <Text position={[0, 2.85, 0.01]} fontSize={0.18} color={GRANATE} anchorX="center" anchorY="middle" letterSpacing={0.1}>CAMERINO</Text>
      </group>

      {/* espejo mágico en la pared derecha, con lavamanos y tintes */}
      <group position={[ancho / 2 - 0.02, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh position={[0, 1.66, -0.01]}><planeGeometry args={[2.02, 1.55]} /><meshStandardMaterial color="#c9ced8" metalness={0.8} roughness={0.25} /></mesh>
        <mesh position={[0, 1.66, 0]} userData={{ accion: 'espejo' }}>
          <planeGeometry args={[1.88, 1.41]} />
          <meshBasicMaterial map={e.textura} toneMapped={false} />
        </mesh>
        <Text position={[0, 2.6, 0.01]} fontSize={0.12} color={GRANATE} anchorX="center" anchorY="middle" letterSpacing={0.12}>ESPEJO MÁGICO</Text>
        {/* lavamanos */}
        <mesh position={[0, 0.42, 0.3]}><boxGeometry args={[2.4, 0.84, 0.6]} /><meshStandardMaterial color="#e9e2d3" /></mesh>
        <mesh position={[0, 0.845, 0.3]}><boxGeometry args={[2.5, 0.03, 0.64]} /><meshStandardMaterial color="#2b2d42" roughness={0.3} /></mesh>
        <mesh position={[0, 0.83, 0.33]}><cylinderGeometry args={[0.2, 0.16, 0.06, 24]} /><meshStandardMaterial color="white" /></mesh>
        <mesh position={[0, 0.95, 0.12]}><cylinderGeometry args={[0.02, 0.02, 0.2, 8]} /><meshStandardMaterial color="#c9ced8" metalness={0.8} /></mesh>
        {/* tintes sobre el lavamanos */}
        <Text position={[0, 0.7, 0.61]} fontSize={0.06} color={GRANATE} anchorX="center" anchorY="middle" letterSpacing={0.1}>TINTES • apunta a uno y haz clic</Text>
        {TINTES.map((t, i) => {
          // 7 a la izquierda del lavamanos y 6 a la derecha
          const x = i < 7 ? -1.12 + 0.12 * i : 0.42 + 0.12 * (i - 7)
          const elegido = est.tinte === i
          const resaltado = tinteApuntado === t.id
          const pos = [x, 0.86 + (elegido ? 0.04 : 0), 0.42]
          return (
            <group key={t.id} position={pos} userData={{ accion: 'tinte', tinte: { ...t, indice: i } }}>
              <mesh position={[0, 0.09, 0]}><cylinderGeometry args={[0.05, 0.055, 0.18, 14]} /><meshStandardMaterial color={t.color || '#f4f1ea'} emissive={resaltado || elegido ? '#ff8fa3' : '#000'} emissiveIntensity={resaltado ? 0.6 : elegido ? 0.25 : 0} /></mesh>
              <mesh position={[0, 0.2, 0]}><cylinderGeometry args={[0.025, 0.03, 0.05, 10]} /><meshStandardMaterial color="#2b2d42" /></mesh>
            </group>
          )
        })}
        {/* botones al lado del espejo */}
        <group position={[1.4, 0.25, 0.01]}>
          <Boton texto={est.encendida ? 'APAGAR CÁMARA' : 'ENCENDER CÁMARA'} accion="espejo" activo={est.encendida} apuntado={sel} position={[0, 2.05, 0]} />
          <Boton texto="TOMAR FOTO" accion="espejoFoto" activo={est.modo === 'foto'} apuntado={sel} position={[0, 1.84, 0]} />
          <Boton texto="COMPARAR COLORES" accion="espejoComparar" activo={est.modo === 'comparar'} apuntado={sel} position={[0, 1.63, 0]} />
          <Boton texto="EN VIVO" accion="espejoVivo" activo={est.encendida && est.modo === 'vivo'} apuntado={sel} position={[0, 1.42, 0]} />
          <Boton texto="GUARDAR FOTO" accion="espejoGuardar" apuntado={sel} position={[0, 1.21, 0]} />
        </group>
        <Text position={[-1.4, 1.75, 0.01]} fontSize={0.045} maxWidth={0.6} color="#2b2d42" anchorX="center" anchorY="middle" textAlign="center" lineHeight={1.4}>
          {'apunta a un tinte y haz clic para probarlo\n\nla cámara solo se ve en este dispositivo'}
        </Text>
      </group>
    </group>
  )
}
