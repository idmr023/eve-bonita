import * as THREE from 'three'

// Espejo mágico del baño: usa la cámara real del dispositivo, detecta el pelo
// con MediaPipe (modelo selfie multiclase: 1 = pelo) y lo pinta del color
// elegido. Todo pasa en el navegador: ninguna imagen sale del dispositivo
// salvo que se toque "guardar foto", que la descarga.

const VERSION_MP = '1.5.0'
const WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION_MP}/wasm`
const MODELO = 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite'
const PELO = 1

export const TINTES = [
  { id: 'natural', nombre: 'Natural', color: null },
  { id: 'negro', nombre: 'Negro azabache', color: '#141010' },
  { id: 'castano', nombre: 'Castaño oscuro', color: '#3b2416' },
  { id: 'chocolate', nombre: 'Chocolate', color: '#5a3420' },
  { id: 'caramelo', nombre: 'Caramelo', color: '#a0652e' },
  { id: 'cobrizo', nombre: 'Cobrizo', color: '#b4502a' },
  { id: 'miel', nombre: 'Rubio miel', color: '#c99a4b' },
  { id: 'platino', nombre: 'Rubio platino', color: '#e6dcc6' },
  { id: 'cereza', nombre: 'Rojo cereza', color: '#a3122e' },
  { id: 'granate', nombre: 'Granate U', color: '#6e1424' },
  { id: 'rosa', nombre: 'Rosa pastel', color: '#e79ab6' },
  { id: 'lila', nombre: 'Lila', color: '#9f86d6' },
  { id: 'azul', nombre: 'Azul noche', color: '#23356e' },
]

const W = 640
const H = 480
const FUERZA = 0.9

const lum = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b
function ajustarLuz(r, g, b, l) {
  const d = l - lum(r, g, b)
  r += d; g += d; b += d
  const L = lum(r, g, b)
  const n = Math.min(r, g, b)
  const x = Math.max(r, g, b)
  if (n < 0) { const k = L / (L - n || 1); r = L + (r - L) * k; g = L + (g - L) * k; b = L + (b - L) * k }
  if (x > 255) { const k = (255 - L) / (x - L || 1); r = L + (r - L) * k; g = L + (g - L) * k; b = L + (b - L) * k }
  return [r, g, b]
}

// Pinta el pelo de "datos" (RGBA) según la máscara (0..1 por pixel).
function teñir(datos, mascara, hex) {
  if (!hex) return
  const c = new THREE.Color(hex)
  const tr = c.r * 255
  const tg = c.g * 255
  const tb = c.b * 255
  const lt = lum(tr, tg, tb)
  // luz media del pelo, para conservar las mechas y sombras
  let suma = 0
  let peso = 0
  for (let i = 0, p = 0; p < mascara.length; p++, i += 4) {
    const m = mascara[p]
    if (m > 0.3) { suma += lum(datos[i], datos[i + 1], datos[i + 2]) * m; peso += m }
  }
  const media = peso ? suma / peso : 80
  for (let i = 0, p = 0; p < mascara.length; p++, i += 4) {
    const m = mascara[p] * FUERZA
    if (m < 0.04) continue
    const l = Math.min(255, Math.max(0, lt + (lum(datos[i], datos[i + 1], datos[i + 2]) - media) * 0.9))
    const [r, g, b] = ajustarLuz(tr, tg, tb, l)
    datos[i] = datos[i] * (1 - m) + r * m
    datos[i + 1] = datos[i + 1] * (1 - m) + g * m
    datos[i + 2] = datos[i + 2] * (1 - m) + b * m
  }
}

function lienzo(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

function crearEspejo() {
  const salida = lienzo(W, H) // lo que muestra el espejo (ya volteado como espejo)
  const sctx = salida.getContext('2d')
  const trabajo = lienzo(W, H) // cuadro de la cámara recortado a 4:3, sin voltear
  const tctx = trabajo.getContext('2d', { willReadFrequently: true })
  const textura = new THREE.CanvasTexture(salida)
  textura.colorSpace = THREE.SRGBColorSpace

  let estado = { encendida: false, cargando: false, modo: 'vivo', tinte: 0, error: '' }
  const oyentes = new Set()
  const cambiar = (parcial) => {
    estado = { ...estado, ...parcial }
    oyentes.forEach((f) => f())
    if (!estado.encendida || estado.modo !== 'vivo') dibujar()
  }

  let video = null
  let flujo = null
  let segmentador = null
  let ultimo = 0
  let foto = null // { datos: ImageData, mascara: Float32Array }
  let intento = 0 // cambia al apagar: un encendido que seguía cargando se descarta

  function mensaje(titulo, sub) {
    const g = sctx.createLinearGradient(0, 0, W, H)
    g.addColorStop(0, '#cfd8e3')
    g.addColorStop(0.5, '#eef3f8')
    g.addColorStop(1, '#b9c4d1')
    sctx.fillStyle = g
    sctx.fillRect(0, 0, W, H)
    sctx.fillStyle = 'rgba(43,45,66,0.85)'
    sctx.textAlign = 'center'
    sctx.font = 'bold 34px sans-serif'
    sctx.fillText(titulo, W / 2, H / 2 - 10)
    sctx.font = '22px sans-serif'
    sctx.fillText(sub, W / 2, H / 2 + 30)
    textura.needsUpdate = true
  }

  // Copia "trabajo" al espejo, volteado como un espejo de verdad.
  function volcar(origen) {
    sctx.save()
    sctx.translate(W, 0)
    sctx.scale(-1, 1)
    sctx.drawImage(origen, 0, 0, W, H)
    sctx.restore()
  }

  function etiqueta(texto, x, y) {
    sctx.font = 'bold 18px sans-serif'
    sctx.textAlign = 'center'
    const w = sctx.measureText(texto).width + 16
    sctx.fillStyle = 'rgba(0,0,0,0.55)'
    sctx.fillRect(x - w / 2, y - 18, w, 26)
    sctx.fillStyle = 'white'
    sctx.fillText(texto, x, y)
  }

  function dibujar() {
    if (estado.error) return mensaje('No se pudo usar la cámara', estado.error)
    if (estado.cargando) return mensaje('Encendiendo el espejo…', 'acepta el permiso de la cámara')
    if (!estado.encendida) return mensaje('Espejo mágico', 'toca el espejo para encender la cámara')
    if (!foto || estado.modo === 'vivo') return
    if (estado.modo === 'foto') {
      const img = new ImageData(new Uint8ClampedArray(foto.datos.data), W, H)
      teñir(img.data, foto.mascara, TINTES[estado.tinte].color)
      tctx.putImageData(img, 0, 0)
      volcar(trabajo)
      etiqueta(TINTES[estado.tinte].nombre, W / 2, 34)
    } else {
      // comparar: los 12 colores a la vez, 4 x 3
      const cols = 4
      const filas = 3
      const tw = W / cols
      const th = H / filas
      const chico = lienzo(tw, th)
      const cctx = chico.getContext('2d', { willReadFrequently: true })
      // foto y máscara en chico (recorte centrado)
      const base = lienzo(W, H)
      base.getContext('2d').putImageData(foto.datos, 0, 0)
      const lista = TINTES.slice(1)
      lista.forEach((t, i) => {
        cctx.drawImage(base, W * 0.125, 0, W * 0.75, H, 0, 0, tw, th)
        const img = cctx.getImageData(0, 0, tw, th)
        const m = new Float32Array(tw * th)
        for (let y = 0; y < th; y++) {
          for (let x = 0; x < tw; x++) {
            const sx = Math.floor(W * 0.125 + (x / tw) * W * 0.75)
            const sy = Math.floor((y / th) * H)
            m[y * tw + x] = foto.mascara[sy * W + sx]
          }
        }
        teñir(img.data, m, t.color)
        cctx.putImageData(img, 0, 0)
        const col = cols - 1 - (i % cols) // al voltear, así quedan en orden de lectura
        tctx.drawImage(chico, col * tw, Math.floor(i / cols) * th)
      })
      volcar(trabajo)
      lista.forEach((t, i) => etiqueta(t.nombre, (i % cols) * tw + tw / 2, Math.floor(i / cols) * th + th - 8))
    }
    textura.needsUpdate = true
  }

  // Recorta el video a 4:3 en "trabajo".
  function copiarCuadro() {
    const vw = video.videoWidth
    const vh = video.videoHeight
    const escala = Math.max(W / vw, H / vh)
    const sw = W / escala
    const sh = H / escala
    tctx.drawImage(video, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, W, H)
  }

  async function cargarSegmentador() {
    if (segmentador) return segmentador
    const { FilesetResolver, ImageSegmenter } = await import('@mediapipe/tasks-vision')
    const vision = await FilesetResolver.forVisionTasks(WASM)
    const opciones = (delegate) => ({
      baseOptions: { modelAssetPath: MODELO, delegate },
      runningMode: 'VIDEO',
      outputCategoryMask: false,
      outputConfidenceMasks: true,
    })
    try {
      segmentador = await ImageSegmenter.createFromOptions(vision, opciones('GPU'))
    } catch {
      segmentador = await ImageSegmenter.createFromOptions(vision, opciones('CPU'))
    }
    return segmentador
  }

  async function encender() {
    if (estado.encendida || estado.cargando) return
    if (!navigator.mediaDevices?.getUserMedia) { cambiar({ error: 'este navegador no deja usar la cámara (necesita https)' }); return }
    const mio = ++intento
    cambiar({ cargando: true, error: '' })
    let nuevo = null
    try {
      nuevo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false })
      if (mio !== intento) { nuevo.getTracks().forEach((t) => t.stop()); return }
      flujo = nuevo
      video = document.createElement('video')
      video.playsInline = true
      video.muted = true
      video.srcObject = flujo
      await video.play()
    } catch (e) {
      nuevo?.getTracks().forEach((t) => t.stop())
      if (mio !== intento) return
      console.warn('Espejo: cámara', e)
      apagar()
      cambiar({ error: e?.name === 'NotAllowedError' ? 'no diste permiso a la cámara' : 'no se encontró una cámara' })
      return
    }
    try {
      await cargarSegmentador()
      if (mio !== intento) return
      cambiar({ encendida: true, cargando: false, modo: 'vivo' })
    } catch (e) {
      if (mio !== intento) return
      console.warn('Espejo: modelo', e)
      apagar()
      cambiar({ cargando: false, error: 'no se pudo cargar el detector de pelo (¿sin internet?)' })
    }
  }

  function apagar() {
    intento++
    flujo?.getTracks().forEach((t) => t.stop())
    flujo = null
    video = null
    foto = null
    if (estado.encendida || estado.cargando) cambiar({ encendida: false, cargando: false, modo: 'vivo' })
  }

  // Se llama en cada cuadro de la escena.
  function cuadro() {
    if (!estado.encendida || estado.modo !== 'vivo' || !video || video.readyState < 2 || !segmentador) return
    const ahora = performance.now()
    if (ahora - ultimo < 66) return // ~15 por segundo
    ultimo = ahora
    copiarCuadro()
    segmentador.segmentForVideo(trabajo, ahora, (res) => {
      const masc = res.confidenceMasks?.[PELO]
      if (!masc) return
      const mascara = new Float32Array(masc.getAsFloat32Array())
      const img = tctx.getImageData(0, 0, W, H)
      foto = { datos: new ImageData(new Uint8ClampedArray(img.data), W, H), mascara }
      teñir(img.data, mascara, TINTES[estado.tinte].color)
      tctx.putImageData(img, 0, 0)
      volcar(trabajo)
      if (estado.tinte) etiqueta(TINTES[estado.tinte].nombre, W / 2, 34)
      textura.needsUpdate = true
    })
  }

  dibujar()

  return {
    textura,
    cuadro,
    leer: () => estado,
    suscribir: (f) => { oyentes.add(f); return () => oyentes.delete(f) },
    alternar: () => (estado.encendida || estado.cargando ? apagar() : encender()),
    apagar,
    tinte: (i) => cambiar({ tinte: i, modo: estado.modo === 'comparar' ? 'foto' : estado.modo }),
    tomarFoto: () => { if (estado.encendida && foto) cambiar({ modo: 'foto' }) },
    comparar: () => { if (estado.encendida && foto) cambiar({ modo: 'comparar' }) },
    enVivo: () => { if (estado.encendida) cambiar({ modo: 'vivo' }) },
    guardar: () => {
      if (!estado.encendida) return
      const a = document.createElement('a')
      a.href = salida.toDataURL('image/jpeg', 0.92)
      a.download = `cheva-${estado.modo === 'comparar' ? 'comparacion' : TINTES[estado.tinte].id}.jpg`
      a.click()
    },
  }
}

let unico = null
export const espejo = () => (unico ||= crearEspejo())
