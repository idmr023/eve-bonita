import { useEffect, useState } from 'react'
import { doc, increment, setDoc } from 'firebase/firestore'
import { db } from './firebase'
import { escucharDoc, guardarDoc } from './db'

// Datos compartidos de los minijuegos: un documento por juego en Firestore, "juegos/<id>"
// (igual que el ludo). Todo se guarda mezclando, así dos pantallas no se pisan.
//   billetera  monedas de cada uno        logros   contadores para los trofeos
//   penales    la tanda en curso          tesoro   el regalo escondido
//   album      figuritas y sobres         trivia   preguntas y respuestas
//   tienda     lo comprado y lo puesto    cine     el video del videomarcador
//   ritmo      mejores puntajes de la barra

export const otroDe = (p) => (p === 'cheva' ? 'ivan' : 'cheva')
export const sumar = (n) => increment(n)
export const MONEDAS_INICIALES = 50

// Lo último que se sabe de cada documento, para leerlo también fuera de React.
const cache = {}

export function useJuego(id) {
  const [datos, setDatos] = useState(() => cache[id] || null)
  useEffect(() => escucharDoc('juegos', id, (d) => {
    cache[id] = d || {}
    setDatos(cache[id])
  }), [id])
  return datos
}

export const guardarJuego = (id, datos) => guardarDoc('juegos', id, datos).catch((e) => console.warn(`Juego [${id}]:`, e.message))

// Guarda el documento entero (para empezar de cero: al mezclar, los mapas viejos no se borran).
export const reemplazarJuego = (id, datos) => setDoc(doc(db, 'juegos', id), datos).catch((e) => console.warn(`Juego [${id}]:`, e.message))

export const saldoDe = (billetera, p) => MONEDAS_INICIALES + (billetera?.[p] || 0)
export function darMonedas(p, n, motivo) {
  if (!n) return
  guardarJuego('billetera', { [p]: increment(n) })
  if (motivo) avisar(`${n > 0 ? '+' : ''}${n} 🪙 ${motivo}`)
}
// Suma a un contador de logros (o guarda el máximo, para los puntajes).
export const contar = (clave, n = 1) => guardarJuego('logros', { [clave]: increment(n) })
export function marcarMejor(clave, valor) {
  if ((cache.logros?.[clave] || 0) < valor) guardarJuego('logros', { [clave]: valor })
}

// Avisos cortos en pantalla (los muestra App).
export const EVENTO_AVISO = 'eve-aviso'
export const avisar = (texto) => window.dispatchEvent(new CustomEvent(EVENTO_AVISO, { detail: texto }))

export const hoy = () => new Date().toLocaleDateString('sv')
