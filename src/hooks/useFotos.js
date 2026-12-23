import { useEffect, useState } from 'react'
import { escuchar, porOrden, urlDe } from '../lib/db'

const BASE = import.meta.env.BASE_URL

// Fotos que vienen con la página, por si aún no hay fotos subidas en Firestore.
const LOCALES = [
  { id: 'l1', url: `${BASE}foto_personaje.jpg`, titulo: 'mi foto favorita' },
  { id: 'l2', url: `${BASE}img_citas/salida_dia_de_las_floressamarillas.jpeg`, titulo: 'día de las flores amarillas' },
  { id: 'l3', url: `${BASE}img_citas/salida_dia_de_las_floressamarillas.jpeg2.jpeg`, titulo: 'flores amarillas' },
  { id: 'l4', url: `${BASE}img_citas/salida_restaurant.jpeg`, titulo: 'nuestra cena' },
  { id: 'l5', url: `${BASE}img_citas/teatro.jpeg`, titulo: 'noche de teatro' },
  { id: 'l6', url: `${BASE}img_citas/teatro2.jpeg`, titulo: 'en el teatro' },
]

// Fotos de la galería (colección "fotos" en Firestore, archivos en Storage).
export default function useFotos() {
  const [fotos, setFotos] = useState([])

  useEffect(() => {
    let cancelado = false
    const unsub = escuchar('fotos', (docs) => {
      if (!docs) return
      const ordenadas = [...docs].sort(porOrden)
      Promise.all(ordenadas.map((f) => urlDe(f.url).then((url) => ({ id: f.id, url, titulo: f.titulo || 'nuestra foto', sub: f.sub }))))
        .then((lista) => { if (!cancelado) setFotos(lista.filter((f) => f.url)) })
    })
    return () => { cancelado = true; unsub?.() }
  }, [])

  return fotos.length ? fotos : LOCALES
}
