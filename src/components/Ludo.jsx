import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { escucharDoc, guardarDoc } from '../lib/db'
import { NOMBRES } from '../data/contenido'

// Ludo para dos, en la mesa del palco. La partida se guarda en Firestore
// (documento "juegos/ludo"), así cada uno juega desde su pantalla y los dos
// ven lo mismo al instante. Si Firestore no deja, se juega en este navegador.

const JUGADORES = [
  { nombre: NOMBRES.apodo, color: '#e0527a', claro: '#ffd6de' },
  { nombre: NOMBRES.el, color: '#1f5fae', claro: '#cfe0f7' },
]
const META = 56 // pasos hasta llegar a casa
const SALIDA = [0, 26] // casilla del camino donde entra cada jugador
const SEGURAS = new Set([0, 8, 13, 21, 26, 34, 39, 47])
const CARAS = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅']

// Las 52 casillas del camino en un tablero de 15 x 15: [fila, columna].
const tramo = (n, f) => Array.from({ length: n }, (_, i) => f(i))
const CAMINO = [
  ...tramo(5, (i) => [6, 1 + i]), ...tramo(6, (i) => [5 - i, 6]), [0, 7],
  ...tramo(6, (i) => [i, 8]), ...tramo(6, (i) => [6, 9 + i]), [7, 14],
  ...tramo(6, (i) => [8, 14 - i]), ...tramo(6, (i) => [9 + i, 8]), [14, 7],
  ...tramo(6, (i) => [14 - i, 6]), ...tramo(6, (i) => [8, 5 - i]), [7, 0], [6, 0],
]
// Recta final de cada uno hacia el centro.
const RECTA = [tramo(5, (i) => [7, 1 + i]), tramo(5, (i) => [7, 13 - i])]
const BASE = [[[1.5, 1.5], [1.5, 3.5], [3.5, 1.5], [3.5, 3.5]], [[10.5, 10.5], [10.5, 12.5], [12.5, 10.5], [12.5, 12.5]]]
const CASA = [[7, 6.25], [7, 7.75]]

const nueva = () => ({ partida: Date.now(), f0: [-1, -1, -1, -1], f1: [-1, -1, -1, -1], turno: 0, dado: null, ganador: null, aviso: `Empieza ${JUGADORES[0].nombre}`, jugada: 0 })
const casilla = (j, p) => (SALIDA[j] + p) % 52
const fichasDe = (e, j) => (j ? e.f1 : e.f0)

function puedeMover(e, j, i) {
  if (e.dado == null) return false
  const p = fichasDe(e, j)[i]
  if (p === -1) return e.dado === 6
  return p < META && p + e.dado <= META
}

function mover(e, j, i) {
  const mias = [...fichasDe(e, j)]
  const rival = [...fichasDe(e, 1 - j)]
  const p = mias[i] === -1 ? 0 : mias[i] + e.dado
  mias[i] = p
  let comio = false
  if (p <= 50 && !SEGURAS.has(casilla(j, p))) {
    rival.forEach((q, k) => {
      if (q >= 0 && q <= 50 && casilla(1 - j, q) === casilla(j, p)) { rival[k] = -1; comio = true }
    })
  }
  const gano = mias.every((x) => x === META)
  const otra = !gano && (e.dado === 6 || comio || p === META)
  const quien = JUGADORES[j].nombre
  return {
    f0: j ? rival : mias,
    f1: j ? mias : rival,
    turno: otra ? j : 1 - j,
    dado: null,
    ganador: gano ? j : null,
    jugada: e.jugada + 1,
    aviso: gano ? `¡Ganó ${quien}! 🏆` : comio ? `${quien} comió una ficha 😈 y tira otra vez` : p === META ? `${quien} metió una ficha a casa y tira otra vez` : otra ? `${quien} sacó 6: tira otra vez` : `Le toca a ${JUGADORES[1 - j].nombre}`,
  }
}

function usarPartida() {
  const [estado, setEstado] = useState(() => {
    try { return { ...nueva(), ...JSON.parse(localStorage.getItem('eve-ludo')) } } catch { return nueva() }
  })
  const [remoto, setRemoto] = useState(false)
  const actual = useRef(estado)
  actual.current = estado
  useEffect(() => escucharDoc('juegos', 'ludo', (doc, err) => {
    if (err) { setRemoto(false); return }
    setRemoto(true)
    if (!doc || !Array.isArray(doc.f0) || !Array.isArray(doc.f1)) return
    // Un aviso atrasado de la misma partida no pisa una jugada más nueva hecha aquí.
    if (doc.partida === actual.current.partida && (doc.jugada || 0) < actual.current.jugada) return
    setEstado({ ...nueva(), ...doc })
  }), [])
  const guardar = useCallback((e) => {
    actual.current = e
    setEstado(e)
    try { localStorage.setItem('eve-ludo', JSON.stringify(e)) } catch { /* sin espacio */ }
    guardarDoc('juegos', 'ludo', e).catch(() => setRemoto(false))
  }, [])
  return { estado, guardar, remoto }
}

function lugarDe(j, p, i) {
  if (p === -1) return BASE[j][i]
  if (p === META) return [CASA[j][0] + (i - 1.5) * 0.28, CASA[j][1]]
  if (p > 50) return RECTA[j][p - 51]
  return CAMINO[casilla(j, p)]
}

// Qué se pinta en cada cuadro del tablero.
function Tablero() {
  const cuadros = useMemo(() => {
    const m = new Map()
    CAMINO.forEach(([f, c], n) => m.set(`${f},${c}`, { fondo: n === SALIDA[0] ? JUGADORES[0].color : n === SALIDA[1] ? JUGADORES[1].color : '#fffdf8', estrella: SEGURAS.has(n) && !SALIDA.includes(n) }))
    RECTA.forEach((r, j) => r.forEach(([f, c]) => m.set(`${f},${c}`, { fondo: JUGADORES[j].color })))
    // las otras dos rectas no se usan (es para dos), pero completan el tablero
    for (let i = 1; i <= 5; i++) { m.set(`${i},7`, { fondo: '#f5d67b' }); m.set(`${14 - i},7`, { fondo: '#8a1f2e' }) }
    return m
  }, [])
  const celdas = []
  for (let f = 0; f < 15; f++) {
    for (let c = 0; c < 15; c++) {
      const x = cuadros.get(`${f},${c}`)
      if (!x) continue
      celdas.push(
        <div key={`${f},${c}`} className="absolute grid place-items-center border border-black/15 text-[2.2cqw] text-black/35" style={{ top: `${(f / 15) * 100}%`, left: `${(c / 15) * 100}%`, width: `${100 / 15}%`, height: `${100 / 15}%`, background: x.fondo }}>
          {x.estrella && '★'}
        </div>,
      )
    }
  }
  const esquina = (f, c, color, claro, texto) => (
    <div className="absolute grid place-items-center border-2 border-black/15" style={{ top: `${(f / 15) * 100}%`, left: `${(c / 15) * 100}%`, width: '40%', height: '40%', background: color }}>
      <div className="grid h-[68%] w-[68%] place-items-center rounded-[18%] text-[7cqw]" style={{ background: claro }}>{texto}</div>
    </div>
  )
  return (
    <>
      {esquina(0, 0, JUGADORES[0].color, '#fff', '')}
      {esquina(9, 9, JUGADORES[1].color, '#fff', '')}
      {esquina(0, 9, '#f5d67b', '#fff8e1', '💛')}
      {esquina(9, 0, '#8a1f2e', '#f3d9dd', '⚽')}
      {celdas}
      <div className="absolute grid place-items-center text-[5cqw]" style={{ top: '40%', left: '40%', width: '20%', height: '20%', background: `linear-gradient(90deg, ${JUGADORES[0].color} 50%, ${JUGADORES[1].color} 50%)` }}>🏠</div>
    </>
  )
}

export default function Ludo({ onCerrar }) {
  const { estado, guardar, remoto } = usarPartida()
  const [soy, setSoy] = useState(() => localStorage.getItem('eve-ludo-soy') || '')
  const [reiniciar, setReiniciar] = useState(false)
  const pase = useRef(null)
  const elegir = (v) => { localStorage.setItem('eve-ludo-soy', v); setSoy(v) }

  useEffect(() => {
    const tecla = (e) => { if (e.key === 'Escape') onCerrar() }
    window.addEventListener('keydown', tecla)
    return () => { window.removeEventListener('keydown', tecla); clearTimeout(pase.current) }
  }, [onCerrar])

  const { turno, dado, ganador } = estado
  const meToca = ganador == null && (soy === 'ambos' || Number(soy) === turno) && soy !== ''
  const movibles = [0, 1, 2, 3].filter((i) => puedeMover(estado, turno, i))

  const tirar = () => {
    if (!meToca || dado != null) return
    const d = 1 + Math.floor(Math.random() * 6)
    const e = { ...estado, dado: d, jugada: estado.jugada + 1 }
    const hay = [0, 1, 2, 3].some((i) => puedeMover(e, turno, i))
    if (hay) { guardar({ ...e, aviso: `${JUGADORES[turno].nombre} sacó ${d}: elige una ficha` }); return }
    // Sin jugada posible: se muestra el dado un momento y pasa el turno.
    guardar({ ...e, aviso: `${JUGADORES[turno].nombre} sacó ${d} y no puede mover` })
    pase.current = setTimeout(() => guardar({ ...e, partida: estado.partida, dado: null, turno: 1 - turno, jugada: e.jugada + 1, aviso: `Le toca a ${JUGADORES[1 - turno].nombre}` }), 1300)
  }
  const jugar = (j, i) => {
    if (!meToca || j !== turno || !puedeMover(estado, j, i)) return
    guardar(mover(estado, j, i))
  }

  return (
    <motion.div className="fixed inset-0 z-50 flex items-center justify-center p-3" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="absolute inset-0 bg-noche/60 backdrop-blur-[2px]" onClick={onCerrar} />
      <motion.div role="dialog" aria-modal="true" aria-label="Ludo" initial={{ scale: 0.9, y: 30 }} animate={{ scale: 1, y: 0 }} className="relative flex max-h-[96dvh] w-[min(560px,96vw)] flex-col gap-3 overflow-y-auto rounded-[24px] bg-crema p-4 shadow-2xl">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-bold text-tinta">🎲 Ludo del palco</h2>
            <p className="text-xs text-tinta/60">{remoto ? 'En línea: cada uno juega desde su pantalla' : 'Sin conexión a la partida compartida: se juega en esta pantalla'}</p>
          </div>
          <button type="button" onClick={onCerrar} className="rounded-full bg-white px-3 py-1.5 text-sm font-bold shadow hover:bg-rosa-claro">✕</button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-tinta/70">Juego como:</span>
          {[['0', JUGADORES[0].nombre], ['1', JUGADORES[1].nombre], ['ambos', 'Los dos aquí']].map(([v, texto]) => (
            <button key={v} type="button" aria-pressed={soy === v} onClick={() => elegir(v)}
              className={`rounded-full px-3 py-1 font-bold transition ${soy === v ? 'text-white' : 'bg-white text-tinta hover:bg-rosa-claro/50'}`}
              style={soy === v ? { background: v === 'ambos' ? '#2B2D42' : JUGADORES[Number(v)].color } : undefined}>
              {texto}
            </button>
          ))}
        </div>

        <div className="relative mx-auto aspect-square w-[min(100%,58dvh)] overflow-hidden rounded-xl border-4 border-tinta bg-[#fffdf8]" style={{ containerType: 'inline-size' }}>
          <Tablero />
          {[0, 1].map((j) => fichasDe(estado, j).map((p, i) => {
            const [f, c] = lugarDe(j, p, i)
            // varias fichas en la misma casilla se abren un poquito
            const juntas = p >= 0 && p < META ? fichasDe(estado, j).slice(0, i).filter((q) => q === p).length : 0
            const puede = meToca && j === turno && movibles.includes(i)
            return (
              <motion.button
                key={`${j}${i}`}
                type="button"
                aria-label={`Ficha ${i + 1} de ${JUGADORES[j].nombre}`}
                disabled={!puede}
                onClick={() => jugar(j, i)}
                animate={{ top: `${((f + 0.5) / 15) * 100}%`, left: `${((c + 0.5 + juntas * 0.22) / 15) * 100}%` }}
                transition={{ type: 'spring', stiffness: 260, damping: 24 }}
                className={`absolute z-10 h-[5.2%] w-[5.2%] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-md ${puede ? 'cursor-pointer ring-4 ring-dorado animate-pulse' : ''}`}
                style={{ background: JUGADORES[j].color }}
              />
            )
          }))}
        </div>

        <div className="flex items-center gap-3">
          <button type="button" onClick={tirar} disabled={!meToca || dado != null}
            className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl text-5xl leading-none text-white shadow-lg transition enabled:hover:scale-105 disabled:opacity-60"
            style={{ background: JUGADORES[turno].color }} aria-label="Tirar el dado">
            {dado ? CARAS[dado - 1] : '🎲'}
          </button>
          <div className="min-w-0 flex-1">
            <p className="font-bold text-tinta">{estado.aviso}</p>
            <p className="text-xs text-tinta/60">
              {soy === '' ? 'Elige arriba con quién juegas.' : ganador != null ? 'Partida terminada.' : meToca ? (dado == null ? 'Toca el dado.' : 'Toca una ficha que brilla.') : `Esperando a ${JUGADORES[turno].nombre}…`}
            </p>
          </div>
          <button type="button" onClick={() => { if (reiniciar) { clearTimeout(pase.current); guardar(nueva()); setReiniciar(false) } else setReiniciar(true) }}
            className="shrink-0 rounded-full bg-white px-3 py-2 text-xs font-bold text-tinta shadow hover:bg-rosa-claro">
            {reiniciar ? '¿Segura? Sí, nueva' : 'Nueva partida'}
          </button>
        </div>
        <p className="text-[11px] leading-snug text-tinta/50">Con 6 sale una ficha y se tira otra vez. Caer sobre una ficha rival la manda a su base (menos en ★ y salidas). Gana quien mete sus cuatro fichas a casa.</p>
      </motion.div>
    </motion.div>
  )
}
