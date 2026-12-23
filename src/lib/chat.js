export const NOMBRE_KEY = 'eve-bonita-chat-nombre'
export const VISTO_KEY = 'eve-bonita-chat-visto'
export const MAX_NOMBRE = 40

export function leerNombre() {
  try {
    return (localStorage.getItem(NOMBRE_KEY) || '').trim().slice(0, MAX_NOMBRE)
  } catch (error) {
    console.warn('No se pudo recuperar el nombre del chat:', error)
    return ''
  }
}

// Marca de tiempo (ms) del último mensaje que este navegador ya mostró.
export function leerVisto() {
  try {
    return Number(localStorage.getItem(VISTO_KEY)) || 0
  } catch (error) {
    console.warn('No se pudo recuperar el último mensaje visto:', error)
    return 0
  }
}

export function guardarVisto(ms) {
  try {
    localStorage.setItem(VISTO_KEY, String(ms))
  } catch (error) {
    console.warn('No se pudo guardar el último mensaje visto:', error)
  }
}

let contexto

// Dos notas cortas. El navegador puede bloquear el sonido si aún no hubo interacción.
export function sonarAviso() {
  try {
    const Audio = window.AudioContext || window.webkitAudioContext
    if (!Audio) return
    contexto ??= new Audio()
    if (contexto.state === 'suspended') contexto.resume().catch(() => {})
    const inicio = contexto.currentTime
    ;[880, 1175].forEach((frecuencia, i) => {
      const t = inicio + i * 0.14
      const oscilador = contexto.createOscillator()
      const volumen = contexto.createGain()
      oscilador.type = 'sine'
      oscilador.frequency.value = frecuencia
      volumen.gain.setValueAtTime(0.0001, t)
      volumen.gain.exponentialRampToValueAtTime(0.15, t + 0.02)
      volumen.gain.exponentialRampToValueAtTime(0.0001, t + 0.25)
      oscilador.connect(volumen).connect(contexto.destination)
      oscilador.start(t)
      oscilador.stop(t + 0.27)
    })
  } catch (error) {
    console.warn('No se pudo reproducir el aviso del chat:', error)
  }
}

// Un mensaje programado (`mostrar`) cuenta desde que se muestra, no desde que se escribió.
// Los que aún no tienen fecha del servidor se están enviando ahora mismo.
export function msEfectivo(mensaje) {
  if (mensaje.mostrar) return mensaje.mostrar.toMillis()
  return mensaje.creado ? mensaje.creado.toMillis() : Date.now()
}

export function esFuturo(mensaje, ahora = Date.now()) {
  return !!mensaje.mostrar && mensaje.mostrar.toMillis() > ahora
}

export function resumen(mensaje) {
  return mensaje.texto || (mensaje.imagen ? '📷 Foto' : mensaje.audio ? '🎤 Nota de voz' : '')
}

// Fecha local en formato AAAA-MM-DD.
export function claveDia(fecha = new Date()) {
  const mes = String(fecha.getMonth() + 1).padStart(2, '0')
  const dia = String(fecha.getDate()).padStart(2, '0')
  return `${fecha.getFullYear()}-${mes}-${dia}`
}

export function sinAcentos(texto) {
  return (texto || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

export function avisosDisponibles() {
  return typeof window !== 'undefined' && 'Notification' in window
}

// Aviso del sistema solo si la pestaña no está a la vista y hay permiso.
// Sin service worker no llega con el navegador cerrado.
export function notificar(titulo, cuerpo) {
  try {
    if (!avisosDisponibles() || Notification.permission !== 'granted') return
    if (document.visibilityState === 'visible') return
    const aviso = new Notification(titulo, { body: cuerpo, tag: 'eve-bonita-chat', icon: `${import.meta.env.BASE_URL}foto_personaje.jpg` })
    aviso.onclick = () => {
      window.focus()
      aviso.close()
    }
  } catch (error) {
    console.warn('No se pudo mostrar la notificación:', error)
  }
}

const LLUVIAS = [
  { patron: /aniversario/, emojis: ['💍', '❤️', '💕', '✨'] },
  { patron: /feliz cumple|cumpleanos/, emojis: ['🎂', '🎉', '🎁', '🎈'] },
  { patron: /🎉|🥳|felicidades|felicitaciones/, emojis: ['🎉', '🎊', '✨', '🥳'] },
  { patron: /te amo|te quiero|te adoro|❤️|💖|😍|🥰/, emojis: ['❤️', '💕', '💖', '💘'] },
]

// Emojis que deben llover para un texto, o null si no toca lluvia.
export function lluviaPara(texto) {
  const limpio = sinAcentos(texto)
  if (!limpio) return null
  return LLUVIAS.find(({ patron }) => patron.test(limpio))?.emojis || null
}

// Texto que deben escribir los fuegos artificiales para un mensaje, o null si no toca.
export function fuegosPara(texto) {
  return /te amo|te quiero|siempre juntos/.test(sinAcentos(texto) || '') ? 'SIEMPRE JUNTOS' : null
}

export const PREGUNTAS = [
  '¿Cuál es tu recuerdo favorito de nosotros?',
  '¿Qué fue lo primero que pensaste de mí?',
  '¿Qué lugar del mundo te gustaría conocer conmigo?',
  '¿Qué canción te recuerda a nosotros?',
  '¿Cuál ha sido nuestra mejor cita hasta ahora?',
  '¿Qué es algo pequeño que hago y que te hace feliz?',
  '¿Qué comida nos falta probar juntos?',
  '¿Cómo sería nuestro día perfecto?',
  '¿Qué sueño te gustaría que cumpliéramos juntos este año?',
  '¿En qué momento supiste que te gustaba?',
  '¿Qué película veríamos esta noche si pudieras elegir?',
  '¿Qué te hace reír siempre?',
  '¿Qué es lo que más admiras de mí?',
  '¿Cuál es tu forma favorita de recibir cariño?',
  '¿Qué te gustaría que hiciéramos más seguido?',
  '¿Qué tradición te gustaría que tuviéramos?',
  '¿Qué apodo cariñoso te gusta más?',
  '¿Cuál es el mejor regalo que has recibido?',
  '¿Cómo te imaginas que seremos dentro de diez años?',
  '¿Qué plan sencillo te hace feliz un domingo?',
  '¿Qué te gustaría aprender juntos?',
  '¿Cuál es tu postre favorito para compartir?',
  '¿Qué momento de esta semana te hizo sonreír?',
  '¿Qué te preocupa últimamente y cómo puedo ayudarte?',
  '¿Qué es algo que nunca te he preguntado?',
  '¿A qué concierto te gustaría ir conmigo?',
  '¿Qué foto nuestra es tu favorita?',
  '¿Qué es lo más romántico que podría hacer por ti?',
  '¿Qué palabra nos describe como pareja?',
  '¿Qué es lo que más extrañas cuando no estamos juntos?',
  '¿Qué aventura loca te animarías a vivir conmigo?',
  '¿Qué te gustaría decirme y aún no me has dicho?',
  '¿Cuál es tu estación del año favorita y por qué?',
  '¿Qué serie veríamos de principio a fin?',
  '¿Qué te hace sentir en paz?',
  '¿Qué meta tuya puedo apoyar más?',
  '¿Cuál fue el día más divertido que pasamos juntos?',
  '¿Qué es algo que te gustaría que celebráramos?',
  '¿Qué tres cosas pondrías en nuestra lista de deseos?',
  '¿Por qué das gracias hoy?',
]

// La misma pregunta para los dos durante todo el día.
export function preguntaDe(fecha = new Date()) {
  const dias = Math.floor(Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()) / 86400000)
  return PREGUNTAS[dias % PREGUNTAS.length]
}
