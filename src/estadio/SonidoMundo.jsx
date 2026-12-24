import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { PORTAL_EXPLANADA } from './caminar'
import { DESTINOS } from './Portales'
import { FOGATA, HOGAR_CABANA, ISLA } from './relieveIsla'
import { ROTA } from './relieveRota'
import { ambienteMundo } from './sonidos'

// Dónde hay portales y fuego en cada lugar, para oírlos más fuerte al acercarse.
const PORTALES = { portales: DESTINOS, isla: [ISLA.portal], explanada: [PORTAL_EXPLANADA], rota: [ROTA.portal] }
const FUEGOS = [HOGAR_CABANA, FOGATA] // el de la cabaña y la fogata de afuera
const cerca = (p, puntos, alcance) => {
  let d = Infinity
  for (const q of puntos) d = Math.min(d, Math.hypot(p.x - q.x, p.z - q.z))
  return Math.max(0, 1 - d / alcance) ** 1.6
}

// Ambiente de los portales, la sala de portales y la isla de Navidad.
export default function SonidoMundo({ lugar, aereo, estado }) {
  const reloj = useRef(0)
  useFrame((_, dt) => {
    reloj.current += dt
    if (reloj.current < 0.2) return
    reloj.current = 0
    const p = estado.current.pos
    const n = {}
    if (!aereo && PORTALES[lugar]) n.portal = cerca(p, PORTALES[lugar], lugar === 'portales' ? 12 : 10)
    if (lugar === 'portales') n.sala = 1
    if (lugar === 'rota') n.sala = 0.7
    if (lugar === 'isla') {
      const c = ISLA.cabana
      const adentro = Math.abs(p.x - c.x) < c.ancho / 2 && Math.abs(p.z - c.z) < c.fondo / 2
      const r = Math.hypot(p.x, p.z)
      const laguna = Math.hypot(p.x - ISLA.laguna.x, p.z - ISLA.laguna.z) - ISLA.laguna.radio
      // el mar se oye en la orilla; la laguna, apenas
      const orilla = Math.max(Math.max(0, 1 - Math.abs(r - ISLA.radio) / 16), 0.45 * Math.max(0, 1 - Math.max(0, laguna) / 8), 0.12)
      n.fuego = cerca(p, FUEGOS, 8)
      if (estado.current.buceando) { n.agua = 1; n.mar = 0.15; n.fuego = 0 }
      else { n.viento = adentro ? 0.2 : 0.8; n.mar = orilla * (adentro ? 0.3 : 1) }
    }
    ambienteMundo(n)
  })
  useEffect(() => () => ambienteMundo({}), [])
  return null
}
