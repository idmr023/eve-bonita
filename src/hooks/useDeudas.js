import { useCallback, useEffect, useMemo, useState } from 'react'
import { Timestamp, collection, onSnapshot, query, where } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { agregar, borrar, escuchar, guardarDoc } from '../lib/db'
import { claveDia, sinAcentos } from '../lib/chat'
import { NOMBRES } from '../data/contenido'
import { DEUDA_INICIAL, REGLAS } from '../data/deudas'

// Pagos de la deuda de Cheva (colección "pagos_deuda"). Si Firestore no deja
// leer o escribir, se guardan en este navegador.
const LOCAL = 'eve-pagos-deuda'
const leerLocal = () => {
  try { return JSON.parse(localStorage.getItem(LOCAL)) || [] } catch { return [] }
}

// Días en que se vieron (colección "dias_vistos", un documento por día).
const LOCAL_VISTOS = 'eve-dias-vistos'
const leerVistosLocal = () => {
  try { return JSON.parse(localStorage.getItem(LOCAL_VISTOS)) || [] } catch { return [] }
}

const fechaDe = (clave) => {
  const [anio, mes, dia] = clave.split('-').map(Number)
  return new Date(anio, mes - 1, dia)
}
const diaAnterior = (clave) => {
  const f = fechaDe(clave)
  f.setDate(f.getDate() - 1)
  return claveDia(f)
}
// Días ya terminados desde que rigen las reglas (hoy no entra).
function diasCerrados(hoy) {
  const lista = []
  for (let f = fechaDe(REGLAS.desde); claveDia(f) < hoy; f.setDate(f.getDate() + 1)) lista.push(claveDia(f))
  return lista
}
const EL = sinAcentos(NOMBRES.el)
const esDeIvan = (nombre) => sinAcentos(nombre).includes(EL)

export default function useDeudas() {
  const [pagos, setPagos] = useState(leerLocal)
  const [remoto, setRemoto] = useState(false)
  const [vistos, setVistos] = useState(leerVistosLocal)
  const [vistosRemoto, setVistosRemoto] = useState(false)
  // Fotos de Cheva por día; null mientras no se pueda leer el chat (entonces no hay multa).
  const [fotos, setFotos] = useState(null)
  const [hoy, setHoy] = useState(claveDia)

  useEffect(() => escuchar('pagos_deuda', (docs, err) => {
    if (err || !docs) { setRemoto(false); setPagos(leerLocal()); return }
    setRemoto(true)
    setPagos(docs)
  }), [])

  useEffect(() => escuchar('dias_vistos', (docs, err) => {
    if (err || !docs) { setVistosRemoto(false); setVistos(leerVistosLocal()); return }
    setVistosRemoto(true)
    setVistos(docs.filter((d) => d.visto !== false).map((d) => d.id))
  }), [])

  // Las fotos se cuentan solas: las que manda por el chat cualquiera que no sea Iván.
  useEffect(() => {
    const consulta = query(collection(db, 'chat_mensajes'), where('creado', '>=', Timestamp.fromDate(fechaDe(REGLAS.desde))))
    return onSnapshot(consulta, (snap) => {
      const cuenta = {}
      snap.forEach((d) => {
        const m = d.data()
        if (!m.imagen || !m.creado || esDeIvan(m.nombre)) return
        const dia = claveDia(m.creado.toDate())
        cuenta[dia] = (cuenta[dia] || 0) + 1
      })
      setFotos(cuenta)
    }, (err) => { console.warn('Firestore [chat_mensajes]:', err.message); setFotos(null) })
  }, [])

  // Al pasar la medianoche el día de ayer se cierra y entran sus multas.
  useEffect(() => {
    const reloj = setInterval(() => setHoy(claveDia()), 60000)
    return () => clearInterval(reloj)
  }, [])

  const ordenados = useMemo(() => [...pagos].sort((a, b) => (b.creado || 0) - (a.creado || 0)), [pagos])
  const pagado = useMemo(() => pagos.reduce((s, p) => s + (Number(p.coins) || 0), 0), [pagos])

  const multas = useMemo(() => {
    const cerrados = diasCerrados(hoy)
    const diasSinFotos = fotos ? cerrados.filter((d) => (fotos[d] || 0) < REGLAS.fotosPorDia).length : 0
    const diasSinVerse = cerrados.filter((d) => !vistos.includes(d)).length
    const porFotos = diasSinFotos * REGLAS.multaFotos
    const porSinVerse = diasSinVerse * REGLAS.multaSinVerse
    const ayer = diaAnterior(hoy)
    return {
      diasSinFotos,
      diasSinVerse,
      porFotos,
      porSinVerse,
      total: porFotos + porSinVerse,
      fotosHoy: fotos ? fotos[hoy] || 0 : null,
      vistoHoy: vistos.includes(hoy),
      vistoAyer: vistos.includes(ayer),
      // ayer solo se puede corregir si ya regían las reglas
      ayerCuenta: ayer >= REGLAS.desde,
    }
  }, [hoy, fotos, vistos])

  const total = DEUDA_INICIAL + multas.total
  const restante = Math.max(0, total - pagado)

  const guardarLocal = (lista) => {
    localStorage.setItem(LOCAL, JSON.stringify(lista))
    setPagos(lista)
  }

  const pagar = useCallback(async ({ motivo, coins, cantidad = 1, emoji = '🪙' }) => {
    const pago = { motivo, coins, cantidad, emoji, creado: Date.now() }
    if (remoto) {
      try { await agregar('pagos_deuda', pago); return } catch { /* se guarda en local */ }
    }
    guardarLocal([...leerLocal(), { ...pago, id: 'l' + pago.creado }])
  }, [remoto])

  const deshacer = useCallback(async (pago) => {
    if (remoto && !String(pago.id).startsWith('l')) {
      try { await borrar('pagos_deuda', pago.id); return } catch { /* nada */ }
    }
    guardarLocal(leerLocal().filter((p) => p.id !== pago.id))
  }, [remoto])

  // Marca o desmarca que se vieron hoy (o ayer, por si se olvidaron de marcarlo).
  const alternarVisto = useCallback(async (cual = 'hoy') => {
    const dia = cual === 'ayer' ? diaAnterior(claveDia()) : claveDia()
    const visto = !vistos.includes(dia)
    if (vistosRemoto) {
      try { await guardarDoc('dias_vistos', dia, { visto, creado: Date.now() }); return } catch { /* se guarda en local */ }
    }
    const lista = visto ? [...leerVistosLocal(), dia] : leerVistosLocal().filter((d) => d !== dia)
    localStorage.setItem(LOCAL_VISTOS, JSON.stringify(lista))
    setVistos(lista)
  }, [vistos, vistosRemoto])

  return { pagos: ordenados, pagado, restante, total, multas, pagar, deshacer, alternarVisto, remoto }
}
