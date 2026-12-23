import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Billboard, Text } from '@react-three/drei'
import * as THREE from 'three'
import { A0, B0, ESCALA_ESTADIO as S } from './Estadio'
import { Balon } from './Cheva'
import { sonarGol, sonarPatada, sonarRebote, sonarRugido } from './sonidos'
import { lanzarFuegosDeGol } from './Fiesta'
import { conectarPelota } from '../lib/pareja'

// La pelota: quien juega la patea al tocarla (corriendo sale más fuerte y por el aire).
// Rebota en el pasto y en el muro, y si entra al arco hay gol y ovación.
// Va en unidades del mundo (fuera del grupo del estadio).
//
// Entre dos: la mueve quien la pateó último ("dueño"), que manda su posición y decide
// los goles. La otra pantalla hace la misma física y se corrige con lo que llega.
// Cada patada sube el turno "n"; si patean a la vez gana el turno mayor (o, si empatan,
// la sesión mayor), así las dos pantallas siempre terminan de acuerdo.

const RADIO = 0.15
const GRAVEDAD = 18
const INICIO = [2.6 * S, RADIO, 4.4 * S] // delante de donde aparece Cheva
const LINEA_GOL = 11.2 * S
const MEDIO_ARCO = 1.5 * S
const ALTO_ARCO = 1 * S
const FONDO_ARCO = 0.9 * S
const CADA = 0.125 // s entre envíos mientras se mueve
const SIN_NOTICIAS = 1.5 // s sin saber del dueño con la pelota en movimiento: la tomo yo
const r2 = (v) => Math.round(v * 100) / 100

export default function Pelota({ estado, activo, acompanado = false }) {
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
      yo: Math.random().toString(36).slice(2, 12),
      duenio: null, // sesión que la mueve; null: nadie todavía
      n: 0,
      patada: 0,
      llegada: undefined, // lo último recibido, sin aplicar
      primera: true,
      silencio: 0, // s desde la última noticia del dueño
      reloj: 0,
      enviado: '',
      desvio: new THREE.Vector3(), // diferencia que se borra de a pocos para que no salte
    }
  }
  const red = useRef(null)
  const conCompania = useRef(acompanado)
  conCompania.current = acompanado
  const eje = useMemo(() => new THREE.Vector3(), [])
  const dir = useMemo(() => new THREE.Vector3(), [])

  useEffect(() => {
    grupo.current.traverse((o) => { if (o.isMesh) o.castShadow = true })
  }, [])

  useEffect(() => {
    const b = f.current
    b.primera = true
    red.current = conectarPelota((d) => { if (d?.de !== b.yo) b.llegada = d })
    return () => { red.current?.salir(); red.current = null }
  }, [])

  const celebrar = (lado) => {
    f.current.enRed = 2.8
    setGol(lado)
    sonarGol()
    sonarRugido(1.4)
    lanzarFuegosDeGol()
  }
  const tomar = (patada) => {
    const b = f.current
    b.duenio = b.yo
    b.n += 1
    b.patada = patada
    b.reloj = CADA // se manda en este mismo cuadro
  }

  // Aplica lo que mandó la otra pantalla.
  const recibir = () => {
    const b = f.current
    const d = b.llegada
    if (d === undefined) return
    b.llegada = undefined
    if (!d) return
    const primera = b.primera
    b.primera = false
    if (primera && !conCompania.current) {
      // Nadie más en la cancha: empieza en su sitio y no donde quedó la última vez.
      b.n = Math.max(b.n, d.n)
      tomar(0)
      return
    }
    const mando = b.duenio || ''
    if (!primera && (d.n < b.n || (d.n === b.n && d.de < mando))) return
    const nueva = d.n > b.n
    b.duenio = d.de
    b.n = d.n
    b.silencio = 0
    b.desvio.add(b.pos)
    b.pos.set(d.x, d.y, d.z)
    b.vel.set(d.vx, d.vy, d.vz)
    b.desvio.sub(b.pos)
    if (primera || b.desvio.length() > 4) b.desvio.set(0, 0, 0)
    if (primera) {
      if (d.g) { b.pos.set(0, RADIO, 0); b.vel.set(0, 0, 0) } // un gol viejo: ya no se celebra
      return
    }
    if (nueva && d.k) sonarPatada(d.k === 2)
    if (d.g && !b.enRed) celebrar(Math.sign(d.x))
    else if (!d.g && b.enRed) { b.enRed = 0; b.desvio.set(0, 0, 0); setGol(0) }
  }

  const enviar = (dt) => {
    const b = f.current
    b.reloj += dt
    if (!red.current || b.duenio !== b.yo || b.reloj < CADA) return
    b.reloj = 0
    const { pos, vel } = b
    const datos = { de: b.yo, n: b.n, x: r2(pos.x), y: r2(pos.y), z: r2(pos.z), vx: r2(vel.x), vy: r2(vel.y), vz: r2(vel.z), g: b.enRed ? 1 : 0, k: b.patada }
    const texto = JSON.stringify(datos)
    if (texto === b.enviado) return
    b.enviado = texto
    red.current.enviar(datos)
  }

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    recibir()
    const { pos, vel } = f.current
    const b = f.current

    // Velocidad de quien juega, a partir de cuánto se movió desde el cuadro anterior.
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
        tomar(fuerte ? 2 : 1)
        sonarPatada(fuerte)
      }
    }

    // Si el dueño se fue (otra sala, un panel abierto, sin conexión), sigo yo.
    const ajena = b.duenio && b.duenio !== b.yo
    if (ajena) {
      b.silencio += dt // con tope: un tirón de mi pantalla no cuenta como que se fue
      const rueda = Math.hypot(vel.x, vel.z) > 0.05 || pos.y > RADIO + 0.05
      if (!rueda) b.silencio = 0
      else if (b.silencio > SIN_NOTICIAS) tomar(0)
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

    // ¿Gol? Lo decide solo quien la mueve. Cruzó la línea entre los palos y por debajo del travesaño.
    if (b.duenio === b.yo && !b.enRed && Math.abs(xAntes) <= LINEA_GOL && Math.abs(pos.x) > LINEA_GOL && Math.abs(pos.z) < MEDIO_ARCO && pos.y < ALTO_ARCO) {
      celebrar(Math.sign(pos.x))
      b.reloj = CADA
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
        b.reloj = CADA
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
    b.desvio.multiplyScalar(Math.exp(-dt * 10))
    grupo.current.position.copy(pos).add(b.desvio)
    if (import.meta.env.DEV) window.__pelota = b
    enviar(dt)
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
