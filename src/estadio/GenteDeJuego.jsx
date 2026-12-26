import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { cancha } from './cancha'

// Los que se mueven en la cancha sin que nadie los maneje: recogebolas y porteros.
// Dónde están lo decide Pelota (en cancha.recogebolas y cancha.porteros); aquí solo se dibujan.

const PIEL = '#e0b08a'

// Muñeco sencillo, de ~1.55 de alto con talla 1. d: { x, y, z, rumbo, vel, brazos (0 a 1, arriba), inclina }.
function Monigote({ d, talla = 1, polo, pantalon, pelo = '#3b2a20', guantes = null, gorra = null }) {
  const raiz = useRef()
  const cuerpo = useRef()
  const piernaIzq = useRef()
  const piernaDer = useRef()
  const brazoIzq = useRef()
  const brazoDer = useRef()
  const fase = useRef(0)

  useEffect(() => { raiz.current.traverse((o) => { if (o.isMesh) o.castShadow = true }) }, [])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const g = raiz.current
    g.position.set(d.x, d.y || 0, d.z)
    g.rotation.y = d.rumbo
    const v = Math.min((d.vel || 0) / 5, 1.6)
    fase.current += dt * (4 + v * 6) * (v > 0.05 ? 1 : 0)
    const paso = Math.sin(fase.current)
    const k = 1 - Math.exp(-dt * 14)
    piernaIzq.current.rotation.x += (paso * 0.6 * v - piernaIzq.current.rotation.x) * k
    piernaDer.current.rotation.x += (-paso * 0.6 * v - piernaDer.current.rotation.x) * k
    const arriba = d.brazos || 0
    brazoIzq.current.rotation.x += (-arriba * 2.8 - paso * 0.5 * v * (1 - arriba) - brazoIzq.current.rotation.x) * k
    brazoDer.current.rotation.x += (-arriba * 2.8 + paso * 0.5 * v * (1 - arriba) - brazoDer.current.rotation.x) * k
    cuerpo.current.rotation.z += ((d.inclina || 0) - cuerpo.current.rotation.z) * k
    cuerpo.current.position.y = Math.abs(paso) * 0.03 * v
  })

  return (
    <group ref={raiz} scale={talla}>
      <group ref={cuerpo}>
        {[-1, 1].map((l) => (
          <group key={l} ref={l < 0 ? piernaDer : piernaIzq} position={[l * 0.1, 0.74, 0]}>
            <mesh position={[0, -0.34, 0]}><boxGeometry args={[0.15, 0.68, 0.17]} /><meshStandardMaterial color={pantalon} roughness={0.9} /></mesh>
            <mesh position={[0, -0.7, 0.04]}><boxGeometry args={[0.16, 0.08, 0.27]} /><meshStandardMaterial color="#f4f4ef" /></mesh>
          </group>
        ))}
        <mesh position={[0, 1.0, 0]}><boxGeometry args={[0.42, 0.54, 0.24]} /><meshStandardMaterial color={polo} roughness={0.85} /></mesh>
        {[-1, 1].map((l) => (
          <group key={l} ref={l < 0 ? brazoDer : brazoIzq} position={[l * 0.27, 1.22, 0]}>
            <mesh position={[0, -0.12, 0]}><boxGeometry args={[0.11, 0.26, 0.12]} /><meshStandardMaterial color={polo} roughness={0.85} /></mesh>
            <mesh position={[0, -0.36, 0]}><boxGeometry args={[0.09, 0.24, 0.1]} /><meshStandardMaterial color={guantes ? polo : PIEL} /></mesh>
            <mesh position={[0, -0.52, 0]}><sphereGeometry args={[guantes ? 0.1 : 0.065, 10, 10]} /><meshStandardMaterial color={guantes || PIEL} /></mesh>
          </group>
        ))}
        <mesh position={[0, 1.31, 0]}><cylinderGeometry args={[0.06, 0.07, 0.1, 8]} /><meshStandardMaterial color={PIEL} /></mesh>
        <group position={[0, 1.47, 0]}>
          <mesh><sphereGeometry args={[0.17, 18, 18]} /><meshStandardMaterial color={PIEL} roughness={0.7} /></mesh>
          <mesh position={[0, 0.04, -0.02]} scale={[1.04, 0.92, 1.04]}><sphereGeometry args={[0.17, 14, 14, 0, Math.PI * 2, 0, Math.PI * 0.55]} /><meshStandardMaterial color={gorra || pelo} roughness={1} /></mesh>
          {gorra && <mesh position={[0, 0.05, 0.17]}><boxGeometry args={[0.2, 0.02, 0.14]} /><meshStandardMaterial color={gorra} /></mesh>}
          {[-1, 1].map((l) => <mesh key={l} position={[l * 0.06, 0, 0.155]}><sphereGeometry args={[0.02, 6, 6]} /><meshBasicMaterial color="#1b1b1b" /></mesh>)}
        </group>
      </group>
    </group>
  )
}

// Chicos con chaleco naranja: van por la pelota que se fue y se la tiran a quien le toca sacar.
export function Recogebolas() {
  return cancha.recogebolas.map((r, i) => <Monigote key={i} d={r} talla={0.8} polo="#ff8a3d" pantalon="#22252e" gorra="#22252e" />)
}

// Un portero en cada arco: de amarillo el del Norte, de verde el del Sur.
export function Porteros() {
  return cancha.porteros.map((p, i) => (
    <Monigote key={i} d={p} talla={1.08} polo={i ? '#2e9e5b' : '#f2c230'} pantalon="#15161b" guantes="#f4f4ef" pelo={i ? '#1b1b1b' : '#5a3a22'} />
  ))
}
