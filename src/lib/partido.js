import { useSyncExternalStore } from 'react'
import { actualizarRed, escucharRed, nombreDe, sumarRed } from './multi'
import { avisar } from './juegos'

// El partido de la cancha: qué arco defiende cada uno y cómo va el marcador.
// Se guarda en estadio/marcador con números (así lo ven las dos pantallas):
//   pl  arco que defiende Cheva: 1 Norte, -1 Sur, 0 no hay partido
//   pc  goles de Cheva en este partido      pi  goles de Iván
// Sin conexión funciona igual, solo en esta pantalla.

export const EVENTO_CENTRO = 'eve-pelota-centro'

let estado = { lado: 0, cheva: 0, ivan: 0 }
const oyentes = new Set()
const entero = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0)
const marcador = (e) => `${nombreDe('cheva')} ${e.cheva} – ${e.ivan} ${nombreDe('ivan')}`

function poner(nuevo, callado = false) {
  const antes = estado
  if (antes.lado === nuevo.lado && antes.cheva === nuevo.cheva && antes.ivan === nuevo.ivan) return
  estado = nuevo
  if (!callado) {
    if (!antes.lado && nuevo.lado) avisar(`🏁 ¡Empieza el partido! ${marcador(nuevo)}`)
    else if (antes.lado && !nuevo.lado) avisar(`🏁 Final del partido: ${marcador(antes)}`)
    else if (nuevo.lado && nuevo.cheva + nuevo.ivan > 0) avisar(`⚽ ${marcador(nuevo)}`)
  }
  oyentes.forEach((f) => f())
}

let escuchando = false
function conectar() {
  if (escuchando) return
  escuchando = true
  escucharRed('marcador', (d, primera) => {
    poner({ lado: d?.pl === 1 || d?.pl === -1 ? d.pl : 0, cheva: entero(d?.pc), ivan: entero(d?.pi) }, primera)
  })
}

// Para leerlo fuera de React (la pelota y los porteros).
export const partido = () => estado
// A quién le toca defender el arco de ese lado (1 Norte, -1 Sur); null si no hay partido.
export const duenoDelArco = (lado) => (estado.lado ? (estado.lado === lado ? 'cheva' : 'ivan') : null)

export function usePartido() {
  return useSyncExternalStore((f) => { conectar(); oyentes.add(f); return () => oyentes.delete(f) }, partido)
}

export function iniciarPartido(ladoCheva) {
  const lado = ladoCheva < 0 ? -1 : 1
  poner({ lado: 0, cheva: 0, ivan: 0 }, true)
  poner({ lado, cheva: 0, ivan: 0 })
  actualizarRed('marcador', { pl: lado, pc: 0, pi: 0 })
  window.dispatchEvent(new Event(EVENTO_CENTRO)) // la pelota va al centro para el saque
}

export function terminarPartido() {
  poner({ ...estado, lado: 0 })
  actualizarRed('marcador', { pl: 0 })
}

export function golDePartido(quien) {
  if (!estado.lado) return
  const campo = quien === 'ivan' ? 'ivan' : 'cheva'
  poner({ ...estado, [campo]: estado[campo] + 1 })
  actualizarRed('marcador', { [campo === 'ivan' ? 'pi' : 'pc']: sumarRed(1) })
}
