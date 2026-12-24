import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Billboard, Text } from '@react-three/drei'
import * as THREE from 'three'
import { ChevaModelo } from './Cheva'
import Gesto from './Gesto'
import Burbuja from './Burbuja'
import { ESCALA_CHEVA } from './Avatar'
import { conectar, datosDe, enCancha, enviarEstado, nombreDe, useRed } from '../lib/multi'

// Los otros jugadores conectados: se publica dónde estoy unas 10 veces por segundo
// y a cada uno de los demás se lo dibuja yendo suave hacia lo último que publicó.

const CADA = 0.1
const r2 = (v) => Math.round(v * 100) / 100
const vuelta = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const num = (v) => (Number.isFinite(v) ? v : 0)

function Remoto({ id, personaje, camiseta, accesorios }) {
  const grupo = useRef()
  const modelo = useRef()
  const mov = useRef({ velocidad: 0 })
  const llego = useRef(false)
  const meta = useRef(new THREE.Vector3())

  useEffect(() => {
    modelo.current?.traverse((o) => { if (o.isMesh) o.castShadow = true })
  }, [camiseta, personaje, accesorios])

  useFrame((_, delta) => {
    const d = datosDe(id)
    const g = grupo.current
    if (!d || !g) return
    const dt = Math.min(delta, 0.05)
    meta.current.set(num(d.x), num(d.y), num(d.z))
    // recién llegado, o cambió de sala: aparece de frente en su sitio
    if (!llego.current || g.position.distanceTo(meta.current) > 6) {
      llego.current = true
      g.position.copy(meta.current)
      g.rotation.y = num(d.r)
    } else {
      g.position.lerp(meta.current, 1 - Math.exp(-dt * 12))
      g.rotation.y += vuelta(num(d.r) - g.rotation.y) * (1 - Math.exp(-dt * 12))
    }
    mov.current.velocidad = num(d.v)
    mov.current.emote = d.e || null
    mov.current.nadando = d.s === 2
    if (modelo.current) {
      modelo.current.position.y = d.s === 1 ? -0.3 : d.s === 2 ? 0.8 : 0
      modelo.current.rotation.x += ((d.s === 2 ? 1.2 : 0) - modelo.current.rotation.x) * 0.15
    }
  })

  return (
    <group ref={grupo}>
      <group ref={modelo} scale={ESCALA_CHEVA}>
        <ChevaModelo controlada movimiento={mov} camiseta={camiseta} personaje={personaje} accesorios={accesorios} conBalon={false} />
      </group>
      <Gesto movimiento={mov} altura={3.1 * ESCALA_CHEVA} />
      <Burbuja quien="otra" altura={3.05 * ESCALA_CHEVA} />
      <Billboard position={[0, 2.85 * ESCALA_CHEVA, 0]}>
        <Text fontSize={0.16} color="#ffffff" anchorX="center" anchorY="middle" outlineWidth={0.012} outlineColor="#11132a" fontWeight={700}>
          {nombreDe(personaje)}
        </Text>
      </Billboard>
    </group>
  )
}

export default function Multijugador({ estado, lugar, camiseta, personaje, accesorios = '' }) {
  const { otros } = useRed()
  const reloj = useRef(0)

  useEffect(() => { conectar() }, [])

  useFrame((_, delta) => {
    reloj.current += delta
    if (reloj.current < CADA) return
    reloj.current = 0
    const e = estado.current
    enviarEstado({
      p: personaje,
      c: camiseta,
      l: lugar,
      x: r2(e.pos.x),
      y: r2(e.pos.y),
      z: r2(e.pos.z),
      r: r2(vuelta(e.rumbo)),
      v: Math.round((e.velocidad || 0) * 10) / 10,
      s: e.sentado ? 1 : e.nadando ? 2 : 0,
      e: e.emote || '',
      a: accesorios,
      t: e.tiro || '',
    })
  })

  // El campo y el palco son el mismo espacio; el resto son salas aparte.
  const aqui = otros.filter((o) => o.lugar === lugar || (enCancha(o.lugar) && enCancha(lugar)))
  return aqui.map((o) => <Remoto key={o.id} id={o.id} personaje={o.personaje} camiseta={o.camiseta} accesorios={o.accesorios} />)
}
