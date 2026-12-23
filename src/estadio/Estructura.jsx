import { useMemo } from 'react'
import { Text } from '@react-three/drei'
import * as THREE from 'three'
import { ALTO_GRADA, ALTO_PALCOS, B0, BANDEJAS, D_PALCOS, FONDO_GRADA, H_PALCOS, NIVELES_PALCOS, NIVEL_CALLE, T_NUCLEOS, geometriaFranja, puntoBorde, repartirEnEdificios } from './Estadio'
import { PASILLOS } from './Publico'
import { Cajas, caja, marco, marcoHijo } from './instancias'

// Lo que hace que la tribuna parezca construida: techo de Oriente, columnas de la
// fachada, barandas, escaleras entre bloques y bocas de salida numeradas.
// Medidas sin escalar (va dentro del grupo del estadio).

const Q = Math.PI / 4
const CONCRETO = '#cfc6b3'

// Techo en voladizo sobre la Tribuna Oriente (enfrente de la cabina de transmisión).
const TECHO = { t0: 5 * Q + 0.16, t1: 7 * Q - 0.16, atras: [FONDO_GRADA + 0.4, ALTO_GRADA + 2.4], frente: [FONDO_GRADA - 7.6, ALTO_GRADA + 4.1] }

const ACERO = '#9aa0ad'
function Techo() {
  const { cubierta, borde, luz, piezas } = useMemo(() => {
    const { t0, t1, atras, frente } = TECHO
    const largo = Math.hypot(atras[0] - frente[0], frente[1] - atras[1])
    const sube = Math.atan2(frente[1] - atras[1], atras[0] - frente[0])
    const altoColumna = atras[1] - ALTO_GRADA
    const piezas = []
    const n = 14
    for (let i = 0; i <= n; i++) {
      const b = puntoBorde(t0 + ((t1 - t0) * i) / n)
      const base = marco([b.x + b.nx * atras[0], 0, b.z + b.nz * atras[0]], Math.atan2(-b.nx, -b.nz))
      piezas.push(caja(base, [0, ALTO_GRADA + altoColumna / 2, 0], [0.3, altoColumna, 0.3], ACERO))
      piezas.push(caja(marcoHijo(base, [0, atras[1] - 0.16, 0], -sube), [0, 0, largo / 2], [0.14, 0.3, largo], ACERO))
    }
    return {
      cubierta: geometriaFranja(atras, frente, t0, t1, 60),
      borde: geometriaFranja(frente, [frente[0], frente[1] - 0.4], t0, t1, 60),
      luz: geometriaFranja([frente[0] + 0.05, frente[1] - 0.42], [frente[0] + 0.5, frente[1] - 0.42], t0, t1, 60),
      piezas,
    }
  }, [])
  return (
    <group>
      <mesh geometry={cubierta}><meshLambertMaterial color="#e9e6df" side={THREE.DoubleSide} /></mesh>
      <mesh geometry={borde}><meshLambertMaterial color="#8a1f2e" side={THREE.DoubleSide} /></mesh>
      {/* tira de luz bajo el borde del techo */}
      <mesh geometry={luz}><meshBasicMaterial color={[2.2, 2.0, 1.6]} side={THREE.DoubleSide} toneMapped={false} /></mesh>
      <Cajas lista={piezas} />
    </group>
  )
}

// Columnas y cornisas de la fachada de afuera.
// Por fuera, como en las fotos: los edificios de palcos salen del suelo (el estadio
// está hundido), con antepechos crema, vanos oscuros, puntales granates, núcleos
// blancos con anillos y el bloque de ingreso con vidrio turquesa en Occidente.
function Fachada() {
  const { piezas, losas, vidrio } = useMemo(() => {
    const piezas = []
    const d = FONDO_GRADA
    const blanco = '#ece5d2'
    const granate = '#5e1a26'
    const fondo = FONDO_GRADA - D_PALCOS
    const nivel = ALTO_PALCOS / NIVELES_PALCOS
    const alto = ALTO_GRADA - NIVEL_CALLE
    // núcleos de escaleras: separan los 22 edificios y sobresalen por arriba
    T_NUCLEOS.forEach((t) => {
      const b = puntoBorde(t)
      const base = marco([b.x, 0, b.z], Math.atan2(b.nx, b.nz))
      // detrás del palco de la deudora el núcleo no asoma: taparía las tablas de la pared del fondo
      // (el borde nunca pasa de B0, así que Occidente se reconoce por z > 0)
      const trasPalco = b.z > 0 && Math.abs(b.x) < 4.9
      if (trasPalco) {
        // El frente arranca detrás de la pared del fondo del palco (z = B0 + D_PALCOS),
        // contando la curva del borde y el medio metro de ancho del núcleo.
        const frente = Math.max(D_PALCOS + 0.02, (B0 + D_PALCOS - b.z + 0.5 * Math.abs(b.nx)) / b.nz)
        const atras = D_PALCOS + fondo + 0.45
        piezas.push(caja(base, [0, H_PALCOS + ALTO_PALCOS / 2 + 0.35, (frente + atras) / 2], [1, ALTO_PALCOS + 0.7, atras - frente], blanco))
      } else piezas.push(caja(base, [0, H_PALCOS + ALTO_PALCOS / 2 + 0.35, D_PALCOS + fondo / 2 + 0.1], [1, ALTO_PALCOS + 0.7, fondo + 0.7], blanco))
      piezas.push(caja(base, [0, (NIVEL_CALLE + H_PALCOS) / 2, d + 0.05], [1, H_PALCOS - NIVEL_CALLE, 0.9], blanco))
      piezas.push(caja(base, [0, NIVEL_CALLE + alto / 2, d + 0.46], [0.5, alto - 0.3, 0.03], '#241418'))
      for (let n = 0; n < NIVELES_PALCOS; n++) piezas.push(caja(base, [0, H_PALCOS + (n + 0.5) * nivel, d + 0.52], [0.44, nivel * 0.62, 0.2], granate))
    })
    // puntales granates: nacen en la vereda y asoman sobre la azotea
    const largo = Math.hypot(0.45, alto + 0.4)
    const inclinacion = Math.atan2(0.45, alto + 0.4)
    repartirEnEdificios(d, 1.9, 0.9).forEach((puntos) => puntos.forEach((b) => {
      const giro = Math.atan2(b.nx, b.nz)
      piezas.push(caja(marco([b.x + b.nx * 0.5, NIVEL_CALLE + (alto + 0.4) / 2, b.z + b.nz * 0.5], giro, inclinacion), [0, 0, 0], [0.15, largo, 0.2], granate))
    }))
    // bloque de ingreso, al centro de Occidente
    const ingreso = marco([0, 0, B0], 0)
    piezas.push(caja(ingreso, [0, NIVEL_CALLE + (alto + 1) / 2, d + 0.5], [8, alto + 1, 1.7], '#f3eedf'))
    piezas.push(caja(ingreso, [1.7, NIVEL_CALLE + alto * 0.36, d + 1.36], [3.8, 1.1, 0.03], '#35b9ae'))
    piezas.push(caja(ingreso, [2.2, NIVEL_CALLE + alto * 0.72, d + 1.36], [2.8, 1, 0.03], '#35b9ae'))
    piezas.push(caja(ingreso, [-2.1, NIVEL_CALLE + alto * 0.62, d + 1.36], [3, 1.5, 0.03], '#9c2a3a'))
    piezas.push(caja(ingreso, [0, ALTO_GRADA + 1.9, d + 0.5], [6.4, 1.5, 0.7], '#f6f2e6'))
    for (const x of [-4.5, 4.5]) for (let n = 0; n < NIVELES_PALCOS; n++) piezas.push(caja(ingreso, [x, H_PALCOS + (n + 0.5) * nivel, d + 0.6], [0.7, nivel * 0.62, 0.9], granate))
    for (const x of [-2, -1, 0, 1, 2]) {
      piezas.push(caja(ingreso, [x, ALTO_GRADA + 3.2, d + 0.5], [0.03, 1.2, 0.03], '#9aa0ad'))
      piezas.push(caja(ingreso, [x + 0.24, ALTO_GRADA + 3.6, d + 0.5], [0.46, 0.32, 0.02], x === 0 ? '#d91023' : '#efe6cf'))
    }
    // antepechos crema de los 7 pisos
    const losas = Array.from({ length: NIVELES_PALCOS + 1 }, (_, n) => {
      const y = H_PALCOS + n * nivel
      return geometriaFranja([d + 0.2, y - 0.14], [d + 0.2, y + 0.14], 0, Math.PI * 2, 200)
    })
    return { piezas, losas, vidrio: geometriaFranja([d + 0.04, NIVEL_CALLE], [d + 0.04, ALTO_GRADA], 0, Math.PI * 2, 200) }
  }, [])
  return (
    <group>
      <Cajas lista={piezas} />
      <mesh geometry={vidrio}><meshLambertMaterial color="#1d2230" side={THREE.DoubleSide} /></mesh>
      {losas.map((g, i) => <mesh key={i} geometry={g}><meshLambertMaterial color="#e6dcc4" side={THREE.DoubleSide} /></mesh>)}
      <Text position={[0, ALTO_GRADA + 1.9, B0 + FONDO_GRADA + 0.87]} fontSize={0.62} color="#a98a55" anchorX="center" anchorY="middle" letterSpacing={0.1}>MONUMENTAL</Text>
    </group>
  )
}

// Barandas: vidrio al frente de la bandeja alta y pasamanos sobre el muro del campo.
function Barandas() {
  const { vidrio, pasamanos, muro } = useMemo(() => {
    const d = BANDEJAS.alta.d0 - 0.03
    const h = BANDEJAS.alta.h0
    return {
      vidrio: geometriaFranja([d, h], [d, h + 0.3], 0, Math.PI * 2, 200),
      pasamanos: geometriaFranja([d - 0.03, h + 0.3], [d + 0.03, h + 0.3], 0, Math.PI * 2, 200),
      muro: geometriaFranja([0.36, 0.7], [0.36, 0.86], 0, Math.PI * 2, 200),
    }
  }, [])
  return (
    <group>
      <mesh geometry={vidrio}><meshStandardMaterial color="#cfe8ff" transparent opacity={0.28} roughness={0.1} metalness={0.3} side={THREE.DoubleSide} depthWrite={false} /></mesh>
      <mesh geometry={pasamanos}><meshLambertMaterial color="#c9ccd2" side={THREE.DoubleSide} /></mesh>
      <mesh geometry={muro}><meshLambertMaterial color="#8a1f2e" side={THREE.DoubleSide} /></mesh>
    </group>
  )
}

// Escaleras entre bloques (en las dos bandejas) y bocas de salida numeradas en la alta.
function Escaleras({ numeros }) {
  const { piezas, carteles } = useMemo(() => {
    const piezas = []
    const carteles = []
    PASILLOS.forEach((t, i) => {
      const b = puntoBorde(t)
      const giro = Math.atan2(b.nx, b.nz) // +z local hacia afuera (sube la tribuna)
      for (const [nombre, g] of Object.entries(BANDEJAS)) {
        // la escalera que pasa bajo el palco de la deudora se corta antes de su piso
        const bajoPalco = nombre === 'alta' && b.z > 9 && Math.abs(b.x) < 4.8
        const largo = (bajoPalco ? 6 : g.filas) * Math.hypot(g.paso, g.sube)
        const pos = [b.x + b.nx * g.d0, g.h0 + g.sube, b.z + b.nz * g.d0]
        const base = marco(pos, giro)
        const rampa = marcoHijo(base, [0, 0, 0], -Math.atan2(g.sube, g.paso))
        piezas.push(caja(rampa, [0, -0.03, largo / 2], [0.3, 0.04, largo], nombre === 'baja' ? '#d8d0bf' : '#e3d6b4'))
        // filo amarillo a los lados, como en las escaleras de verdad
        for (const x of [-0.16, 0.16]) piezas.push(caja(rampa, [x, -0.025, largo / 2], [0.025, 0.05, largo], '#e9c94a'))
        if (nombre !== 'alta') continue
        const boca = marcoHijo(base, [0, g.sube * 1.2, g.paso * 1.7])
        piezas.push(caja(boca, [0, 0, 0], [0.95, 0.9, 0.9], CONCRETO))
        piezas.push(caja(boca, [0, -0.1, -0.452], [0.66, 0.6, 0.012], '#050507'))
        carteles.push({ numero: i + 1, pos: [pos[0] - b.nx * 0.456 + b.nx * g.paso * 1.7, pos[1] + g.sube * 1.2 + 0.34, pos[2] - b.nz * 0.456 + b.nz * g.paso * 1.7], giro: giro + Math.PI })
      }
    })
    return { piezas, carteles }
  }, [])
  return (
    <group>
      <Cajas lista={piezas} />
      {numeros && carteles.map((c) => (
        <Text key={c.numero} position={c.pos} rotation={[0, c.giro, 0]} fontSize={0.11} color="#8a1f2e" anchorX="center" anchorY="middle" letterSpacing={0.05}>
          {`SECTOR ${c.numero}`}
        </Text>
      ))}
    </group>
  )
}

export default function Estructura({ calidad = 'alta' }) {
  return (
    <group>
      <Fachada />
      <Barandas />
      <Escaleras numeros={calidad === 'alta'} />
    </group>
  )
}
