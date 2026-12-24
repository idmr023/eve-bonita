import { useJuego } from '../../lib/juegos'
import { LOGROS, resumenLogros } from '../../lib/logros'
import { figuritasDe } from './Album'

// Trofeos: lo que ya ganaron y lo que falta. Los ganados también aparecen como copas
// en la vitrina de la sala de trofeos.

export function useResumenLogros(planes, fotos) {
  const logros = useJuego('logros')
  const album = useJuego('album')
  const tienda = useJuego('tienda')
  return resumenLogros({ logros, album, tienda, planes, figuritas: figuritasDe(fotos).length })
}

export default function Logros({ planes, fotos }) {
  const s = useResumenLogros(planes, fotos)
  const ganados = LOGROS.filter((l) => l.si(s)).length
  return (
    <div className="flex h-full flex-col bg-[#141416] text-white">
      <div className="shrink-0 px-4 py-3 text-center">
        <p className="text-[34px] font-bold leading-none text-dorado">{ganados} / {LOGROS.length}</p>
        <p className="text-[12px] uppercase tracking-widest text-white/50">trofeos ganados</p>
      </div>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 pb-3">
        {LOGROS.map((l) => {
          const ok = l.si(s)
          return (
            <div key={l.id} className={`flex items-center gap-3 rounded-2xl p-3 ${ok ? 'bg-dorado/20' : 'bg-white/5'}`}>
              <span className={`text-[32px] leading-none ${ok ? '' : 'opacity-30 grayscale'}`}>{l.icono}</span>
              <div className="min-w-0 flex-1">
                <p className={`text-[15px] font-bold ${ok ? 'text-dorado' : 'text-white/70'}`}>{l.nombre}</p>
                <p className="text-[12px] text-white/50">{l.detalle}</p>
              </div>
              <span className="text-[18px]">{ok ? '🏆' : '🔒'}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
