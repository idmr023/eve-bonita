import { useEffect, useRef, useState } from 'react'
import { GESTOS } from '../estadio/Gesto'

const RADIO = 118
const MINIMO = 34 // menos que esto desde el centro: no se elige nada

// Rueda de gestos. Con mouse: se mantiene el clic central (la rueda), se mueve hacia el
// gesto y se suelta. Con el dedo: un botón la abre y se toca el gesto.
// Mientras está abierta el mouse no gira la cámara (estado.current.rueda).
export default function RuedaGestos({ activo, tactil, estado, onGesto }) {
  const [abierta, setAbierta] = useState(false)
  const [vec, setVec] = useState([0, 0])
  const v = useRef([0, 0])
  const origen = useRef([0, 0])

  const elegido = (() => {
    const [x, y] = vec
    if (Math.hypot(x, y) < MINIMO) return -1
    const paso = (Math.PI * 2) / GESTOS.length
    return ((Math.round(Math.atan2(x, -y) / paso) % GESTOS.length) + GESTOS.length) % GESTOS.length
  })()
  const actual = useRef(-1)
  actual.current = elegido

  useEffect(() => { if (estado?.current) estado.current.rueda = abierta && !tactil }, [abierta, tactil, estado])
  useEffect(() => { if (!activo) setAbierta(false) }, [activo])

  useEffect(() => {
    if (!activo || tactil) return undefined
    const bajar = (e) => {
      if (e.button !== 1) return
      e.preventDefault() // sin esto el navegador empieza a desplazar la página
      v.current = [0, 0]
      origen.current = [e.clientX, e.clientY]
      setVec([0, 0])
      setAbierta(true)
    }
    const mover = (e) => {
      if (!estado.current.rueda) return
      // con el mouse capturado solo llegan los movimientos; suelto, la posición
      const [x, y] = document.pointerLockElement
        ? [v.current[0] + e.movementX, v.current[1] + e.movementY]
        : [e.clientX - origen.current[0], e.clientY - origen.current[1]]
      const d = Math.hypot(x, y)
      v.current = d > RADIO ? [(x / d) * RADIO, (y / d) * RADIO] : [x, y]
      setVec(v.current)
    }
    const subir = (e) => {
      if (e.button !== 1 || !estado.current.rueda) return
      e.preventDefault()
      setAbierta(false)
      if (actual.current >= 0) onGesto(actual.current)
    }
    const nada = (e) => { if (e.button === 1) e.preventDefault() }
    window.addEventListener('mousedown', bajar)
    window.addEventListener('mousemove', mover)
    window.addEventListener('mouseup', subir)
    window.addEventListener('auxclick', nada)
    return () => {
      window.removeEventListener('mousedown', bajar)
      window.removeEventListener('mousemove', mover)
      window.removeEventListener('mouseup', subir)
      window.removeEventListener('auxclick', nada)
    }
  }, [activo, tactil, estado, onGesto])

  return (
    <>
      {activo && tactil && (
        <button type="button" aria-label="Gestos" aria-expanded={abierta} onClick={() => setAbierta((a) => !a)}
          className="absolute left-3 top-1/2 z-30 grid h-11 w-11 -translate-y-[130%] place-items-center rounded-full bg-white/85 text-2xl shadow-lg active:scale-90">😊</button>
      )}
      {abierta && (
        <div className={`absolute inset-0 z-[65] grid place-items-center ${tactil ? '' : 'pointer-events-none'}`} onClick={() => setAbierta(false)}>
          <div role="menu" aria-label="Rueda de gestos" className="relative rounded-full bg-noche/55 shadow-2xl ring-2 ring-white/25 backdrop-blur-sm" style={{ width: RADIO * 2 + 76, height: RADIO * 2 + 76 }}>
            {GESTOS.map((g, i) => {
              const a = (i / GESTOS.length) * Math.PI * 2
              const marcado = i === elegido
              return (
                <button key={g.id} type="button" role="menuitem" aria-label={g.nombre}
                  onClick={(e) => { e.stopPropagation(); setAbierta(false); onGesto(i) }}
                  className={`absolute grid h-14 w-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-3xl transition ${marcado ? 'scale-125 bg-dorado shadow-xl' : 'bg-white/90'}`}
                  style={{ left: `calc(50% + ${Math.sin(a) * RADIO}px)`, top: `calc(50% - ${Math.cos(a) * RADIO}px)` }}>{g.emoji}</button>
              )
            })}
            <p className="absolute left-1/2 top-1/2 w-28 -translate-x-1/2 -translate-y-1/2 text-center text-sm font-bold leading-tight text-white">
              {elegido >= 0 ? GESTOS[elegido].nombre : tactil ? 'Toca un gesto' : 'Mueve y suelta'}
            </p>
            {!tactil && <span className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow" style={{ left: `calc(50% + ${vec[0]}px)`, top: `calc(50% + ${vec[1]}px)` }} />}
          </div>
        </div>
      )}
    </>
  )
}
