import { getDatabase, onDisconnect, onValue, ref, remove, serverTimestamp, set, update } from 'firebase/database'
import { app } from './firebase'

// Los dos en el estadio a la vez. Cada pantalla publica dónde está su personaje en
// Realtime Database: estadio/jugadores/<personaje>/<sesion>
//   { desde, l: lugar, x, y, z, r: rumbo, v: velocidad, s: sentado, c: camiseta }
// Al cerrar la página (o perder la conexión) Firebase borra esa sesión sola.
// Si falta VITE_FIREBASE_DATABASE_URL se juega como siempre, sin ver a la otra persona.

export const PERSONAJE_KEY = 'eve-bonita-personaje'
export const PERSONAJES = ['cheva', 'ivan']
export const otroPersonaje = (p) => (p === 'cheva' ? 'ivan' : 'cheva')

const CADA = 125 // ms entre envíos: unas 8 veces por segundo
const RUTA = 'estadio/jugadores'

const url = import.meta.env.VITE_FIREBASE_DATABASE_URL
let base = null
if (url) {
  try { base = getDatabase(app, url) } catch (error) { console.warn('No se pudo abrir Realtime Database:', error.message) }
}
export const hayPareja = !!base

export function leerPersonaje() {
  try {
    const p = localStorage.getItem(PERSONAJE_KEY)
    return PERSONAJES.includes(p) ? p : null
  } catch { return null }
}
export function guardarPersonaje(p) {
  try { localStorage.setItem(PERSONAJE_KEY, p) } catch { /* sin espacio */ }
}

// Avisa con { id, ...datos } de la sesión más nueva de ese personaje, o null si no está.
export function escucharPersonaje(personaje, cb) {
  if (!base) return () => {}
  return onValue(
    ref(base, `${RUTA}/${personaje}`),
    (snap) => {
      const sesiones = Object.entries(snap.val() || {}).map(([id, d]) => ({ id, ...d })).filter((d) => d.desde && d.l)
      cb(sesiones.reduce((a, b) => (a && a.desde >= b.desde ? a : b), null))
    },
    (error) => { console.warn('No se pudo ver a la otra persona:', error.message); cb(null) },
  )
}

// Publica lo que devuelva leer() mientras cambie. Devuelve la función para salir del estadio.
export function publicar(personaje, sesion, leer) {
  if (!base) return () => {}
  const mio = ref(base, `${RUTA}/${personaje}/${sesion}`)
  let conectado = false
  let ultimo = ''
  let avisado = false
  const fallo = (error) => {
    if (!avisado) console.warn('No se pudo compartir la posición:', error.message)
    avisado = true
  }
  // Cada vez que vuelve la conexión hay que registrarse otra vez.
  const cancelar = onValue(ref(base, '.info/connected'), (snap) => {
    conectado = snap.val() === true
    if (!conectado) return
    const datos = leer()
    ultimo = JSON.stringify(datos)
    onDisconnect(mio).remove().catch(fallo)
    set(mio, { ...datos, desde: serverTimestamp() }).catch(fallo)
  })
  const reloj = setInterval(() => {
    if (!conectado) return
    const datos = leer()
    const texto = JSON.stringify(datos)
    if (texto === ultimo) return
    ultimo = texto
    update(mio, datos).catch(fallo)
  }, CADA)
  return () => {
    clearInterval(reloj)
    cancelar()
    onDisconnect(mio).cancel().catch(() => {})
    remove(mio).catch(() => {})
  }
}
