import { useCallback, useEffect, useRef, useState } from 'react'
import { escuchar, porOrden, urlDe } from '../lib/db'

// Música de la Trinchera Norte: cada golpe al bombo pasa a la siguiente canción
// de la colección "canciones" (las mismas de la sección de música).
export default function useBarra() {
  const [canciones, setCanciones] = useState([])
  const [actual, setActual] = useState(null)
  const [aviso, setAviso] = useState('')
  const audio = useRef(null)
  const indice = useRef(-1)
  if (!audio.current && typeof Audio !== 'undefined') {
    audio.current = new Audio()
    audio.current.volume = 0
  }

  useEffect(() => {
    const unsub = escuchar('canciones', (d) => { if (d) setCanciones([...d].sort(porOrden).filter((c) => c.url)) })
    const a = audio.current
    const alTerminar = () => setActual(null)
    a?.addEventListener('ended', alTerminar)
    return () => { unsub?.(); a?.removeEventListener('ended', alTerminar); a?.pause() }
  }, [])

  const avisar = (texto) => { setAviso(texto); setTimeout(() => setAviso(''), 3500) }

  const siguiente = useCallback(async () => {
    const a = audio.current
    if (!a) return
    if (!canciones.length) { avisar('Aún no hay canciones subidas (se suben desde #/admin)'); return }
    indice.current = (indice.current + 1) % canciones.length
    const c = canciones[indice.current]
    const url = await urlDe(c.url)
    if (!url) { avisar('No se encontró el audio de esa canción'); return }
    a.src = url
    try {
      await a.play()
      setActual(c)
      avisar(`🥁 Suena en la Trinchera: ${c.artista ? c.artista + ' — ' : ''}${c.titulo || 'canción'}`)
    } catch {
      avisar('No se pudo reproducir')
    }
  }, [canciones])

  const parar = useCallback(() => { audio.current?.pause(); setActual(null) }, [])

  return { audio, actual, aviso, siguiente, parar }
}
