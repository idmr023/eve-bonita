import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import * as THREE from 'three'
import { A0, ALTO_GRADA, FONDO_GRADA } from './Estadio'
import { texturaEmoji } from './Gesto'
import { estaEnSilencio, sonarGol } from './sonidos'
import { avisar, contar, darMonedas, guardarJuego, useJuego } from '../lib/juegos'
import { LOGROS } from '../lib/logros'
import { mismoEspacio } from '../components/apps/Tesoro'
import { segundoActual } from '../components/apps/Cine'

// Lo que los minijuegos del celular ponen en el mundo:
// el regalo escondido, el video del videomarcador y la vitrina de trofeos.

const PREMIO_TESORO = 15

// El regalo de la búsqueda del tesoro. Quien lo busca solo lo ve de cerca,
// y lo recoge al llegar a él.
export function Tesoro3D({ estado, lugar, personaje }) {
  const t = useJuego('tesoro')
  const grupo = useRef()
  const recogido = useRef(0)
  const activo = !!t?.k && !t.hallado && mismoEspacio(t.lugar, lugar)
  const mio = t?.de === personaje
  useFrame(({ clock }) => {
    const g = grupo.current
    if (!g) return
    const p = estado.current.pos
    const d = Math.hypot(t.x - p.x, t.z - p.z)
    const cerca = Math.abs(t.y - p.y) < 2.5
    g.visible = mio || (d < 7 && cerca)
    g.position.y = t.y + 0.28 + Math.sin(clock.elapsedTime * 2) * 0.05
    g.rotation.y = clock.elapsedTime * 0.8
    if (!mio && cerca && d < 1.3 && recogido.current !== t.k) {
      recogido.current = t.k
      guardarJuego('tesoro', { hallado: personaje })
      contar('tesoros')
      sonarGol()
      darMonedas(personaje, PREMIO_TESORO, 'por encontrar el regalo')
      if (t.nota) setTimeout(() => avisar(`🎁 “${t.nota}”`), 1800)
    }
  })
  if (!activo) return null
  return (
    <group ref={grupo} position={[t.x, t.y + 0.28, t.z]}>
      <mesh castShadow><boxGeometry args={[0.36, 0.36, 0.36]} /><meshStandardMaterial color="#e0527a" roughness={0.5} transparent={mio} opacity={mio ? 0.55 : 1} /></mesh>
      <mesh><boxGeometry args={[0.37, 0.37, 0.07]} /><meshStandardMaterial color="#f5d67b" /></mesh>
      <mesh><boxGeometry args={[0.07, 0.37, 0.37]} /><meshStandardMaterial color="#f5d67b" /></mesh>
      <mesh position={[0, 0.22, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.06, 0.02, 6, 12]} /><meshStandardMaterial color="#f5d67b" /></mesh>
      <pointLight color="#ffd27a" intensity={2} distance={3} />
    </group>
  )
}

// El video que se puso en la app Cine, sobre el videomarcador. Va dentro del grupo del estadio.
// Las dos pantallas lo llevan al mismo segundo con la hora del servidor.
export function PantallaCine() {
  const c = useJuego('cine')
  const [video, setVideo] = useState(null)
  const [forma, setForma] = useState(16 / 9)
  const reloj = useRef(0)
  const url = c?.url || ''

  useEffect(() => {
    if (!url) { setVideo(null); return undefined }
    const v = document.createElement('video')
    v.crossOrigin = 'anonymous'
    v.playsInline = true
    v.preload = 'auto'
    v.src = url
    v.addEventListener('loadedmetadata', () => { if (v.videoWidth) setForma(v.videoWidth / v.videoHeight) })
    v.addEventListener('error', () => console.warn('Cine: no se pudo cargar el video'))
    setVideo(v)
    return () => { v.pause(); v.removeAttribute('src'); v.load() }
  }, [url])

  const textura = useMemo(() => {
    if (!video) return null
    const t = new THREE.VideoTexture(video)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [video])
  useEffect(() => () => textura?.dispose(), [textura])

  const sincronizar = () => {
    if (!video || !c) return
    const meta = segundoActual(c)
    if (Math.abs(video.currentTime - meta) > 1.2 && (!video.duration || meta < video.duration)) video.currentTime = meta
    video.muted = estaEnSilencio()
    if (c.estado === 'play' && video.paused && !video.ended) video.play().catch(() => { video.muted = true; video.play().catch(() => {}) })
    else if (c.estado !== 'play' && !video.paused) video.pause()
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(sincronizar, [video, c?.estado, c?.pos, c?.en])
  useFrame((_, dt) => {
    reloj.current += dt
    if (reloj.current > 2) { reloj.current = 0; sincronizar() }
  })

  if (!textura) return null
  const ancho = Math.min(9, 3.6 * forma)
  return (
    <group position={[-(A0 + FONDO_GRADA) + 0.4 + 0.22, ALTO_GRADA + 3.1, 0]} rotation={[0, Math.PI / 2, 0]}>
      <mesh><planeGeometry args={[9, 3.6]} /><meshBasicMaterial color="#000000" /></mesh>
      <mesh position={[0, 0, 0.01]}><planeGeometry args={[ancho, ancho / forma]} /><meshBasicMaterial map={textura} toneMapped={false} /></mesh>
    </group>
  )
}

function CopaChica({ ganada }) {
  const color = ganada ? '#f5c542' : '#3a3a40'
  const mat = <meshStandardMaterial color={color} metalness={ganada ? 0.85 : 0.2} roughness={ganada ? 0.25 : 0.8} />
  return (
    <group>
      <mesh position={[0, 0.04, 0]}><boxGeometry args={[0.2, 0.08, 0.2]} /><meshStandardMaterial color="#1f1f23" /></mesh>
      <mesh position={[0, 0.15, 0]}><cylinderGeometry args={[0.025, 0.05, 0.14, 10]} />{mat}</mesh>
      <mesh position={[0, 0.31, 0]}><cylinderGeometry args={[0.11, 0.045, 0.2, 14]} />{mat}</mesh>
    </group>
  )
}

// Vitrina de logros de la sala de trofeos: una copa por trofeo, dorada si ya se ganó.
// s: el resumen de logros (ver lib/logros).
export function VitrinaLogros({ s, ...props }) {
  const filas = [LOGROS.slice(0, 7), LOGROS.slice(7)]
  return (
    <group {...props}>
      <mesh position={[0, 0.45, 0]}><boxGeometry args={[5, 0.9, 0.6]} /><meshStandardMaterial color="#1f1f23" /></mesh>
      <mesh position={[0, 1.42, -0.15]}><boxGeometry args={[5, 0.06, 0.3]} /><meshStandardMaterial color="#2a2a2f" /></mesh>
      <Text position={[0, 2.55, 0]} fontSize={0.22} color="#d4a93a" anchorX="center" anchorY="middle" letterSpacing={0.12}>NUESTROS LOGROS</Text>
      {filas.map((fila, f) => fila.map((l, i) => {
        const ganada = l.si(s)
        return (
          <group key={l.id} position={[(i - (fila.length - 1) / 2) * 0.68, f ? 1.45 : 0.9, f ? -0.15 : 0.08]}>
            <CopaChica ganada={ganada} />
            <sprite position={[0, 0.56, 0]} scale={[0.2, 0.2, 0.2]}><spriteMaterial map={texturaEmoji(l.icono)} transparent opacity={ganada ? 1 : 0.25} /></sprite>
            {ganada && <Text position={[0, f ? -0.08 : 0.04, f ? 0.16 : 0.24]} fontSize={0.05} color="#f5d67b" anchorX="center" anchorY="middle" maxWidth={0.62} textAlign="center">{l.nombre}</Text>}
          </group>
        )
      }))}
    </group>
  )
}
