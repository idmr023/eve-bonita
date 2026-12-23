import { useEffect, useMemo, useState } from 'react'
import { escuchar } from '../lib/db'
import { HORAS } from '../components/Horarios'

const pad = (n) => String(n).padStart(2, '0')
const aClave = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

function leerOcupados() {
  try {
    const saved = JSON.parse(localStorage.getItem('eve-ocupados'))
    if (Array.isArray(saved?.ivan) && Array.isArray(saved?.cheva)) return saved
  } catch {}
  return { ivan: [], cheva: [] }
}

// Horas libres de los dos en cada día de esta semana (lunes a domingo),
// leídas de los mismos datos que la sección de horarios.
export default function useHorasLibres() {
  const [ocupados, setOcupados] = useState(leerOcupados)

  useEffect(() => escuchar('horarios', (docs) => {
    if (!docs) return
    setOcupados((previo) => {
      const nuevo = { ...previo }
      docs.forEach((d) => { if (d.id in nuevo && Array.isArray(d.horas)) nuevo[d.id] = d.horas })
      return nuevo
    })
  }), [])

  return useMemo(() => {
    const hoy = new Date()
    const lunes = new Date(hoy)
    lunes.setHours(12, 0, 0, 0)
    lunes.setDate(lunes.getDate() - ((lunes.getDay() + 6) % 7))
    const todos = new Set([...ocupados.ivan, ...ocupados.cheva])
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(lunes)
      d.setDate(d.getDate() + i)
      const fecha = aClave(d)
      return {
        fecha,
        dia: d.toLocaleDateString('es-PE', { weekday: 'short' }),
        numero: d.getDate(),
        libres: HORAS.filter((h) => !todos.has(`${fecha}T${h}`)).length,
        esHoy: fecha === aClave(hoy),
      }
    })
  }, [ocupados])
}
