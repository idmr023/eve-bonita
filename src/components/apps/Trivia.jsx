import { useState } from 'react'
import { contar, darMonedas, guardarJuego, otroDe, useJuego } from '../../lib/juegos'
import { nombreDe } from '../../lib/multi'
import { sonarGol, sonarNo } from '../../estadio/sonidos'

// Trivia de pareja: cada uno escribe preguntas sobre ustedes para que el otro las responda.
// Cada acierto da monedas. Las preguntas las ponen ustedes, así nadie más sabe las respuestas.

const PREMIO = 5
const IDEAS = ['¿Dónde fue nuestra primera cita?', '¿Cuál es mi comida favorita?', '¿Qué canción me recuerda a ti?', '¿Qué día nos conocimos?', '¿Cuál es mi mayor miedo?']
const vacia = () => ({ texto: '', ops: ['', '', ''], ok: 0 })

export default function Trivia({ personaje }) {
  const t = useJuego('trivia')
  const [pestana, setPestana] = useState('responder')
  const [nueva, setNueva] = useState(vacia)
  const [ultima, setUltima] = useState(null)
  const otro = otroDe(personaje)
  const preguntas = Object.entries(t?.preguntas || {}).map(([id, p]) => ({ id, ...p })).filter((p) => p.texto).sort((a, b) => a.id.localeCompare(b.id))
  const misResp = t?.resp?.[personaje] || {}
  const pendientes = preguntas.filter((p) => p.de === otro && misResp[p.id] == null)
  const mias = preguntas.filter((p) => p.de === personaje)
  const aciertos = (quien) => preguntas.filter((p) => p.de !== quien && t?.resp?.[quien]?.[p.id] === p.ok).length

  const responder = (p, i) => {
    const bien = i === p.ok
    guardarJuego('trivia', { resp: { [personaje]: { [p.id]: i } } })
    setUltima({ bien, correcta: p.ops[p.ok] })
    if (bien) { sonarGol(); contar('trivia'); darMonedas(personaje, PREMIO, 'por acertar') } else sonarNo()
  }
  const lista = nueva.texto.trim() && nueva.ops.every((o) => o.trim())
  const crear = () => {
    guardarJuego('trivia', { preguntas: { [`p${Date.now()}`]: { de: personaje, texto: nueva.texto.trim(), ops: nueva.ops.map((o) => o.trim()), ok: nueva.ok } } })
    setNueva(vacia())
  }

  const actual = pendientes[0]
  return (
    <div className="flex h-full flex-col bg-[#1b2a4a] text-white">
      <div className="flex shrink-0 items-center justify-around bg-black/25 py-2 text-[13px]">
        {['cheva', 'ivan'].map((p) => <p key={p}>{nombreDe(p)}: <b className="text-dorado">{aciertos(p)}</b> aciertos</p>)}
      </div>
      <div className="flex shrink-0 gap-2 p-3">
        {[['responder', `Responder (${pendientes.length})`], ['crear', 'Escribir pregunta']].map(([id, texto]) => (
          <button key={id} type="button" onClick={() => { setPestana(id); setUltima(null) }} className={`flex-1 rounded-full px-3 py-2 text-[14px] font-bold ${pestana === id ? 'bg-dorado text-tinta' : 'bg-white/10'}`}>{texto}</button>
        ))}
      </div>

      {pestana === 'responder' ? (
        <div className="flex min-h-0 flex-1 flex-col justify-center gap-3 overflow-y-auto p-4">
          {ultima ? (
            <div className="text-center">
              <p className="text-[64px] leading-none">{ultima.bien ? '🎉' : '🙈'}</p>
              <p className="mt-2 text-[20px] font-bold">{ultima.bien ? `¡Correcto! +${PREMIO} 🪙` : 'No era esa'}</p>
              {!ultima.bien && <p className="mt-1 text-[15px] text-white/80">La respuesta era: <b>{ultima.correcta}</b></p>}
              <button type="button" onClick={() => setUltima(null)} className="mt-4 rounded-full bg-dorado px-6 py-3 text-[15px] font-bold text-tinta">Seguir</button>
            </div>
          ) : actual ? (
            <>
              <p className="text-center text-[12px] uppercase tracking-widest text-white/50">Pregunta de {nombreDe(otro)}</p>
              <p className="text-center text-[21px] font-bold leading-snug">{actual.texto}</p>
              {actual.ops.map((o, i) => (
                <button key={i} type="button" onClick={() => responder(actual, i)} className="rounded-2xl bg-white/90 px-4 py-3 text-left text-[16px] font-semibold text-tinta active:scale-[0.98]">{o}</button>
              ))}
            </>
          ) : (
            <p className="px-4 text-center text-[15px] text-white/70">No tienes preguntas pendientes. Pídele a {nombreDe(otro)} que te escriba una, o escríbele tú.</p>
          )}
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-4">
          <textarea value={nueva.texto} onChange={(e) => setNueva({ ...nueva, texto: e.target.value })} rows={2} maxLength={140}
            placeholder={IDEAS[mias.length % IDEAS.length]} className="w-full resize-none rounded-2xl bg-white/90 p-3 text-[15px] text-tinta outline-none" />
          <p className="text-[12px] text-white/60">Tres respuestas; marca la correcta:</p>
          {nueva.ops.map((o, i) => (
            <div key={i} className="flex items-center gap-2">
              <button type="button" aria-label="Marcar como correcta" aria-pressed={nueva.ok === i} onClick={() => setNueva({ ...nueva, ok: i })}
                className={`grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 text-[15px] ${nueva.ok === i ? 'border-[#5df777] bg-[#5df777] text-tinta' : 'border-white/40'}`}>✓</button>
              <input value={o} maxLength={60} onChange={(e) => setNueva({ ...nueva, ops: nueva.ops.map((x, k) => (k === i ? e.target.value : x)) })}
                placeholder={`Respuesta ${i + 1}`} className="w-full rounded-2xl bg-white/90 px-3 py-2.5 text-[15px] text-tinta outline-none" />
            </div>
          ))}
          <button type="button" disabled={!lista} onClick={crear} className="mt-1 rounded-full bg-dorado px-6 py-3 text-[15px] font-bold text-tinta disabled:opacity-40">Enviar a {nombreDe(otro)}</button>
          <p className="mt-2 text-[12px] text-white/50">Ya escribiste {mias.length} pregunta{mias.length === 1 ? '' : 's'}.</p>
        </div>
      )}
    </div>
  )
}
