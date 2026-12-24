import { useEffect, useRef, useState } from 'react'
import { addDoc, collection, serverTimestamp } from 'firebase/firestore'
import { MessagesSquare, Send } from 'lucide-react'
import { db } from '../lib/firebase'
import { NOMBRE_KEY, leerNombre, sonarAviso } from '../lib/chat'
import { escucharBurbujas } from '../lib/burbujas'
import { nombreDe } from '../lib/multi'

const MAX_MENSAJE = 1000
const esCampo = (el) => /^(INPUT|TEXTAREA|SELECT)$/.test(el?.tagName || '') || el?.isContentEditable

// Lo básico del chat, abajo en la pantalla: una barrita para escribir sin dejar de jugar
// (Enter la enfoca y envía). Lo que se dice sale como nube sobre cada personaje (Burbuja).
// Lo demás (historial, fotos, notas de voz, reacciones…) está en la app Chat del celular,
// que se abre con el botón de la izquierda.
export default function BarraChat({ activo, tactil, personaje, onAbrirApp, onFoco, onVolver }) {
  const [texto, setTexto] = useState('')
  const [error, setError] = useState('')
  const [ultimo, setUltimo] = useState(null)
  const campo = useRef()

  // El último mensaje se asoma sobre la barra (por si la otra persona no está a la vista).
  useEffect(() => escucharBurbujas((b) => {
    setUltimo(b)
    if (b.quien === 'otra') sonarAviso()
    setTimeout(() => setUltimo((u) => (u === b ? null : u)), b.hasta - Date.now())
  }), [])

  // Enter, mientras se camina, pasa a escribir.
  useEffect(() => {
    if (!activo) return undefined
    const tecla = (e) => {
      if (e.key !== 'Enter' || e.repeat || esCampo(e.target)) return
      e.preventDefault()
      if (document.pointerLockElement) document.exitPointerLock()
      campo.current?.focus()
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [activo])

  const volver = () => { campo.current?.blur(); onVolver?.() }

  const enviar = async () => {
    const mensaje = texto.trim().slice(0, MAX_MENSAJE)
    if (!mensaje) { volver(); return }
    // el mismo nombre que usa la conversación completa; si aún no hay, el del personaje
    let nombre = leerNombre()
    if (!nombre) {
      nombre = nombreDe(personaje)
      try { localStorage.setItem(NOMBRE_KEY, nombre) } catch { /* sin almacenamiento: se usa igual */ }
    }
    setTexto('')
    setError('')
    volver()
    try {
      await addDoc(collection(db, 'chat_mensajes'), { nombre, texto: mensaje, creado: serverTimestamp() })
    } catch (e) {
      console.error('No se pudo enviar el mensaje:', e)
      setTexto((actual) => actual || mensaje)
      setError('No se pudo enviar. Revisa tu conexión.')
    }
  }

  const teclaCampo = (e) => {
    e.stopPropagation() // que lo escrito no mueva al personaje ni abra nada
    if (e.key === 'Enter') { e.preventDefault(); enviar() }
    else if (e.key === 'Escape') volver()
  }

  return (
    <div className={`pointer-events-none absolute bottom-3 left-1/2 z-30 -translate-x-1/2 ${tactil ? 'w-[min(22rem,46vw)]' : 'w-[min(30rem,calc(100vw-1.5rem))]'}`}>
      {(error || ultimo) && (
        <p className={`mx-auto mb-1.5 w-fit max-w-full truncate rounded-full px-3 py-1 text-xs font-semibold shadow-lg ${error ? 'bg-rosa text-white' : 'bg-noche/80 text-white'}`}>
          {error || <><span className="text-dorado">{ultimo.nombre}:</span> {ultimo.texto}</>}
        </p>
      )}
      <form
        className="pointer-events-auto flex items-center gap-1.5 rounded-full bg-white/90 p-1.5 shadow-xl ring-1 ring-black/10 backdrop-blur"
        onSubmit={(e) => { e.preventDefault(); enviar() }}
      >
        <button type="button" title="Abrir el chat en el celular" aria-label="Abrir el chat en el celular" onClick={onAbrirApp}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-noche/10 text-tinta hover:bg-noche/20"><MessagesSquare size={18} /></button>
        <input
          ref={campo}
          value={texto}
          maxLength={MAX_MENSAJE}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={teclaCampo}
          onFocus={() => onFoco?.(true)}
          onBlur={() => onFoco?.(false)}
          placeholder={tactil ? 'Escribe…' : 'Escribe un mensaje (Enter)'}
          aria-label="Mensaje para el chat"
          autoComplete="off"
          enterKeyHint="send"
          className="min-w-0 flex-1 bg-transparent px-2 text-sm text-tinta outline-none placeholder:text-tinta/45"
        />
        <button type="submit" aria-label="Enviar mensaje" disabled={!texto.trim()}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-rosa text-white transition disabled:opacity-40"><Send size={17} /></button>
      </form>
    </div>
  )
}
