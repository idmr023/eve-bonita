import { useEffect, useState } from 'react'
import { escuchar, porOrden } from '../lib/db'
import { CARTAS_INICIALES } from '../data/contenido'

// Cartitas guardadas en Firestore (colección "cartas"); si no hay, las de contenido.js.
export default function useCartas() {
  const [cartas, setCartas] = useState(CARTAS_INICIALES)
  useEffect(() => escuchar('cartas', (docs, err) => {
    if (err || !docs || !docs.length) setCartas(CARTAS_INICIALES)
    else setCartas([...docs].sort(porOrden))
  }), [])
  return cartas
}
