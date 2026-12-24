// Sonidos hechos con Web Audio (sin archivos): pasos, clics, puertas, salto y monedas.
// El navegador solo deja sonar después de un toque o una tecla; antes, no suena nada.

let ctx = null
let ruidoBuf = null
let amb = null
let mundo = null
const CAPAS_MUNDO = ['portal', 'sala', 'viento', 'mar', 'fuego', 'agua']
// La tele del palco: suena como el estadio, pero bajito. Editable aquí, Iván.
export const TELE_SONIDO = {
  volumen: 0.35, // 0 = muda, 1 = tan fuerte como estar en la tribuna
  alcance: 9, // a qué distancia de la tele deja de oírse
}

let silencio = typeof localStorage !== 'undefined' && localStorage.getItem('eve-silencio') === '1'

export const estaEnSilencio = () => silencio
export function ponerSilencio(v) {
  silencio = v
  if (v && amb) {
    amb.salida.gain.setTargetAtTime(0, ctx.currentTime, 0.1)
    amb.tele.gain.setTargetAtTime(0, ctx.currentTime, 0.1)
  }
  if (v && mundo) for (const k of CAPAS_MUNDO) mundo[k].gain.setTargetAtTime(0, ctx.currentTime, 0.1)
  localStorage.setItem('eve-silencio', v ? '1' : '0')
}

function audio() {
  if (silencio || typeof window === 'undefined') return null
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext
    if (!C) return null
    ctx = new C()
  }
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}

function ruido(c) {
  if (!ruidoBuf) {
    ruidoBuf = c.createBuffer(1, Math.floor(c.sampleRate * 0.5), c.sampleRate)
    const d = ruidoBuf.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  return ruidoBuf
}

function envolvente(c, t, volumen, ataque, duracion) {
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(volumen, t + ataque)
  g.gain.exponentialRampToValueAtTime(0.0001, t + duracion)
  g.connect(c.destination)
  return g
}

function golpeDeRuido({ tipo = 'lowpass', frecuencia = 1000, q = 1, volumen = 0.2, duracion = 0.12, velocidad = 1, barrido }) {
  const c = audio()
  if (!c) return
  const t = c.currentTime
  const src = c.createBufferSource()
  src.buffer = ruido(c)
  src.playbackRate.value = velocidad
  const f = c.createBiquadFilter()
  f.type = tipo
  f.frequency.setValueAtTime(frecuencia, t)
  if (barrido) f.frequency.exponentialRampToValueAtTime(barrido, t + duracion)
  f.Q.value = q
  src.connect(f).connect(envolvente(c, t, volumen, 0.008, duracion))
  src.start(t, Math.random() * 0.2)
  src.stop(t + duracion + 0.05)
}

function tono(frecuencias, { forma = 'sine', volumen = 0.12, nota = 0.08, separacion = 0.07 } = {}) {
  const c = audio()
  if (!c) return
  frecuencias.forEach((fr, i) => {
    const t = c.currentTime + i * separacion
    const o = c.createOscillator()
    o.type = forma
    o.frequency.setValueAtTime(fr, t)
    o.connect(envolvente(c, t, volumen, 0.005, nota))
    o.start(t)
    o.stop(t + nota + 0.05)
  })
}

// Pasos: en el pasto suenan sordos; en los salones, más secos.
export function sonarPaso(superficie = 'pasto', corre = false) {
  const v = corre ? 1.25 : 1
  if (superficie === 'pasto') {
    golpeDeRuido({ tipo: 'lowpass', frecuencia: 700 + Math.random() * 300, q: 0.8, volumen: 0.16 * v, duracion: 0.13, velocidad: 0.7 + Math.random() * 0.3 })
  } else {
    golpeDeRuido({ tipo: 'bandpass', frecuencia: 1500 + Math.random() * 500, q: 2.5, volumen: 0.22 * v, duracion: 0.07, velocidad: 0.9 + Math.random() * 0.3 })
  }
}

export const sonarSalto = () => golpeDeRuido({ tipo: 'bandpass', frecuencia: 500, barrido: 1400, q: 1.5, volumen: 0.12, duracion: 0.18 })
export const sonarAterrizaje = (superficie) => { sonarPaso(superficie, true); setTimeout(() => sonarPaso(superficie), 40) }
export const sonarClic = () => tono([880, 1320], { volumen: 0.09, nota: 0.07, separacion: 0.05 })
export const sonarNo = () => tono([220, 180], { forma: 'triangle', volumen: 0.08, nota: 0.09, separacion: 0.08 })
export const sonarPuerta = () => golpeDeRuido({ tipo: 'lowpass', frecuencia: 300, barrido: 2400, q: 0.7, volumen: 0.22, duracion: 0.45, velocidad: 0.5 })
export const sonarMoneda = () => tono([988, 1319, 1976], { forma: 'square', volumen: 0.05, nota: 0.12, separacion: 0.07 })
export const sonarTele = () => tono([660, 990], { forma: 'triangle', volumen: 0.07, nota: 0.06, separacion: 0.04 })
export const sonarPatada = (fuerte) => golpeDeRuido({ tipo: 'lowpass', frecuencia: fuerte ? 420 : 300, barrido: 90, q: 1.2, volumen: fuerte ? 0.5 : 0.3, duracion: 0.16, velocidad: 0.6 })
export const sonarRebote = (v = 1) => golpeDeRuido({ tipo: 'lowpass', frecuencia: 260, barrido: 110, q: 1, volumen: 0.18 * Math.min(1, v), duracion: 0.09, velocidad: 0.5 })
export const sonarGol = () => tono([523, 659, 784, 1047], { forma: 'triangle', volumen: 0.09, nota: 0.22, separacion: 0.11 })

// --- Ambiente de tribuna: murmullo de la gente, hecho con ruido filtrado en bucle ---
// Solo arranca después del primer toque o tecla (antes el navegador no deja sonar).
let huboGesto = false
if (typeof window !== 'undefined') {
  const marcar = () => { huboGesto = true }
  window.addEventListener('pointerdown', marcar, { once: true })
  window.addEventListener('keydown', marcar, { once: true })
}

function crearAmbiente(c) {
  // 5 s de ruido grave, con el final fundido sobre el principio para que el bucle no haga clic.
  const n = Math.floor(c.sampleRate * 5)
  const f = Math.floor(c.sampleRate * 0.4)
  const buf = c.createBuffer(2, n, c.sampleRate)
  for (let canal = 0; canal < 2; canal++) {
    const x = new Float32Array(n + f)
    let ult = 0
    for (let i = 0; i < x.length; i++) {
      ult = (ult + 0.03 * (Math.random() * 2 - 1)) / 1.03
      x[i] = ult * 9
    }
    const d = buf.getChannelData(canal)
    for (let i = 0; i < n; i++) d[i] = i < f ? x[i] * (i / f) + x[n + i] * (1 - i / f) : x[i]
  }
  const src = c.createBufferSource()
  src.buffer = buf
  src.loop = true
  // Toda la bulla pasa por `mezcla`: de ahí sale a la tribuna y, la misma, a la tele del palco.
  const mezcla = c.createGain()
  const salida = c.createGain()
  salida.gain.value = 0
  mezcla.connect(salida).connect(c.destination)
  const tele = c.createGain()
  tele.gain.value = 0
  mezcla.connect(tele).connect(c.destination)
  const banda = (frecuencia, q, volumen) => {
    const filtro = c.createBiquadFilter()
    filtro.type = 'bandpass'
    filtro.frequency.value = frecuencia
    filtro.Q.value = q
    const g = c.createGain()
    g.gain.value = volumen
    src.connect(filtro).connect(g).connect(mezcla)
    return g
  }
  const vaiven = (destino, hz, cuanto) => {
    const o = c.createOscillator()
    o.frequency.value = hz
    const g = c.createGain()
    g.gain.value = cuanto
    o.connect(g).connect(destino)
    o.start()
  }
  // murmullo de fondo, voces que suben y bajan, y el pulso del canto
  banda(420, 0.5, 0.9)
  vaiven(banda(1050, 0.9, 0.5).gain, 0.17, 0.3)
  const canto = banda(330, 4, 0)
  const pulso = c.createOscillator()
  pulso.frequency.value = 2.1
  const fuerzaPulso = c.createGain()
  fuerzaPulso.gain.value = 0
  pulso.connect(fuerzaPulso).connect(canto.gain)
  pulso.start()
  // rugido: una banda más aguda que solo se abre en los goles y las ovaciones
  const rugido = banda(1700, 0.6, 0)
  src.start()
  return { salida, canto, fuerzaPulso, rugido, tele }
}

// nivel: 0 a 1, qué tan fuerte se oye la tribuna. cantando: el bombo está sonando.
// tele: 0 a 1, qué tan cerca está la tele del palco (por ella se oye lo mismo, más bajo).
export function ambienteTribuna(nivel, cantando = false, tele = 0) {
  if (!huboGesto) return
  if (silencio) { nivel = 0; tele = 0 }
  if (!amb && nivel <= 0 && tele <= 0) return
  const c = audio() || ctx
  if (!c) return
  if (!amb) amb = crearAmbiente(c)
  const t = c.currentTime
  amb.salida.gain.setTargetAtTime(nivel * 0.2, t, 0.35)
  amb.canto.gain.setTargetAtTime(cantando ? 1.1 : 0.25, t, 0.6)
  amb.fuerzaPulso.gain.setTargetAtTime(cantando ? 0.8 : 0.1, t, 0.6)
  amb.tele.gain.setTargetAtTime(tele * TELE_SONIDO.volumen * 0.2, t, 0.25)
}

// Ovación: sube un par de segundos y se apaga.
export function sonarRugido(fuerza = 1) {
  if (!amb || silencio) return
  const t = ctx.currentTime
  const g = amb.rugido.gain
  g.cancelScheduledValues(t)
  g.setTargetAtTime(2.6 * fuerza, t, 0.25)
  g.setTargetAtTime(0, t + 1.6, 1.1)
}

// --- Lo que se oye por la tele del palco, además de la bulla ---
// Van conectados a la salida de la tele: bajan con su volumen y con la distancia.

// Pitido del árbitro: dos tonos pegados que tiemblan, como el silbato de bolita.
export function sonarPitoTele() {
  if (!amb || silencio) return
  const t = ctx.currentTime
  const largo = 0.28 + Math.random() * 0.35
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(0.5, t + 0.02)
  g.gain.setValueAtTime(0.5, t + largo - 0.05)
  g.gain.exponentialRampToValueAtTime(0.0001, t + largo)
  g.connect(amb.tele)
  const trino = ctx.createOscillator()
  trino.frequency.value = 27
  const cuanto = ctx.createGain()
  cuanto.gain.value = 0.3
  trino.connect(cuanto).connect(g.gain)
  const osciladores = [2850, 2990].map((hz) => {
    const o = ctx.createOscillator()
    o.type = 'triangle'
    o.frequency.value = hz
    o.connect(g)
    return o
  })
  ;[trino, ...osciladores].forEach((o) => { o.start(t); o.stop(t + largo + 0.05) })
}

// Abucheo: un "uuuh" grave de la gente que crece y se va apagando.
export function sonarAbucheoTele() {
  if (!amb || silencio) return
  const t = ctx.currentTime
  const largo = 2 + Math.random() * 1.2
  const src = ctx.createBufferSource()
  src.buffer = ruido(ctx)
  src.loop = true
  const f = ctx.createBiquadFilter()
  f.type = 'bandpass'
  f.Q.value = 5
  f.frequency.setValueAtTime(330, t)
  f.frequency.exponentialRampToValueAtTime(210, t + largo)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(2.2, t + 0.5)
  g.gain.exponentialRampToValueAtTime(0.0001, t + largo)
  src.connect(f).connect(g).connect(amb.tele)
  src.start(t)
  src.stop(t + largo + 0.05)
}

// --- Portales ---
// Cruzar un portal: al entrar, un soplo que sube con un brillo agudo; al llegar, baja y suena una campanita.
export function sonarPortal(llegando = false) {
  const c = audio()
  if (!c) return
  const t = c.currentTime
  golpeDeRuido({ tipo: 'bandpass', frecuencia: llegando ? 2600 : 260, barrido: llegando ? 240 : 3200, q: 2.2, volumen: 0.26, duracion: 0.7, velocidad: 0.8 })
  const notas = llegando ? [1568, 1175, 784] : [392, 587, 784, 1175]
  notas.forEach((fr, i) => {
    const o = c.createOscillator()
    o.type = 'sine'
    const t0 = t + i * 0.07
    o.frequency.setValueAtTime(fr, t0)
    o.frequency.exponentialRampToValueAtTime(fr * (llegando ? 0.98 : 1.03), t0 + 0.5)
    o.connect(envolvente(c, t0, 0.07, 0.02, 0.55))
    o.start(t0)
    o.stop(t0 + 0.6)
  })
  // un grave que se desliza, para que se sienta el "tirón"
  const g = c.createOscillator()
  g.type = 'triangle'
  g.frequency.setValueAtTime(llegando ? 220 : 70, t)
  g.frequency.exponentialRampToValueAtTime(llegando ? 60 : 240, t + 0.6)
  g.connect(envolvente(c, t, 0.12, 0.05, 0.65))
  g.start(t)
  g.stop(t + 0.7)
}

// --- Ambiente de los mundos: zumbido de portal, la sala de portales, y en la isla viento, mar y fuego ---
// Todo en bucle, hecho con osciladores y ruido filtrado; cada capa tiene su volumen.
function crearMundo(c) {
  const capa = () => { const g = c.createGain(); g.gain.value = 0; g.connect(c.destination); return g }
  const m = {}
  for (const k of CAPAS_MUNDO) m[k] = capa()
  const osc = (tipo, fr, destino, vol = 1) => {
    const o = c.createOscillator(); o.type = tipo; o.frequency.value = fr
    const g = c.createGain(); g.gain.value = vol
    o.connect(g).connect(destino); o.start()
    return g
  }
  const lfo = (fr, cuanto, param) => {
    const o = c.createOscillator(); o.frequency.value = fr
    const g = c.createGain(); g.gain.value = cuanto
    o.connect(g).connect(param); o.start()
  }
  const bucleDeRuido = (segundos, hacer) => {
    const n = Math.floor(c.sampleRate * segundos)
    const buf = c.createBuffer(1, n, c.sampleRate)
    hacer(buf.getChannelData(0), n)
    const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.start()
    return s
  }
  const ruidoBlanco = (d, n) => {
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1
    // el final se funde con el principio para que el bucle no haga clic
    const f = Math.floor(n * 0.05)
    for (let i = 0; i < f; i++) { const k = i / f; d[n - f + i] = d[n - f + i] * (1 - k) + d[i] * k }
  }
  const filtro = (tipo, fr, q = 1) => { const f = c.createBiquadFilter(); f.type = tipo; f.frequency.value = fr; f.Q.value = q; return f }

  // portal: dos notas graves casi iguales (laten entre sí) y un brillo que tiembla
  const fp = filtro('lowpass', 900)
  fp.connect(m.portal)
  osc('sawtooth', 98, fp, 0.25)
  osc('sawtooth', 98.9, fp, 0.25)
  const brillo = osc('sine', 784, fp, 0.1)
  lfo(5.5, 0.07, brillo.gain)
  lfo(0.35, 350, fp.frequency)

  // sala de portales: acorde quieto y profundo, como de espacio
  const fs = filtro('lowpass', 700)
  fs.connect(m.sala)
  ;[[55, 0.5], [82.4, 0.3], [110.3, 0.22], [164.8, 0.14], [247, 0.06]].forEach(([fr, v], i) => {
    const g = osc('sine', fr, fs, v)
    lfo(0.07 + i * 0.045, v * 0.6, g.gain)
  })

  // viento: ruido que silba y cambia de fuerza
  const fv = filtro('bandpass', 520, 1.4)
  const gv = c.createGain(); gv.gain.value = 0.7
  bucleDeRuido(6, ruidoBlanco).connect(fv).connect(gv).connect(m.viento)
  lfo(0.11, 220, fv.frequency)
  lfo(0.23, 0.3, gv.gain)

  // mar: olas que vienen y van
  const fm = filtro('lowpass', 520)
  const gm = c.createGain(); gm.gain.value = 0.55
  bucleDeRuido(7, ruidoBlanco).connect(fm).connect(gm).connect(m.mar)
  lfo(0.16, 0.42, gm.gain)
  lfo(0.16, 260, fm.frequency)

  // fuego: un soplo grave y chasquidos sueltos
  const ff = filtro('bandpass', 1500, 0.8)
  bucleDeRuido(5, (d, n) => {
    let fuerza = 0
    for (let i = 0; i < n; i++) {
      if (Math.random() < 0.0007) fuerza = 0.5 + Math.random() * 0.5
      fuerza *= 0.994
      d[i] = (Math.random() * 2 - 1) * (fuerza + 0.05)
    }
  }).connect(ff).connect(m.fuego)

  // bajo el agua: un zumbido sordo
  const fa = filtro('lowpass', 180)
  bucleDeRuido(6, ruidoBlanco).connect(fa).connect(m.agua)
  lfo(0.3, 60, fa.frequency)
  return m
}

const FUERZA_MUNDO = { portal: 0.1, sala: 0.16, viento: 0.2, mar: 0.3, fuego: 0.5, agua: 0.9 }
// niveles: { portal, sala, viento, mar, fuego, agua }, cada uno de 0 a 1 (lo que falte, en 0).
export function ambienteMundo(niveles = {}) {
  if (!huboGesto) return
  const algo = !silencio && CAPAS_MUNDO.some((k) => niveles[k] > 0)
  if (!mundo && !algo) return
  const c = audio() || ctx
  if (!c) return
  if (!mundo) mundo = crearMundo(c)
  for (const k of CAPAS_MUNDO) mundo[k].gain.setTargetAtTime(silencio ? 0 : Math.min(1, niveles[k] || 0) * FUERZA_MUNDO[k], c.currentTime, 0.3)
}
