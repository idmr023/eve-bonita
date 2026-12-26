import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Billboard, Text } from '@react-three/drei'
import * as THREE from 'three'
import { A0, B0, ESCALA_ESTADIO as S } from './Estadio'
import { Balon } from './Cheva'
import { sonarGol, sonarPatada, sonarRebote, sonarRugido } from './sonidos'
import { lanzarFuegosDeGol } from './Fiesta'
import { contar, darMonedas } from '../lib/juegos'
import { anunciarGol, enLinea, escribirRed, escucharRed, idsEnCancha, miId } from '../lib/multi'
import { limitarEstadio } from './caminar'

// La pelota: Cheva la patea al tocarla (corriendo sale más fuerte y por el aire).
// Rebota en el pasto y en el muro, y si entra al arco hay gol y ovación.
// Va en unidades del mundo (fuera del grupo del estadio).
//
// Con más de un jugador la pelota es una sola: cada pantalla la simula, pero manda quien la
// pateó último ("dueño"), que publica posición y velocidad; los demás se corrigen con eso.
// n cuenta los cambios de dueño: un aviso con n menor es viejo y se ignora.
// Si el dueño se fue de la cancha, manda el jugador de id menor que siga ahí.

const RADIO = 0.15
const GRAVEDAD = 18
const INICIO = [2.6 * S, RADIO, 4.4 * S] // delante de donde aparece Cheva
const LINEA_GOL = 11.2 * S
const MEDIO_ARCO = 1.5 * S
const ALTO_ARCO = 1 * S
const FONDO_ARCO = 0.9 * S
// El muro de la pelota queda un poco más adentro que el de quien camina (0.965):
// así nunca se queda pegada donde no se la puede alcanzar para patearla.
const MURO = 0.95
const FONDO_BANCA = 8.1 * S // la zona de la banca de suplentes no se pisa
const r3 = (v) => Math.round(v * 1000) / 1000
const esNumero = Number.isFinite

export default function Pelota({ estado, activo, personaje = 'cheva' }) {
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
      lado: 0,
      // red
      n: 0,
      dueno: null,
      inicial: false, // ya llegó lo que estaba guardado
      envio: 0,
      quieta: true,
      atascada: 0,
      forzar: false,
    }
  }
  const entrante = useRef(null) // null: nada nuevo; false: no había pelota guardada
  const golDeOtro = useRef(null)
  const pedirCentro = useRef(false) // tecla X: la pelota vuelve al centro
  const activoRef = useRef(activo)
  activoRef.current = activo
  const eje = useMemo(() => new THREE.Vector3(), [])
  const dir = useMemo(() => new THREE.Vector3(), [])

  useEffect(() => {
    grupo.current.traverse((o) => { if (o.isMesh) o.castShadow = true })
  }, [])

  useEffect(() => {
    const bajas = [
      escucharRed('pelota', (d) => { entrante.current = d || false }),
      escucharRed('gol', (d, primera) => { if (!primera && d && d.de !== miId()) golDeOtro.current = d }),
    ]
    return () => bajas.forEach((baja) => baja())
  }, [])

  // Con X la pelota vuelve al centro de la cancha (por si se fue lejos o quedó incómoda).
  useEffect(() => {
    const tecla = (e) => {
      if (e.code !== 'KeyX' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !activoRef.current) return
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '') || e.target?.isContentEditable) return
      pedirCentro.current = true
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    if (!(dt > 0)) return
    const { pos, vel } = f.current
    const b = f.current
    const yo = miId()

    // Lo que publicó el dueño de la pelota.
    const d = entrante.current
    if (d !== null) {
      entrante.current = null
      const valido = d && [d.x, d.y, d.z, d.vx, d.vy, d.vz, d.n].every(esNumero) && typeof d.dueno === 'string'
      const primera = !b.inicial
      b.inicial = true
      if (valido && (primera || (d.dueno !== yo && (d.n > b.n || (d.n === b.n && (!b.dueno || d.dueno >= b.dueno)))))) {
        const patada = !primera && d.n > b.n
        b.n = d.n
        b.dueno = d.dueno
        vel.set(d.vx, d.vy, d.vz)
        dir.set(d.x, d.y, d.z)
        if (primera || pos.distanceTo(dir) > 2.5) pos.copy(dir)
        else pos.lerp(dir, 0.4)
        if (patada && vel.length() > 3) sonarPatada(vel.length() > 12)
      }
    }

    // ¿Quién manda sobre la pelota? Sin conexión, esta pantalla.
    const publica = !!yo && enLinea() && b.inicial
    let mando = true
    if (publica && b.dueno !== yo) {
      const otros = idsEnCancha()
      if (b.dueno && otros.includes(b.dueno)) mando = false
      else if (otros.every((id) => yo < id)) { b.dueno = yo; b.n += 1; b.forzar = true }
      else mando = false
    }

    // Gol que vio otro jugador: aquí se festeja igual.
    const g = golDeOtro.current
    if (g) {
      golDeOtro.current = null
      if (!b.enRed) {
        b.enRed = 2.8
        b.lado = g.lado < 0 ? -1 : 1
        setGol(b.lado)
        sonarGol()
        sonarRugido(1.4)
        lanzarFuegosDeGol()
      }
    }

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
        // quien patea pasa a mandar sobre la pelota
        if (yo && b.dueno !== yo) { b.dueno = yo; b.n += 1 }
        b.forzar = true
      }
    }

    // Reinicio con X: quien la pide pasa a mandar, igual que al patear.
    if (pedirCentro.current) {
      pedirCentro.current = false
      if (!b.enRed) {
        pos.set(0, RADIO, 0)
        vel.set(0, 0, 0)
        b.espera = 0.22
        b.atascada = 0
        if (yo && b.dueno !== yo) { b.dueno = yo; b.n += 1 }
        b.forzar = true
        mando = true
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
    if (mando && !b.enRed && Math.abs(xAntes) <= LINEA_GOL && Math.abs(pos.x) > LINEA_GOL && Math.abs(pos.z) < MEDIO_ARCO && pos.y < ALTO_ARCO) {
      b.enRed = 2.8
      b.lado = Math.sign(pos.x)
      setGol(b.lado)
      sonarGol()
      sonarRugido(1.4)
      lanzarFuegosDeGol()
      if (publica) anunciarGol(b.lado, personaje)
      contar('goles')
      darMonedas(personaje, 2, 'por el gol')
    }
    if (b.enRed) {
      // La red la frena y no la deja salir.
      const lado = b.lado || Math.sign(pos.x)
      vel.x *= Math.exp(-dt * 9)
      vel.z *= Math.exp(-dt * 9)
      pos.x = lado * THREE.MathUtils.clamp(Math.abs(pos.x), LINEA_GOL, LINEA_GOL + FONDO_ARCO - RADIO)
      pos.z = THREE.MathUtils.clamp(pos.z, -MEDIO_ARCO + RADIO, MEDIO_ARCO - RADIO)
      pos.y = Math.min(pos.y, ALTO_ARCO - RADIO)
      b.enRed -= dt
      if (b.enRed <= 0) {
        b.enRed = 0
        b.lado = 0
        b.forzar = true
        pos.set(0, RADIO, 0)
        vel.set(0, 0, 0)
        setGol(0)
      }
    } else {
      // Muro de las tribunas: rebota hacia adentro.
      const k = ((Math.abs(pos.x) / (A0 * S)) ** 4 + (Math.abs(pos.z) / (B0 * S)) ** 4) ** 0.25
      if (k > MURO) {
        dir.set(Math.sign(pos.x) * Math.abs(pos.x) ** 3 / (A0 * S) ** 4, 0, Math.sign(pos.z) * Math.abs(pos.z) ** 3 / (B0 * S) ** 4).normalize()
        const hacia = vel.x * dir.x + vel.z * dir.z
        if (hacia > 0) {
          vel.x -= 1.6 * hacia * dir.x
          vel.z -= 1.6 * hacia * dir.z
          if (hacia > 1.5) sonarRebote(hacia / 8)
        }
        pos.x *= MURO / k
        pos.z *= MURO / k
      }
      // La banca de suplentes también la devuelve al campo.
      if (pos.x > -9.9 * S && pos.x < -3.2 * S && pos.z > FONDO_BANCA) {
        pos.z = FONDO_BANCA
        if (vel.z > 0) vel.z *= -0.6
      }
      // Rescate: si se quedó quieta donde nadie puede llegar a patearla, vuelve al centro.
      dir.copy(pos)
      limitarEstadio(dir)
      const lejos = Math.hypot(dir.x - pos.x, dir.z - pos.z) > 0.25
      b.atascada = mando && lejos && Math.hypot(vel.x, vel.z) < 0.5 ? b.atascada + dt : 0
    }
    const rota = ![pos.x, pos.y, pos.z, vel.x, vel.y, vel.z].every(esNumero)
    if (rota || b.atascada > 2) {
      b.atascada = 0
      b.forzar = true
      pos.set(0, RADIO, 0)
      vel.set(0, 0, 0)
    }

    // Que ruede.
    const avance = Math.hypot(vel.x, vel.z)
    if (avance > 0.01) grupo.current.rotateOnWorldAxis(eje.set(vel.z / avance, 0, -vel.x / avance), (avance * dt) / RADIO)
    grupo.current.position.copy(pos)

    // Quien manda publica: seguido mientras se mueve y una vez más al quedar quieta.
    if (publica && mando) {
      b.envio += dt
      const mueve = vel.lengthSq() > 1e-4 || pos.y > RADIO + 0.01
      if (b.forzar || (mueve && b.envio >= 0.1) || (!mueve && !b.quieta)) {
        b.envio = 0
        b.forzar = false
        escribirRed('pelota', { x: r3(pos.x), y: r3(pos.y), z: r3(pos.z), vx: r3(vel.x), vy: r3(vel.y), vz: r3(vel.z), n: b.n, dueno: yo })
      }
      b.quieta = !mueve
    }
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
