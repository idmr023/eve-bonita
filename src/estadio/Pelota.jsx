import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Billboard, Text } from '@react-three/drei'
import * as THREE from 'three'
import { A0, B0, ESCALA_ESTADIO as S } from './Estadio'
import { Balon } from './Cheva'
import { sonarGol, sonarPatada, sonarRebote, sonarRugido } from './sonidos'
import { lanzarFuegosDeGol } from './Fiesta'

// La pelota: Cheva la patea al tocarla (corriendo sale más fuerte y por el aire).
// Rebota en el pasto y en el muro, y si entra al arco hay gol y ovación.
// Va en unidades del mundo (fuera del grupo del estadio).

const RADIO = 0.15
const GRAVEDAD = 18
const INICIO = [2.6 * S, RADIO, 4.4 * S] // delante de donde aparece Cheva
const LINEA_GOL = 11.2 * S
const MEDIO_ARCO = 1.5 * S
const ALTO_ARCO = 1 * S
const FONDO_ARCO = 0.9 * S

export default function Pelota({ estado, activo }) {
  const grupo = useRef()
  const [gol, setGol] = useState(0) // 0, o el lado del arco (+1 Norte, -1 Sur)
  const f = useRef(null)
  if (!f.current) {
    f.current = {
      pos: new THREE.Vector3(...INICIO),
      vel: new THREE.Vector3(),
      jugador: new THREE.Vector3(),
      hayJugador: false,
      espera: 0,
      enRed: 0,
    }
  }
  const eje = useMemo(() => new THREE.Vector3(), [])
  const dir = useMemo(() => new THREE.Vector3(), [])

  useEffect(() => {
    grupo.current.traverse((o) => { if (o.isMesh) o.castShadow = true })
  }, [])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const { pos, vel } = f.current
    const b = f.current

    // Velocidad de Cheva, a partir de cuánto se movió desde el cuadro anterior.
    const p = estado.current.pos
    let vx = 0
    let vz = 0
    if (b.hayJugador && activo) {
      vx = (p.x - b.jugador.x) / dt
      vz = (p.z - b.jugador.z) / dt
    }
    b.jugador.copy(p)
    b.hayJugador = activo
    const rapidez = Math.min(12, Math.hypot(vx, vz))

    // Patada.
    b.espera -= dt
    if (activo && !b.enRed && b.espera <= 0) {
      const dx = pos.x - p.x
      const dz = pos.z - p.z
      const d = Math.hypot(dx, dz)
      if (d < 0.42 && pos.y - p.y < 0.75) {
        dir.set(d > 1e-3 ? dx / d : 0, 0, d > 1e-3 ? dz / d : 1)
        if (rapidez > 0.5) dir.multiplyScalar(0.45).add(eje.set(vx / rapidez, 0, vz / rapidez).multiplyScalar(0.55)).normalize()
        const fuerte = rapidez > 7
        const fuerza = Math.max(3.2, rapidez * 1.9)
        vel.set(dir.x * fuerza, (fuerte ? 5.2 : 1.6) + (estado.current.enAire ? 2.5 : 0), dir.z * fuerza)
        pos.x = p.x + dir.x * 0.44
        pos.z = p.z + dir.z * 0.44
        b.espera = 0.22
        sonarPatada(fuerte)
      }
    }

    // Gravedad, rebote y roce con el pasto.
    const xAntes = pos.x
    vel.y -= GRAVEDAD * dt
    pos.addScaledVector(vel, dt)
    if (pos.y < RADIO) {
      pos.y = RADIO
      if (vel.y < -1.2) { sonarRebote(-vel.y / 6); vel.y *= -0.55 } else vel.y = 0
      const roce = Math.exp(-dt * 0.85)
      vel.x *= roce
      vel.z *= roce
      if (Math.hypot(vel.x, vel.z) < 0.05) { vel.x = 0; vel.z = 0 }
    }

    // ¿Gol? Cruzó la línea entre los palos y por debajo del travesaño.
    if (!b.enRed && Math.abs(xAntes) <= LINEA_GOL && Math.abs(pos.x) > LINEA_GOL && Math.abs(pos.z) < MEDIO_ARCO && pos.y < ALTO_ARCO) {
      b.enRed = 2.8
      setGol(Math.sign(pos.x))
      sonarGol()
      sonarRugido(1.4)
      lanzarFuegosDeGol()
    }
    if (b.enRed) {
      // La red la frena y no la deja salir.
      const lado = Math.sign(pos.x)
      vel.x *= Math.exp(-dt * 9)
      vel.z *= Math.exp(-dt * 9)
      pos.x = lado * THREE.MathUtils.clamp(Math.abs(pos.x), LINEA_GOL, LINEA_GOL + FONDO_ARCO - RADIO)
      pos.z = THREE.MathUtils.clamp(pos.z, -MEDIO_ARCO + RADIO, MEDIO_ARCO - RADIO)
      pos.y = Math.min(pos.y, ALTO_ARCO - RADIO)
      b.enRed -= dt
      if (b.enRed <= 0) {
        b.enRed = 0
        pos.set(0, RADIO, 0)
        vel.set(0, 0, 0)
        setGol(0)
      }
    } else {
      // Muro de las tribunas: rebota hacia adentro.
      const k = ((Math.abs(pos.x) / (A0 * S)) ** 4 + (Math.abs(pos.z) / (B0 * S)) ** 4) ** 0.25
      if (k > 0.985) {
        dir.set(Math.sign(pos.x) * Math.abs(pos.x) ** 3 / (A0 * S) ** 4, 0, Math.sign(pos.z) * Math.abs(pos.z) ** 3 / (B0 * S) ** 4).normalize()
        const hacia = vel.x * dir.x + vel.z * dir.z
        if (hacia > 0) {
          vel.x -= 1.6 * hacia * dir.x
          vel.z -= 1.6 * hacia * dir.z
          if (hacia > 1.5) sonarRebote(hacia / 8)
        }
        pos.x *= 0.985 / k
        pos.z *= 0.985 / k
      }
    }

    // Que ruede.
    const avance = Math.hypot(vel.x, vel.z)
    if (avance > 0.01) grupo.current.rotateOnWorldAxis(eje.set(vel.z / avance, 0, -vel.x / avance), (avance * dt) / RADIO)
    grupo.current.position.copy(pos)
  })

  return (
    <>
      <group ref={grupo} position={INICIO}>
        <Balon scale={RADIO / 0.16} />
      </group>
      {gol !== 0 && (
        <Billboard position={[gol * (LINEA_GOL - 2), 3.2 * S, 0]}>
          <Text fontSize={2.6} color="#F5D67B" anchorX="center" anchorY="middle" outlineWidth={0.09} outlineColor="#8a1f2e" fontWeight={700}>
            ¡GOOOL!
          </Text>
        </Billboard>
      )}
    </>
  )
}
