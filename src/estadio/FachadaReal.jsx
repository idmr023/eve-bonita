import { useEffect, useMemo, useRef } from 'react'
import { Text } from '@react-three/drei'
import * as THREE from 'three'
import { Cajas, caja, marco } from './instancias'
import { NOMBRES } from '../data/contenido'

// La cara del Monumental que se ve desde la explanada, como en las fotos:
// edificios de palcos de 7 pisos (antepechos crema y vanos oscuros), núcleos
// blancos con anillos granates, puntales oscuros en V, el bloque central con
// vidrio turquesa y el letrero con banderas, y la marquesina roja de la entrada.
// Medidas en unidades del mundo. La pared está en z y mira hacia -z (la plaza).

const BASE = 4.2 // alto de la galería de la planta baja
const PISO = 1.75
const PISOS = 7
const TOPE = BASE + PISOS * PISO
const X0 = -78
const X1 = 48
const NUCLEOS = [-69, -54, -39, -24, -9.2, 9.2, 24, 39]
const PUERTAS = [-61.5, -46.5, -31.5, -16.6]
const CREMA = '#efe6cf'
const BLANCO = '#f3eedf'
const VANO = '#23262d'
const GRANATE = '#8a1f2e'
const PUNTAL = '#4a1620'
const TURQUESA = '#35b9ae'
const ORIGEN = marco([0, 0, 0])
const ARRIBA = new THREE.Vector3(0, 1, 0)

const bloque = (lista, centro, tam, color) => lista.push(caja(ORIGEN, centro, tam, color))

// Una viga recta de a a b.
function viga(lista, a, b, grosor, color) {
  const A = new THREE.Vector3(...a)
  const B = new THREE.Vector3(...b)
  const dir = B.clone().sub(A)
  const largo = dir.length()
  const giro = new THREE.Quaternion().setFromUnitVectors(ARRIBA, dir.normalize())
  const matriz = new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), giro, new THREE.Vector3(grosor, largo, grosor))
  lista.push({ matriz, color })
}

function Anillos({ lista, radio, alto }) {
  const ref = useRef()
  useEffect(() => {
    const o = new THREE.Object3D()
    lista.forEach((p, i) => {
      o.position.set(...p)
      o.updateMatrix()
      ref.current.setMatrixAt(i, o.matrix)
    })
    ref.current.instanceMatrix.needsUpdate = true
    ref.current.computeBoundingSphere()
  }, [lista])
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, lista.length]}>
      <cylinderGeometry args={[radio, radio, alto, 20]} />
      <meshLambertMaterial color="#6a1b28" />
    </instancedMesh>
  )
}

export default function FachadaReal({ z }) {
  const { piezas, anillos } = useMemo(() => {
    const piezas = []
    const anillos = []
    const largo = X1 - X0
    const cx = (X0 + X1) / 2
    // el volumen oscuro de atrás: lo que se ve en los vanos
    bloque(piezas, [cx, TOPE / 2, z + 1.5], [largo, TOPE, 3], VANO)
    // planta baja: muro crema con una franja de ventanas (a los lados de la puerta del museo)
    bloque(piezas, [cx, BASE / 2, z + 0.03], [largo, BASE, 0.1], CREMA)
    for (const [a, b] of [[X0, -1.7], [1.7, X1]]) bloque(piezas, [(a + b) / 2, 2.1, z - 0.03], [b - a, 1.5, 0.04], '#2c2f36')
    for (const x of PUERTAS) bloque(piezas, [x, 1.5, z - 0.05], [2.8, 3, 0.06], '#3a3d45')

    // núcleos de escaleras, con su ranura oscura y los anillos granates
    for (const x of NUCLEOS) {
      const y0 = Math.abs(x) < 10 ? BASE : 0
      const y1 = TOPE + (Math.abs(x) < 10 ? 2.6 : 1.2)
      bloque(piezas, [x, (y0 + y1) / 2, z], [2.4, y1 - y0, 1.4], BLANCO)
      bloque(piezas, [x, (BASE + TOPE) / 2, z - 0.71], [1.15, TOPE - BASE - 0.5, 0.04], '#2a1a1e')
      for (let n = 0; n < PISOS; n++) anillos.push([x, BASE + n * PISO + 0.8, z - 0.72])
    }

    // edificios entre núcleos: un antepecho crema por piso y puntales en V
    const cortes = [X0 - 1.2, ...NUCLEOS, X1 + 1.2]
    for (let i = 0; i + 1 < cortes.length; i++) {
      const a = cortes[i] + 1.2
      const b = cortes[i + 1] - 1.2
      if (a > -9 && b < 9) continue // ahí va el bloque central
      for (let n = 0; n < PISOS; n++) {
        bloque(piezas, [(a + b) / 2, BASE + n * PISO + 0.45, z - 0.3], [b - a, 0.9, 0.6], CREMA)
        bloque(piezas, [(a + b) / 2, BASE + n * PISO + 0.93, z - 0.32], [b - a, 0.07, 0.62], '#cfc4a6')
      }
      bloque(piezas, [(a + b) / 2, TOPE + 0.2, z + 0.2], [b - a, 0.4, 1.8], CREMA)
      const cuantos = Math.max(1, Math.round((b - a) / 6.4))
      for (let k = 0; k < cuantos; k++) {
        const x = a + ((k + 0.5) * (b - a)) / cuantos
        for (const l of [-1, 1]) viga(piezas, [x, 0, z - 0.62], [x + l * 1.55, TOPE + 0.7, z - 1.0], 0.34, PUNTAL)
        bloque(piezas, [x, TOPE + 0.75, z - 0.4], [3.6, 0.26, 1.5], PUNTAL)
      }
    }

    // bloque central: vidrio turquesa, pancarta y el letrero con banderas
    bloque(piezas, [0, (BASE + TOPE + 0.3) / 2, z - 0.1], [16, TOPE + 0.3 - BASE, 2.2], BLANCO)
    bloque(piezas, [3.4, 7.2, z - 1.22], [7.6, 2.4, 0.05], TURQUESA)
    bloque(piezas, [4.4, 12.6, z - 1.22], [5.6, 2.2, 0.05], TURQUESA)
    bloque(piezas, [-5.2, 7.0, z - 1.22], [4, 2, 0.05], TURQUESA)
    for (const x of [1.5, 3.4, 5.3]) bloque(piezas, [x, 7.2, z - 1.25], [0.06, 2.4, 0.03], BLANCO)
    bloque(piezas, [-3.3, 12.4, z - 1.23], [8, 3.3, 0.05], '#9c2a3a')
    bloque(piezas, [0, TOPE + 2, z - 0.5], [13, 3.2, 1.3], '#f6f2e6')
    ;[-4.4, -2.2, 0, 2.2, 4.4].forEach((x, i) => {
      bloque(piezas, [x, TOPE + 4.9, z - 0.4], [0.07, 2.7, 0.07], '#9aa0ad')
      if (i === 2) {
        // la del medio, la del Perú
        for (const [dy, color] of [[0, '#d91023'], [1, '#ffffff'], [2, '#d91023']]) bloque(piezas, [x - 0.33 + dy * 0.33 - 0.33, TOPE + 5.8, z - 0.4], [0.33, 0.75, 0.04], color)
      } else {
        bloque(piezas, [x - 0.55, TOPE + 5.8, z - 0.4], [1.05, 0.75, 0.04], CREMA)
        bloque(piezas, [x - 0.55, TOPE + 5.8, z - 0.42], [0.36, 0.4, 0.02], GRANATE)
      }
    })

    // marquesina roja de la entrada, sobre las columnas
    bloque(piezas, [0, 4.42, z - 2.78], [26, 0.95, 0.16], '#a3202f')
    return { piezas, anillos }
  }, [z])

  const frente = [0, Math.PI, 0]
  const apodo = NOMBRES.apodo.toUpperCase()
  return (
    <group>
      <Cajas lista={piezas} />
      <Anillos lista={anillos} radio={0.66} alto={1.05} />
      <Text position={[-6.5, 4.42, z - 2.87]} rotation={frente} fontSize={0.46} color="white" anchorX="center" anchorY="middle" letterSpacing={0.08}>{`LA CASA DE ${apodo}`}</Text>
      <Text position={[6.5, 4.42, z - 2.87]} rotation={frente} fontSize={0.46} color="white" anchorX="center" anchorY="middle" letterSpacing={0.08}>TEMPLO DE NUESTRA PASIÓN</Text>
      <Text position={[0, TOPE + 2.35, z - 1.16]} rotation={frente} fontSize={1.5} color="#a98a55" anchorX="center" anchorY="middle" letterSpacing={0.12}>MONUMENTAL</Text>
      <Text position={[0, TOPE + 1.05, z - 1.16]} rotation={frente} fontSize={0.5} color={GRANATE} anchorX="center" anchorY="middle" letterSpacing={0.3}>{`DE ${apodo}`}</Text>
      <Text position={[-3.3, 12.4, z - 1.27]} rotation={frente} fontSize={0.72} lineHeight={1.25} textAlign="center" color="#f6ead0" anchorX="center" anchorY="middle" letterSpacing={0.06}>
        {'UNA HISTORIA\nDE GARRA'}
      </Text>
      {PUERTAS.map((x, i) => (
        <Text key={x} position={[x, 3.45, z - 0.06]} rotation={frente} fontSize={0.42} color={GRANATE} anchorX="center" anchorY="middle" letterSpacing={0.1}>{`PUERTA ${12 - i}`}</Text>
      ))}
    </group>
  )
}
