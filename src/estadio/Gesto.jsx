import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

// Gestos del avatar (teclas 1 a 4 para los primeros; todos en la rueda del clic central): el cuerpo hace el gesto (en ChevaModelo)
// y sobre la cabeza sube su dibujito, para que el otro lo vea de lejos.

export const GESTOS = [
  { id: 'saludo', emoji: '👋', nombre: 'Saludar' },
  { id: 'abrazo', emoji: '🤗', nombre: 'Abrazo' },
  { id: 'beso', emoji: '😘', nombre: 'Beso' },
  { id: 'baile', emoji: '💃', nombre: 'Bailar' },
  { id: 'festejo', emoji: '🙌', nombre: 'Festejar' },
  { id: 'aplauso', emoji: '👏', nombre: 'Aplaudir' },
  { id: 'corazon', emoji: '❤️', nombre: 'Te quiero' },
  { id: 'risa', emoji: '😂', nombre: 'Reír' },
  { id: 'si', emoji: '👍', nombre: 'Sí' },
  { id: 'no', emoji: '🙅', nombre: 'No' },
  { id: 'llanto', emoji: '😭', nombre: 'Llorar' },
  { id: 'enojo', emoji: '😡', nombre: 'Enojarse' },
]
export const DURACION_GESTO = 2600

const texturas = {}
export function texturaEmoji(emoji) {
  if (!texturas[emoji]) {
    const c = document.createElement('canvas')
    c.width = 128
    c.height = 128
    const g = c.getContext('2d')
    g.font = '96px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(emoji, 64, 70)
    texturas[emoji] = new THREE.CanvasTexture(c)
    texturas[emoji].colorSpace = THREE.SRGBColorSpace
  }
  return texturas[emoji]
}

// movimiento.current.emote: id del gesto que se está haciendo (o nada).
export default function Gesto({ movimiento, altura }) {
  const ref = useRef()
  const material = useMemo(() => new THREE.SpriteMaterial({ transparent: true, depthWrite: false }), [])
  const actual = useRef(null)
  const edad = useRef(0)
  useFrame((_, dt) => {
    const id = movimiento.current?.emote || null
    if (id !== actual.current) { actual.current = id; edad.current = 0 }
    const g = id && GESTOS.find((x) => x.id === id)
    ref.current.visible = !!g
    if (!g) return
    edad.current += dt
    if (material.map !== texturaEmoji(g.emoji)) { material.map = texturaEmoji(g.emoji); material.needsUpdate = true }
    const t = edad.current
    ref.current.position.y = altura + 0.15 + Math.min(t, 1) * 0.18 + Math.sin(t * 5) * 0.03
    const tam = 0.42 * Math.min(1, t * 6)
    ref.current.scale.set(tam, tam, tam)
  })
  return <sprite ref={ref} material={material} visible={false} />
}
