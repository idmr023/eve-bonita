import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore'
import Chat from './Chat'
import { db } from '../lib/firebase'
import { esFuturo, resumen } from '../lib/chat'

// El celular de Cheva: un iPhone 12 (cantos planos de aluminio, muesca ancha,
// pantalla de 390 x 844). Sale con la tecla E mostrando los últimos mensajes en
// la pantalla de bloqueo; con un clic se acerca y se abre el chat.

const ANCHO = 390
const ALTO = 844
const MARCO = 14 // bisel negro + canto de aluminio
const TOTAL = [ANCHO + MARCO * 2, ALTO + MARCO * 2]

function usarHora() {
  const [ahora, setAhora] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setAhora(new Date()), 20000)
    return () => clearInterval(id)
  }, [])
  return ahora
}

function usarUltimos() {
  const [mensajes, setMensajes] = useState([])
  useEffect(() => onSnapshot(
    query(collection(db, 'chat_mensajes'), orderBy('creado', 'desc'), limit(6)),
    (snap) => setMensajes(snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((m) => m.creado && !esFuturo(m)).slice(0, 3)),
    (error) => console.warn('No se pudieron leer los últimos mensajes:', error.message),
  ), [])
  return mensajes
}

function Boton({ lado, top, alto }) {
  return <span className="absolute w-[4px] rounded-[2px] bg-gradient-to-b from-[#cfc8f0] to-[#9d94cf]" style={{ [lado]: -3, top, height: alto }} />
}

function BarraEstado({ ahora, clara }) {
  const hora = new Intl.DateTimeFormat('es', { hour: '2-digit', minute: '2-digit' }).format(ahora)
  return (
    <div className={`flex h-[44px] shrink-0 items-center justify-between px-7 text-[15px] font-semibold ${clara ? 'text-white' : 'text-black'}`}>
      <span>{hora}</span>
      <span className="flex items-center gap-1.5">
        <span className="flex items-end gap-[2px]">{[5, 7, 9, 11].map((h) => <i key={h} className="w-[3px] rounded-sm bg-current" style={{ height: h }} />)}</span>
        <span className="text-[12px]">5G</span>
        <span className="relative h-[12px] w-[24px] rounded-[4px] border border-current"><i className="absolute inset-[1.5px] right-[5px] rounded-[2px] bg-current" /></span>
      </span>
    </div>
  )
}

function Bloqueo({ ahora, mensajes }) {
  return (
    <div className="flex h-full flex-col bg-gradient-to-b from-[#3a0a12] via-[#8a1f2e] to-[#ff8fa3] text-white">
      <BarraEstado ahora={ahora} clara />
      <p className="mt-8 text-center text-[20px] first-letter:uppercase">{new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long' }).format(ahora)}</p>
      <p className="text-center text-[88px] font-light leading-none tracking-tight">{new Intl.DateTimeFormat('es', { hour: '2-digit', minute: '2-digit' }).format(ahora)}</p>
      <div className="mt-10 flex flex-col gap-2 px-3">
        {mensajes.length === 0 && (
          <div className="rounded-[22px] bg-white/25 px-4 py-3 backdrop-blur-md">
            <p className="text-[15px] font-semibold">💬 Nuestro chat</p>
            <p className="text-[15px] text-white/85">Todavía no hay mensajes. Escribe el primero 💛</p>
          </div>
        )}
        {mensajes.map((m) => (
          <div key={m.id} className="rounded-[22px] bg-white/25 px-4 py-3 backdrop-blur-md">
            <p className="flex justify-between text-[13px] text-white/75"><span>💬 NUESTRO CHAT</span><span>ahora</span></p>
            <p className="text-[16px] font-semibold">{m.nombre}</p>
            <p className="line-clamp-2 text-[16px] leading-snug text-white/90">{resumen(m)}</p>
          </div>
        ))}
      </div>
      <p className="mt-auto pb-10 text-center text-[17px] font-medium text-white/90">Toca para abrir el chat</p>
    </div>
  )
}

export default function Celular({ etapa, onAbrir, onCerrar }) {
  const ahora = usarHora()
  const mensajes = usarUltimos()
  const [pantalla, setPantalla] = useState(() => [window.innerWidth, window.innerHeight])
  const enChat = etapa === 'chat'

  useEffect(() => {
    const medir = () => setPantalla([window.innerWidth, window.innerHeight])
    const tecla = (e) => {
      const escribiendo = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '') || e.target?.isContentEditable
      if (e.key === 'Escape' || (e.key.toLowerCase() === 'e' && !escribiendo)) onCerrar()
      else if (e.key === 'Enter' && !enChat && !escribiendo) onAbrir()
    }
    window.addEventListener('resize', medir)
    window.addEventListener('keydown', tecla)
    return () => { window.removeEventListener('resize', medir); window.removeEventListener('keydown', tecla) }
  }, [enChat, onAbrir, onCerrar])

  // El teléfono mide siempre lo mismo por dentro; se achica entero para caber en la pantalla.
  const cabe = Math.min(1, (pantalla[1] - 20) / TOTAL[1], (pantalla[0] - 12) / TOTAL[0])
  const chico = cabe * 0.5
  const enMano = { scale: chico, rotate: -7, x: pantalla[0] / 2 - (TOTAL[0] * chico) / 2 - 90, y: pantalla[1] / 2 - (TOTAL[1] * chico) / 2 + 40 }

  return (
    <div className="pointer-events-none fixed inset-0 z-[60] overflow-hidden">
      {enChat && <motion.div className="pointer-events-auto absolute inset-0 bg-noche/55 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={onCerrar} />}
      <motion.div
        role="dialog"
        aria-label={enChat ? 'Chat en el celular' : 'Celular: últimos mensajes'}
        initial={{ ...enMano, y: pantalla[1], rotate: -25 }}
        animate={enChat ? { scale: cabe, rotate: 0, x: 0, y: 0 } : enMano}
        exit={{ ...enMano, y: pantalla[1], rotate: -25 }}
        transition={{ type: 'spring', stiffness: 170, damping: 22 }}
        onClick={enChat ? undefined : onAbrir}
        className={`pointer-events-auto absolute left-1/2 top-1/2 ${enChat ? '' : 'cursor-pointer'}`}
        style={{ width: TOTAL[0], height: TOTAL[1], marginLeft: -TOTAL[0] / 2, marginTop: -TOTAL[1] / 2 }}
      >
        {/* botones: silencio y volumen a la izquierda, encendido a la derecha */}
        <Boton lado="left" top={128} alto={32} />
        <Boton lado="left" top={192} alto={62} />
        <Boton lado="left" top={268} alto={62} />
        <Boton lado="right" top={214} alto={98} />
        {/* canto plano de aluminio (morado) y bisel negro */}
        <div className="absolute inset-0 rounded-[58px] bg-gradient-to-br from-[#d8d2f5] via-[#b7afe6] to-[#8f86c9] shadow-[0_30px_80px_rgba(0,0,0,0.55),inset_0_0_3px_rgba(255,255,255,0.8)]" />
        <div className="absolute inset-[4px] rounded-[54px] bg-black" />
        <div className="absolute overflow-hidden rounded-[44px] bg-black" style={{ inset: MARCO }}>
          {enChat ? (
            <div className="flex h-full flex-col bg-crema">
              <BarraEstado ahora={ahora} />
              <div className="flex shrink-0 items-center justify-between border-b border-rosa-claro bg-white/80 px-4 py-2">
                <button type="button" onClick={onCerrar} className="text-[15px] font-semibold text-[#007aff]">‹ Guardar celular</button>
                <span className="font-display text-[17px] font-bold text-tinta">Nuestro chat</span>
                <span className="w-[110px]" />
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                <Chat flotante celular />
              </div>
              <div className="h-[26px] shrink-0 bg-crema" />
            </div>
          ) : (
            <Bloqueo ahora={ahora} mensajes={mensajes} />
          )}
          {/* muesca: parlante y cámara */}
          <div className="absolute left-1/2 top-0 h-[32px] w-[210px] -translate-x-1/2 rounded-b-[20px] bg-black">
            <i className="absolute left-1/2 top-[9px] h-[6px] w-[52px] -translate-x-1/2 rounded-full bg-[#1c1c1e]" />
            <i className="absolute left-[142px] top-[7px] h-[10px] w-[10px] rounded-full bg-[#101828] ring-1 ring-[#1f2937]" />
          </div>
          {/* barra de inicio */}
          <div className={`pointer-events-none absolute bottom-[8px] left-1/2 h-[5px] w-[134px] -translate-x-1/2 rounded-full ${enChat ? 'bg-black/80' : 'bg-white/90'}`} />
        </div>
      </motion.div>
    </div>
  )
}
