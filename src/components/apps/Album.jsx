import { useState } from 'react'
import { contar, guardarJuego, hoy, otroDe, sumar, useJuego } from '../../lib/juegos'
import { nombreDe } from '../../lib/multi'
import { sonarClic, sonarMoneda } from '../../estadio/sonidos'

// Álbum de figuritas: cada figurita es una foto de ustedes. Los sobres traen tres
// al azar; hay uno gratis por día y más en la tienda. Las repetidas se regalan al otro.

export const figuritasDe = (fotos) => fotos.slice(0, 24)

export default function Album({ personaje, fotos }) {
  const album = useJuego('album')
  const [nuevas, setNuevas] = useState(null)
  const [elegida, setElegida] = useState(null)
  const figuritas = figuritasDe(fotos)
  const mio = album?.[personaje] || {}
  const tengo = mio.fig || {}
  const sobres = mio.sobres || 0
  const pegadas = figuritas.filter((f) => tengo[f.id] > 0).length
  const otro = otroDe(personaje)

  const reclamar = () => { sonarMoneda(); guardarJuego('album', { [personaje]: { sobres: sumar(1), dia: hoy() } }) }
  const abrir = () => {
    if (sobres < 1 || !figuritas.length) return
    const salen = [0, 1, 2].map(() => figuritas[Math.floor(Math.random() * figuritas.length)])
    const fig = {}
    salen.forEach((f) => { fig[f.id] = sumar(salen.filter((x) => x.id === f.id).length) })
    guardarJuego('album', { [personaje]: { sobres: sumar(-1), fig } })
    contar('sobres')
    sonarMoneda()
    setNuevas(salen)
  }
  const regalar = (f) => {
    guardarJuego('album', { [personaje]: { fig: { [f.id]: sumar(-1) } }, [otro]: { fig: { [f.id]: sumar(1) } } })
    sonarClic()
    setElegida(null)
  }

  return (
    <div className="flex h-full flex-col bg-[#fdf3e3] text-tinta">
      <div className="flex shrink-0 items-center justify-between gap-2 bg-[#8a1f2e] px-4 py-3 text-white">
        <div>
          <p className="text-[16px] font-bold">Álbum de {nombreDe(personaje)}</p>
          <p className="text-[12px] text-white/70">{pegadas} de {figuritas.length} figuritas</p>
        </div>
        <div className="flex gap-2">
          {mio.dia !== hoy() && <button type="button" onClick={reclamar} className="rounded-full bg-white/20 px-3 py-2 text-[13px] font-bold">🎁 Sobre del día</button>}
          <button type="button" onClick={abrir} disabled={sobres < 1} className="rounded-full bg-dorado px-3 py-2 text-[13px] font-bold text-tinta disabled:opacity-40">✉️ Abrir ({sobres})</button>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-3 content-start gap-2 overflow-y-auto p-3">
        {figuritas.map((f, i) => {
          const n = tengo[f.id] || 0
          return (
            <button key={f.id} type="button" disabled={n < 1} onClick={() => setElegida(f)}
              className="relative aspect-[3/4] overflow-hidden rounded-xl border-2 border-dashed border-[#8a1f2e]/30 bg-white/60 text-[#8a1f2e]/40">
              {n > 0
                ? <img src={f.url} alt={f.titulo} className="h-full w-full object-cover" loading="lazy" />
                : <span className="grid h-full place-items-center text-[26px] font-bold">{i + 1}</span>}
              {n > 1 && <span className="absolute right-1 top-1 rounded-full bg-[#8a1f2e] px-1.5 text-[11px] font-bold text-white">x{n}</span>}
            </button>
          )
        })}
      </div>

      {nuevas && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 bg-black/80 p-5 text-white" onClick={() => setNuevas(null)}>
          <p className="text-[20px] font-bold">¡Te salieron!</p>
          <div className="flex gap-2">
            {nuevas.map((f, i) => <img key={i} src={f.url} alt={f.titulo} className="h-[150px] w-[105px] rounded-xl border-4 border-white object-cover shadow-xl" />)}
          </div>
          <p className="text-[13px] text-white/60">Toca para seguir</p>
        </div>
      )}
      {elegida && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-black/85 p-5 text-white" onClick={() => setElegida(null)}>
          <img src={elegida.url} alt={elegida.titulo} className="max-h-[55%] rounded-2xl border-4 border-white object-contain shadow-xl" />
          <p className="font-hand text-[24px] text-dorado">{elegida.titulo}</p>
          {(tengo[elegida.id] || 0) > 1 && (
            <button type="button" onClick={(e) => { e.stopPropagation(); regalar(elegida) }} className="rounded-full bg-dorado px-5 py-3 text-[15px] font-bold text-tinta">
              Regalar una repetida a {nombreDe(otro)}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
