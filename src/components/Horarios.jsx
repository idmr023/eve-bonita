import { Fragment, useEffect, useMemo, useState } from 'react'
import { arrayRemove, arrayUnion } from 'firebase/firestore'
import { escuchar, guardarDoc } from '../lib/db'

export const HORAS = Array.from({ length: 15 }, (_, i) => String(i + 8).padStart(2, '0') + ':00')
export const PERSONAS = [
  { id: 'ivan', nombre: 'Iván' },
  { id: 'cheva', nombre: 'Cheva' },
]

const QUIEN_KEY = 'eve-horario-quien'

const ESTILOS = {
  libre: 'bg-cancha text-white',
  uno: 'bg-rosa-claro text-tinta',
  ambos: 'bg-tinta/20 text-tinta/70',
}

const pad = (n) => String(n).padStart(2, '0')
const aClave = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

function lunesDe(fecha) {
  const d = new Date(fecha)
  d.setHours(12, 0, 0, 0)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d
}

function leerQuien() {
  try {
    const guardado = localStorage.getItem(QUIEN_KEY)
    return PERSONAS.some((p) => p.id === guardado) ? guardado : ''
  } catch {
    return ''
  }
}

// Horas ocupadas de cada uno, como "2026-11-24T18:00".
function leerOcupados() {
  try {
    const saved = JSON.parse(localStorage.getItem('eve-ocupados'))
    if (Array.isArray(saved?.ivan) && Array.isArray(saved?.cheva)) return saved
  } catch {}
  return { ivan: [], cheva: [] }
}

const diaCorto = (d) => d.toLocaleDateString('es-PE', { weekday: 'short' })
const diaLargo = (fecha) => new Date(fecha + 'T12:00:00').toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' })

export default function Horarios({ planes = [], onPlan }) {
  const [lunes, setLunes] = useState(() => lunesDe(new Date()))
  const [quien, setQuien] = useState(leerQuien)
  const [modo, setModo] = useState('horario')
  const [ocupados, setOcupados] = useState(leerOcupados)
  const [inicio, setInicio] = useState(null) // { fecha, hora }: primer clic del tramo
  const [encima, setEncima] = useState(null) // hora bajo el puntero, para ver el tramo
  const [sel, setSel] = useState(null) // { fecha, hora }: celda elegida para un plan
  const [tituloPlan, setTituloPlan] = useState('')
  const [prioridad, setPrioridad] = useState('media')

  // Los horarios se comparten en Firestore (horarios/ivan y horarios/cheva).
  // Si no hay permiso, quedan solo en este navegador.
  useEffect(() => escuchar('horarios', (docs) => {
    if (!docs) return
    setOcupados((previo) => {
      const nuevo = { ...previo }
      docs.forEach((d) => { if (d.id in nuevo && Array.isArray(d.horas)) nuevo[d.id] = d.horas })
      return nuevo
    })
  }), [])

  useEffect(() => {
    try { localStorage.setItem('eve-ocupados', JSON.stringify(ocupados)) } catch {}
  }, [ocupados])

  // Un tramo a medias no se arrastra al cambiar de semana, de modo o de persona.
  useEffect(() => { setInicio(null); setSel(null) }, [lunes, modo, quien])

  const dias = useMemo(() => Array.from({ length: 7 }, (_, i) => {
    const d = new Date(lunes)
    d.setDate(d.getDate() + i)
    return d
  }), [lunes])
  const hoy = aClave(new Date())

  const planesPorCelda = useMemo(() => {
    const map = {}
    planes.forEach((p) => { if (!p.hecho && p.fecha && p.hora) (map[`${p.fecha}T${p.hora}`] ??= []).push(p.titulo) })
    return map
  }, [planes])

  const ocupadoPor = (clave) => PERSONAS.filter((p) => (ocupados[p.id] || []).includes(clave))

  const libresSemana = dias.reduce(
    (n, d) => n + HORAS.filter((h) => ocupadoPor(`${aClave(d)}T${h}`).length === 0).length,
    0,
  )

  const elegirQuien = (id) => {
    setQuien(id)
    try { localStorage.setItem(QUIEN_KEY, id) } catch { /* se recuerda solo en esta visita */ }
  }

  const tramo = (desde, hasta) => {
    const [a, b] = [HORAS.indexOf(desde), HORAS.indexOf(hasta)].sort((x, y) => x - y)
    return HORAS.slice(a, b + 1)
  }

  // Marca como ocupado el tramo de inicio a fin (las dos horas incluidas).
  // Si todo el tramo ya estaba ocupado, lo libera.
  const marcarTramo = (persona, fecha, desde, hasta) => {
    const claves = tramo(desde, hasta).map((h) => `${fecha}T${h}`)
    const liberar = claves.every((k) => (ocupados[persona] || []).includes(k))
    setOcupados((o) => ({
      ...o,
      [persona]: liberar ? o[persona].filter((k) => !claves.includes(k)) : [...new Set([...o[persona], ...claves])],
    }))
    guardarDoc('horarios', persona, { horas: liberar ? arrayRemove(...claves) : arrayUnion(...claves) })
      .catch((e) => console.warn('El horario se guardó solo en este navegador:', e.message))
  }

  const tocar = (fecha, hora) => {
    if (modo === 'plan') {
      setSel(sel?.fecha === fecha && sel?.hora === hora ? null : { fecha, hora })
      return
    }
    if (!quien) return
    if (!inicio || inicio.fecha !== fecha) { setInicio({ fecha, hora }); return }
    marcarTramo(quien, fecha, inicio.hora, hora)
    setInicio(null)
  }

  const agregarPlan = (e) => {
    e.preventDefault()
    if (!tituloPlan.trim() || !sel) return
    onPlan?.({ titulo: tituloPlan.trim(), prior: prioridad, fecha: sel.fecha, hora: sel.hora, categoria: 'citas', hecho: false })
    setTituloPlan('')
    setSel(null)
  }

  const moverSemana = (n) => setLunes((l) => { const d = new Date(l); d.setDate(d.getDate() + 7 * n); return d })
  const domingo = dias[6]
  const rango = `${lunes.toLocaleDateString('es-PE', { day: 'numeric', month: 'short' })} – ${domingo.toLocaleDateString('es-PE', { day: 'numeric', month: 'short', year: 'numeric' })}`
  const pestana = (id) => `flex-1 rounded-full px-3 py-2 text-xs font-bold transition ${modo === id ? 'bg-tinta text-white' : 'text-tinta/60 hover:text-tinta'}`
  const nombreQuien = PERSONAS.find((p) => p.id === quien)?.nombre
  const enPreview = inicio && encima ? tramo(inicio.hora, encima) : []

  return (
    <section id="horarios" className="relative py-14 px-4 max-w-6xl mx-auto">
      <div className="text-center mb-8">
        <p className="font-hand text-2xl text-rosa">para encontrarnos</p>
        <h2 className="font-display font-bold text-4xl md:text-5xl">Nuestros horarios</h2>
        <p className="font-ui text-tinta/60 mt-2">Marca cuándo estás ocupado y mira en verde las horas libres de los dos</p>
      </div>

      <div className="bg-white rounded-[20px] border border-rosa-claro p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2">
            <button type="button" aria-label="Semana anterior" onClick={() => moverSemana(-1)} className="w-8 h-8 rounded-full border hover:bg-rosa-claro/40">‹</button>
            <div className="font-display font-bold capitalize min-w-[11rem] text-center">{rango}</div>
            <button type="button" aria-label="Semana siguiente" onClick={() => moverSemana(1)} className="w-8 h-8 rounded-full border hover:bg-rosa-claro/40">›</button>
            <button type="button" onClick={() => setLunes(lunesDe(new Date()))} className="rounded-full border px-3 py-1 text-xs font-semibold hover:bg-rosa-claro/40">hoy</button>
          </div>
          <div className="flex rounded-full bg-crema p-1 w-full sm:w-auto sm:min-w-[300px]" role="tablist" aria-label="Qué quieres hacer">
            <button type="button" role="tab" aria-selected={modo === 'horario'} onClick={() => setModo('horario')} className={pestana('horario')}>🕒 Mi horario</button>
            <button type="button" role="tab" aria-selected={modo === 'plan'} onClick={() => setModo('plan')} className={pestana('plan')}>💕 Agendar plan</button>
          </div>
        </div>

        {modo === 'horario' ? (
          <div className="mb-3">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-xs font-semibold text-tinta/70">Soy</span>
              {PERSONAS.map((p) => (
                <button key={p.id} type="button" aria-pressed={quien === p.id} onClick={() => elegirQuien(p.id)}
                  className={`rounded-full border px-3 py-1 text-xs font-bold transition ${quien === p.id ? 'bg-rosa text-white border-rosa' : 'bg-white text-tinta/70 border-rosa-claro hover:bg-rosa-claro/40'}`}>
                  {p.nombre}
                </button>
              ))}
            </div>
            <p className="text-xs text-tinta/60" aria-live="polite">
              {!quien && 'Primero elige quién eres.'}
              {quien && !inicio && <>Toca la hora de <b>inicio</b> y luego la hora de <b>fin</b> del mismo día: ese tramo queda ocupado para <b>{nombreQuien}</b>. Si el tramo ya estaba ocupado, se libera.</>}
              {quien && inicio && (
                <>
                  Inicio: <b className="capitalize">{diaLargo(inicio.fecha)}</b>, <b>{inicio.hora}</b>. Ahora toca la hora de fin de ese día.{' '}
                  <button type="button" onClick={() => setInicio(null)} className="underline text-rosa font-semibold">cancelar</button>
                </>
              )}
            </p>
          </div>
        ) : (
          <p className="text-xs text-tinta/60 mb-3">
            {libresSemana > 0 ? 'Toca una hora verde (libres los dos) y escribe el plan.' : 'No quedan horas libres para los dos esta semana.'}
          </p>
        )}

        <div className="overflow-x-auto -mx-1 px-1" onMouseLeave={() => setEncima(null)}>
          <div className="grid min-w-[640px] gap-1" style={{ gridTemplateColumns: '3.25rem repeat(7, minmax(0, 1fr))' }}>
            <div />
            {dias.map((d) => {
              const clave = aClave(d)
              return (
                <div key={clave} className={`text-center pb-1 ${clave === hoy ? 'text-rosa' : 'text-tinta/70'}`}>
                  <div className="text-[11px] font-semibold uppercase">{diaCorto(d)}</div>
                  <div className="font-display font-bold text-lg leading-none">{d.getDate()}</div>
                </div>
              )
            })}

            {HORAS.map((hora) => (
              <Fragment key={hora}>
                <div className="text-[11px] text-tinta/60 text-right pr-1 self-center">{hora}</div>
                {dias.map((d) => {
                  const fecha = aClave(d)
                  const clave = `${fecha}T${hora}`
                  const quienes = ocupadoPor(clave)
                  const estado = quienes.length === 2 ? 'ambos' : quienes.length === 1 ? 'uno' : 'libre'
                  const plan = planesPorCelda[clave]?.[0]
                  const mio = quienes.some((p) => p.id === quien)
                  const esInicio = inicio?.fecha === fecha && inicio?.hora === hora
                  const preview = inicio?.fecha === fecha && enPreview.includes(hora)
                  const elegida = sel?.fecha === fecha && sel?.hora === hora
                  const bloqueada = modo === 'plan' ? estado !== 'libre' : !quien
                  const detalle = plan || (estado === 'libre' ? 'libre' : estado === 'ambos' ? 'los dos ocupados' : `ocupado: ${quienes[0].nombre}`)
                  return (
                    <button
                      key={clave}
                      type="button"
                      disabled={bloqueada}
                      title={`${hora} • ${detalle}`}
                      aria-label={`${diaLargo(fecha)}, ${hora}: ${detalle}`}
                      aria-pressed={modo === 'horario' ? esInicio : elegida}
                      onClick={() => tocar(fecha, hora)}
                      onMouseEnter={() => setEncima(inicio?.fecha === fecha ? hora : null)}
                      className={`h-9 rounded-md px-1 text-[10px] leading-tight truncate transition ${ESTILOS[estado]}
                        ${plan ? 'ring-2 ring-rosa font-semibold' : ''}
                        ${modo === 'horario' && mio && !preview && !esInicio ? 'outline outline-1 -outline-offset-2 outline-rosa' : ''}
                        ${preview && !esInicio ? 'outline outline-2 outline-dashed -outline-offset-2 outline-tinta' : ''}
                        ${esInicio || elegida ? 'outline outline-2 -outline-offset-2 outline-tinta' : ''}
                        ${bloqueada ? 'cursor-not-allowed opacity-50' : 'hover:brightness-95'}`}
                    >
                      {plan || ''}
                    </button>
                  )
                })}
              </Fragment>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-tinta/60 mt-3">
          <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-cancha" /> libres los dos</span>
          <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-rosa-claro border border-rosa" /> uno ocupado</span>
          <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-tinta/30" /> los dos ocupados</span>
          <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full ring-2 ring-rosa" /> plan agendado</span>
          <span className="ml-auto font-semibold text-cancha">{libresSemana} h libres para los dos esta semana</span>
        </div>

        {modo === 'plan' && sel && (
          <form onSubmit={agregarPlan} className="mt-3 pt-3 border-t border-rosa-claro/40">
            <p className="mb-2 text-sm">
              <span className="font-semibold">Plan para el</span> <span className="font-display font-bold text-rosa capitalize">{diaLargo(sel.fecha)}</span>{' '}
              <span className="font-semibold">a las</span> <span className="font-display font-bold text-rosa">{sel.hora}</span>
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                autoFocus
                value={tituloPlan}
                onChange={(e) => setTituloPlan(e.target.value)}
                placeholder="¿qué harán?"
                aria-label="Título del plan"
                className="flex-1 min-w-[150px] bg-crema border border-rosa-claro rounded-full px-4 py-2 outline-none focus:border-rosa"
              />
              <select value={prioridad} onChange={(e) => setPrioridad(e.target.value)} aria-label="Prioridad" className="bg-crema border border-rosa-claro rounded-full px-3 py-2 outline-none focus:border-rosa">
                <option value="alta">alta</option>
                <option value="media">media</option>
                <option value="baja">baja</option>
              </select>
              <button type="submit" disabled={!tituloPlan.trim()} className="bg-rosa text-white px-5 py-2 rounded-full font-bold hover:bg-rosa/90 disabled:opacity-50">agendar</button>
            </div>
          </form>
        )}
      </div>
    </section>
  )
}
