import { useEffect, useRef } from 'react'
import { cancha } from '../estadio/cancha'

// Aviso de la pelota al caminar por la cancha: cómo se patea cuando está al pie
// y, mientras se carga el disparo, la barra de potencia. Lee cancha.hud en cada cuadro.
export default function BarraTiro({ tactil }) {
  const pista = useRef(null)
  const caja = useRef(null)
  const barra = useRef(null)

  useEffect(() => {
    let id
    const paso = () => {
      const { cerca, carga } = cancha.hud
      const cargando = carga >= 0
      if (pista.current) pista.current.style.opacity = cerca && !cargando ? 1 : 0
      if (caja.current) caja.current.style.opacity = cargando ? 1 : 0
      if (barra.current && cargando) {
        barra.current.style.width = `${Math.round(carga * 100)}%`
        barra.current.style.background = `hsl(${Math.round(120 - carga * 120)} 90% 50%)`
      }
      id = requestAnimationFrame(paso)
    }
    id = requestAnimationFrame(paso)
    return () => cancelAnimationFrame(id)
  }, [])

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-40 z-30 flex flex-col items-center gap-2 px-4 md:bottom-24">
      <p ref={pista} className="rounded-full bg-noche/75 px-4 py-1.5 text-center text-xs font-bold text-white opacity-0 shadow transition-opacity">
        {tactil ? '⚽ Toca: pase al frente • mantén: apunta con la flecha y carga' : '⚽ Clic: pase al frente • mantén el clic: apunta con la flecha y carga la potencia'}
      </p>
      <div ref={caja} className="w-56 rounded-full bg-noche/75 p-1 opacity-0 shadow transition-opacity">
        <div className="h-3 overflow-hidden rounded-full bg-white/20">
          <div ref={barra} className="h-full w-0 rounded-full" />
        </div>
        <p className="pt-0.5 text-center text-[10px] font-bold uppercase tracking-widest text-white">Potencia • suelta para disparar</p>
      </div>
    </div>
  )
}
