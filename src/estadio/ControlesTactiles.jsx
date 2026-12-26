import { useRef, useState } from 'react'

const RADIO = 48

// Joystick (izquierda) para caminar, arrastre (mitad derecha) para mirar y botón para saltar.
export default function ControlesTactiles({ entrada, apuntado, textoUsar, onUsar, pelota = false }) {
  const base = useRef(null)
  const ultimo = useRef(null)
  const [palanca, setPalanca] = useState({ x: 0, y: 0 })

  const moverPalanca = (e) => {
    const r = base.current.getBoundingClientRect()
    let dx = e.clientX - (r.left + r.width / 2)
    let dy = e.clientY - (r.top + r.height / 2)
    const largo = Math.hypot(dx, dy)
    if (largo > RADIO) { dx *= RADIO / largo; dy *= RADIO / largo }
    entrada.current.mx = dx / RADIO
    entrada.current.mz = dy / RADIO
    entrada.current.correr = largo >= RADIO * 0.95
    setPalanca({ x: dx, y: dy })
  }
  const soltarPalanca = () => {
    entrada.current.mx = 0
    entrada.current.mz = 0
    entrada.current.correr = false
    setPalanca({ x: 0, y: 0 })
  }

  return (
    <>
      <div
        className="absolute inset-y-0 right-0 z-20 w-1/2 touch-none"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); ultimo.current = { x: e.clientX, y: e.clientY } }}
        onPointerMove={(e) => {
          if (!ultimo.current) return
          entrada.current.mirarX += e.clientX - ultimo.current.x
          entrada.current.mirarY += e.clientY - ultimo.current.y
          ultimo.current = { x: e.clientX, y: e.clientY }
        }}
        onPointerUp={() => { ultimo.current = null }}
        onPointerCancel={() => { ultimo.current = null }}
      />
      <div
        ref={base}
        aria-hidden="true"
        className="absolute bottom-8 left-6 z-20 h-32 w-32 touch-none rounded-full bg-white/15 ring-2 ring-white/40"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); moverPalanca(e) }}
        onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) moverPalanca(e) }}
        onPointerUp={soltarPalanca}
        onPointerCancel={soltarPalanca}
      >
        <div
          className="pointer-events-none absolute left-1/2 top-1/2 h-14 w-14 rounded-full bg-white/80 shadow"
          style={{ transform: `translate(calc(-50% + ${palanca.x}px), calc(-50% + ${palanca.y}px))` }}
        />
      </div>
      <button
        type="button"
        aria-label="Saltar"
        onPointerDown={(e) => { e.stopPropagation(); entrada.current.saltar = true }}
        className="absolute bottom-24 right-5 z-30 h-14 w-14 touch-none rounded-full bg-white/80 text-2xl font-bold text-tinta shadow-lg active:scale-95"
      >
        ⤒
      </button>
      {/* en la cancha: mantener para apuntar y cargar el disparo; un toque corto es un pase al frente */}
      {pelota && (
        <button
          type="button"
          aria-label="Patear la pelota"
          onPointerDown={(e) => { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); entrada.current.patear = true }}
          onPointerUp={() => { entrada.current.patear = false }}
          onPointerCancel={() => { entrada.current.patear = false }}
          className="absolute bottom-24 right-24 z-30 h-14 w-14 touch-none rounded-full bg-white/80 text-2xl shadow-lg active:scale-95"
        >
          ⚽
        </button>
      )}
      <button
        type="button"
        onClick={onUsar}
        disabled={!apuntado}
        className="absolute bottom-44 right-4 z-30 max-w-[45vw] truncate rounded-full bg-rosa px-5 py-3 text-sm font-bold text-white shadow-lg transition disabled:opacity-0"
      >
        {textoUsar || 'Entrar'}
      </button>
    </>
  )
}
