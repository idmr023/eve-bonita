import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { iniciarPartido, terminarPartido, usePartido } from '../lib/partido'
import { nombreDe } from '../lib/multi'

const ARCOS = [
  { lado: 1, nombre: 'Arco Norte', pista: 'el de la Trinchera Norte (bombo)' },
  { lado: -1, nombre: 'Arco Sur', pista: 'el del videomarcador' },
]
const arco = (lado) => ARCOS.find((a) => a.lado === lado).nombre

// Se abre desde el tablero junto al túnel (o con P): quién defiende cada arco, empezar 0–0,
// cómo va el partido y, de paso, la música de la barra.
export default function PanelPartido({ onCerrar, barra }) {
  const p = usePartido()
  const [ladoCheva, setLadoCheva] = useState(-1)
  const cheva = nombreDe('cheva')
  const ivan = nombreDe('ivan')

  useEffect(() => {
    const tecla = (e) => { if (e.key === 'Escape') onCerrar() }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [onCerrar])

  return (
    <motion.div role="dialog" aria-modal="true" aria-label="Partido" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 grid place-items-center bg-tinta/70 p-4 backdrop-blur" onClick={onCerrar}>
      <motion.article initial={{ y: 30 }} animate={{ y: 0 }} onClick={(e) => e.stopPropagation()}
        className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-[24px] bg-white p-6 shadow-2xl">
        <h2 className="font-display text-2xl font-bold">⚽ Partido</h2>

        {p.lado ? (
          <>
            <p className="mt-3 text-center font-display text-4xl font-bold">{cheva} {p.cheva} – {p.ivan} {ivan}</p>
            <p className="mt-2 text-center text-sm text-tinta/70">
              {cheva} defiende el {arco(p.lado)} • {ivan} defiende el {arco(-p.lado)}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button type="button" onClick={() => { iniciarPartido(p.lado); onCerrar() }} className="rounded-full bg-tinta px-4 py-2 text-sm font-bold text-white">↺ Reiniciar 0 – 0</button>
              <button type="button" onClick={() => { terminarPartido(); onCerrar() }} className="rounded-full bg-rosa px-4 py-2 text-sm font-bold text-white">🏁 Terminar partido</button>
            </div>
          </>
        ) : (
          <>
            <p className="mt-3 text-sm font-bold text-tinta/80">¿Qué arco defiende {cheva}? ({ivan} defiende el otro)</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {ARCOS.map((a) => (
                <button key={a.lado} type="button" aria-pressed={ladoCheva === a.lado} onClick={() => setLadoCheva(a.lado)}
                  className={`rounded-2xl border-2 px-3 py-3 text-left transition ${ladoCheva === a.lado ? 'border-rosa bg-rosa/10' : 'border-tinta/15 hover:border-tinta/40'}`}>
                  <span className="block font-bold">{a.nombre}</span>
                  <span className="block text-xs text-tinta/60">{a.pista}</span>
                  <span className="mt-1 block text-xs font-bold text-rosa">{ladoCheva === a.lado ? `🧤 ${cheva}` : `🧤 ${ivan}`}</span>
                </button>
              ))}
            </div>
            <button type="button" autoFocus onClick={() => { iniciarPartido(ladoCheva); onCerrar() }}
              className="mt-4 w-full rounded-full bg-tinta px-4 py-3 font-bold text-white">
              Iniciar partido 0 – 0
            </button>
          </>
        )}

        <ul className="mt-5 list-disc space-y-1 pl-5 text-sm text-tinta/75">
          <li><b>Caminar contra la pelota</b>: la llevas. <b>Clic</b>: pase al frente.</li>
          <li><b>Mantén el clic</b>: sale una flecha que se mueve de lado a lado y crece con la potencia; suelta para disparar.</li>
          <li>Haces gol en el arco que defiende el otro. Cada portero ataja los tiros del rival.</li>
          <li>Si la pelota sale, un recogebolas se la tira a quien no la tocó último.</li>
          <li><b>X</b>: pelota al centro • <b>R</b>: tú al centro • <b>P</b>: este panel.</li>
        </ul>

        <div className="mt-5 rounded-2xl bg-crema p-3">
          <p className="text-sm font-bold">🥁 Música de la barra</p>
          <p className="text-xs text-tinta/60">{barra.actual ? `Suena: ${barra.actual.artista ? barra.actual.artista + ' — ' : ''}${barra.actual.titulo || 'canción'}` : 'Ahora no suena nada. El bombo está sobre el muro de la Trinchera Norte.'}</p>
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={barra.siguiente} className="rounded-full bg-tinta px-4 py-2 text-xs font-bold text-white">{barra.actual ? '⏭ Otra canción' : '▶ Poner música'}</button>
            {barra.actual && <button type="button" onClick={barra.parar} className="rounded-full bg-white px-4 py-2 text-xs font-bold text-tinta shadow">⏹ Parar</button>}
          </div>
        </div>

        <button type="button" onClick={onCerrar} className="mt-4 rounded-full bg-white px-4 py-2 text-sm font-bold text-tinta shadow">Cerrar</button>
      </motion.article>
    </motion.div>
  )
}
