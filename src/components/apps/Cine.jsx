import { useRef, useState } from 'react'
import { contar, guardarJuego, useJuego } from '../../lib/juegos'
import { ahoraRed } from '../../lib/multi'
import { subirArchivo } from '../../lib/db'

// Cine: el control remoto del videomarcador del estadio. Lo que se pone aquí lo ven
// los dos al mismo tiempo en la pantalla grande (lo reproduce PantallaCine, en el juego).

// En qué segundo va el video ahora mismo.
export const segundoActual = (c) => (c?.estado === 'play' ? (c.pos || 0) + (ahoraRed() - (c.en || 0)) / 1000 : c?.pos || 0)

export default function Cine({ lugar }) {
  const c = useJuego('cine')
  const [url, setUrl] = useState('')
  const [subida, setSubida] = useState(null)
  const archivo = useRef(null)
  const hay = !!c?.url

  const poner = (u, titulo) => {
    guardarJuego('cine', { url: u, titulo: titulo || 'Video', estado: 'play', pos: 0, en: ahoraRed() })
    contar('cine')
  }
  const mover = (estado, pos) => guardarJuego('cine', { estado, pos: Math.max(0, pos), en: ahoraRed() })
  const subir = async (f) => {
    if (!f) return
    try {
      setSubida(0)
      const u = await subirArchivo(`cine/${Date.now()}_${f.name}`, f, setSubida)
      poner(u, f.name.replace(/\.[^.]+$/, ''))
    } catch (e) { console.warn('No se pudo subir el video:', e.message) }
    setSubida(null)
  }

  return (
    <div className="flex h-full flex-col gap-4 bg-[#14151f] p-5 text-white">
      <p className="text-center text-[56px] leading-none">🎬</p>
      <p className="text-center text-[14px] text-white/70">Lo que pongas aquí sale en el <b>videomarcador</b> de la cancha, para los dos a la vez. Siéntense en la tribuna o en el palco.</p>
      {!['estadio', 'palco'].includes(lugar) && <p className="rounded-xl bg-dorado/20 px-3 py-2 text-center text-[13px] text-dorado">Ahora no estás en la cancha: el video se ve desde allá.</p>}

      {hay ? (
        <div className="rounded-2xl bg-white/10 p-4">
          <p className="truncate text-center text-[16px] font-bold">{c.titulo}</p>
          <p className="mb-3 text-center text-[12px] text-white/50">{c.estado === 'play' ? '▶ Reproduciendo' : '⏸ En pausa'}</p>
          <div className="flex items-center justify-center gap-3 text-[15px] font-bold">
            <button type="button" onClick={() => mover(c.estado, segundoActual(c) - 10)} className="rounded-full bg-white/15 px-4 py-3">−10 s</button>
            <button type="button" onClick={() => mover(c.estado === 'play' ? 'pausa' : 'play', segundoActual(c))} className="rounded-full bg-dorado px-6 py-3 text-tinta">{c.estado === 'play' ? '⏸ Pausa' : '▶ Seguir'}</button>
            <button type="button" onClick={() => mover(c.estado, segundoActual(c) + 10)} className="rounded-full bg-white/15 px-4 py-3">+10 s</button>
          </div>
          <div className="mt-3 flex justify-center gap-3 text-[13px]">
            <button type="button" onClick={() => mover('play', 0)} className="rounded-full bg-white/10 px-4 py-2">⏮ Desde el inicio</button>
            <button type="button" onClick={() => guardarJuego('cine', { url: '', estado: 'pausa', pos: 0 })} className="rounded-full bg-white/10 px-4 py-2">⏹ Quitar</button>
          </div>
        </div>
      ) : (
        <p className="rounded-2xl bg-white/10 p-4 text-center text-[14px] text-white/70">No hay nada puesto.</p>
      )}

      <div className="mt-auto space-y-2">
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Enlace directo a un video (.mp4)" className="w-full rounded-2xl bg-white/90 px-4 py-3 text-[15px] text-tinta outline-none" />
        <div className="flex gap-2">
          <button type="button" disabled={!/^https?:\/\//.test(url.trim())} onClick={() => { poner(url.trim()); setUrl('') }} className="flex-1 rounded-full bg-dorado px-4 py-3 text-[15px] font-bold text-tinta disabled:opacity-40">Poner enlace</button>
          <button type="button" disabled={subida != null} onClick={() => archivo.current?.click()} className="flex-1 rounded-full bg-white/15 px-4 py-3 text-[15px] font-bold">{subida != null ? `Subiendo ${subida}%` : 'Subir video'}</button>
        </div>
        <input ref={archivo} type="file" accept="video/*" hidden onChange={(e) => { subir(e.target.files?.[0]); e.target.value = '' }} />
        <p className="text-center text-[11px] text-white/40">Los enlaces de YouTube no sirven: tiene que ser el archivo de video.</p>
      </div>
    </div>
  )
}
