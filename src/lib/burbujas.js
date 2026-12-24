import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore'
import { db } from './firebase'
import { esFuturo, leerNombre, msEfectivo, resumen } from './chat'

// Lo último que dijo cada quien en el chat, para mostrarlo como nube sobre su personaje
// y como aviso sobre la barra del chat. 'mia': quien juega aquí; 'otra': la otra persona.
const actual = { mia: null, otra: null }
const oyentes = new Set()
let cuenta = 0
let soltar = null

// Cuánto dura una nube: más si el mensaje es largo.
const duracion = (texto) => Math.min(11000, 4000 + texto.length * 70)

export function burbujaDe(quien) {
  const b = actual[quien]
  return b && b.hasta > Date.now() ? b : null
}

// cb({ quien, nombre, texto, hasta, n }) con cada mensaje nuevo. Devuelve cómo dejar de escuchar.
export function escucharBurbujas(cb) {
  if (cb) oyentes.add(cb)
  if (!soltar && db) {
    let primera = true
    soltar = onSnapshot(
      query(collection(db, 'chat_mensajes'), orderBy('creado', 'desc'), limit(4)),
      (foto) => {
        // lo que ya estaba escrito al entrar no se vuelve a decir
        if (primera) { primera = false; return }
        foto.docChanges().forEach((c) => {
          if (c.type !== 'added') return
          const m = c.doc.data()
          const texto = resumen(m)
          if (!texto || esFuturo(m) || msEfectivo(m) < Date.now() - 20000) return
          const quien = m.nombre === leerNombre() ? 'mia' : 'otra'
          const b = { quien, nombre: m.nombre || '', texto, hasta: Date.now() + duracion(texto), n: ++cuenta }
          actual[quien] = b
          oyentes.forEach((f) => f(b))
        })
      },
      (error) => console.warn('No se pudieron leer los mensajes para las nubes:', error.message),
    )
  }
  return () => {
    if (cb) oyentes.delete(cb)
    if (!oyentes.size && soltar) { soltar(); soltar = null }
  }
}
