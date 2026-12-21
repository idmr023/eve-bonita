import { useEffect, useState } from 'react'
import { PLANES_INICIALES } from '../data/contenido'
import { escuchar, guardarDoc } from '../lib/db'

// Lista de planes compartida por las secciones Planes y Nuestros horarios.
// Usa Firestore (colección "planes") y, si no hay acceso, el localStorage.
export default function usePlanes() {
  const [planes, setPlanes] = useState(() => {
    const saved = localStorage.getItem('eve-planes')
    if (saved) try { return JSON.parse(saved) } catch {}
    return PLANES_INICIALES
  })
  const [remoto, setRemoto] = useState(false)

  useEffect(() => {
    const unsub = escuchar('planes', (docs, err) => {
      if (err || !docs) { setRemoto(false); return }
      setRemoto(true)
      if (docs.length === 0) {
        PLANES_INICIALES.forEach((p) => guardarDoc('planes', p.id, p).catch(() => {}))
        return
      }
      setPlanes(docs)
    })
    return unsub
  }, [])

  useEffect(() => {
    if (!remoto) localStorage.setItem('eve-planes', JSON.stringify(planes))
  }, [planes, remoto])

  const agregarPlan = (datos) => {
    const id = 'p' + Date.now()
    const plan = { id, hecho: false, ...datos }
    setPlanes((p) => [plan, ...p])
    if (remoto) guardarDoc('planes', id, plan).catch(() => {})
  }

  return { planes, setPlanes, remoto, agregarPlan }
}
