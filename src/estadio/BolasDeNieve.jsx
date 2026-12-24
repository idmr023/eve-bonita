import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { NIVEL_AGUA, alturaIsla, chocaEnIsla, nieveEn } from './relieveIsla'
import { sonarRebote, sonarSalto } from './sonidos'
import { avisar } from '../lib/juegos'
import { datosDe, nombreDe, useRed } from '../lib/multi'

// Bolas de nieve: parado sobre la nieve, con F o clic se lanza una hacia donde se mira.
// El último tiro de cada uno viaja con su posición (estado.current.tiro), así el otro
// ve salir la misma bola en su pantalla. Si le cae a alguien, se avisa.

export const EVENTO_BOLA = 'eve-bola' // lo dispara el botón táctil
const CANTIDAD = 16
const FUERZA = 13
const GRAVEDAD = 14
const r2 = (v) => Math.round(v * 100) / 100

export default function BolasDeNieve({ estado, activo }) {
  const { camera, gl } = useThree()
  const { otros } = useRed()
  const grupo = useRef()
  const bolas = useMemo(() => Array.from({ length: CANTIDAD }, () => ({ viva: false, puf: 0, mia: false, de: '', pos: new THREE.Vector3(), vel: new THREE.Vector3() })), [])
  const m = useRef({ activo, otros, ultimo: 0, sinNieve: 0, vistos: {}, dijoNieve: false, dijoAgua: false })
  m.current.activo = activo
  m.current.otros = otros
  const dir = useMemo(() => new THREE.Vector3(), [])

  const soltar = (pos, vel, mia, de) => {
    const b = bolas.find((x) => !x.viva && x.puf <= 0) || bolas[0]
    b.viva = true
    b.puf = 0
    b.mia = mia
    b.de = de
    b.pos.copy(pos)
    b.vel.copy(vel)
  }

  useEffect(() => {
    const lanzar = () => {
      const s = m.current
      const ahora = performance.now()
      if (!s.activo || ahora - s.ultimo < 350) return
      const p = estado.current.pos
      if (nieveEn(p.x, p.z) < 0.4 || estado.current.nadando) {
        if (ahora - s.sinNieve > 5000) { s.sinNieve = ahora; avisar('❄️ Para hacer bolas hay que estar afuera, sobre la nieve') }
        return
      }
      s.ultimo = ahora
      camera.getWorldDirection(dir)
      dir.y += 0.22
      dir.normalize()
      const origen = new THREE.Vector3(p.x + dir.x * 0.35, p.y + 0.95, p.z + dir.z * 0.35)
      const vel = dir.clone().multiplyScalar(FUERZA)
      estado.current.tiro = [Date.now(), ...[origen.x, origen.y, origen.z, vel.x, vel.y, vel.z].map(r2)].join('|')
      sonarSalto()
      soltar(origen, vel, true, '')
    }
    const tecla = (e) => {
      if (e.code !== 'KeyF' || e.repeat || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '')) return
      lanzar()
    }
    const clic = (e) => { if (e.button === 0 && document.pointerLockElement === gl.domElement) lanzar() }
    window.addEventListener('keydown', tecla)
    document.addEventListener('mousedown', clic)
    window.addEventListener(EVENTO_BOLA, lanzar)
    return () => {
      window.removeEventListener('keydown', tecla)
      document.removeEventListener('mousedown', clic)
      window.removeEventListener(EVENTO_BOLA, lanzar)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera, gl, estado])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const s = m.current
    const yo = estado.current.pos
    const enIsla = s.otros.filter((o) => o.lugar === 'isla')

    // pistas, una sola vez
    if (!s.dijoNieve && nieveEn(yo.x, yo.z) > 0.6) { s.dijoNieve = true; avisar('❄️ Estás en la nieve: F o clic para lanzar bolas') }
    if (!s.dijoAgua && estado.current.nadando) { s.dijoAgua = true; avisar('🤿 Mantén Espacio para sumergirte') }

    // tiros nuevos de los demás
    enIsla.forEach((o) => {
      const t = datosDe(o.id)?.t || ''
      if (t === s.vistos[o.id]) return
      const primero = !(o.id in s.vistos)
      s.vistos[o.id] = t
      if (primero || !t) return
      const [, x, y, z, vx, vy, vz] = t.split('|').map(Number)
      if ([x, y, z, vx, vy, vz].every(Number.isFinite)) soltar(new THREE.Vector3(x, y, z), new THREE.Vector3(vx, vy, vz), false, o.personaje)
    })

    bolas.forEach((b, i) => {
      const malla = grupo.current.children[i]
      if (b.viva) {
        b.vel.y -= GRAVEDAD * dt
        b.pos.addScaledVector(b.vel, dt)
        // se deshace contra el suelo, el agua, las cosas de la isla o las paredes de la cabaña
        let choque = b.pos.y < Math.max(alturaIsla(b.pos.x, b.pos.z), NIVEL_AGUA) + 0.06 || chocaEnIsla(b.pos.x, b.pos.y, b.pos.z)
        if (b.mia) {
          const le = enIsla.find((o) => { const d = datosDe(o.id); return d && Math.hypot(d.x - b.pos.x, d.y + 0.7 - b.pos.y, d.z - b.pos.z) < 0.6 })
          if (le) { choque = true; avisar(`❄️ ¡Le diste a ${nombreDe(le.personaje)}!`) }
        } else if (Math.hypot(yo.x - b.pos.x, yo.y + 0.7 - b.pos.y, yo.z - b.pos.z) < 0.6) {
          choque = true
          avisar(`❄️ ¡${nombreDe(b.de)} te dio con una bola de nieve!`)
        }
        if (choque) { b.viva = false; b.puf = 0.22; sonarRebote(0.5) }
      } else if (b.puf > 0) b.puf -= dt
      malla.visible = b.viva || b.puf > 0
      if (malla.visible) {
        malla.position.copy(b.pos)
        // al chocar se deshace: se agranda y se apaga
        const k = b.viva ? 1 : 1 + (1 - b.puf / 0.22) * 2.2
        malla.scale.setScalar(k)
        malla.material.opacity = b.viva ? 1 : Math.max(0, b.puf / 0.22)
      }
    })
  })

  return (
    <group ref={grupo}>
      {bolas.map((_, i) => (
        <mesh key={i} visible={false} castShadow><sphereGeometry args={[0.11, 10, 10]} /><meshStandardMaterial color="#ffffff" roughness={1} transparent /></mesh>
      ))}
    </group>
  )
}
