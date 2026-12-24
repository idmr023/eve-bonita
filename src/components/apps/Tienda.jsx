import { darMonedas, guardarJuego, saldoDe, sumar, useJuego } from '../../lib/juegos'
import { sonarMoneda, sonarNo } from '../../estadio/sonidos'

// Tienda del estadio: con las monedas se compran cosas para el avatar (el otro también las ve)
// y sobres de figuritas. Lo comprado se pone y se quita cuando se quiera.

export const ARTICULOS = [
  { id: 'bufanda', icono: '🧣', nombre: 'Bufanda de la U', precio: 30 },
  { id: 'gorro', icono: '🎅', nombre: 'Gorro navideño', precio: 40 },
  { id: 'lentes', icono: '🕶️', nombre: 'Lentes de sol', precio: 25 },
  { id: 'flotador', icono: '🛟', nombre: 'Flotador', precio: 35 },
  { id: 'corona', icono: '👑', nombre: 'Corona', precio: 80 },
]
const SOBRE = 10

// Lo que lleva puesto un personaje, como texto corto para mandarlo por la red: "bufanda,gorro".
export const puestoDe = (tienda, p) => ARTICULOS.filter((a) => tienda?.[p]?.puesto?.[a.id]).map((a) => a.id).join(',')

export default function Tienda({ personaje }) {
  const tienda = useJuego('tienda')
  const billetera = useJuego('billetera')
  const saldo = saldoDe(billetera, personaje)
  const mio = tienda?.[personaje] || {}

  const comprar = (a) => {
    if (saldo < a.precio) { sonarNo(); return }
    sonarMoneda()
    darMonedas(personaje, -a.precio)
    guardarJuego('tienda', { [personaje]: { tiene: { [a.id]: true }, puesto: { [a.id]: true } } })
  }
  const comprarSobre = () => {
    if (saldo < SOBRE) { sonarNo(); return }
    sonarMoneda()
    darMonedas(personaje, -SOBRE)
    guardarJuego('album', { [personaje]: { sobres: sumar(1) } })
  }

  return (
    <div className="flex h-full flex-col bg-[#fdf3e3] text-tinta">
      <div className="flex shrink-0 items-center justify-between bg-[#8a1f2e] px-4 py-3 text-white">
        <p className="text-[16px] font-bold">Tienda del estadio</p>
        <p className="rounded-full bg-black/25 px-3 py-1 text-[15px] font-bold">{saldo} 🪙</p>
      </div>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
        {ARTICULOS.map((a) => {
          const tengo = !!mio.tiene?.[a.id]
          const puesto = !!mio.puesto?.[a.id]
          return (
            <div key={a.id} className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm">
              <span className="text-[36px] leading-none">{a.icono}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-bold">{a.nombre}</p>
                <p className="text-[12px] text-tinta/50">{tengo ? (puesto ? 'Lo llevas puesto' : 'Guardado') : `${a.precio} 🪙`}</p>
              </div>
              {tengo
                ? <button type="button" onClick={() => guardarJuego('tienda', { [personaje]: { puesto: { [a.id]: !puesto } } })} className={`rounded-full px-4 py-2 text-[13px] font-bold ${puesto ? 'bg-tinta/10' : 'bg-[#8a1f2e] text-white'}`}>{puesto ? 'Quitar' : 'Poner'}</button>
                : <button type="button" onClick={() => comprar(a)} className={`rounded-full px-4 py-2 text-[13px] font-bold ${saldo >= a.precio ? 'bg-dorado' : 'bg-tinta/10 text-tinta/40'}`}>Comprar</button>}
            </div>
          )
        })}
        <div className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm">
          <span className="text-[36px] leading-none">✉️</span>
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-bold">Sobre de figuritas</p>
            <p className="text-[12px] text-tinta/50">{SOBRE} 🪙 · trae 3 figuritas</p>
          </div>
          <button type="button" onClick={comprarSobre} className={`rounded-full px-4 py-2 text-[13px] font-bold ${saldo >= SOBRE ? 'bg-dorado' : 'bg-tinta/10 text-tinta/40'}`}>Comprar</button>
        </div>
        <p className="px-2 pt-2 text-center text-[12px] text-tinta/50">Se ganan monedas con goles, penales, tesoros, trivia y la coreografía.</p>
      </div>
    </div>
  )
}
