import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ChevaModelo, NubeGustos } from './Cheva'
import { ESCALA_ESTADIO } from './Estadio'

export const ESCALA_CHEVA = 0.5

// Estado compartido de quien juega: lo escribe Jugador y lo leen el avatar y la cámara.
export function crearEstadoJugador() {
  return { pos: new THREE.Vector3(3.5 * ESCALA_ESTADIO, 0, 6.2 * ESCALA_ESTADIO), yaw: 0, rumbo: Math.PI, velocidad: 0 }
}

// El personaje (Cheva o Iván) en el lugar donde está quien juega. Se oculta en primera persona.
export default function AvatarCheva({ personaje, estado, visible, camiseta, setCamiseta, nube, setNube, nube3d }) {
  const grupo = useRef()
  const modelo = useRef()
  // Que haga sombra bajo los reflectores (al cambiar de camiseta se crean mallas nuevas).
  useEffect(() => {
    modelo.current?.traverse((o) => { if (o.isMesh) o.castShadow = true })
  }, [camiseta, personaje])
  useFrame(() => {
    if (!grupo.current) return
    grupo.current.position.copy(estado.current.pos)
    grupo.current.rotation.y = estado.current.rumbo
    // sentada en una butaca: el cuerpo baja un poco
    if (modelo.current) modelo.current.position.y = estado.current.sentado ? -0.3 : 0
  })
  return (
    <group ref={grupo}>
      <group ref={modelo} scale={ESCALA_CHEVA} visible={visible}>
        <ChevaModelo key={personaje} personaje={personaje} controlada movimiento={estado} camiseta={camiseta} conBalon={false} onElegir={() => setNube((v) => !v)} />
      </group>
      <NubeGustos
        personaje={personaje}
        visible={nube && nube3d}
        altura={2.5 * ESCALA_CHEVA}
        onCerrar={() => setNube(false)}
        camiseta={camiseta}
        setCamiseta={setCamiseta}
      />
    </group>
  )
}
