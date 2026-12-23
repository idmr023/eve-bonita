import { GUSTOS_CHEVA, NOMBRES, VERSICULO } from '../data/contenido'

// Ficha de jugadora (estilo carta de videojuego de fútbol) que está en su casillero
// y en la placa de leyenda del museo.
const STATS = [
  ['FE', 99],
  ['GAR', 98],
  ['DUL', 97],
  ['RAN', 99],
  ['PEC', 99],
  ['AMO', 99],
]

export default function FichaJugadora() {
  const favoritos = GUSTOS_CHEVA.slice(0, 6)
  return (
    <div className="flex flex-col items-center gap-5 px-4 py-8 md:flex-row md:items-start md:justify-center">
      <div className="relative w-[260px] shrink-0 overflow-hidden rounded-[28px] bg-gradient-to-b from-[#f5d67b] via-[#e6be5a] to-[#a8842c] p-4 text-[#3b2a06] shadow-2xl">
        <div className="flex items-start justify-between">
          <div className="text-center leading-none">
            <div className="font-display text-5xl font-black">99</div>
            <div className="text-sm font-bold">DC</div>
            <div className="mt-1 text-xl">🟡🔴</div>
          </div>
          <div className="rounded-full bg-[#8a1f2e] px-2 py-0.5 text-xs font-bold text-[#efe3c4]">10</div>
        </div>
        <img src={`${import.meta.env.BASE_URL}foto_personaje.jpg`} alt={NOMBRES.ella} className="mx-auto -mt-6 h-36 w-36 rounded-full border-4 border-[#fff3c9] object-cover shadow-lg" />
        <p className="mt-2 text-center font-display text-2xl font-black uppercase tracking-wide">{NOMBRES.apodo}</p>
        <div className="mx-auto my-2 h-px w-4/5 bg-[#3b2a06]/30" />
        <div className="grid grid-cols-2 gap-x-6 gap-y-1 px-3 text-sm">
          {STATS.map(([k, v]) => (
            <div key={k} className="flex justify-between"><b>{v}</b><span>{k}</span></div>
          ))}
        </div>
      </div>

      <div className="max-w-sm rounded-[24px] bg-white p-5 shadow">
        <p className="text-xs font-bold uppercase tracking-widest text-tinta/50">Ficha técnica</p>
        <h3 className="font-display text-2xl font-bold">{NOMBRES.ella} “{NOMBRES.apodo}”</h3>
        <ul className="mt-2 space-y-1 text-sm text-tinta/80">
          <li><b>Posición:</b> dueña del corazón de {NOMBRES.el}</li>
          <li><b>Club:</b> Universitario de Deportes • y el Barça</li>
          <li><b>Dorsal:</b> 10, siempre</li>
          <li><b>Pie hábil:</b> los dos, y con garra</li>
        </ul>
        <p className="mt-4 text-xs font-bold uppercase tracking-widest text-tinta/50">Lo que más le gusta</p>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {favoritos.map((g) => (
            <span key={g.id} className="rounded-full bg-crema px-2.5 py-1 text-xs">{g.emoji} {g.label}</span>
          ))}
        </div>
        <blockquote className="mt-4 border-l-4 border-dorado pl-3 text-sm italic text-tinta/80">
          “{VERSICULO.texto}” <span className="not-italic text-tinta/50">— {VERSICULO.ref}</span>
        </blockquote>
      </div>
    </div>
  )
}
