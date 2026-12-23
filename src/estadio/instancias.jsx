import { useLayoutEffect, useRef } from 'react'
import * as THREE from 'three'

// Muchas cajas en una sola llamada de dibujo: cada una con su lugar, tamaño y color.
// Sirve para todo lo que es "muchas piezas chicas que no se mueven".

const SIN_GIRO = new THREE.Quaternion()
const euler = new THREE.Euler()
const giro = new THREE.Quaternion()

// Punto de apoyo: posición, giro (en Y y luego en X) y escala.
export function marco(pos, rotY = 0, rotX = 0, escala = 1) {
  giro.setFromEuler(euler.set(rotX, rotY, 0, 'YXZ'))
  return new THREE.Matrix4().compose(new THREE.Vector3(...pos), giro, new THREE.Vector3(escala, escala, escala))
}

// Una caja de tamaño `tam` centrada en `centro`, medida desde un marco.
export function caja(base, centro, tam, color) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...centro), SIN_GIRO, new THREE.Vector3(...tam))
  return { matriz: base.clone().multiply(m), color }
}

export const marcoHijo = (base, pos, rotX = 0) => base.clone().multiply(marco(pos, 0, rotX))

export const Cajas = (props) => <Copias forma={<boxGeometry />} {...props} />

// Lo mismo con cualquier forma: `forma` es el elemento de geometría que se repite.
export function Copias({ lista, forma, children, ...props }) {
  const ref = useRef()
  useLayoutEffect(() => {
    const c = new THREE.Color()
    lista.forEach((x, i) => {
      ref.current.setMatrixAt(i, x.matriz)
      ref.current.setColorAt(i, c.set(x.color || '#ffffff'))
    })
    ref.current.instanceMatrix.needsUpdate = true
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true
  }, [lista])
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, lista.length]} frustumCulled={false} {...props}>
      {forma}
      {children || <meshLambertMaterial />}
    </instancedMesh>
  )
}
