import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { NOMBRES } from '../data/contenido'
import { escucharPersonaje, hayPareja } from '../lib/pareja'

export const NOMBRE_DE = { cheva: NOMBRES.apodo, ivan: NOMBRES.el }
const OPCIONES = [
  { id: 'cheva', emoji: '👩🏻', detalle: 'La 10 del equipo', color: 'hover:border-rosa focus-visible:border-rosa' },
  { id: 'ivan', emoji: '👨🏻', detalle: 'Su hincha número uno', color: 'hover:border-dorado focus-visible:border-dorado' },
]

// Pregunta quién juega. Se recuerda en este navegador.
export default function ElegirPersonaje({ actual, onElegir, onCerrar }) {
  const [dentro, setDentro] = useState({})
  useEffect(() => {
    const dejar = OPCIONES.map(({ id }) => escucharPersonaje(id, (d) => setDentro((x) => (!!x[id] === !!d ? x : { ...x, [id]: !!d }))))
    return () => dejar.forEach((f) => f())
  }, [])
  useEffect(() => {
    if (!actual) return undefined
    const tecla = (e) => { if (e.key === 'Escape') onCerrar() }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [actual, onCerrar])

  return (
    <motion.div role="dialog" aria-modal="true" aria-labelledby="elegir-titulo" className="fixed inset-0 z-50 grid place-items-center p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="absolute inset-0 bg-noche/70 backdrop-blur-sm" onClick={actual ? onCerrar : undefined} />
      <div className="relative w-full max-w-md rounded-[28px] bg-white p-6 text-center shadow-2xl">
        <h2 id="elegir-titulo" className="font-display text-2xl font-bold text-tinta">¿Quién entra al estadio?</h2>
        <p className="mt-1 text-sm text-tinta/60">
          {hayPareja ? 'Entren cada uno desde su pantalla y se verán adentro.' : 'Elige con quién quieres caminar.'}
        </p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          {OPCIONES.map((o) => (
            <button key={o.id} type="button" autoFocus={o.id === (actual || 'cheva')} onClick={() => onElegir(o.id)}
              className={`rounded-3xl border-2 border-crema bg-crema px-3 py-5 outline-none transition ${o.color}`}>
              <span className="block text-5xl">{o.emoji}</span>
              <span className="mt-2 block font-display text-lg font-bold text-tinta">{NOMBRE_DE[o.id]}</span>
              <span className="block text-xs text-tinta/60">{o.id === actual ? 'Eres tú ahora' : dentro[o.id] ? '🟢 Ya está adentro' : o.detalle}</span>
            </button>
          ))}
        </div>
        {actual && <button type="button" onClick={onCerrar} className="mt-4 text-sm font-semibold text-tinta/60 hover:text-tinta">Cancelar</button>}
      </div>
    </motion.div>
  )
}
