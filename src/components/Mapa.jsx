import { useEffect, useMemo, useState } from 'react'
import { A0, ALTO_GRADA, B0, ESCALA_ESTADIO as S, FONDO_GRADA } from '../estadio/Estadio'
import { PALCO } from '../estadio/PalcoDeudora'
import { FACHADA_Z } from '../estadio/Explanada'
import { LIMITE_AFUERA } from '../estadio/Ciudad'
import { ISLA } from '../estadio/relieveIsla'
import { datosDe, enCancha, nombreDe, useRed } from '../lib/multi'

// La app de la brújula: un mapa visto desde arriba, con el norte arriba (la Trinchera
// Norte) y en relieve: las tribunas suben como un cuenco y el palco queda en altura.
// Muestra dónde estoy y dónde está la otra persona, con su altura si está arriba.

const ANCHO = 390
const ALTO = 620
// El estadio: norte (+x) hacia arriba, oriente (-z) a la derecha; la altura sube el punto.
const K = 7.8 / S // el mapa ocupa lo mismo aunque cambie el tamaño del estadio
const C = 0.72 // el mapa se mira algo inclinado, para que se note el relieve
const KH = 3.8 / S
const CX = 195
const CY = 232
const cancha = (x, y, z) => [CX - z * K, CY - x * K * C - y * KH]

// Las salas van aparte, como planos sueltos: x a la derecha y z hacia abajo.
const SALAS = {
  banos: { nombre: 'Baños', caja: [18, 404, 80, 66], x: [-4.2, 3.75], z: [-2.3, 3.0] },
  camerino: { nombre: 'Camerino', caja: [106, 404, 84, 66], x: [-6.3, 6.3], z: [-2.6, 4.05] },
  museo: { nombre: 'Trofeos', caja: [198, 404, 84, 66], x: [-5.4, 4.9], z: [-3.0, 3.1] },
  portales: { nombre: 'Portales', caja: [290, 404, 82, 66], x: [-8.5, 8.5], z: [-8.5, 8.5], color: '#3a2d6b' },
  // afuera la fachada queda arriba (se entra caminando hacia ella)
  explanada: { nombre: 'Explanada', caja: [18, 500, 172, 96], x: [LIMITE_AFUERA.x0, LIMITE_AFUERA.x1], z: [FACHADA_Z, LIMITE_AFUERA.z0], color: '#4a5568' },
  isla: { nombre: 'Isla de Navidad', caja: [200, 500, 172, 96], x: [-ISLA.limite, ISLA.limite], z: [-ISLA.limite, ISLA.limite], color: '#1f7fa3' },
}
const NOMBRES_LUGAR = { rota: 'un lugar que no debería existir', estadio: 'la cancha', palco: 'el palco', camerino: 'el camerino', museo: 'la sala de trofeos', banos: 'los baños', explanada: 'la explanada', isla: 'la isla de Navidad', portales: 'la sala de portales' }
const COLORES = { cheva: '#e0527a', ivan: '#1f5fae' }
const entre = (v, [a, b]) => Math.min(1, Math.max(0, (v - a) / (b - a)))

// Dónde cae en el mapa un punto del juego: { p: el punto, piso: su sombra en el suelo, altura }.
function ubicar(lugar, x, y, z) {
  if (enCancha(lugar)) return { p: cancha(x, y, z), piso: cancha(x, 0, z), altura: y }
  const s = SALAS[lugar]
  if (!s) return null
  const [cx, cy, an, al] = s.caja
  const p = [cx + 6 + entre(x, s.x) * (an - 12), cy + 6 + entre(z, s.z) * (al - 12)]
  return { p, piso: p, altura: 0 }
}

// Borde del estadio a una distancia d de la cancha y a una altura h.
function anillo(d, h) {
  const a = (A0 + d) * S
  const b = (B0 + d) * S
  const pts = []
  for (let i = 0; i < 72; i++) {
    const t = (i / 72) * Math.PI * 2
    const c = Math.cos(t)
    const s = Math.sin(t)
    pts.push(cancha(a * Math.sign(c) * Math.sqrt(Math.abs(c)), h, b * Math.sign(s) * Math.sqrt(Math.abs(s))).map((v) => v.toFixed(1)).join(','))
  }
  return pts.join(' ')
}

function Estadio() {
  const partes = useMemo(() => {
    const gradas = []
    const N = 7
    for (let i = N; i >= 1; i--) {
      const f = i / N
      gradas.push({ pts: anillo(FONDO_GRADA * f, ALTO_GRADA * S * f), tono: 28 + f * 30 })
    }
    const esquina = (x, z) => cancha(x * S, PALCO.piso * S, z * S)
    const palco = [esquina(PALCO.x0, PALCO.z0), esquina(PALCO.x1, PALCO.z0), esquina(PALCO.x1, PALCO.z1), esquina(PALCO.x0, PALCO.z1)]
    const base = [cancha(PALCO.x0 * S, 0, PALCO.z0 * S), cancha(PALCO.x1 * S, 0, PALCO.z0 * S)]
    return { gradas, campo: anillo(0, 0), palco, base }
  }, [])
  const linea = (a, b) => ({ x1: a[0], y1: a[1], x2: b[0], y2: b[1] })
  const centro = cancha(0, 0, 0)
  return (
    <g>
      {/* tribunas: cada escalón más alto se dibuja más arriba y más claro */}
      {partes.gradas.map((g, i) => <polygon key={i} points={g.pts} fill={`hsl(350 45% ${g.tono}%)`} stroke="rgba(0,0,0,0.25)" strokeWidth="0.6" />)}
      <polygon points={partes.campo} fill="#2f8f57" stroke="#fff" strokeOpacity="0.7" strokeWidth="1" />
      <line {...linea(cancha(0, 0, -B0 * S * 0.93), cancha(0, 0, B0 * S * 0.93))} stroke="#fff" strokeOpacity="0.6" />
      <ellipse cx={centro[0]} cy={centro[1]} rx={3 * S * K} ry={3 * S * K * C} fill="none" stroke="#fff" strokeOpacity="0.6" />
      {[1, -1].map((l) => {
        const [x, y] = cancha(l * 11.2 * S, 0, 0)
        return <rect key={l} x={x - 1.5 * S * K} y={y - (l > 0 ? 0 : 5)} width={3 * S * K} height="5" fill="none" stroke="#fff" strokeOpacity="0.8" />
      })}
      {/* el palco, en lo alto de la tribuna de occidente, con sus columnas hasta el suelo */}
      <line {...linea(partes.palco[0], partes.base[0])} stroke="#d4a93a" strokeOpacity="0.5" strokeDasharray="2 2" />
      <line {...linea(partes.palco[1], partes.base[1])} stroke="#d4a93a" strokeOpacity="0.5" strokeDasharray="2 2" />
      <polygon points={partes.palco.map((p) => p.join(',')).join(' ')} fill="#d4a93a" stroke="#fff3c4" strokeWidth="1" />
      <text x={Math.max(38, (partes.palco[0][0] + partes.palco[2][0]) / 2)} y={Math.max(partes.palco[0][1], partes.palco[1][1]) + 13} textAnchor="middle" fontSize="10" fontWeight="700" fill="#fff3c4">Palco ▲{Math.round(PALCO.piso * S)} m</text>
      <text x={CX} y={cancha((A0 + FONDO_GRADA * 0.5) * S, ALTO_GRADA * S * 0.5, 0)[1] + 3} textAnchor="middle" fontSize="10" fontWeight="700" fill="#fff" fillOpacity="0.85">TRINCHERA NORTE</text>
    </g>
  )
}

function Salas() {
  return Object.entries(SALAS).map(([id, s]) => {
    const [x, y, an, al] = s.caja
    return (
      <g key={id}>
        {/* un poco de volumen: la sombra de la pared */}
        <rect x={x + 3} y={y + 4} width={an} height={al} rx="8" fill="#000" fillOpacity="0.35" />
        <rect x={x} y={y} width={an} height={al} rx="8" fill={s.color || '#5b3a44'} stroke="#fff" strokeOpacity="0.35" />
        <text x={x + 8} y={y + 14} fontSize="10" fontWeight="700" fill="#fff" fillOpacity="0.8">{s.nombre}</text>
      </g>
    )
  })
}

function Marca({ u, color, nombre, yo }) {
  const [x, y] = u.p
  const alto = u.altura > 0.6
  return (
    <g>
      {alto && (
        <>
          <ellipse cx={u.piso[0]} cy={u.piso[1]} rx="6" ry="3" fill="#000" fillOpacity="0.4" />
          <line x1={x} y1={y} x2={u.piso[0]} y2={u.piso[1]} stroke={color} strokeWidth="2" strokeDasharray="3 2" />
        </>
      )}
      {!yo && <circle cx={x} cy={y} r="8" fill="none" stroke={color} strokeWidth="2"><animate attributeName="r" values="8;20" dur="1.6s" repeatCount="indefinite" /><animate attributeName="opacity" values="0.9;0" dur="1.6s" repeatCount="indefinite" /></circle>}
      <circle cx={x} cy={y} r="7" fill={color} stroke="#fff" strokeWidth="2.5" />
      <text x={x} y={y - 12} textAnchor="middle" fontSize="12" fontWeight="800" fill="#fff" stroke="#11132a" strokeWidth="3" paintOrder="stroke">{yo ? 'Tú' : nombre}{alto ? ` ▲${Math.round(u.altura)} m` : ''}</text>
    </g>
  )
}

export default function Mapa({ estado, lugar, personaje }) {
  const { enLinea, otros } = useRed()
  // Las posiciones llegan solas por la red; aquí solo se vuelve a dibujar cada rato.
  const [, setTic] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setTic((n) => n + 1), 250)
    return () => clearInterval(id)
  }, [])

  const mio = estado.current.pos
  const yo = ubicar(lugar, mio.x, mio.y, mio.z)
  const demas = otros.map((o) => {
    const d = datosDe(o.id)
    const u = d && ubicar(o.lugar, d.x || 0, d.y || 0, d.z || 0)
    if (!u) return null
    const juntos = o.lugar === lugar || (enCancha(o.lugar) && enCancha(lugar))
    return { ...o, u, lejos: juntos ? Math.round(Math.hypot(d.x - mio.x, d.z - mio.z)) : null }
  }).filter(Boolean)
  const elOtro = nombreDe(personaje === 'cheva' ? 'ivan' : 'cheva')

  return (
    <div className="flex h-full flex-col bg-[#11132a] text-white">
      <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} className="min-h-0 w-full flex-1" role="img" aria-label="Mapa del estadio">
        <Estadio />
        <Salas />
        {/* rosa de los vientos */}
        <g transform="translate(348 44)">
          <circle r="22" fill="#000" fillOpacity="0.35" stroke="#fff" strokeOpacity="0.4" />
          <polygon points="0,-17 5,0 0,4 -5,0" fill="#ff5d73" />
          <polygon points="0,17 5,0 0,-4 -5,0" fill="#fff" fillOpacity="0.7" />
          <text y="-25" textAnchor="middle" fontSize="11" fontWeight="800" fill="#fff">N</text>
        </g>
        {yo && <Marca u={yo} color={COLORES[personaje]} yo />}
        {demas.map((o) => <Marca key={o.id} u={o.u} color={COLORES[o.personaje]} nombre={nombreDe(o.personaje)} />)}
      </svg>
      <div className="shrink-0 space-y-1 border-t border-white/10 bg-black/30 px-4 py-3 text-[14px]">
        {demas.length === 0 && (
          <p className="text-white/70">{enLinea ? `${elOtro} no está en el estadio ahora.` : 'Sin conexión: solo se ve dónde estás tú.'}</p>
        )}
        {demas.map((o) => (
          <p key={o.id}>
            <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full" style={{ background: COLORES[o.personaje] }} />
            <b>{nombreDe(o.personaje)}</b> está en {NOMBRES_LUGAR[o.lugar] || 'algún lado'}
            {o.u.altura > 0.6 && <> · ▲ a {Math.round(o.u.altura)} m de altura</>}
            {o.lejos != null && <> · a {o.lejos} m de ti</>}
          </p>
        ))}
        <p className="text-[12px] text-white/50">Tú estás en {NOMBRES_LUGAR[lugar] || 'algún lado'}{yo?.altura > 0.6 ? ` · ▲ ${Math.round(yo.altura)} m` : ''}. La línea punteada marca la altura sobre el suelo.</p>
      </div>
    </div>
  )
}
