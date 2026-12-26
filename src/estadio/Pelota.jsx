import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Billboard, Text } from '@react-three/drei'
import * as THREE from 'three'
import { A0, B0, ESCALA_ESTADIO as S } from './Estadio'
import { Balon } from './Cheva'
import { sonarGol, sonarPatada, sonarRebote, sonarRugido } from './sonidos'
import { lanzarFuegosDeGol } from './Fiesta'
import { avisar, contar, darMonedas, otroDe } from '../lib/juegos'
import { anunciarGol, enLinea, escribirRed, escucharRed, idsEnCancha, jugadoresEnCampo, miId, nombreDe } from '../lib/multi'
import { EVENTO_CENTRO, duenoDelArco, golDePartido, partido, usePartido } from '../lib/partido'
import {
  ALTO_ARCO, ALTO_VALLA, BANDA, FONDO_ARCO, FONDO_BANCA, FUERA, GENTE_FIJA, JUEGO, LINEA_GOL, MEDIO_ARCO, MURO, PALO, PORTERO, RADIO, RECOGE, SAQUE,
  VALLAS_PELOTA, X_PORTERO, cancha, dentroDelCampo, limitarGente,
} from './cancha'
import { Porteros, Recogebolas } from './GenteDeJuego'

// La pelota y el juego alrededor de ella. Va en unidades del mundo (fuera del grupo del estadio).
//
// Cómo se juega:
//  - Caminando contra ella se la lleva (conducción, suave). Parada, la para con el pie.
//  - Clic corto: pase al frente. Clic sostenido: sale una flecha que se mece de lado a lado
//    y cambia de largo (potencia); al soltar, la pelota sale hacia donde apunta la flecha.
//  - No atraviesa vallas, arcos (por fuera), gente ni el muro.
//  - Si cruza una línea, un recogebolas corre por ella y se la tira a quien le toca sacar:
//    al otro de quien la tocó último (si no está, a quien esté en el campo).
//  - Un portero en cada arco. Sin partido atajan todo; con partido, cada uno ataja lo que
//    viene del rival de su arco.
//
// Con más de un jugador la pelota es una sola: cada pantalla la simula, pero manda quien la
// tocó último ("dueño"), que publica posición, velocidad y fase; los demás se corrigen con eso.
// n cuenta los cambios de dueño: un aviso con n menor es viejo y se ignora.
// Si el dueño se fue de la cancha, manda el jugador de id menor que siga ahí.

const GRAVEDAD = 18
const INICIO = [2.6 * S, RADIO, 4.4 * S] // delante de donde aparece Cheva
const ALCANCE_TIRO = 1.5 // hasta dónde llega el pie para disparar
const CLIC_CORTO = 0.2 // segundos: menos que esto es un pase al frente
const r3 = (v) => Math.round(v * 1000) / 1000
const esNumero = Number.isFinite
const entre = (v, a, b) => Math.min(b, Math.max(a, v))
const suave = (dt, k) => 1 - Math.exp(-dt * k)
const giroHacia = (desde, hasta, cuanto) => desde + Math.atan2(Math.sin(hasta - desde), Math.cos(hasta - desde)) * cuanto
// sube de 0 a 1 y vuelve a bajar
const vaiven = (t) => { const m = t % 2; return m < 1 ? m : 2 - m }

function formaFlecha() {
  const f = new THREE.Shape()
  f.moveTo(-0.09, 0)
  f.lineTo(-0.09, 0.72)
  f.lineTo(-0.26, 0.72)
  f.lineTo(0, 1)
  f.lineTo(0.26, 0.72)
  f.lineTo(0.09, 0.72)
  f.lineTo(0.09, 0)
  f.closePath()
  const g = new THREE.ShapeGeometry(f)
  g.rotateX(Math.PI / 2) // echada en el piso, apuntando a +z
  return g
}

export default function Pelota({ estado, activo, personaje = 'cheva' }) {
  const grupo = useRef()
  const flecha = useRef()
  const colorFlecha = useRef()
  const [gol, setGol] = useState(0) // 0, o el lado del arco (+1 Norte, -1 Sur)
  const par = usePartido()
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
      // juego
      fase: JUEGO,
      quien: 0, // qué recogebolas (FUERA, RECOGE) o qué portero (PORTERO)
      tFase: 0,
      ultimo: null, // personaje que la tocó último
      dentro: true, // estuvo dentro del campo desde el último saque
      pique: false, // viene de un saque con la mano: al picar pierde casi toda la fuerza
      tFuera: 0,
      cargando: false,
      tCarga: 0,
      quiso: false,
      // red
      n: 0,
      dueno: null,
      inicial: false, // ya llegó lo que estaba guardado
      envio: 0,
      quieta: true,
      forzar: false,
    }
  }
  cancha.pelota = f.current // a la vista de los demás (avisos en pantalla, pruebas)
  const entrante = useRef(null) // null: nada nuevo; false: no había pelota guardada
  const golDeOtro = useRef(null)
  const pedirCentro = useRef(false) // tecla X (o empieza un partido): la pelota vuelve al centro
  const activoRef = useRef(activo)
  activoRef.current = activo
  const eje = useMemo(() => new THREE.Vector3(), [])
  const dir = useMemo(() => new THREE.Vector3(), [])
  const gente = useMemo(() => [], [])
  const geoFlecha = useMemo(formaFlecha, [])
  useEffect(() => () => geoFlecha.dispose(), [geoFlecha])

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
    const alCentro = () => { pedirCentro.current = true }
    window.addEventListener('keydown', tecla)
    window.addEventListener(EVENTO_CENTRO, alCentro)
    return () => {
      window.removeEventListener('keydown', tecla)
      window.removeEventListener(EVENTO_CENTRO, alCentro)
    }
  }, [])

  // Al salir del estadio ya no hay pelota que patear.
  useEffect(() => () => {
    estado.current.pelotaCerca = false
    cancha.hud.cerca = false
    cancha.hud.carga = -1
  }, [estado])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    if (!(dt > 0)) return
    const { pos, vel } = f.current
    const b = f.current
    const yo = miId()
    const p = estado.current.pos
    const recogebolas = cancha.recogebolas
    const porteros = cancha.porteros

    // A quién le toca recibirla: al otro de quien la tocó último; si no está, a quien esté en el campo.
    const receptor = () => {
      const quiere = b.ultimo ? otroDe(b.ultimo) : null
      const otros = jugadoresEnCampo()
      const aqui = activo ? { p: personaje, x: p.x, z: p.z } : null
      if (aqui && aqui.p === quiere) return aqui
      return otros.find((j) => j.p === quiere) || aqui || otros[0] || null
    }
    const ponerFase = (fase, quien = 0) => {
      const antes = b.fase
      b.fase = fase
      b.quien = quien
      b.tFase = 0
      b.tFuera = 0
      if (fase === FUERA && antes !== FUERA) {
        const r = receptor()
        avisar(r ? `Pelota afuera: saca ${nombreDe(r.p)}` : 'Pelota afuera')
      } else if (fase === PORTERO && antes !== PORTERO) {
        avisar('🧤 ¡Atajada!')
        sonarRugido(0.6)
      }
    }
    // Quien la toca pasa a mandar sobre la pelota.
    const tomar = () => {
      if (yo && b.dueno !== yo) { b.dueno = yo; b.n += 1 }
      b.forzar = true
    }
    // Tiro por el aire hasta (tx, tz), o hasta donde alcance el brazo.
    const lanzar = (tx, tz, alcance) => {
      const dx = tx - pos.x
      const dz = tz - pos.z
      const d = Math.hypot(dx, dz) || 1
      const largo = entre(d - 0.9, 1.5, alcance)
      const t = entre(largo / 13, 0.45, 1.2)
      vel.set(((dx / d) * largo) / t, (RADIO - pos.y + 0.5 * GRAVEDAD * t * t) / t, ((dz / d) * largo) / t)
      b.pique = true
    }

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
        if (d.q === 'c' || d.q === 'i') b.ultimo = d.q === 'i' ? 'ivan' : 'cheva'
        let fase = Number.isInteger(d.f) && d.f >= JUEGO && d.f <= PORTERO ? d.f : JUEGO
        const quien = Number.isInteger(d.r) && d.r >= 0 ? d.r : 0
        if (((fase === FUERA || fase === RECOGE) && quien >= recogebolas.length) || (fase === PORTERO && quien > 1)) fase = JUEGO
        if (fase !== b.fase || quien !== b.quien) ponerFase(fase, quien)
        if (patada && fase === JUEGO && vel.length() > 3) sonarPatada(vel.length() > 12)
      }
      if (primera) b.dentro = dentroDelCampo(pos)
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
      b.enRed = 2.8
      b.lado = g.lado < 0 ? -1 : 1
      setGol(b.lado)
      sonarGol()
      sonarRugido(1.4)
      lanzarFuegosDeGol()
    }

    // Velocidad de quien juega, a partir de cuánto se movió desde el cuadro anterior.
    let vx = 0
    let vz = 0
    if (b.hayJugador && activo) {
      vx = (p.x - b.jugador.x) / dt
      vz = (p.z - b.jugador.z) / dt
    }
    b.jugador.copy(p)
    b.hayJugador = activo
    const rapidez = Math.min(12, Math.hypot(vx, vz))

    // Reinicio (X, o empieza un partido): quien lo pide pasa a mandar, igual que al tocarla.
    if (pedirCentro.current) {
      pedirCentro.current = false
      if (!b.enRed) {
        pos.set(0, RADIO, 0)
        vel.set(0, 0, 0)
        b.espera = 0.22
        b.cargando = false
        b.fase = JUEGO
        b.tFase = 0
        b.tFuera = 0
        b.dentro = true
        b.pique = false
        tomar()
        mando = true
      }
    }

    // ¿Está la pelota al alcance del pie? Solo se toca cuando está en juego (o llega el saque).
    const abierta = (b.fase === JUEGO || b.fase === SAQUE) && !b.enRed
    const dxj = pos.x - p.x
    const dzj = pos.z - p.z
    const dj = Math.hypot(dxj, dzj)
    const cerca = activo && abierta && dj < ALCANCE_TIRO && Math.abs(pos.y - p.y) < 1.3
    estado.current.pelotaCerca = cerca
    // Al tocarla: manda esta pantalla, queda anotado quién fue y la pelota vuelve a estar en juego.
    const tocar = () => {
      b.ultimo = personaje
      b.pique = false
      if (b.fase === SAQUE) { b.fase = JUEGO; b.tFase = 0 }
      b.tFuera = 0
      tomar()
      mando = true
    }

    // Disparo: clic corto, pase al frente; sostenido, la flecha se mece y al soltar sale por ahí.
    const quiere = !!estado.current.quiereTiro
    let potencia = -1
    if (!b.cargando && quiere && !b.quiso && cerca) { b.cargando = true; b.tCarga = 0 }
    if (b.cargando) {
      b.tCarga += dt
      const t = Math.max(0, b.tCarga - CLIC_CORTO)
      const angulo = Math.sin(t * 3.4) * 0.55
      potencia = vaiven(t / 1.2)
      const yaw = estado.current.yaw
      const fx = -Math.sin(yaw)
      const fz = -Math.cos(yaw)
      const c = Math.cos(angulo)
      const s = Math.sin(angulo)
      const ax = fx * c + fz * s
      const az = fz * c - fx * s
      if (flecha.current) {
        flecha.current.position.set(pos.x, 0.05, pos.z)
        flecha.current.rotation.y = Math.atan2(ax, az)
        flecha.current.scale.set(1.5, 1, 1.6 + potencia * 4.2)
        colorFlecha.current?.color.setHSL(0.33 - potencia * 0.33, 0.95, 0.55)
      }
      if (!cerca) b.cargando = false // se le fue la pelota: no hay tiro
      else if (!quiere) {
        b.cargando = false
        const corto = b.tCarga < CLIC_CORTO
        const fuerza = corto ? 11 : 8 + 17 * potencia
        const mira = entre(estado.current.pitch || 0, 0, 0.7) // mirando hacia arriba sale más alta
        vel.set(ax * fuerza, (corto ? 1.2 : 1 + 5.5 * potencia + mira * 9 * (0.4 + potencia)) + (estado.current.enAire ? 2 : 0), az * fuerza)
        b.espera = 0.35
        sonarPatada(fuerza > 14)
        tocar()
      }
    }
    b.quiso = quiere
    if (flecha.current) flecha.current.visible = b.cargando
    cancha.hud.cerca = cerca
    cancha.hud.carga = b.cargando ? potencia : -1

    // Toque con el cuerpo: corriendo se la lleva por delante; parada, la frena con el pie.
    b.espera -= dt
    const altura = pos.y - p.y
    if (activo && abierta && dj < 0.42 && altura < 1.45 && altura > -0.5) {
      const nx = dj > 1e-3 ? dxj / dj : -Math.sin(estado.current.yaw)
      const nz = dj > 1e-3 ? dzj / dj : -Math.cos(estado.current.yaw)
      if (b.cargando) {
        // mientras apunta, solo la acomoda
        pos.x = p.x + nx * 0.44
        pos.z = p.z + nz * 0.44
        vel.x = 0
        vel.z = 0
      } else if (b.espera <= 0) {
        if (rapidez > 0.6 && altura < 0.75) {
          dir.set(nx, 0, nz).multiplyScalar(0.35).add(eje.set(vx / rapidez, 0, vz / rapidez).multiplyScalar(0.65)).normalize()
          const fuerza = rapidez * 1.08 + 1.4
          vel.set(dir.x * fuerza, estado.current.enAire ? 2.5 : 0.3, dir.z * fuerza)
          pos.x = p.x + dir.x * 0.44
          pos.z = p.z + dir.z * 0.44
          sonarPatada(false)
        } else {
          const hacia = vel.x * nx + vel.z * nz
          if (hacia < 0) { vel.x -= 1.15 * hacia * nx; vel.z -= 1.15 * hacia * nz }
          if (Math.hypot(vel.x, vel.z) > 2) sonarRebote(0.6)
          vel.x *= 0.35
          vel.z *= 0.35
          if (altura >= 0.75) vel.y = Math.min(vel.y, 0) * 0.5 // con el cuerpo: cae a sus pies
          pos.x = p.x + nx * 0.44
          pos.z = p.z + nz * 0.44
        }
        b.espera = 0.12
        tocar()
      }
    }

    // Porteros: siguen la pelota y se lanzan cuando viene hacia su arco.
    porteros.forEach((k, i) => {
      const lleva = b.fase === PORTERO && b.quien === i
      const dueno = duenoDelArco(k.lado)
      const delRival = !dueno || !b.ultimo || b.ultimo !== dueno
      const base = k.lado * X_PORTERO
      const falta = (base - pos.x) * k.lado // lo que le falta a la pelota para llegar a su línea
      const haciaEl = vel.x * k.lado > 0.8
      // también sale a achicar si la pelota anda cerca de su arco, aunque vaya despacio
      const cercaDelArco = falta < 6 && Math.abs(pos.z) < MEDIO_ARCO + 1.5
      const viene = abierta && delRival && falta > -0.4 && falta < 45 && (haciaEl || cercaDelArco)
      let meta = k.z
      // pelota suelta y casi quieta frente a su arco: sale a recogerla
      k.tSuelta = viene && cercaDelArco && falta > 0.3 && Math.hypot(vel.x, vel.z) < 3 ? k.tSuelta + dt : 0
      let metaX = k.tSuelta > 0.6 ? pos.x + k.lado * 0.1 : base
      if (lleva) {
        if (!mando) { k.z += (pos.z - k.z) * 0.4; k.x += (pos.x + k.lado * 0.35 - k.x) * 0.4 }
        meta = k.z
        metaX = k.x
      } else if (viene) {
        meta = entre(haciaEl ? pos.z + (vel.z * falta) / (vel.x * k.lado) : pos.z, -MEDIO_ARCO - 0.3, MEDIO_ARCO + 0.3)
        k.reac += dt
        if (k.reac < 0.2) meta = k.meta // tarda un instante en reaccionar
      } else {
        k.reac = 0
        meta = entre(pos.z * 0.3, -MEDIO_ARCO * 0.6, MEDIO_ARCO * 0.6)
      }
      k.meta = meta
      k.atento = viene
      const tope = (viene ? 5 : 2.2) * dt
      const paso = entre(meta - k.z, -tope, tope)
      k.z += paso
      const pasoX = entre(metaX - k.x, -3.5 * dt, 3.5 * dt)
      k.x += pasoX
      k.vel = Math.max(Math.abs(paso), Math.abs(pasoX)) / dt
      const seLanza = viene && Math.abs(meta - k.z) > 0.7 && falta < 12
      k.inclina += ((seLanza ? -Math.sign(meta - k.z) * k.lado : 0) - k.inclina) * suave(dt, 10)
      k.brazos += (((viene && falta < 14) || lleva ? 1 : 0) - k.brazos) * suave(dt, 10)
    })

    // Recogebolas: el que toca corre por la pelota; los demás vuelven a su sitio.
    recogebolas.forEach((r, i) => {
      const mio = b.quien === i
      let tx = r.casa[0]
      let tz = r.casa[1]
      let paso = 3
      let parar = 0.05
      if (mio && b.fase === FUERA) { tx = pos.x; tz = pos.z; paso = 8.5; parar = 0.5 }
      else if (mio && b.fase === RECOGE) {
        tx = r.x
        tz = r.z
        if (!mando) {
          // en las otras pantallas va pegado a la pelota que lleva
          r.x += (pos.x - Math.sin(r.rumbo) * 0.3 - r.x) * 0.4
          r.z += (pos.z - Math.cos(r.rumbo) * 0.3 - r.z) * 0.4
        }
      }
      const dx = tx - r.x
      const dz = tz - r.z
      const lejos = Math.hypot(dx, dz)
      if (lejos > parar) {
        const avance = Math.min(paso * dt, lejos)
        r.x += (dx / lejos) * avance
        r.z += (dz / lejos) * avance
        r.vel = avance / dt
        r.rumbo = giroHacia(r.rumbo, Math.atan2(dx, dz), suave(dt, 12))
        limitarGente(r)
      } else {
        r.vel = 0
        // quieto: mira la pelota (o a quien se la va a tirar)
        if (!(mio && b.fase === RECOGE)) r.rumbo = giroHacia(r.rumbo, Math.atan2(pos.x - r.x, pos.z - r.z), suave(dt, 4))
      }
      r.brazos += ((mio && b.fase === RECOGE ? 0.55 : 0) - r.brazos) * suave(dt, 10)
    })

    // Gente contra la que rebota: fotógrafos y camarógrafos, los otros jugadores, los recogebolas
    // que no van por ella y el portero que no está atajando.
    gente.length = 0
    for (const q of GENTE_FIJA) gente.push(q)
    for (const j of jugadoresEnCampo()) gente.push({ x: j.x, z: j.z, r: 0.33, alto: j.y + 1.45 })
    recogebolas.forEach((r, i) => { if (!(b.quien === i && (b.fase === FUERA || b.fase === RECOGE))) gente.push({ x: r.x, z: r.z, r: 0.3, alto: 1.25 }) })
    porteros.forEach((k, i) => { if (!k.atento && !(b.fase === PORTERO && b.quien === i)) gente.push({ x: k.x, z: k.z, r: 0.34, alto: 1.7 }) })

    // Un paso de la pelota: gravedad, pasto y todo lo que no puede atravesar.
    const avanzar = (h) => {
      const x0 = pos.x
      const y0 = pos.y
      const z0 = pos.z
      vel.y -= GRAVEDAD * h
      pos.addScaledVector(vel, h)
      if (pos.y < RADIO) {
        pos.y = RADIO
        if (b.pique) { b.pique = false; vel.x *= 0.3; vel.z *= 0.3; vel.y *= 0.6 }
        if (vel.y < -1.2) { sonarRebote(-vel.y / 6); vel.y *= -0.55 } else vel.y = 0
        const roce = Math.exp(-h * 0.85)
        vel.x *= roce
        vel.z *= roce
        if (Math.hypot(vel.x, vel.z) < 0.05) { vel.x = 0; vel.z = 0 }
      }

      // Arcos: palos, travesaño y red. Solo se entra por delante.
      const lado = pos.x >= 0 ? 1 : -1
      const a = pos.x * lado // distancia a lo largo del campo, hacia este arco
      if (a > LINEA_GOL - 1) {
        const linea = lado * LINEA_GOL
        // palos
        if (pos.y < ALTO_ARCO + PALO) {
          for (const zp of [MEDIO_ARCO, -MEDIO_ARCO]) {
            const dx = pos.x - linea
            const dz = pos.z - zp
            const dd = Math.hypot(dx, dz)
            if (dd < PALO + RADIO && dd > 1e-4) {
              const hacia = (vel.x * dx + vel.z * dz) / dd
              if (hacia < 0) { vel.x -= (1.6 * hacia * dx) / dd; vel.z -= (1.6 * hacia * dz) / dd; sonarRebote(1) }
              pos.x = linea + (dx / dd) * (PALO + RADIO)
              pos.z = zp + (dz / dd) * (PALO + RADIO)
            }
          }
        }
        // travesaño
        if (Math.abs(pos.z) <= MEDIO_ARCO) {
          const dx = pos.x - linea
          const dy = pos.y - ALTO_ARCO
          const dd = Math.hypot(dx, dy)
          if (dd < PALO + RADIO && dd > 1e-4) {
            const hacia = (vel.x * dx + vel.y * dy) / dd
            if (hacia < 0) { vel.x -= (1.6 * hacia * dx) / dd; vel.y -= (1.6 * hacia * dy) / dd; sonarRebote(1) }
            pos.x = linea + (dx / dd) * (PALO + RADIO)
            pos.y = ALTO_ARCO + (dy / dd) * (PALO + RADIO)
          }
        }
        // red: una caja abierta por delante
        const a0 = x0 * lado
        const estaba = a0 > LINEA_GOL && a0 < LINEA_GOL + FONDO_ARCO && Math.abs(z0) < MEDIO_ARCO && y0 < ALTO_ARCO
        const a1 = pos.x * lado
        if (estaba) {
          // ya adentro: la red no la deja salir por los lados, por atrás ni por arriba
          if (a1 > LINEA_GOL + FONDO_ARCO - RADIO) { pos.x = lado * (LINEA_GOL + FONDO_ARCO - RADIO); vel.x *= -0.1; vel.z *= 0.3 }
          if (Math.abs(pos.z) > MEDIO_ARCO - RADIO) { pos.z = Math.sign(pos.z) * (MEDIO_ARCO - RADIO); vel.z *= -0.1; vel.x *= 0.3 }
          if (pos.y > ALTO_ARCO - RADIO) { pos.y = ALTO_ARCO - RADIO; vel.y = Math.min(0, vel.y); vel.x *= 0.3; vel.z *= 0.3 }
        } else if (a1 > LINEA_GOL && a1 < LINEA_GOL + FONDO_ARCO + RADIO && Math.abs(pos.z) < MEDIO_ARCO + RADIO && pos.y < ALTO_ARCO + RADIO) {
          if (a0 <= LINEA_GOL) {
            // entró por delante, entre los palos y bajo el travesaño: ¡gol!
            if (mando && abierta && !b.enRed && Math.abs(pos.z) < MEDIO_ARCO && pos.y < ALTO_ARCO) {
              const actual = partido()
              const autor = actual.lado ? otroDe(duenoDelArco(lado)) : b.ultimo || personaje
              b.enRed = 2.8
              b.lado = lado
              setGol(lado)
              sonarGol()
              sonarRugido(1.4)
              lanzarFuegosDeGol()
              if (publica) anunciarGol(lado, autor)
              if (actual.lado) golDePartido(autor)
              contar('goles')
              darMonedas(autor, 2, 'por el gol')
            }
          }
        }
        // por fuera (costado, techo, atrás o junto a un palo): rebota por la cara más cercana
        const porLaBoca = a0 <= LINEA_GOL && Math.abs(pos.z) < MEDIO_ARCO && pos.y < ALTO_ARCO
        if (!estaba && !porLaBoca && a1 > LINEA_GOL && a1 < LINEA_GOL + FONDO_ARCO + RADIO && Math.abs(pos.z) < MEDIO_ARCO + RADIO && pos.y < ALTO_ARCO + RADIO) {
          const costado = MEDIO_ARCO + RADIO - Math.abs(pos.z)
          const techo = ALTO_ARCO + RADIO - pos.y
          const atras = LINEA_GOL + FONDO_ARCO + RADIO - a1
          const frente = a1 - LINEA_GOL
          const m = Math.min(costado, techo, atras, frente)
          if (m === frente) {
            pos.x = lado * LINEA_GOL
            if (vel.x * lado > 0) vel.x *= -0.3
          } else if (m === costado) {
            pos.z = Math.sign(pos.z || z0 || 1) * (MEDIO_ARCO + RADIO)
            vel.z *= -0.3
            vel.x *= 0.8
          } else if (m === techo) {
            // cae sobre el techo de la red y rueda hacia atrás
            pos.y = ALTO_ARCO + RADIO
            vel.y = Math.abs(vel.y) * 0.25
            vel.x = vel.x * 0.9 + lado * 3 * h
          } else {
            pos.x = lado * (LINEA_GOL + FONDO_ARCO + RADIO)
            if (vel.x * lado < 0) vel.x *= -0.3
            vel.z *= 0.8
          }
        }
      }

      // Porteros: si llega a sus manos, la atrapa (o la despeja si viene muy fuerte).
      if (abierta && !b.enRed) {
        for (let i = 0; i < 2; i++) {
          const k = porteros[i]
          if (!k.atento || vel.x * k.lado < -0.5 || Math.abs(pos.x - k.x) > 0.45) continue
          const dz = pos.z - k.z
          if ((dz / 1.05) ** 2 + ((pos.y - 1) / 1.35) ** 2 >= 1) continue
          const fuerza = Math.hypot(vel.x, vel.z)
          if (fuerza < 12 || Math.abs(dz) < 0.4) {
            vel.set(0, 0, 0)
            if (mando) { ponerFase(PORTERO, i); b.forzar = true }
          } else {
            vel.set(-k.lado * Math.max(4, Math.abs(vel.x) * 0.3), Math.max(0, vel.y * 0.3) + 3.5, vel.z * 0.3 + Math.sign(dz || 1) * 5)
            pos.x = k.x - k.lado * 0.5
            sonarRebote(1)
            if (mando) { avisar('🧤 ¡La despeja el portero!'); b.forzar = true }
          }
          k.atento = false
        }
      }

      if (b.enRed) return

      // Vallas LED: rebota si va más baja que ellas.
      if (pos.y < ALTO_VALLA + RADIO * 0.5) {
        for (const c of VALLAS_PELOTA) {
          if (pos.x <= c[0] - RADIO || pos.x >= c[1] + RADIO || pos.z <= c[2] - RADIO || pos.z >= c[3] + RADIO) continue
          const lados = [pos.x - (c[0] - RADIO), c[1] + RADIO - pos.x, pos.z - (c[2] - RADIO), c[3] + RADIO - pos.z]
          const m = Math.min(...lados)
          const golpe = Math.hypot(vel.x, vel.z)
          if (m === lados[0]) { pos.x = c[0] - RADIO; if (vel.x > 0) vel.x *= -0.5 }
          else if (m === lados[1]) { pos.x = c[1] + RADIO; if (vel.x < 0) vel.x *= -0.5 }
          else if (m === lados[2]) { pos.z = c[2] - RADIO; if (vel.z > 0) vel.z *= -0.5 }
          else { pos.z = c[3] + RADIO; if (vel.z < 0) vel.z *= -0.5 }
          if (golpe > 1.5) sonarRebote(golpe / 8)
        }
      }

      // Gente: rebota en el cuerpo.
      for (const q of gente) {
        if (pos.y > q.alto + RADIO) continue
        const dx = pos.x - q.x
        const dz = pos.z - q.z
        const dd = Math.hypot(dx, dz)
        if (dd >= q.r + RADIO || dd < 1e-4) continue
        const hacia = (vel.x * dx + vel.z * dz) / dd
        if (hacia < 0) {
          vel.x -= (1.4 * hacia * dx) / dd
          vel.z -= (1.4 * hacia * dz) / dd
          if (hacia < -1.5) sonarRebote(-hacia / 8)
        }
        pos.x = q.x + (dx / dd) * (q.r + RADIO)
        pos.z = q.z + (dz / dd) * (q.r + RADIO)
      }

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
      // La banca de suplentes también la devuelve.
      if (pos.x > -9.9 * S && pos.x < -3.2 * S && pos.z > FONDO_BANCA) {
        pos.z = FONDO_BANCA
        if (vel.z > 0) vel.z *= -0.6
      }
    }

    // En manos de alguien no hay física; si no, en pasos cortos para que no atraviese nada.
    if (b.fase === RECOGE || b.fase === PORTERO) {
      if (mando) {
        b.tFase += dt
        vel.set(0, 0, 0)
        if (b.fase === RECOGE) {
          const r = recogebolas[b.quien]
          const para = receptor()
          const tx = para ? para.x : 0
          const tz = para ? para.z : 0
          r.rumbo = giroHacia(r.rumbo, Math.atan2(tx - r.x, tz - r.z), suave(dt, 10))
          pos.set(r.x + Math.sin(r.rumbo) * 0.3, 0.8, r.z + Math.cos(r.rumbo) * 0.3)
          if (b.tFase > 0.8) {
            lanzar(tx, tz, 16)
            ponerFase(SAQUE)
            b.dentro = false
            b.forzar = true
          }
        } else {
          const k = porteros[b.quien]
          pos.set(k.x - k.lado * 0.35, 1.05, k.z)
          if (b.tFase > 1) {
            // saca para los suyos (en un partido) o para quien le toque; si no hay nadie, hacia el medio
            const dueno = duenoDelArco(k.lado)
            const suyos = dueno && (activo && personaje === dueno ? { x: p.x, z: p.z } : jugadoresEnCampo().find((j) => j.p === dueno))
            const para = suyos || (dueno ? null : receptor())
            if (para) lanzar(para.x, para.z, 22)
            else lanzar(k.x - k.lado * 18, entre(k.z * 3, -BANDA * 0.6, BANDA * 0.6), 18)
            ponerFase(JUEGO)
            b.dentro = true
            b.forzar = true
          }
        }
      }
    } else {
      const pasos = Math.min(8, Math.max(1, Math.ceil((vel.length() * dt) / 0.22)))
      for (let i = 0; i < pasos && b.fase !== PORTERO; i++) avanzar(dt / pasos)
    }

    if (b.enRed) {
      // La red la frena; al rato vuelve al centro para el saque.
      vel.x *= Math.exp(-dt * 9)
      vel.z *= Math.exp(-dt * 9)
      b.enRed -= dt
      if (b.enRed <= 0) {
        b.enRed = 0
        b.lado = 0
        b.forzar = true
        b.fase = JUEGO
        b.tFase = 0
        b.dentro = true
        pos.set(0, RADIO, 0)
        vel.set(0, 0, 0)
        setGol(0)
      }
    } else if (mando) {
      const adentro = dentroDelCampo(pos)
      // Se fue por una línea: sale el recogebolas que esté más cerca.
      const sale = () => {
        let cual = 0
        let menor = Infinity
        recogebolas.forEach((r, i) => {
          const dd = Math.hypot(r.x - pos.x, r.z - pos.z)
          if (dd < menor) { menor = dd; cual = i }
        })
        b.dentro = false
        ponerFase(FUERA, cual)
        b.forzar = true
      }
      if (b.fase === JUEGO) {
        if (adentro) { b.dentro = true; b.tFuera = 0 }
        else if (b.dentro) sale()
        else {
          // quedó quieta afuera y nadie está cerca para jugarla: también van por ella
          const sola = (!activo || dj > 4.5) && jugadoresEnCampo().every((j) => Math.hypot(j.x - pos.x, j.z - pos.z) > 4.5)
          b.tFuera = sola && vel.length() < 0.5 ? b.tFuera + dt : 0
          if (b.tFuera > 3) sale()
        }
      } else if (b.fase === FUERA) {
        b.tFase += dt
        const r = recogebolas[b.quien]
        // la alcanza; si no llega (quedó donde no puede pasar), saca otra pelota
        if ((Math.hypot(r.x - pos.x, r.z - pos.z) < 0.8 && pos.y < 1.5) || b.tFase > 7) { ponerFase(RECOGE, b.quien); b.forzar = true }
      } else if (b.fase === SAQUE) {
        if (adentro) { ponerFase(JUEGO); b.dentro = true; b.forzar = true }
        else if (pos.y <= RADIO + 0.01 && vel.length() < 0.4) { ponerFase(JUEGO); b.dentro = false; b.forzar = true }
      }
    }

    // Si algo salió mal con los números, al centro.
    if (![pos.x, pos.y, pos.z, vel.x, vel.y, vel.z].every(esNumero)) {
      b.forzar = true
      b.fase = JUEGO
      b.dentro = true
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
        escribirRed('pelota', {
          x: r3(pos.x), y: r3(pos.y), z: r3(pos.z), vx: r3(vel.x), vy: r3(vel.y), vz: r3(vel.z), n: b.n, dueno: yo,
          f: b.fase, r: b.quien, q: b.ultimo === 'ivan' ? 'i' : b.ultimo === 'cheva' ? 'c' : '',
        })
      }
      b.quieta = !mueve
    }
  })

  return (
    <>
      <group ref={grupo} position={INICIO}>
        <Balon scale={RADIO / 0.16} />
      </group>
      {/* flecha para apuntar el disparo */}
      <mesh ref={flecha} geometry={geoFlecha} visible={false} renderOrder={5}>
        <meshBasicMaterial ref={colorFlecha} color="#7CFC6A" transparent opacity={0.85} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} />
      </mesh>
      <Recogebolas />
      <Porteros />
      {par.lado !== 0 && [1, -1].map((lado) => (
        <Billboard key={lado} position={[lado * (LINEA_GOL + FONDO_ARCO / 2), ALTO_ARCO + 0.9, 0]}>
          <Text fontSize={0.42} color="#F5D67B" anchorX="center" anchorY="middle" outlineWidth={0.03} outlineColor="#11132a" fontWeight={700}>
            {`Arco de ${nombreDe(par.lado === lado ? 'cheva' : 'ivan')}`}
          </Text>
        </Billboard>
      ))}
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
