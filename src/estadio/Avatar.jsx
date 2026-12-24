import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ChevaModelo, NubeGustos } from './Cheva'
import Gesto from './Gesto'
import Burbuja from './Burbuja'
import { ESCALA_ESTADIO } from './Estadio'

export const ESCALA_CHEVA = 0.5

// Estado compartido de quien juega: lo escribe Jugador y lo leen el avatar y la cámara.
export function crearEstadoJugador() {
  return { pos: new THREE.Vector3(3.5 * ESCALA_ESTADIO, 0, 6.2 * ESCALA_ESTADIO), yaw: 0, rumbo: Math.PI, velocidad: 0 }
}

// Cheva en el lugar donde está quien juega. Se oculta en primera persona.
export default function AvatarCheva({ estado, visible, camiseta, setCamiseta, nube, setNube, nube3d, personaje = 'cheva', accesorios = '' }) {
  const grupo = useRef()
  const modelo = useRef()
  // Que haga sombra bajo los reflectores (al cambiar de camiseta se crean mallas nuevas).
  useEffect(() => {
    modelo.current?.traverse((o) => { if (o.isMesh) o.castShadow = true })
  }, [camiseta, personaje, accesorios])
  useFrame(() => {
    if (!grupo.current) return
    grupo.current.position.copy(estado.current.pos)
    grupo.current.rotation.y = estado.current.rumbo
    // sentada en una butaca: el cuerpo baja un poco
    // nadando: va echada sobre el agua
    if (modelo.current) {
      const nada = !!estado.current.nadando
      modelo.current.position.y = estado.current.sentado ? -0.3 : nada ? 0.8 : 0
      modelo.current.rotation.x += ((nada ? 1.2 : 0) - modelo.current.rotation.x) * 0.15
      estado.current.modelo = modelo.current // para la selfie
    }
  })
  return (
    <group ref={grupo}>
      <group ref={modelo} scale={ESCALA_CHEVA} visible={visible}>
        <ChevaModelo controlada movimiento={estado} camiseta={camiseta} personaje={personaje} accesorios={accesorios} conBalon={false} onElegir={() => setNube((v) => !v)} />
      </group>
      <Gesto movimiento={estado} altura={2.6 * ESCALA_CHEVA} />
      {visible && <Burbuja quien="mia" altura={2.75 * ESCALA_CHEVA} />}
      <NubeGustos
        visible={nube && nube3d}
        altura={2.5 * ESCALA_CHEVA}
        onCerrar={() => setNube(false)}
        camiseta={camiseta}
        setCamiseta={setCamiseta}
      />
    </group>
  )
}
