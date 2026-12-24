import { useEffect, useState } from 'react'
import { otroDe, reemplazarJuego, useJuego } from '../../lib/juegos'
import { enCancha, nombreDe } from '../../lib/multi'

// Búsqueda del tesoro: uno esconde un regalo con una notita donde está parado
// y el otro lo busca. Esta app dice qué tan cerca está: frío o caliente.
// El regalo se recoge solo al llegar a él (lo hace Tesoro3D, en el juego).

export const mismoEspacio = (a, b) => a === b || (enCancha(a) && enCancha(b))
const NIVELES = [
  [2.5, '🔥', '¡Hirviendo! Está aquí mismo', '#ff3b30'],
  [7, '🌶️', 'Caliente, caliente', '#ff7a00'],
  [15, '☀️', 'Tibio', '#f5b400'],
  [30, '🌬️', 'Frío', '#4aa3ff'],
  [Infinity, '🧊', 'Helado: muy lejos', '#8fd3ff'],
]

export default function Tesoro({ personaje, estado, lugar }) {
  const t = useJuego('tesoro')
  const [nota, setNota] = useState('')
  const [, setTic] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setTic((n) => n + 1), 300)
    return () => clearInterval(id)
  }, [])

  const activo = t && t.k && !t.hallado
  const mio = activo && t.de === personaje
  const p = estado.current.pos

  const esconder = () => {
    reemplazarJuego('tesoro', { k: Date.now(), de: personaje, lugar, x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), nota: nota.trim().slice(0, 200), hallado: null })
    setNota('')
  }

  let cuerpo
  if (!t) cuerpo = <p className="text-center text-white/60">Cargando…</p>
  else if (!activo) {
    cuerpo = (
      <>
        {t.hallado && (
          <div className="rounded-2xl bg-white/10 p-4 text-center">
            <p className="text-[15px]">🎉 <b>{nombreDe(t.hallado)}</b> encontró el último tesoro</p>
            {t.nota && <p className="mt-2 font-hand text-[22px] leading-tight text-dorado">“{t.nota}”</p>}
          </div>
        )}
        <p className="text-center text-[64px] leading-none">🎁</p>
        <p className="text-center text-[15px] text-white/80">Camina hasta un buen escondite, escribe una notita y esconde el regalo <b>donde estás parad{personaje === 'cheva' ? 'a' : 'o'}</b>.</p>
        <textarea value={nota} onChange={(e) => setNota(e.target.value)} maxLength={200} rows={3} placeholder="Notita que va dentro del regalo 💌"
          className="w-full resize-none rounded-2xl bg-white/90 p-3 text-[15px] text-tinta outline-none" />
        <button type="button" onClick={esconder} className="rounded-full bg-dorado px-6 py-3 text-[16px] font-bold text-tinta shadow-lg active:scale-95">Esconder aquí</button>
      </>
    )
  } else if (mio) {
    cuerpo = (
      <>
        <p className="text-center text-[64px] leading-none">🤫</p>
        <p className="text-center text-[16px]">Tu regalo está escondido. Ahora le toca buscar a <b>{nombreDe(otroDe(personaje))}</b>.</p>
        <button type="button" onClick={() => reemplazarJuego('tesoro', { k: 0 })} className="mx-auto rounded-full bg-white/15 px-4 py-2 text-[13px]">Recogerlo y esconder otro</button>
      </>
    )
  } else {
    const aqui = mismoEspacio(t.lugar, lugar)
    const d = aqui ? Math.hypot(t.x - p.x, t.z - p.z) : Infinity
    const [, icono, texto, color] = aqui ? NIVELES.find(([max]) => d < max) : [0, '🚪', 'Aquí no está: busca en otro lugar', '#9aa0b5']
    const calor = aqui ? Math.max(0.04, 1 - Math.min(d, 40) / 40) : 0.02
    cuerpo = (
      <>
        <p className="text-center text-[15px] text-white/80"><b>{nombreDe(t.de)}</b> escondió un regalo. Camina y mira el termómetro.</p>
        <p className="text-center text-[84px] leading-none">{icono}</p>
        <p className="text-center text-[22px] font-bold" style={{ color }}>{texto}</p>
        <div className="h-5 w-full overflow-hidden rounded-full bg-white/15">
          <div className="h-full rounded-full transition-all duration-300" style={{ width: `${calor * 100}%`, background: color }} />
        </div>
        <p className="text-center text-[13px] text-white/50">Guarda el celular para caminar y vuelve a mirar. Cuando llegues, el regalo aparece y se abre solo.</p>
      </>
    )
  }

  return <div className="flex h-full flex-col justify-center gap-4 bg-[#1d1b3a] p-5 text-white">{cuerpo}</div>
}
