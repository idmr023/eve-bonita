import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { LUGARES, inicioDe } from './caminar'
import { ESCALA_CHEVA } from './Avatar'
import { ESCALA_ESTADIO } from './Estadio'
import { sonarAterrizaje, sonarPaso, sonarSalto } from './sonidos'

// Quien juega es Cheva. Primera persona: la cámara va en sus ojos.
// Tercera persona (tecla C): la cámara va detrás de ella, sobre su hombro.
// Caminar con WASD / flechas o el joystick; mirar con el mouse (bloqueado con
// un clic) o arrastrando el dedo.

// Todo se mide con el tamaño de Cheva: sus ojos están a 2.18 de altura en el modelo sin escalar.
const OJOS = 2.18 * ESCALA_CHEVA
const TERCERA = { distancia: 4 * ESCALA_CHEVA, altura: 2.35 * ESCALA_CHEVA, hombro: 0.9 * ESCALA_CHEVA }
const VELOCIDAD = 5
const VELOCIDAD_CORRER = 9
const SENSIBILIDAD = 0.0022
// Salto: sube unos 0.45 de altura con los ojos a ~1.1.
const GRAVEDAD = 16 * ESCALA_CHEVA * 2
const IMPULSO = Math.sqrt(2 * GRAVEDAD * 0.9 * ESCALA_CHEVA)
const CENTRO = new THREE.Vector2(0, 0)
// Hasta qué distancia (en el piso, desde Cheva) se puede usar algo.
// Un objeto puede pedir otro alcance con userData.alcance (p. ej. el videomarcador, que está alto).
const ALCANCE = 5

const limitarPitch = (v) => Math.min(1.35, Math.max(-1.35, v))

// Busca hacia arriba el objeto que dice qué se puede hacer con él.
export function etiquetaDe(obj) {
  while (obj) {
    const u = obj.userData
    if (u && (u.zona || u.foto || u.accion || u.carta)) return u
    obj = obj.parent
  }
  return null
}
// ¿El objeto es de una sala cerrada (p. ej. el palco)? Lo de adentro no se usa desde afuera, ni al revés.
function salaDe(obj) {
  while (obj) {
    if (obj.userData?.soloEn) return obj.userData.soloEn
    obj = obj.parent
  }
  return null
}
const clave = (u) => (u ? (u.zona || u.accion || u.foto?.id || u.foto?.url || u.carta?.id || u.carta?.titulo || '') + (u.tarifa?.id || u.tinte?.id || '') + (u.lejos ? '~' : '') : '')

const anguloHacia = (desde, hasta) => {
  const d = hasta - desde
  return Math.atan2(Math.sin(d), Math.cos(d))
}

export default function Jugador({ lugar, desde, vista, estado, activo, entrada, onApuntar, onUsar, onCelular, onIrA, onMover, onCambiarVista, onGesto }) {
  const { camera, gl, scene } = useThree()
  const setEvents = useThree((s) => s.setEvents)
  const pitch = useRef(0)
  const teclas = useRef(new Set())
  const apuntado = useRef(null)
  const candidatos = useRef([])
  const tiempoRayo = useRef(0)
  const tiempoLista = useRef(99)
  const paso = useRef(0)
  const pisada = useRef(0)
  const velY = useRef(0)
  const enAire = useRef(false)
  const quiereSaltar = useRef(false)
  // bucear: con Espacio apretado mientras se nada (en táctil, el botón de saltar lo alterna)
  const espacio = useRef(false)
  const buceoTactil = useRef(false)
  const hondura = useRef(0)
  // clic sostenido con la pelota al alcance: carga el disparo (lo resuelve Pelota)
  const botonTiro = useRef(false)
  const rayo = useMemo(() => new THREE.Raycaster(undefined, undefined, 0, 70 * ESCALA_ESTADIO), [])
  const cb = useRef({})
  const seMovio = useRef(false)
  const camTercera = useMemo(() => new THREE.Vector3(), [])
  const mira = useMemo(() => new THREE.Vector3(), [])
  cb.current = { onApuntar, onUsar, onCelular, onIrA, onMover, onCambiarVista, onGesto, activo, lugar, desde }

  // Campo de visión más abierto al caminar; los clics de r3f se apagan
  // porque con el mouse bloqueado apuntarían a un lugar viejo de la pantalla.
  useEffect(() => {
    const fov = camera.fov
    camera.fov = 70
    camera.updateProjectionMatrix()
    setEvents({ enabled: false })
    return () => {
      camera.fov = fov
      camera.updateProjectionMatrix()
      setEvents({ enabled: true })
    }
  }, [camera, setEvents])

  useEffect(() => {
    const inicio = inicioDe(lugar, desde)
    estado.current.pos.set(...inicio.pos)
    estado.current.yaw = inicio.yaw
    estado.current.rumbo = inicio.yaw + Math.PI
    estado.current.velocidad = 0
    estado.current.sentado = null
    velY.current = 0
    enAire.current = false
    pitch.current = -0.05
    tiempoLista.current = 99
    apuntado.current = null
    cb.current.onApuntar?.(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lugar, estado])

  useEffect(() => {
    const bloqueado = () => document.pointerLockElement === gl.domElement
    const esCampoDeTexto = (e) => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '') || e.target?.isContentEditable
    const mover = (e) => {
      if (!bloqueado() || estado.current.rueda) return // con la rueda de gestos abierta no se gira
      estado.current.yaw -= e.movementX * SENSIBILIDAD
      pitch.current = limitarPitch(pitch.current - e.movementY * SENSIBILIDAD)
    }
    const clic = (e) => {
      if (!bloqueado() || e.button !== 0 || !cb.current.activo) return
      // con la pelota al pie, el clic es para patear
      if (estado.current.pelotaCerca) { botonTiro.current = true; return }
      cb.current.onUsar?.(apuntado.current)
    }
    const soltarClic = (e) => { if (e.button === 0) botonTiro.current = false }
    const bajar = (e) => {
      if (esCampoDeTexto(e) || !cb.current.activo) return
      const k = e.key.toLowerCase()
      // E usa lo que se apunta; si no se apunta a nada, saca el celular.
      if (k === 'e' && !e.repeat) {
        const u = apuntado.current
        if (u && !u.lejos) cb.current.onUsar?.(u)
        else cb.current.onCelular?.()
        return
      }
      if (k === 'enter') { cb.current.onUsar?.(apuntado.current); return }
      if (k === 'c' && !e.repeat) { cb.current.onCambiarVista?.(); return }
      // R: por si se queda atascada. En el estadio vuelve al centro de la cancha;
      // en los demás lugares, al punto por donde se entra.
      if (e.code === 'KeyR' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const centro = cb.current.lugar === 'estadio' ? [0, 0, 0] : inicioDe(cb.current.lugar, cb.current.desde).pos
        estado.current.pos.set(...centro)
        estado.current.velocidad = 0
        estado.current.sentado = null
        velY.current = 0
        enAire.current = false
        teclas.current.clear()
        return
      }
      // 1 a 4: saludar, abrazo, beso, bailar
      if (/^Digit[1-4]$/.test(e.code)) { if (!e.repeat) cb.current.onGesto?.(Number(e.code[5]) - 1); return }
      if (e.code === 'Space') { e.preventDefault(); espacio.current = true; if (!e.repeat) quiereSaltar.current = true; return }
      teclas.current.add(e.code)
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault()
    }
    const subir = (e) => { if (e.code === 'Space') espacio.current = false; teclas.current.delete(e.code) }
    const soltarTodo = () => { espacio.current = false; botonTiro.current = false; teclas.current.clear() }
    document.addEventListener('mousemove', mover)
    document.addEventListener('mousedown', clic)
    document.addEventListener('mouseup', soltarClic)
    window.addEventListener('keydown', bajar)
    window.addEventListener('keyup', subir)
    window.addEventListener('blur', soltarTodo)
    return () => {
      document.removeEventListener('mousemove', mover)
      document.removeEventListener('mousedown', clic)
      document.removeEventListener('mouseup', soltarClic)
      window.removeEventListener('keydown', bajar)
      window.removeEventListener('keyup', subir)
      window.removeEventListener('blur', soltarTodo)
    }
  }, [gl, estado])

  useEffect(() => { if (!activo) teclas.current.clear() }, [activo])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = teclas.current
    const en = entrada.current

    if (en.mirarX || en.mirarY) {
      estado.current.yaw -= en.mirarX * 0.005
      pitch.current = limitarPitch(pitch.current - en.mirarY * 0.005)
      en.mirarX = 0
      en.mirarY = 0
    }

    // Para la pelota: si se quiere patear (clic sostenido o el botón táctil) y hacia dónde se mira.
    estado.current.quiereTiro = cb.current.activo && (botonTiro.current || !!en.patear)
    estado.current.pitch = pitch.current

    let ax = 0 // derecha
    let az = 0 // atrás
    if (cb.current.activo) {
      if (t.has('KeyW') || t.has('ArrowUp')) az -= 1
      if (t.has('KeyS') || t.has('ArrowDown')) az += 1
      if (t.has('KeyA') || t.has('ArrowLeft')) ax -= 1
      if (t.has('KeyD') || t.has('ArrowRight')) ax += 1
      ax += en.mx
      az += en.mz
    }
    let largo = Math.hypot(ax, az)
    if (largo > 1) { ax /= largo; az /= largo }
    // Sentada: no camina. Con cualquier tecla de moverse (o saltar) se para detrás de la butaca.
    const butaca = estado.current.sentado
    if (butaca) {
      if (largo > 0.3 || quiereSaltar.current || en.saltar) {
        estado.current.sentado = null
        // de la butaca se sale por detrás; de un sillón, ahí mismo
        estado.current.pos.set(butaca.x, estado.current.pos.y, butaca.z + (butaca.enSitio ? 0 : 0.75))
      } else {
        estado.current.pos.x = butaca.x
        estado.current.pos.z = butaca.z
      }
      ax = 0
      az = 0
      largo = 0
      quiereSaltar.current = false
      en.saltar = false
    }
    const corre = t.has('ShiftLeft') || t.has('ShiftRight') || en.correr
    // en el agua se avanza más despacio
    const vel = (corre ? VELOCIDAD_CORRER : VELOCIDAD) * (estado.current.nadando ? 0.5 : 1)
    const yaw = estado.current.yaw
    const s = Math.sin(yaw)
    const c = Math.cos(yaw)
    const p = estado.current.pos
    const dx = (ax * c + az * s) * vel * dt
    const dz = (-ax * s + az * c) * vel * dt
    p.x += dx
    p.z += dz

    const aqui = LUGARES[lugar]
    const salida = aqui.salidas.find((x) => x.si(p))
    if (salida) cb.current.onIrA?.(salida.a)
    // algunos lugares mueven de golpe a quien camina (la dimensión rota): la cámara salta con él
    const deGolpe = !butaca && aqui.limitar(p) === true

    // Salto y gravedad.
    // el piso puede tener relieve (la isla) y partes hondas donde se nada
    const suelo = aqui.sueloEn ? aqui.sueloEn(p) : aqui.suelo || 0
    const superficie = aqui.superficie || 'piso'
    const nadando = !!aqui.nadaEn?.(p)
    estado.current.nadando = nadando
    // Sumergirse: baja hasta 1.7 (o hasta cerca del fondo) y al soltar vuelve a flotar.
    if (nadando && en.saltar) buceoTactil.current = !buceoTactil.current
    if (!nadando) buceoTactil.current = false
    const bucea = nadando && cb.current.activo && (espacio.current || buceoTactil.current)
    hondura.current += ((bucea ? 1 : 0) - hondura.current) * (1 - Math.exp(-dt * 3))
    const nivel = nadando && aqui.fondoEn ? suelo - Math.max(0, Math.min(1.7, suelo - aqui.fondoEn(p) - 0.25)) * hondura.current : suelo
    estado.current.buceando = hondura.current > 0.3
    if (estado.current.emote && performance.now() > estado.current.emoteHasta) estado.current.emote = null
    if ((quiereSaltar.current || en.saltar) && !enAire.current && cb.current.activo && !nadando) {
      velY.current = IMPULSO
      enAire.current = true
      sonarSalto()
    }
    quiereSaltar.current = false
    en.saltar = false
    if (enAire.current) {
      velY.current -= GRAVEDAD * dt
      p.y += velY.current * dt
      if (p.y <= suelo) {
        p.y = suelo
        velY.current = 0
        enAire.current = false
        sonarAterrizaje(superficie)
      }
    } else if (p.y > nivel + 0.8) {
      // se acabó el piso: cae
      enAire.current = true
    } else {
      p.y = nivel
    }
    estado.current.enAire = enAire.current

    // Para el avatar: qué tan rápido va y hacia dónde mira.
    const anda = largo > 0.05
    estado.current.velocidad = anda ? largo * (corre ? 1.6 : 1) : 0
    if (anda) {
      estado.current.rumbo += anguloHacia(estado.current.rumbo, Math.atan2(dx, dz)) * (1 - Math.exp(-dt * 12))
      if (!seMovio.current) { seMovio.current = true; cb.current.onMover?.() }
    } else if (vista === 'primera') {
      estado.current.rumbo = yaw + Math.PI
    }

    if (anda && !enAire.current && !nadando) {
      paso.current += dt * vel * 1.7
      // Un paso cada medio ciclo del balanceo.
      const n = Math.floor(paso.current / Math.PI)
      if (n !== pisada.current) { pisada.current = n; sonarPaso(superficie, corre) }
    }
    if (vista === 'primera') {
      const balanceo = anda ? Math.sin(paso.current) * 0.05 : 0
      camera.position.set(p.x, p.y + OJOS + balanceo - (estado.current.sentado ? 0.3 : 0), p.z)
      camera.rotation.set(pitch.current, yaw, 0, 'YXZ')
    } else {
      // Detrás de ella, un poco a su derecha, siguiendo hacia dónde se mira.
      const pt = Math.min(0.5, Math.max(-1.1, pitch.current))
      mira.set(p.x + c * TERCERA.hombro, p.y + TERCERA.altura, p.z - s * TERCERA.hombro)
      camTercera.set(
        mira.x + s * Math.cos(pt) * TERCERA.distancia,
        Math.max(Math.min(suelo, p.y) + 0.25 * ESCALA_CHEVA, mira.y - Math.sin(pt) * TERCERA.distancia),
        mira.z + c * Math.cos(pt) * TERCERA.distancia,
      )
      if (!aqui.camaraLibre) aqui.limitar(camTercera) // (en la dimensión rota las trampas son solo para quien camina)
      aqui.camara?.(mira, camTercera) // que no quede una pared en medio
      if (deGolpe) camera.position.copy(camTercera)
      else camera.position.lerp(camTercera, 1 - Math.exp(-dt * 18))
      camera.rotation.set(pt, yaw, 0, 'YXZ')
    }

    // Qué hay en el centro de la pantalla (cada 0.1 s).
    tiempoLista.current += dt
    if (tiempoLista.current > 1) {
      tiempoLista.current = 0
      const lista = []
      const sala = lugar === 'palco' ? 'palco' : null
      scene.traverse((o) => { if (o.isMesh && etiquetaDe(o) && salaDe(o) === sala) lista.push(o) })
      candidatos.current = lista
    }
    tiempoRayo.current += dt
    if (tiempoRayo.current > 0.1) {
      tiempoRayo.current = 0
      rayo.setFromCamera(CENTRO, camera)
      const golpe = rayo.intersectObjects(candidatos.current, false)[0]
      let u = golpe ? etiquetaDe(golpe.object) : null
      if (u) {
        const p = estado.current.pos
        const d = Math.hypot(golpe.point.x - p.x, golpe.point.z - p.z)
        u = { ...u, lejos: d > (u.alcance ?? ALCANCE) }
      }
      if (clave(u) !== clave(apuntado.current)) {
        apuntado.current = u
        cb.current.onApuntar?.(u)
      }
    }
  })

  return null
}
