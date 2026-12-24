import { useState } from 'react'
import { agregar, subirArchivo } from '../../lib/db'
import { avisar, contar } from '../../lib/juegos'

// Cámara: una selfie de los avatares donde estén parados. Si el otro está cerca, salen los dos.
// La foto se puede guardar en la galería (sale en el camerino y en el álbum) o descargar.

const LUGARES = { estadio: 'la cancha', palco: 'el palco', camerino: 'el camerino', museo: 'la sala de trofeos', banos: 'los baños', explanada: 'la explanada', isla: 'la isla', portales: 'la sala de portales' }

export default function Camara({ lugar, selfie }) {
  const [foto, setFoto] = useState(null)
  const [estado, setEstado] = useState('')

  const tomar = () => {
    const url = selfie?.()
    if (!url) { avisar('No se pudo tomar la foto'); return }
    setFoto(url)
    setEstado('')
    contar('selfies')
  }
  const guardar = async () => {
    try {
      setEstado('subiendo')
      const blob = await (await fetch(foto)).blob()
      const url = await subirArchivo(`fotos/selfie_${Date.now()}.jpg`, blob)
      await agregar('fotos', { url, titulo: `Selfie en ${LUGARES[lugar] || 'el estadio'}`, sub: new Date().toLocaleDateString('es'), orden: Date.now() })
      setEstado('guardada')
    } catch (e) {
      console.warn('No se pudo guardar la selfie:', e.message)
      setEstado('error')
    }
  }

  return (
    <div className="flex h-full flex-col items-center gap-4 bg-black p-4 text-white">
      <div className="grid min-h-0 w-full flex-1 place-items-center overflow-hidden rounded-3xl bg-[#1c1c1e]">
        {foto
          ? <img src={foto} alt="Selfie" className="max-h-full max-w-full object-contain" />
          : <p className="px-8 text-center text-[15px] text-white/60">Párense juntos y toca el botón. Si están a pocos pasos, salen los dos en la foto.</p>}
      </div>
      {foto && (
        <div className="flex w-full gap-2 text-[14px] font-bold">
          <button type="button" onClick={guardar} disabled={estado === 'subiendo' || estado === 'guardada'} className="flex-1 rounded-full bg-dorado px-4 py-3 text-tinta disabled:opacity-60">
            {estado === 'subiendo' ? 'Guardando…' : estado === 'guardada' ? '✓ En la galería' : estado === 'error' ? 'Reintentar' : 'Guardar en la galería'}
          </button>
          <a href={foto} download={`selfie-${Date.now()}.jpg`} className="flex-1 rounded-full bg-white/15 px-4 py-3 text-center">Descargar</a>
        </div>
      )}
      <button type="button" onClick={tomar} aria-label="Tomar selfie" className="mb-2 grid h-[76px] w-[76px] shrink-0 place-items-center rounded-full border-4 border-white active:scale-90">
        <span className="h-[58px] w-[58px] rounded-full bg-white" />
      </button>
    </div>
  )
}
