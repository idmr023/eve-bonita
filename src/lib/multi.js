import { useSyncExternalStore } from 'react'
import { getAuth, signInAnonymously } from 'firebase/auth'
import { getDatabase, ref, set, update, onValue, onDisconnect, increment } from 'firebase/database'
import { app } from './firebase'
import { NOMBRES } from '../data/contenido'

// Multijugador del estadio, sobre Firebase Realtime Database.
//   estadio/jugadores/{id}  dónde está cada uno (se borra solo al desconectarse)
//   estadio/pelota          posición y velocidad; la publica quien la pateó último
//   estadio/gol             último gol (para que el otro vea el festejo)
//   estadio/marcador        goles de cada personaje; pl, pc y pi son el partido en curso (lib/partido)
//   estadio/tv              capítulo de la tele de la sala de trofeos
// Sin VITE_FIREBASE_DATABASE_URL (o si Firebase no deja entrar) todo sigue como juego de uno.

const URL = import.meta.env.VITE_FIREBASE_DATABASE_URL
const SOY_KEY = 'eve-soy'

export const PERSONAJES = { cheva: NOMBRES.apodo, ivan: NOMBRES.el }
export const nombreDe = (p) => PERSONAJES[p] || PERSONAJES.cheva
export const enCancha = (lugar) => lugar === 'estadio' || lugar === 'palco'

export function leerPersonaje() {
  try {
    const v = localStorage.getItem(SOY_KEY)
    if (PERSONAJES[v]) return v
    // quien ya eligió ser Iván en el ludo, también lo es aquí
    return localStorage.getItem('eve-ludo-soy') === '1' ? 'ivan' : 'cheva'
  } catch { return 'cheva' }
}
export function guardarPersonaje(p) {
  try { localStorage.setItem(SOY_KEY, p) } catch { /* sin espacio */ }
}

// Dos pestañas del mismo navegador comparten usuario: cada una lleva además su propia marca.
function pestana() {
  try {
    let t = sessionStorage.getItem('eve-pestana')
    if (!t) { t = Math.random().toString(36).slice(2, 7); sessionStorage.setItem('eve-pestana', t) }
    return t
  } catch { return Math.random().toString(36).slice(2, 7) }
}

const red = {
  db: null,
  id: null,
  miRef: null,
  conectado: false,
  listos: false, // ya llegó la primera lista de jugadores
  otros: {}, // id -> lo último que publicó cada uno
  ultimo: '',
  desfase: 0, // diferencia entre el reloj del servidor y el de esta compu
  firma: '',
  vista: { enLinea: false, otros: [] },
  oyentes: new Set(),
}

// La vista (para React) solo cambia cuando alguien entra, sale, cambia de sala o de ropa.
function refrescarVista() {
  const otros = Object.entries(red.otros)
    .filter(([, d]) => d && typeof d === 'object')
    .map(([id, d]) => ({ id, personaje: PERSONAJES[d.p] ? d.p : 'cheva', camiseta: d.c === 'barca' ? 'barca' : 'u', lugar: String(d.l || ''), accesorios: String(d.a || '') }))
    .sort((a, b) => (a.id < b.id ? -1 : 1))
  const enLinea = red.conectado && !!red.id
  const firma = JSON.stringify([enLinea, otros])
  if (firma === red.firma) return
  red.firma = firma
  red.vista = { enLinea, otros }
  red.oyentes.forEach((f) => f())
}

let inicio = null
export function conectar() {
  if (!URL) return Promise.resolve(false)
  if (!inicio) {
    inicio = (async () => {
      try {
        const { user } = await signInAnonymously(getAuth(app))
        red.db = getDatabase(app, URL)
        red.id = `${user.uid}_${pestana()}`
        red.miRef = ref(red.db, `estadio/jugadores/${red.id}`)
        onValue(ref(red.db, '.info/connected'), (s) => {
          red.conectado = s.val() === true
          if (red.conectado) {
            onDisconnect(red.miRef).remove().catch(() => {})
            red.ultimo = '' // al volver la conexión se publica de nuevo dónde estoy
          }
          refrescarVista()
        })
        onValue(ref(red.db, '.info/serverTimeOffset'), (s) => { red.desfase = s.val() || 0 })
        onValue(
          ref(red.db, 'estadio/jugadores'),
          (s) => {
            const todos = s.val() || {}
            delete todos[red.id]
            red.otros = todos
            red.listos = true
            refrescarVista()
          },
          (err) => console.warn('Multijugador [jugadores]:', err.message),
        )
        return true
      } catch (e) {
        console.warn('Multijugador apagado:', e.message)
        return false
      }
    })()
  }
  return inicio
}

export const miId = () => red.id
// La hora del servidor: igual en las dos pantallas (para sincronizar el video).
export const ahoraRed = () => Date.now() + red.desfase
export const enLinea = () => red.conectado && !!red.id && red.listos
export const datosDe = (id) => red.otros[id]
export const idsEnCancha = () => Object.keys(red.otros).filter((id) => enCancha(red.otros[id]?.l))

// Publica dónde estoy (solo si cambió algo desde la última vez).
export function enviarEstado(d) {
  if (!red.conectado || !red.miRef) return
  const texto = JSON.stringify(d)
  if (texto === red.ultimo) return
  red.ultimo = texto
  set(red.miRef, d).catch((e) => console.warn('Multijugador [yo]:', e.message))
}

// Escucha estadio/<ruta>. cb(valor, primera): primera es true en el valor que ya estaba guardado.
export function escucharRed(ruta, cb) {
  let baja = null
  let cancelado = false
  let primera = true
  conectar().then((ok) => {
    if (!ok || cancelado) return
    baja = onValue(
      ref(red.db, `estadio/${ruta}`),
      (s) => { cb(s.val(), primera); primera = false },
      (err) => console.warn(`Multijugador [${ruta}]:`, err.message),
    )
  })
  return () => { cancelado = true; baja?.() }
}

export function escribirRed(ruta, valor) {
  if (!red.conectado || !red.db) return
  set(ref(red.db, `estadio/${ruta}`), valor).catch((e) => console.warn(`Multijugador [${ruta}]:`, e.message))
}

// Cambia solo algunos campos de estadio/<ruta> (los valores pueden ser sumarRed(n)).
export function actualizarRed(ruta, campos) {
  if (!red.conectado || !red.db) return
  update(ref(red.db, `estadio/${ruta}`), campos).catch((e) => console.warn(`Multijugador [${ruta}]:`, e.message))
}
export const sumarRed = (n) => increment(n)

// Los demás jugadores que están en el campo (no en el palco), con su posición.
export function jugadoresEnCampo() {
  const lista = []
  for (const id in red.otros) {
    const d = red.otros[id]
    if (d && d.l === 'estadio' && Number.isFinite(d.x) && Number.isFinite(d.z)) lista.push({ id, p: PERSONAJES[d.p] ? d.p : 'cheva', x: d.x, y: Number.isFinite(d.y) ? d.y : 0, z: d.z })
  }
  return lista
}

export function anunciarGol(lado, quien) {
  if (!red.conectado || !red.db) return
  escribirRed('gol', { lado, quien, de: red.id, k: Date.now() })
  update(ref(red.db, 'estadio/marcador'), { [quien]: increment(1) }).catch(() => {})
}

const suscribir = (f) => { red.oyentes.add(f); return () => red.oyentes.delete(f) }
const leerVista = () => red.vista

// Quiénes más están conectados: { enLinea, otros: [{ id, personaje, camiseta, lugar, accesorios }] }
export function useRed() {
  return useSyncExternalStore(suscribir, leerVista)
}
