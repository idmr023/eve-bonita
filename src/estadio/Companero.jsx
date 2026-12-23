import { Suspense, useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Billboard, Text } from '@react-three/drei'
import * as THREE from 'three'
import { ESCALA_CHEVA } from './Avatar'
import { ChevaModelo } from './Cheva'

const SALTO_DE_SITIO = 5 // si quedó más lejos que esto, aparece ahí en vez de deslizarse

// La otra persona, donde esté en su pantalla. Las posiciones llegan unas 8 veces
// por segundo; entre una y otra se acerca de a pocos para que camine suave.
export default function Companero({ vivo, personaje, nombre, camiseta }) {
  const grupo = useRef()
  const modelo = useRef()
  const movimiento = useRef({ velocidad: 0 })
  const llego = useRef(false)
  const meta = useRef(new THREE.Vector3())

  useEffect(() => {
    modelo.current?.traverse((o) => { if (o.isMesh) o.castShadow = true })
  }, [camiseta, personaje])

  useFrame((_, delta) => {
    const d = vivo.current
    const g = grupo.current
    if (!d || !g) return
    const k = 1 - Math.exp(-Math.min(delta, 0.1) * 10)
    meta.current.set(d.x, d.y, d.z)
    if (!llego.current || g.position.distanceTo(meta.current) > SALTO_DE_SITIO) {
      g.position.copy(meta.current)
      g.rotation.y = d.r
      llego.current = true
    } else {
      g.position.lerp(meta.current, k)
      const giro = d.r - g.rotation.y
      g.rotation.y += Math.atan2(Math.sin(giro), Math.cos(giro)) * k
    }
    movimiento.current.velocidad = d.v || 0
    modelo.current.position.y = d.s ? -0.3 : 0
  })

  return (
    <group ref={grupo}>
      <group ref={modelo} scale={ESCALA_CHEVA}>
        <ChevaModelo controlada movimiento={movimiento} personaje={personaje} camiseta={camiseta} conBalon={false} />
      </group>
      <Suspense fallback={null}>
        <Billboard position={[0, 2.85 * ESCALA_CHEVA, 0]}>
          <Text fontSize={0.13} color="#ffffff" outlineWidth={0.012} outlineColor="#11132a" anchorX="center" anchorY="middle">{nombre}</Text>
        </Billboard>
      </Suspense>
    </group>
  )
}
