import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Compass, MessageCircle } from 'lucide-react'
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore'
import Chat from './Chat'
import Mapa from './Mapa'
import Penales from './apps/Penales'
import Tesoro from './apps/Tesoro'
import Cine from './apps/Cine'
import Album from './apps/Album'
import Camara from './apps/Camara'
import Ritmo from './apps/Ritmo'
import Trivia from './apps/Trivia'
import Tienda from './apps/Tienda'
import Logros from './apps/Logros'
import { saldoDe, useJuego } from '../lib/juegos'
import { db } from '../lib/firebase'
import { esFuturo, resumen } from '../lib/chat'

// El celular de Cheva: un iPhone 12 (cantos planos de aluminio, muesca ancha,
// pantalla de 390 x 844). Sale con la tecla E mostrando los últimos mensajes en
// la pantalla de bloqueo; con un clic se acerca y muestra el menú con sus apps:
// el chat y la brújula (un mapa de dónde está la otra persona).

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
      <p className="mt-auto pb-10 text-center text-[17px] font-medium text-white/90">Toca para desbloquear</p>
    </div>
  )
}

const APPS = [
  { id: 'chat', nombre: 'Chat', titulo: 'Nuestro chat', Icono: MessageCircle, fondo: 'from-[#5df777] to-[#0cbd2a]' },
  { id: 'mapa', nombre: 'Brújula', titulo: 'Brújula', Icono: Compass, fondo: 'from-[#3a3f5c] to-[#11132a]' },
  { id: 'penales', nombre: 'Penales', titulo: 'Penales', emoji: '🥅', fondo: 'from-[#3fae6b] to-[#0f5a31]', App: Penales },
  { id: 'tesoro', nombre: 'Tesoro', titulo: 'Búsqueda del tesoro', emoji: '🎁', fondo: 'from-[#7b5cff] to-[#3a1d8a]', App: Tesoro },
  { id: 'cine', nombre: 'Cine', titulo: 'Cine', emoji: '🎬', fondo: 'from-[#454a5e] to-[#14151f]', App: Cine },
  { id: 'album', nombre: 'Álbum', titulo: 'Figuritas', emoji: '📒', fondo: 'from-[#ffd76a] to-[#e89a1c]', App: Album },
  { id: 'camara', nombre: 'Cámara', titulo: 'Cámara', emoji: '📸', fondo: 'from-[#dfe3ea] to-[#8d95a5]', App: Camara },
  { id: 'ritmo', nombre: 'Barra', titulo: 'Coreografía', emoji: '🥁', fondo: 'from-[#c22f45] to-[#5a0c1a]', App: Ritmo },
  { id: 'trivia', nombre: 'Trivia', titulo: 'Trivia de pareja', emoji: '🧠', fondo: 'from-[#5b8cff] to-[#1b2a6a]', App: Trivia },
  { id: 'tienda', nombre: 'Tienda', titulo: 'Tienda', emoji: '🧣', fondo: 'from-[#ff9db0] to-[#c2476a]', App: Tienda },
  { id: 'logros', nombre: 'Trofeos', titulo: 'Trofeos', emoji: '🏆', fondo: 'from-[#f5d67b] to-[#a8791a]', App: Logros },
]

// Pantalla de inicio: las apps del celular.
function Inicio({ ahora, onApp, personaje }) {
  const billetera = useJuego('billetera')
  return (
    <div className="flex h-full flex-col bg-gradient-to-b from-[#3a0a12] via-[#8a1f2e] to-[#ff8fa3] text-white">
      <BarraEstado ahora={ahora} clara />
      <div className="mt-10 grid grid-cols-4 gap-y-6 px-6">
        {APPS.map(({ id, nombre, Icono, emoji, fondo }) => (
          <button key={id} type="button" onClick={() => onApp(id)} className="flex flex-col items-center gap-1.5">
            <span className={`grid h-[64px] w-[64px] place-items-center rounded-[16px] bg-gradient-to-b ${fondo} shadow-lg transition active:scale-90`}>
              {Icono ? <Icono size={38} strokeWidth={2} color={id === 'mapa' ? '#ff5d73' : '#ffffff'} /> : <span className="text-[34px] leading-none">{emoji}</span>}
            </span>
            <span className="text-[13px] font-medium drop-shadow">{nombre}</span>
          </button>
        ))}
      </div>
      <p className="mt-auto pb-12 text-center text-[15px] font-semibold drop-shadow">Tus monedas: {saldoDe(billetera, personaje)} 🪙</p>
    </div>
  )
}

// ctx: lo que necesitan las apps: { estado, lugar, personaje, fotos, planes, selfie }
// appInicial: con qué app abre (la barrita del chat lo abre directo en 'chat').
export default function Celular({ etapa, onAbrir, onCerrar, ctx, appInicial = 'menu' }) {
  const { estado, lugar, personaje } = ctx
  const ahora = usarHora()
  const mensajes = usarUltimos()
  // Con el celular acercado: 'menu' (pantalla de inicio), 'chat' o 'mapa'.
  const [app, setApp] = useState(appInicial)
  const abierta = APPS.find((a) => a.id === app)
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
        aria-label={enChat ? (abierta ? `${abierta.titulo} en el celular` : 'Celular: menú') : 'Celular: últimos mensajes'}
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
          {enChat && !abierta ? (
            <Inicio ahora={ahora} onApp={setApp} personaje={personaje} />
          ) : enChat ? (
            <div className="flex h-full flex-col bg-crema">
              <BarraEstado ahora={ahora} />
              <div className="flex shrink-0 items-center justify-between border-b border-rosa-claro bg-white/80 px-4 py-2">
                <button type="button" onClick={() => setApp('menu')} className="w-[80px] text-left text-[15px] font-semibold text-[#007aff]">‹ Inicio</button>
                <span className="font-display text-[17px] font-bold text-tinta">{abierta.titulo}</span>
                <button type="button" onClick={onCerrar} className="w-[80px] text-right text-[15px] font-semibold text-[#007aff]">Guardar</button>
              </div>
              <div className={`relative min-h-0 flex-1 overscroll-contain ${app === 'chat' ? 'overflow-y-auto' : 'overflow-hidden'}`}>
                {app === 'chat' ? <Chat flotante celular /> : app === 'mapa' ? <Mapa estado={estado} lugar={lugar} personaje={personaje} /> : <abierta.App {...ctx} />}
              </div>
              <div className={`h-[26px] shrink-0 ${app === 'chat' ? 'bg-crema' : 'bg-black'}`} />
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
          <div className={`pointer-events-none absolute bottom-[8px] left-1/2 h-[5px] w-[134px] -translate-x-1/2 rounded-full ${enChat && app === 'chat' ? 'bg-black/80' : 'bg-white/90'}`} />
        </div>
      </motion.div>
    </div>
  )
}
