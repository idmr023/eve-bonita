import { useEffect, useRef, useState } from 'react'
import { darMonedas, guardarJuego, marcarMejor, useJuego } from '../../lib/juegos'
import { nombreDe } from '../../lib/multi'
import { sonarPatada, sonarRebote, sonarRugido } from '../../estadio/sonidos'
import { lanzarFuegosDeGol } from '../../estadio/Fiesta'

// Coreografía de la barra: las notas del bombo bajan por cuatro carriles y hay que
// tocarlas cuando llegan a la raya (teclas D F J K, o tocando el carril).
// Con 80% o más la tribuna ruge y prende fuegos.

const TECLAS = ['KeyD', 'KeyF', 'KeyJ', 'KeyK']
const LETRAS = ['D', 'F', 'J', 'K']
const COLORES = ['#e0527a', '#f5d67b', '#4aa3ff', '#5df777']
const PULSO = 0.5 // segundos por golpe (120 por minuto)
const CAIDA = 1.6 // segundos que tarda una nota en bajar
const VENTANA = 0.17
const LARGO = 56 // golpes

// La canción: un patrón de bombo que se va llenando.
function cancion() {
  const notas = []
  for (let i = 4; i < LARGO; i++) {
    const compas = Math.floor(i / 8)
    if (i % 2 === 0 || compas >= 2) notas.push({ t: i * PULSO, c: (i * 3 + compas) % 4 })
    if (compas >= 4 && i % 4 === 1) notas.push({ t: i * PULSO + PULSO / 2, c: (i + 2) % 4 })
  }
  return notas.map((n, id) => ({ ...n, id, ok: null }))
}

export default function Ritmo({ personaje }) {
  const mejores = useJuego('ritmo')
  const [jugando, setJugando] = useState(false)
  const [final, setFinal] = useState(null)
  const [, pintar] = useState(0)
  const j = useRef(null)

  const golpe = (c) => {
    const s = j.current
    if (!s) return
    const t = (performance.now() - s.inicio) / 1000
    const nota = s.notas.find((n) => n.c === c && n.ok === null && Math.abs(n.t - t) <= VENTANA)
    s.brillo[c] = performance.now()
    if (nota) { nota.ok = true; s.aciertos += 1; s.racha += 1; sonarPatada(s.racha % 4 === 0) } else { s.racha = 0; sonarRebote(0.5) }
  }

  useEffect(() => {
    if (!jugando) return undefined
    j.current = { inicio: performance.now() + 600, notas: cancion(), aciertos: 0, racha: 0, brillo: [0, 0, 0, 0], pulso: -1 }
    let cuadro
    const paso = () => {
      const s = j.current
      const t = (performance.now() - s.inicio) / 1000
      s.notas.forEach((n) => { if (n.ok === null && t - n.t > VENTANA) { n.ok = false; s.racha = 0 } })
      const pulso = Math.floor(t / PULSO)
      if (pulso !== s.pulso && pulso >= 0 && pulso % 2 === 0) sonarRebote(0.35)
      s.pulso = pulso
      if (t > LARGO * PULSO + 1) {
        const pct = Math.round((s.aciertos / s.notas.length) * 100)
        const monedas = Math.floor(pct / 10)
        setFinal({ pct, monedas })
        setJugando(false)
        if ((mejores?.[personaje] || 0) < pct) guardarJuego('ritmo', { [personaje]: pct })
        marcarMejor('ritmo', pct)
        darMonedas(personaje, monedas, 'por la coreografía')
        if (pct >= 80) { sonarRugido(1.4); lanzarFuegosDeGol() }
        return
      }
      pintar((n) => n + 1)
      cuadro = requestAnimationFrame(paso)
    }
    cuadro = requestAnimationFrame(paso)
    const tecla = (e) => { const c = TECLAS.indexOf(e.code); if (c >= 0 && !e.repeat) { e.preventDefault(); golpe(c) } }
    window.addEventListener('keydown', tecla)
    return () => { cancelAnimationFrame(cuadro); window.removeEventListener('keydown', tecla); j.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jugando])

  if (!jugando) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 bg-[#2a0a12] p-5 text-center text-white">
        <p className="text-[64px] leading-none">🥁</p>
        <p className="text-[20px] font-bold">Coreografía de la barra</p>
        {final
          ? <p className="text-[16px]">Acertaste <b className="text-dorado">{final.pct}%</b> · +{final.monedas} 🪙{final.pct >= 80 ? ' · ¡la tribuna ruge! 🎆' : ''}</p>
          : <p className="px-3 text-[14px] text-white/70">Toca el bombo al ritmo: cuando la nota llega a la raya, pulsa su tecla (<b>D F J K</b>) o toca su carril.</p>}
        <button type="button" onClick={() => { setFinal(null); setJugando(true) }} className="rounded-full bg-dorado px-6 py-3 text-[16px] font-bold text-tinta shadow-lg active:scale-95">{final ? 'Otra vez' : 'Empezar'}</button>
        <div className="mt-2 flex gap-6 text-[13px] text-white/70">
          {['cheva', 'ivan'].map((p) => <p key={p}>{nombreDe(p)}: <b className="text-white">{mejores?.[p] || 0}%</b></p>)}
        </div>
      </div>
    )
  }

  const s = j.current
  const t = s ? (performance.now() - s.inicio) / 1000 : 0
  return (
    <div className="relative flex h-full select-none bg-[#2a0a12] text-white">
      {LETRAS.map((letra, c) => (
        <button key={c} type="button" onPointerDown={() => golpe(c)} className="relative h-full flex-1 overflow-hidden border-x border-white/5">
          {s?.notas.filter((n) => n.c === c && n.ok === null && n.t - t < CAIDA && n.t - t > -VENTANA).map((n) => (
            <span key={n.id} className="absolute left-1/2 h-[46px] w-[70px] -translate-x-1/2 rounded-full shadow-lg" style={{ top: `calc(${(1 - (n.t - t) / CAIDA) * 82}% - 23px)`, background: COLORES[c] }} />
          ))}
          <span className="absolute inset-x-2 top-[82%] h-[4px] -translate-y-1/2 rounded bg-white/80" />
          <span className="absolute left-1/2 top-[82%] grid h-[60px] w-[76px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-4 text-[18px] font-bold transition-colors"
            style={{ borderColor: COLORES[c], background: s && performance.now() - s.brillo[c] < 120 ? COLORES[c] : 'transparent' }}>{letra}</span>
        </button>
      ))}
      <p className="pointer-events-none absolute inset-x-0 top-3 text-center text-[15px] font-bold">{s?.aciertos || 0} aciertos{s?.racha >= 4 ? ` · racha ${s.racha} 🔥` : ''}</p>
    </div>
  )
}
