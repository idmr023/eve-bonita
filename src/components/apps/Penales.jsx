import { useEffect } from 'react'
import { contar, darMonedas, guardarJuego, otroDe, reemplazarJuego, useJuego } from '../../lib/juegos'
import { nombreDe } from '../../lib/multi'
import { sonarGol, sonarNo, sonarPatada } from '../../estadio/sonidos'

// Penales por turnos: uno elige dónde patea y el otro dónde se tira, sin verse.
// Cinco tiros cada uno. Quien pierde le paga la apuesta al otro.

const TIROS = 10
const APUESTA = 20
const ZONAS = ['↖', '↑', '↗', '↙', '↓', '↘']
const pateadorDe = (ronda) => (ronda % 2 === 0 ? 'cheva' : 'ivan')
const nueva = () => ({ k: Date.now(), ronda: 0, tiro: null, atajada: null, hist: {}, premio: null })

export default function Penales({ personaje }) {
  const doc = useJuego('penales')
  const e = doc && doc.k ? doc : null
  const ronda = e?.ronda || 0
  const fin = !!e && ronda >= TIROS
  const pateador = pateadorDe(ronda)
  const pateo = pateador === personaje
  const miJugada = e ? (pateo ? e.tiro : e.atajada) : null
  const listos = !!e && e.tiro != null && e.atajada != null
  const hist = Object.values(e?.hist || {})
  const goles = (p) => hist.filter((h) => h.p === p && h.gol).length
  const ganador = fin ? (goles('cheva') === goles('ivan') ? null : goles('cheva') > goles('ivan') ? 'cheva' : 'ivan') : null

  // Con las dos jugadas hechas se muestra el resultado un momento y sigue el siguiente tiro.
  // Los dos escriben lo mismo, así no importa quién llegue primero.
  useEffect(() => {
    if (!listos || fin) return undefined
    const gol = e.tiro !== e.atajada
    if (gol) sonarGol(); else sonarNo()
    const id = setTimeout(() => guardarJuego('penales', { ronda: ronda + 1, tiro: null, atajada: null, hist: { [ronda]: { p: pateador, gol, tiro: e.tiro, atajada: e.atajada } } }), 2200)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listos, ronda, fin])

  // Al terminar, quien ganó cobra (una sola vez por tanda).
  useEffect(() => {
    if (!fin || e.premio === e.k) return
    if (ganador && ganador !== personaje) return
    guardarJuego('penales', { premio: e.k })
    contar('penales')
    if (ganador) {
      darMonedas(ganador, APUESTA, 'por ganar los penales')
      darMonedas(otroDe(ganador), -APUESTA)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fin])

  const elegir = (z) => {
    if (!e || fin || listos || miJugada != null) return
    sonarPatada(pateo)
    guardarJuego('penales', pateo ? { tiro: z } : { atajada: z })
  }

  return (
    <div className="flex h-full flex-col gap-3 bg-[#0f3d24] p-4 text-white">
      <div className="flex items-center justify-between rounded-2xl bg-black/30 px-4 py-2 text-center">
        {['cheva', 'ivan'].map((p) => (
          <div key={p}>
            <p className="text-[12px] uppercase tracking-wider text-white/60">{nombreDe(p)}</p>
            <p className="text-[34px] font-bold leading-none">{goles(p)}</p>
            <p className="mt-1 h-4 text-[13px]">{hist.filter((h) => h.p === p).map((h, i) => <span key={i}>{h.gol ? '⚽' : '❌'}</span>)}</p>
          </div>
        ))}
      </div>

      {!e || fin ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <p className="text-[64px] leading-none">{fin ? (ganador ? '🏆' : '🤝') : '🥅'}</p>
          <p className="text-[20px] font-bold">{fin ? (ganador ? `¡Ganó ${nombreDe(ganador)}!` : 'Empate: nadie paga') : 'Tanda de penales'}</p>
          <p className="px-4 text-[14px] text-white/70">
            {fin && ganador ? `${nombreDe(otroDe(ganador))} le paga ${APUESTA} 🪙.` : `Cinco tiros cada uno. Quien pierde paga ${APUESTA} 🪙.`}
          </p>
          <button type="button" onClick={() => reemplazarJuego('penales', nueva())} className="rounded-full bg-dorado px-6 py-3 text-[16px] font-bold text-tinta shadow-lg active:scale-95">
            {fin ? 'Otra tanda' : 'Empezar'}
          </button>
        </div>
      ) : (
        <>
          <p className="text-center text-[15px]">
            Tiro {Math.floor(ronda / 2) + 1} de 5 · <b>{nombreDe(pateador)}</b> patea, <b>{nombreDe(otroDe(pateador))}</b> ataja
          </p>
          {/* el arco, con seis lugares */}
          <div className="relative mx-auto w-full rounded-t-xl border-x-[6px] border-t-[6px] border-white bg-[repeating-linear-gradient(45deg,rgba(255,255,255,0.12)_0_2px,transparent_2px_12px)]">
            <div className="grid grid-cols-3">
              {ZONAS.map((flecha, z) => {
                const esTiro = listos && e.tiro === z
                const esAtajada = listos && e.atajada === z
                const mia = miJugada === z
                return (
                  <button key={z} type="button" onClick={() => elegir(z)} disabled={listos || miJugada != null}
                    className={`grid h-[110px] place-items-center border border-white/10 text-[34px] transition ${mia && !listos ? 'bg-dorado/50' : ''} ${!listos && miJugada == null ? 'active:bg-white/20' : ''}`}>
                    {esTiro && esAtajada ? '🧤' : esTiro ? '⚽' : esAtajada ? '🧤' : <span className="text-white/35">{flecha}</span>}
                  </button>
                )
              })}
            </div>
          </div>
          <div className="h-3 rounded-b bg-[#2f8f57]" />
          <p className="mt-1 text-center text-[17px] font-bold">
            {listos
              ? (e.tiro !== e.atajada ? '¡GOOOL! ⚽' : '¡Atajada! 🧤')
              : miJugada != null
                ? `Esperando a ${nombreDe(otroDe(personaje))}…`
                : pateo ? 'Elige a dónde pateas' : 'Elige a dónde te tiras'}
          </p>
          <p className="text-center text-[12px] text-white/50">El otro no ve tu jugada hasta que los dos eligen.</p>
          <button type="button" onClick={() => reemplazarJuego('penales', nueva())} className="mx-auto mt-auto rounded-full bg-white/15 px-4 py-2 text-[13px]">Reiniciar tanda</button>
        </>
      )}
    </div>
  )
}
