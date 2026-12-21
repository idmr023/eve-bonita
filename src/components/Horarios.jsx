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
  // Tramo que se está arrastrando: { fecha, desde, hasta, liberar }.
  const [arrastre, setArrastre] = useState(null)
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
  useEffect(() => { setArrastre(null); setSel(null) }, [lunes, modo, quien])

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

  // Marca como ocupado (o libera) el tramo de desde a hasta, las dos horas incluidas.
  const marcarTramo = (persona, fecha, desde, hasta, liberar) => {
    const claves = tramo(desde, hasta).map((h) => `${fecha}T${h}`)
    setOcupados((o) => ({
      ...o,
      [persona]: liberar ? o[persona].filter((k) => !claves.includes(k)) : [...new Set([...o[persona], ...claves])],
    }))
    guardarDoc('horarios', persona, { horas: liberar ? arrayRemove(...claves) : arrayUnion(...claves) })
      .catch((e) => console.warn('El horario se guardó solo en este navegador:', e.message))
  }

  // Al soltar el mouse o el dedo se guarda el tramo arrastrado.
  useEffect(() => {
    if (!arrastre) return
    const soltar = () => {
      marcarTramo(quien, arrastre.fecha, arrastre.desde, arrastre.hasta, arrastre.liberar)
      setArrastre(null)
    }
    const cancelar = () => setArrastre(null)
    window.addEventListener('pointerup', soltar)
    window.addEventListener('pointercancel', cancelar)
    return () => {
      window.removeEventListener('pointerup', soltar)
      window.removeEventListener('pointercancel', cancelar)
    }
  }, [arrastre, quien])

  // Si la primera hora ya era tuya, el arrastre libera; si no, ocupa.
  const empezarArrastre = (e, fecha, hora) => {
    if (modo !== 'horario' || !quien || e.button > 0) return
    e.preventDefault()
    // En pantallas táctiles el dedo queda "atrapado" en la primera celda; se suelta para seguirlo.
    try { e.currentTarget.releasePointerCapture(e.pointerId) } catch {}
    const liberar = (ocupados[quien] || []).includes(`${fecha}T${hora}`)
    setArrastre({ fecha, desde: hora, hasta: hora, liberar })
  }

  const moverArrastre = (e) => {
    if (!arrastre) return
    const celda = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-hora]')
    if (celda?.dataset.fecha === arrastre.fecha && celda.dataset.hora !== arrastre.hasta) {
      setArrastre((a) => a && { ...a, hasta: celda.dataset.hora })
    }
  }

  const tocar = (e, fecha, hora) => {
    if (modo === 'plan') {
      setSel(sel?.fecha === fecha && sel?.hora === hora ? null : { fecha, hora })
      return
    }
    // Con teclado (Enter o espacio) se cambia una sola hora.
    if (e.detail === 0 && quien) {
      marcarTramo(quien, fecha, hora, hora, (ocupados[quien] || []).includes(`${fecha}T${hora}`))
    }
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
  const enArrastre = arrastre ? tramo(arrastre.desde, arrastre.hasta) : []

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
              {quien && !arrastre && <>Presiona en la hora en que empiezas a estar ocupado y arrastra hacia abajo hasta la hora en que terminas. Al soltar, ese tramo queda ocupado para <b>{nombreQuien}</b>. Si empiezas sobre una hora ya ocupada, el arrastre la libera.</>}
              {quien && arrastre && <>{arrastre.liberar ? 'Liberando' : 'Ocupando'} <b className="capitalize">{diaLargo(arrastre.fecha)}</b> de <b>{enArrastre[0]}</b> a <b>{enArrastre[enArrastre.length - 1]}</b>. Suelta para guardar.</>}
            </p>
          </div>
        ) : (
          <p className="text-xs text-tinta/60 mb-3">
            {libresSemana > 0 ? 'Toca una hora verde (libres los dos) y escribe el plan.' : 'No quedan horas libres para los dos esta semana.'}
          </p>
        )}

        <div className="overflow-x-auto -mx-1 px-1 select-none" onPointerMove={moverArrastre}>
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
                  const preview = arrastre?.fecha === fecha && enArrastre.includes(hora)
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
                      data-fecha={fecha}
                      data-hora={hora}
                      aria-pressed={modo === 'horario' ? mio : elegida}
                      onPointerDown={(e) => empezarArrastre(e, fecha, hora)}
                      onClick={(e) => tocar(e, fecha, hora)}
                      className={`h-9 rounded-md px-1 text-[10px] leading-tight truncate transition ${preview ? (arrastre.liberar ? 'bg-cancha/70 text-white' : 'bg-rosa text-white') : ESTILOS[estado]}
                        ${modo === 'horario' && quien ? 'touch-none' : ''}
                        ${plan ? 'ring-2 ring-rosa font-semibold' : ''}
                        ${modo === 'horario' && mio && !preview ? 'outline outline-1 -outline-offset-2 outline-rosa' : ''}
                        ${preview ? 'outline outline-2 outline-dashed -outline-offset-2 outline-tinta' : ''}
                        ${elegida ? 'outline outline-2 -outline-offset-2 outline-tinta' : ''}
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
