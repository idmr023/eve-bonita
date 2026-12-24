import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { burbujaDe, escucharBurbujas } from '../lib/burbujas'

const ANCHO = 512
const LETRA = 38
const RENGLON = 48
const MARGEN = 30
const COLA = 34
const MAX_RENGLONES = 5
const FUENTE = `600 ${LETRA}px Quicksand,"Segoe UI","Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`

// Parte el texto en renglones que quepan en la nube.
function renglones(g, texto, ancho) {
  const lista = []
  let linea = ''
  const poner = (trozo) => {
    const prueba = linea ? `${linea} ${trozo}` : trozo
    if (g.measureText(prueba).width <= ancho) { linea = prueba; return }
    if (linea) lista.push(linea)
    // una palabra más larga que el renglón se corta por letras
    linea = ''
    for (const letra of Array.from(trozo)) {
      if (g.measureText(linea + letra).width > ancho) { lista.push(linea); linea = '' }
      linea += letra
    }
  }
  texto.replace(/\s+/g, ' ').trim().split(' ').forEach(poner)
  if (linea) lista.push(linea)
  if (lista.length > MAX_RENGLONES) {
    lista.length = MAX_RENGLONES
    lista[MAX_RENGLONES - 1] = `${lista[MAX_RENGLONES - 1].slice(0, -1)}…`
  }
  return lista
}

// Dibuja la nube con el mensaje y su colita hacia el personaje.
function pintarNube(texto) {
  const lienzo = document.createElement('canvas')
  let g = lienzo.getContext('2d')
  g.font = FUENTE
  const lista = renglones(g, texto, ANCHO - MARGEN * 2 - 12)
  const ancho = Math.ceil(Math.max(120, ...lista.map((l) => g.measureText(l).width)) + MARGEN * 2)
  const alto = lista.length * RENGLON + MARGEN * 1.4
  lienzo.width = ancho + 12
  lienzo.height = alto + COLA + 12
  g = lienzo.getContext('2d')
  const x0 = 6
  const y0 = 6
  const r = Math.min(34, alto / 2)
  const medio = x0 + ancho / 2
  g.beginPath()
  g.moveTo(x0 + r, y0)
  g.arcTo(x0 + ancho, y0, x0 + ancho, y0 + alto, r)
  g.arcTo(x0 + ancho, y0 + alto, x0, y0 + alto, r)
  g.lineTo(medio + 20, y0 + alto)
  g.lineTo(medio, y0 + alto + COLA)
  g.lineTo(medio - 20, y0 + alto)
  g.arcTo(x0, y0 + alto, x0, y0, r)
  g.arcTo(x0, y0, x0 + ancho, y0, r)
  g.closePath()
  g.fillStyle = '#ffffff'
  g.fill()
  g.lineWidth = 5
  g.strokeStyle = '#11132a'
  g.stroke()
  g.font = FUENTE
  g.fillStyle = '#11132a'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  lista.forEach((l, i) => g.fillText(l, medio, y0 + MARGEN * 0.7 + RENGLON * (i + 0.5)))
  const tex = new THREE.CanvasTexture(lienzo)
  tex.colorSpace = THREE.SRGBColorSpace
  return { tex, ancho: lienzo.width, alto: lienzo.height }
}

// Nube con el último mensaje del chat sobre la cabeza del personaje.
// quien: 'mia' (quien juega aquí) u 'otra' (la otra persona).
export default function Burbuja({ quien, altura }) {
  const ref = useRef()
  const material = useMemo(() => new THREE.SpriteMaterial({ transparent: true, depthWrite: false }), [])
  const vista = useRef({ n: 0, edad: 0, ancho: 1, alto: 1 })
  useEffect(() => escucharBurbujas(), [])
  useEffect(() => () => { material.map?.dispose(); material.dispose() }, [material])
  useFrame((_, dt) => {
    const s = ref.current
    const v = vista.current
    const b = burbujaDe(quien)
    s.visible = !!b
    if (!b) return
    if (b.n !== v.n) {
      material.map?.dispose()
      const nube = pintarNube(b.texto)
      material.map = nube.tex
      material.needsUpdate = true
      Object.assign(v, { n: b.n, edad: 0, ancho: nube.ancho, alto: nube.alto })
    }
    v.edad += dt
    // aparece con un saltito y se desvanece al final
    const entra = Math.min(1, v.edad / 0.18)
    const k = (0.6 + 0.4 * entra) * 0.0021
    s.scale.set(v.ancho * k, v.alto * k, 1)
    material.opacity = Math.min(1, (b.hasta - Date.now()) / 500)
  })
  return <sprite ref={ref} material={material} position={[0, altura, 0]} center={[0.5, 0]} visible={false} renderOrder={5} />
}
