import { useEffect, useRef, useState } from 'react'
import { escucharPersonaje, otroPersonaje, publicar } from '../lib/pareja'

const redondear = (n) => Math.round(n * 100) / 100
const nuevaSesion = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`

// Comparte dónde está mi personaje y trae a la otra persona.
// - otro: { id, lugar, camiseta } o null. Solo cambia al entrar, salir o cambiar de sala.
// - otroVivo: ref con la última posición recibida; la lee su avatar en cada cuadro.
// - repetido: mi personaje se abrió después en otra pantalla.
export default function usePareja({ personaje, estado, lugar, camiseta, quieto }) {
  const [otro, setOtro] = useState(null)
  const [repetido, setRepetido] = useState(false)
  const otroVivo = useRef(null)
  const actual = useRef({})
  actual.current = { lugar, camiseta, quieto }

  useEffect(() => {
    if (!personaje) return undefined
    const sesion = nuevaSesion()
    const leer = () => {
      const e = estado.current
      const a = actual.current
      return {
        l: a.lugar,
        x: redondear(e.pos.x),
        y: redondear(e.pos.y),
        z: redondear(e.pos.z),
        r: redondear(Math.atan2(Math.sin(e.rumbo), Math.cos(e.rumbo))),
        // Con un panel abierto o la pestaña oculta no se dibuja: que no quede caminando en el sitio.
        v: a.quieto || document.hidden ? 0 : redondear(e.velocidad),
        s: !!e.sentado,
        c: a.camiseta,
      }
    }
    const salir = publicar(personaje, sesion, leer)
    const dejarOtro = escucharPersonaje(otroPersonaje(personaje), (d) => {
      otroVivo.current = d
      setOtro((o) => {
        if (!d) return null
        return o && o.id === d.id && o.lugar === d.l && o.camiseta === d.c ? o : { id: d.id, lugar: d.l, camiseta: d.c }
      })
    })
    // Mientras mi propio registro viaja no hay sesión; solo cuenta si la más nueva es de otra pantalla.
    let registrada = false
    const dejarMio = escucharPersonaje(personaje, (d) => {
      if (d?.id === sesion) registrada = true
      setRepetido(registrada && !!d && d.id !== sesion)
    })
    return () => {
      salir()
      dejarOtro()
      dejarMio()
      otroVivo.current = null
      setOtro(null)
      setRepetido(false)
    }
  }, [personaje, estado])

  return { otro, otroVivo, repetido }
}
