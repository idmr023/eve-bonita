import { useEffect, useRef, useState } from 'react'
import { Timestamp, collection, getDocs, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore'
import { CalendarDays, Download, Pencil, Search, Star, X } from 'lucide-react'
import { db } from '../lib/firebase'
import { actualizar, guardarDoc } from '../lib/db'
import { claveDia, esFuturo, msEfectivo, preguntaDe, resumen, sinAcentos } from '../lib/chat'

const MAX_RESPUESTA = 500
const RECUERDO_KEY = 'eve-bonita-chat-recuerdo-cerrado'
const EXTENSIONES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/webp': 'webp', 'image/heic': 'heic' }

export const ESTILOS_CHAT = `
@keyframes eb-caer { from { transform: translateY(-12vh) rotate(0deg) } to { transform: translateY(112vh) rotate(320deg) } }
@keyframes eb-latido { 0% { transform: scale(0); opacity: 0 } 25% { transform: scale(1.25); opacity: 1 } 60% { transform: scale(.95); opacity: 1 } 100% { transform: scale(1.1); opacity: 0 } }
@keyframes eb-velo { 0% { opacity: 0 } 8% { opacity: 1 } 80% { opacity: 1 } 100% { opacity: 0 } }
`

export function fechaLarga(mensaje) {
  return new Intl.DateTimeFormat('es', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  }).format(new Date(msEfectivo(mensaje)))
}

// Visor a pantalla completa con opción de descargar la foto.
export function Lightbox({ foto, onCerrar }) {
  const cerrarRef = useRef(null)
  const onCerrarRef = useRef(onCerrar)
  onCerrarRef.current = onCerrar
  const [descargando, setDescargando] = useState(false)

  useEffect(() => {
    cerrarRef.current?.focus()
    const tecla = (evento) => { if (evento.key === 'Escape') onCerrarRef.current() }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [])

  async function descargar() {
    setDescargando(true)
    try {
      const respuesta = await fetch(foto.imagen)
      if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`)
      const blob = await respuesta.blob()
      const url = URL.createObjectURL(blob)
      const enlace = document.createElement('a')
      enlace.href = url
      enlace.download = `foto-${claveDia(new Date(msEfectivo(foto)))}.${EXTENSIONES[blob.type] || 'jpg'}`
      document.body.appendChild(enlace)
      enlace.click()
      enlace.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (error) {
      // Si Storage no permite leer la foto desde el navegador, se abre para guardarla a mano.
      console.warn('No se pudo descargar la foto directamente:', error)
      window.open(foto.imagen, '_blank', 'noopener')
    } finally {
      setDescargando(false)
    }
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Foto ampliada" onClick={onCerrar} className="fixed inset-0 z-[200] flex flex-col bg-black/90">
      <div onClick={(e) => e.stopPropagation()} className="flex items-center justify-between gap-3 px-4 py-3 text-white">
        <p className="min-w-0 truncate text-sm"><span className="font-semibold">{foto.nombre}</span> · {fechaLarga(foto)}</p>
        <div className="flex shrink-0 gap-2">
          <button type="button" onClick={descargar} disabled={descargando} className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold hover:bg-white/25 disabled:opacity-60">
            <Download size={15} aria-hidden="true" /> {descargando ? 'Descargando…' : 'Descargar'}
          </button>
          <button ref={cerrarRef} type="button" onClick={onCerrar} aria-label="Cerrar foto" className="rounded-full bg-white/15 p-1.5 hover:bg-white/25">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center p-3">
        <img src={foto.imagen} alt={`Foto enviada por ${foto.nombre}`} onClick={(e) => e.stopPropagation()} className="max-h-full max-w-full rounded-lg object-contain" />
      </div>
      {foto.texto && <p onClick={(e) => e.stopPropagation()} className="mx-auto max-w-2xl px-4 pb-5 text-center text-sm text-white/85">{foto.texto}</p>}
    </div>
  )
}

// Emojis que caen por toda la pantalla durante unos segundos.
export function Lluvia({ emojis, onFin }) {
  const onFinRef = useRef(onFin)
  onFinRef.current = onFin
  const [gotas] = useState(() => Array.from({ length: 36 }, (_, i) => ({
    id: i,
    emoji: emojis[i % emojis.length],
    izquierda: Math.random() * 96,
    retraso: Math.random() * 1.6,
    duracion: 2.6 + Math.random() * 1.8,
    tamano: 18 + Math.random() * 22,
  })))

  useEffect(() => {
    const temporizador = window.setTimeout(() => onFinRef.current(), 5000)
    return () => window.clearTimeout(temporizador)
  }, [])

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[150] overflow-hidden">
      {gotas.map((gota) => (
        <span
          key={gota.id}
          style={{
            position: 'absolute', top: 0, left: `${gota.izquierda}%`, fontSize: gota.tamano,
            animation: `eb-caer ${gota.duracion}s linear ${gota.retraso}s both`,
          }}
        >
          {gota.emoji}
        </span>
      ))}
    </div>
  )
}

const DURACION_FUEGOS = 6.4
const FIN_TEXTO = 4.8
const COLORES_FUEGOS = ['#ff5fa2', '#ffd166', '#ffffff', '#7ee8fa', '#c77dff']
const frenado = (u) => (1 - Math.exp(-5 * u)) / 5
const suave = (k) => 1 - (1 - k) ** 3

// Puntos que dibujan el texto, centrado en la parte alta de la pantalla.
function puntosDeTexto(texto, ancho, alto, maximo) {
  const lineas = ancho < 640 ? texto.split(' ') : [texto]
  const masLarga = Math.max(...lineas.map((linea) => linea.length))
  const tamano = Math.min((ancho * 0.9) / (masLarga * 0.68), alto * 0.16, 150)
  const altoBanda = Math.ceil(lineas.length * tamano * 1.1 + tamano * 0.4)
  const arriba = Math.max(0, Math.round(alto * 0.38 - altoBanda / 2))
  const lienzo = document.createElement('canvas')
  lienzo.width = ancho
  lienzo.height = altoBanda
  const ctx = lienzo.getContext('2d', { willReadFrequently: true })
  ctx.font = `900 ${tamano}px system-ui, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  lineas.forEach((linea, i) => ctx.fillText(linea, ancho / 2, altoBanda / 2 + (i - (lineas.length - 1) / 2) * tamano * 1.1))
  const datos = ctx.getImageData(0, 0, ancho, altoBanda).data
  let paso = Math.max(3, Math.round(tamano / 24))
  for (;;) {
    const puntos = []
    for (let y = 0; y < altoBanda; y += paso) {
      for (let x = 0; x < ancho; x += paso) {
        if (datos[(y * ancho + x) * 4 + 3] > 128) puntos.push({ x, y: y + arriba })
      }
    }
    if (puntos.length <= maximo) return puntos
    paso += 1
  }
}

// Fuegos artificiales cuyas chispas terminan escribiendo un texto.
export function Fuegos({ texto, onFin }) {
  const lienzoRef = useRef(null)
  const onFinRef = useRef(onFin)
  onFinRef.current = onFin

  useEffect(() => {
    const lienzo = lienzoRef.current
    const ctx = lienzo.getContext('2d')
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const ancho = window.innerWidth
    const alto = window.innerHeight
    const movil = ancho < 640
    lienzo.width = ancho * dpr
    lienzo.height = alto * dpr
    ctx.scale(dpr, dpr)

    const cohetes = [0.25, 0.5, 0.75].map((x, i) => ({ x: ancho * x, y: alto * (i === 1 ? 0.3 : 0.38), t: 0.6 + i * 0.25 }))
    const chispas = puntosDeTexto(texto, ancho, alto, movil ? 500 : 900).map((punto) => {
      const angulo = Math.random() * Math.PI * 2
      const fuerza = 200 + Math.random() * 700
      return {
        ...punto,
        cohete: cohetes[Math.min(2, Math.floor((punto.x / ancho) * 3))],
        vx: Math.cos(angulo) * fuerza,
        vy: Math.sin(angulo) * fuerza,
        color: Math.random() < 0.2 ? '#ffffff' : Math.random() < 0.5 ? '#ff7ab8' : '#ffd166',
        fase: Math.random() * 6.28,
        caida: 60 + Math.random() * 160,
        deriva: (Math.random() - 0.5) * 70,
      }
    })
    const estallidos = Array.from({ length: movil ? 3 : 6 }, (_, i) => ({
      x: ancho * (0.1 + Math.random() * 0.8),
      y: alto * (0.12 + Math.random() * 0.5),
      t: 0.3 + i * 0.7 + Math.random() * 0.3,
      color: COLORES_FUEGOS[i % COLORES_FUEGOS.length],
      trozos: Array.from({ length: 48 }, () => {
        const angulo = Math.random() * Math.PI * 2
        const fuerza = 250 + Math.random() * 650
        return { vx: Math.cos(angulo) * fuerza, vy: Math.sin(angulo) * fuerza }
      }),
    }))

    let cuadro = 0
    let inicio = 0
    function pintar(ahora) {
      if (!inicio) inicio = ahora
      const t = (ahora - inicio) / 1000
      if (t > DURACION_FUEGOS) { onFinRef.current(); return }
      cuadro = requestAnimationFrame(pintar)

      // Borrado parcial: deja estela detrás de cada chispa.
      ctx.globalCompositeOperation = 'destination-out'
      ctx.globalAlpha = 1
      ctx.fillStyle = 'rgba(0,0,0,0.3)'
      ctx.fillRect(0, 0, ancho, alto)
      ctx.globalCompositeOperation = 'lighter'

      for (const cohete of cohetes) {
        const u = t - cohete.t
        if (u < -0.5 || u >= 0) continue
        ctx.globalAlpha = 1
        ctx.fillStyle = '#fff3d6'
        ctx.fillRect(cohete.x - 1.5, alto + (cohete.y - alto) * suave((u + 0.5) / 0.5), 3, 7)
      }

      for (const estallido of estallidos) {
        const u = t - estallido.t
        if (u < 0 || u > 1.3) continue
        ctx.globalAlpha = 1 - u / 1.3
        ctx.fillStyle = estallido.color
        const f = frenado(u)
        for (const trozo of estallido.trozos) {
          ctx.fillRect(estallido.x + trozo.vx * f, estallido.y + trozo.vy * f + 120 * u * u, 2.5, 2.5)
        }
      }

      for (const chispa of chispas) {
        const u = t - chispa.cohete.t
        if (u < 0) continue
        let x = chispa.x
        let y = chispa.y
        let alfa = 0.75 + 0.25 * Math.sin(t * 8 + chispa.fase)
        if (u < 1.5) {
          const f = frenado(Math.min(u, 0.55))
          const k = u < 0.55 ? 0 : suave((u - 0.55) / 0.95)
          x = chispa.cohete.x + chispa.vx * f + (chispa.x - chispa.cohete.x - chispa.vx * f) * k
          y = chispa.cohete.y + chispa.vy * f + (chispa.y - chispa.cohete.y - chispa.vy * f) * k
        } else if (t > FIN_TEXTO) {
          const d = t - FIN_TEXTO
          x += chispa.deriva * d
          y += chispa.caida * d * d
          alfa *= Math.max(0, 1 - d / 1.4)
        }
        ctx.fillStyle = chispa.color
        ctx.globalAlpha = alfa * 0.18
        ctx.fillRect(x - 3, y - 3, 6, 6)
        ctx.globalAlpha = alfa
        ctx.fillRect(x - 1.2, y - 1.2, 2.4, 2.4)
      }
    }
    cuadro = requestAnimationFrame(pintar)
    return () => cancelAnimationFrame(cuadro)
  }, [texto])

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[150]" style={{ background: 'rgba(12,6,28,.82)', animation: `eb-velo ${DURACION_FUEGOS}s ease both` }}>
      <canvas ref={lienzoRef} className="h-full w-full" />
    </div>
  )
}

function Fila({ mensaje, onClick, extra }) {
  return (
    <li className="flex items-start gap-2 rounded-2xl border border-rosa-claro bg-white px-3 py-2">
      <button type="button" onClick={onClick} className="min-w-0 flex-1 text-left">
        <span className="flex items-baseline justify-between gap-2">
          <span className="truncate text-xs font-bold text-rosa">{mensaje.nombre}</span>
          <span className="shrink-0 text-[11px] text-tinta/50">{fechaLarga(mensaje)}</span>
        </span>
        <span className="mt-0.5 block text-sm leading-snug text-tinta/80 line-clamp-2">{resumen(mensaje)}</span>
      </button>
      {extra}
    </li>
  )
}

function Estado({ historial, error }) {
  if (error) return <p role="alert" className="text-sm text-barca1">{error}</p>
  if (!historial) return <p className="text-sm text-tinta/60">Cargando mensajes…</p>
  return null
}

export function PanelBuscar({ historial, error, onIr }) {
  const [busqueda, setBusqueda] = useState('')
  const [dia, setDia] = useState('')
  const [aviso, setAviso] = useState('')
  const termino = sinAcentos(busqueda.trim())
  const resultados = historial && termino.length >= 2
    ? historial.filter((m) => sinAcentos(m.texto).includes(termino)).slice(0, 60)
    : []

  function irADia(evento) {
    evento.preventDefault()
    if (!dia || !historial) return
    // El historial va del más nuevo al más antiguo: el último del día es el primero que se escribió.
    const delDia = historial.filter((m) => claveDia(new Date(msEfectivo(m))) === dia)
    if (!delDia.length) {
      setAviso('No hay mensajes ese día.')
      return
    }
    setAviso('')
    onIr(delDia[delDia.length - 1])
  }

  return (
    <div className="space-y-3">
      <label htmlFor="chat-buscar" className="sr-only">Buscar en el chat</label>
      <div className="flex items-center gap-2 rounded-2xl border border-rosa-claro bg-white px-3 focus-within:ring-2 focus-within:ring-rosa">
        <Search size={16} className="shrink-0 text-tinta/50" aria-hidden="true" />
        <input id="chat-buscar" autoFocus type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar palabras…" className="min-w-0 flex-1 bg-transparent py-2.5 text-sm outline-none" />
      </div>
      <form onSubmit={irADia} className="flex flex-wrap items-center gap-2">
        <label htmlFor="chat-dia" className="inline-flex items-center gap-1 text-xs font-semibold text-tinta/70"><CalendarDays size={14} aria-hidden="true" /> Ir al día</label>
        <input id="chat-dia" type="date" value={dia} max={claveDia()} onChange={(e) => { setDia(e.target.value); setAviso('') }} className="rounded-xl border border-rosa-claro bg-white px-2 py-1 text-sm" />
        <button type="submit" disabled={!dia || !historial} className="rounded-full bg-rosa px-3 py-1 text-xs font-semibold text-white hover:bg-barca1 disabled:opacity-50">Ir</button>
        {aviso && <span role="status" className="text-xs text-tinta/60">{aviso}</span>}
      </form>
      <Estado historial={historial} error={error} />
      {historial && termino.length >= 2 && (
        <>
          <p role="status" className="text-xs text-tinta/60">
            {resultados.length ? `${resultados.length}${resultados.length === 60 ? '+' : ''} resultados` : 'Sin resultados.'}
          </p>
          <ul className="space-y-2">
            {resultados.map((m) => <Fila key={m.id} mensaje={m} onClick={() => onIr(m)} />)}
          </ul>
        </>
      )}
    </div>
  )
}

export function PanelGaleria({ historial, error, onFoto }) {
  const fotos = historial ? historial.filter((m) => m.imagen) : []
  return (
    <div>
      <Estado historial={historial} error={error} />
      {historial && (
        fotos.length ? (
          <>
            <p className="mb-2 text-xs text-tinta/60">{fotos.length} {fotos.length === 1 ? 'foto' : 'fotos'}</p>
            <ul className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
              {fotos.map((m) => (
                <li key={m.id}>
                  <button type="button" onClick={() => onFoto(m)} aria-label={`Ver foto de ${m.nombre}, ${fechaLarga(m)}`} className="block aspect-square w-full overflow-hidden rounded-xl bg-rosa-claro/40">
                    <img src={m.imagen} alt="" loading="lazy" className="h-full w-full object-cover transition hover:scale-105" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : <p className="text-sm text-tinta/60">Todavía no se han enviado fotos.</p>
      )}
    </div>
  )
}

export function PanelFavoritos({ nombre, onIr }) {
  const [favoritos, setFavoritos] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => onSnapshot(
    query(collection(db, 'chat_mensajes'), where('favorito', '==', true)),
    (snapshot) => {
      const ahora = Date.now()
      setFavoritos(snapshot.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter((m) => !esFuturo(m, ahora) || m.nombre === nombre)
        .sort((a, b) => msEfectivo(b) - msEfectivo(a)))
      setError('')
    },
    (err) => {
      console.error('No se pudieron cargar los favoritos:', err)
      setError('No se pudieron cargar los favoritos. Revisa tu conexión y los permisos de Firebase.')
    },
  ), [nombre])

  function quitar(mensaje) {
    actualizar('chat_mensajes', mensaje.id, { favorito: false }).catch((err) => {
      console.error('No se pudo quitar de favoritos:', err)
      setError('No se pudo quitar de favoritos. Inténtalo otra vez.')
    })
  }

  return (
    <div>
      {error && <p role="alert" className="mb-2 text-sm text-barca1">{error}</p>}
      {!favoritos && !error && <p className="text-sm text-tinta/60">Cargando favoritos…</p>}
      {favoritos && !favoritos.length && (
        <p className="text-sm text-tinta/60">Aún no hay mensajes guardados. Toca ☆ guardar debajo de un mensaje bonito.</p>
      )}
      {favoritos && favoritos.length > 0 && (
        <ul className="space-y-2">
          {favoritos.map((m) => (
            <Fila
              key={m.id}
              mensaje={m}
              onClick={() => onIr(m)}
              extra={(
                <button type="button" onClick={() => quitar(m)} aria-label="Quitar de favoritos" className="shrink-0 p-1 text-dorado hover:text-tinta/50">
                  <Star size={16} fill="currentColor" aria-hidden="true" />
                </button>
              )}
            />
          ))}
        </ul>
      )}
    </div>
  )
}

// Las respuestas de los demás se ocultan hasta que tú respondes.
export function PanelPregunta({ nombre, estado }) {
  const hoy = claveDia()
  const pregunta = estado?.pregunta || preguntaDe()
  const respuestas = estado?.respuestas || {}
  const mia = respuestas[nombre]
  const otras = Object.entries(respuestas).filter(([quien, texto]) => quien !== nombre && texto)
  const [editando, setEditando] = useState(!mia)
  const [texto, setTexto] = useState(mia || '')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (mia && !guardando) setEditando(false)
  }, [mia, guardando])

  async function responder(evento) {
    evento.preventDefault()
    const respuesta = texto.trim()
    if (!respuesta || guardando) return
    setGuardando(true)
    setError('')
    try {
      await guardarDoc('chat_estado', `pregunta_${hoy}`, { pregunta, fecha: hoy, respuestas: { [nombre]: respuesta } })
      setEditando(false)
    } catch (err) {
      console.error('No se pudo guardar la respuesta:', err)
      setError('No se pudo guardar tu respuesta. Revisa tu conexión y los permisos de Firebase.')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-rosa-claro/40 px-4 py-4 text-center">
        <p className="font-hand text-2xl text-rosa">pregunta del día</p>
        <p className="mt-1 font-display text-lg font-bold text-tinta">{pregunta}</p>
      </div>
      {editando ? (
        <form onSubmit={responder}>
          <label htmlFor="chat-respuesta" className="text-sm font-semibold">Tu respuesta</label>
          <textarea id="chat-respuesta" rows={3} maxLength={MAX_RESPUESTA} value={texto} onChange={(e) => setTexto(e.target.value)} className="mt-1 w-full resize-none rounded-2xl border border-rosa-claro px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-rosa" />
          <div className="mt-2 flex justify-end gap-2">
            {mia && <button type="button" onClick={() => { setTexto(mia); setEditando(false) }} className="rounded-full border border-rosa-claro px-3 py-1.5 text-xs font-semibold text-tinta/70">Cancelar</button>}
            <button type="submit" disabled={!texto.trim() || guardando} className="rounded-full bg-rosa px-4 py-1.5 text-xs font-semibold text-white hover:bg-barca1 disabled:opacity-50">{guardando ? 'Guardando…' : 'Responder'}</button>
          </div>
        </form>
      ) : (
        <div className="rounded-2xl border border-rosa-claro bg-white px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold text-rosa">Tú</p>
            <button type="button" onClick={() => { setTexto(mia); setEditando(true) }} className="inline-flex items-center gap-1 text-[11px] font-semibold text-tinta/50 hover:text-rosa"><Pencil size={12} aria-hidden="true" /> cambiar</button>
          </div>
          <p className="mt-1 whitespace-pre-wrap break-words text-sm">{mia}</p>
        </div>
      )}
      {error && <p role="alert" className="text-sm text-barca1">{error}</p>}
      {otras.length === 0 ? (
        <p className="text-center text-sm text-tinta/60">{mia ? 'Aún nadie más ha respondido. 💌' : 'Responde y verás la respuesta del otro cuando también conteste.'}</p>
      ) : otras.map(([quien, respuesta]) => (
        <div key={quien} className="rounded-2xl border border-rosa-claro bg-white px-4 py-3">
          <p className="text-xs font-bold text-rosa">{quien}</p>
          {mia
            ? <p className="mt-1 whitespace-pre-wrap break-words text-sm">{respuesta}</p>
            : <p className="mt-1 select-none text-sm text-tinta/50 blur-[5px]" aria-label="Respuesta oculta hasta que respondas">{respuesta}</p>}
          {!mia && <p className="mt-1 text-xs text-tinta/60">{quien} ya respondió 🤫 Responde para verlo.</p>}
        </div>
      ))}
    </div>
  )
}

// "Hace un año hoy…": un mensaje de esta misma fecha en años anteriores.
export function Recuerdo({ onIr, onFoto }) {
  const [recuerdo, setRecuerdo] = useState(null)
  const [cerrado, setCerrado] = useState(() => {
    try {
      return localStorage.getItem(RECUERDO_KEY) === claveDia()
    } catch {
      return false
    }
  })

  useEffect(() => {
    if (cerrado) return
    let vivo = true
    const ahora = new Date()
    Promise.all([1, 2, 3, 4, 5].map(async (anos) => {
      const inicio = new Date(ahora.getFullYear() - anos, ahora.getMonth(), ahora.getDate())
      const fin = new Date(ahora.getFullYear() - anos, ahora.getMonth(), ahora.getDate() + 1)
      const snapshot = await getDocs(query(
        collection(db, 'chat_mensajes'),
        where('creado', '>=', Timestamp.fromDate(inicio)),
        where('creado', '<', Timestamp.fromDate(fin)),
        orderBy('creado'),
        limit(30),
      ))
      return snapshot.docs.map((d) => ({ id: d.id, ...d.data(), anos })).filter((m) => !m.programado && (m.texto || m.imagen))
    })).then((grupos) => {
      const todos = grupos.flat()
      if (!vivo || !todos.length) return
      const fotos = todos.filter((m) => m.imagen)
      const opciones = fotos.length ? fotos : todos
      setRecuerdo(opciones[Math.floor(Math.random() * opciones.length)])
    }).catch((error) => console.warn('No se pudieron buscar recuerdos de este día:', error))
    return () => { vivo = false }
  }, [cerrado])

  if (cerrado || !recuerdo) return null

  function cerrar() {
    setCerrado(true)
    try {
      localStorage.setItem(RECUERDO_KEY, claveDia())
    } catch (error) {
      console.warn('No se pudo recordar que cerraste el recuerdo:', error)
    }
  }

  return (
    <div className="flex items-center gap-3 border-b border-rosa-claro bg-dorado/25 px-4 py-2 sm:px-6">
      <button type="button" onClick={() => (recuerdo.imagen ? onFoto(recuerdo) : onIr(recuerdo))} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        {recuerdo.imagen && <img src={recuerdo.imagen} alt="" className="h-10 w-10 shrink-0 rounded-lg object-cover" />}
        <span className="min-w-0">
          <span className="block text-xs font-bold text-tinta">📅 Hace {recuerdo.anos} {recuerdo.anos === 1 ? 'año' : 'años'} hoy…</span>
          <span className="block truncate text-xs text-tinta/70">{recuerdo.nombre}: {resumen(recuerdo)}</span>
        </span>
      </button>
      <button type="button" onClick={cerrar} aria-label="Cerrar recuerdo" className="shrink-0 text-tinta/50 hover:text-tinta"><X size={16} aria-hidden="true" /></button>
    </div>
  )
}

function diaUTC(clave) {
  const [ano, mes, dia] = clave.split('-').map(Number)
  return Date.UTC(ano, mes - 1, dia)
}

// Días juntos desde la fecha guardada en chat_estado/config.
export function Contador({ config }) {
  const inicio = config?.inicio
  const [editando, setEditando] = useState(false)
  const [valor, setValor] = useState(inicio || '')
  const [error, setError] = useState('')
  const hoy = claveDia()

  async function guardar(evento) {
    evento.preventDefault()
    if (!valor) return
    setError('')
    try {
      await guardarDoc('chat_estado', 'config', { inicio: valor })
      setEditando(false)
    } catch (err) {
      console.error('No se pudo guardar la fecha:', err)
      setError('No se pudo guardar.')
    }
  }

  if (editando) {
    return (
      <form onSubmit={guardar} className="mt-1 flex flex-wrap items-center gap-1.5">
        <label htmlFor="chat-inicio" className="text-xs text-tinta/70">Juntos desde</label>
        <input id="chat-inicio" type="date" max={hoy} value={valor} onChange={(e) => setValor(e.target.value)} className="rounded-lg border border-rosa-claro bg-white px-1.5 py-0.5 text-xs" />
        <button type="submit" disabled={!valor} className="rounded-full bg-rosa px-2.5 py-0.5 text-xs font-semibold text-white disabled:opacity-50">Guardar</button>
        <button type="button" onClick={() => { setEditando(false); setValor(inicio || '') }} className="text-xs text-tinta/60 underline">Cancelar</button>
        {error && <span role="alert" className="text-xs text-barca1">{error}</span>}
      </form>
    )
  }

  if (!inicio) {
    return (
      <button type="button" onClick={() => setEditando(true)} className="mt-0.5 text-xs font-semibold text-rosa underline">
        💛 ¿Desde cuándo estamos juntos?
      </button>
    )
  }

  const dias = Math.round((diaUTC(hoy) - diaUTC(inicio)) / 86400000)
  const [anoInicio, mesInicio, diaInicio] = inicio.split('-').map(Number)
  const [anoHoy, mesHoy, diaHoy] = hoy.split('-').map(Number)
  const meses = (anoHoy - anoInicio) * 12 + (mesHoy - mesInicio)
  let fiesta = ''
  if (dias > 0 && diaHoy === diaInicio && meses > 0) {
    fiesta = meses % 12 === 0
      ? ` · ¡Hoy cumplimos ${meses / 12} ${meses === 12 ? 'año' : 'años'}! 🎉`
      : ` · ¡Hoy cumplimos ${meses} ${meses === 1 ? 'mes' : 'meses'}! 🎉`
  }

  return (
    <p className="flex items-center gap-1 text-xs font-semibold text-rosa">
      <span className="truncate">💛 {dias === 1 ? '1 día juntos' : `${dias.toLocaleString('es')} días juntos`}{fiesta}</span>
      <button type="button" onClick={() => { setValor(inicio); setEditando(true) }} aria-label="Cambiar fecha de inicio" className="shrink-0 text-tinta/40 hover:text-rosa"><Pencil size={11} aria-hidden="true" /></button>
    </p>
  )
}
