import { useEffect, useState } from 'react'
import { Text } from '@react-three/drei'

// Los planes, escritos en una pizarra de la pared del camerino: dos columnas
// (por hacer y hechas). Todo se hace apuntando y con clic, sin paneles encima:
//  - clic en la fila: pasa de "por hacer" a "hecha" y al revés
//  - clic en la etiqueta: cambia la prioridad
//  - clic en la x: borra (pide un segundo clic)
//  - clic en "+ agregar plan": se escribe ahí mismo con el teclado
// Cada pieza lleva en userData el texto que se muestra al apuntar y la función `al`.

const ANCHO = 5.3
const ALTO = 2.75
const COL = 2.52
const FILA = 0.215
const LETRA = 0.1
const POR_COLUMNA = 9
const TIZA = '#f4f1e6'
const ORO = '#f5d67b'
const PRIORIDAD = {
  alta: { color: '#e0526c', texto: 'ALTA' },
  media: { color: '#d9a93a', texto: 'MEDIA' },
  baja: { color: '#8fa39a', texto: 'BAJA' },
}
const ORDEN = { alta: 0, media: 1, baja: 2 }

const corto = (texto, n = 27) => (texto.length > n ? texto.slice(0, n - 1).trimEnd() + '…' : texto)
const diaMes = (fecha) => (fecha ? fecha.slice(8, 10) + '/' + fecha.slice(5, 7) : '')

function Fila({ plan, y, ops, apuntada, porBorrar, pedirBorrar }) {
  const base = `plan:${plan.id}`
  const sobre = apuntada === `${base}:hecho`
  const prior = PRIORIDAD[plan.prior] || PRIORIDAD.media
  const confirmar = porBorrar === plan.id
  return (
    <group position={[0, y, 0]}>
      <mesh userData={{ accion: `${base}:hecho`, texto: plan.hecho ? `↺ Volver a "por hacer": ${plan.titulo}` : `✔ Marcar como hecho: ${plan.titulo}`, al: () => ops.alternar(plan.id) }}>
        <planeGeometry args={[COL, FILA * 0.9]} />
        <meshStandardMaterial color={sobre ? '#3d7558' : '#244536'} />
      </mesh>
      {/* casilla */}
      <mesh position={[-COL / 2 + 0.12, 0, 0.002]}><planeGeometry args={[0.12, 0.12]} /><meshBasicMaterial color={TIZA} /></mesh>
      <mesh position={[-COL / 2 + 0.12, 0, 0.003]}><planeGeometry args={[0.09, 0.09]} /><meshBasicMaterial color={plan.hecho ? '#5fcf86' : '#1b3327'} /></mesh>
      <Text position={[-COL / 2 + 0.24, 0, 0.003]} fontSize={LETRA} color={plan.hecho ? '#9fb5a6' : TIZA} anchorX="left" anchorY="middle">
        {corto(plan.titulo, plan.fecha ? 23 : 27)}
      </Text>
      {plan.fecha && (
        <Text position={[COL / 2 - (plan.hecho ? 0.22 : 0.6), 0, 0.003]} fontSize={LETRA * 0.72} color={ORO} anchorX="right" anchorY="middle">{diaMes(plan.fecha)}</Text>
      )}
      {!plan.hecho && (
        <group position={[COL / 2 - 0.38, 0, 0.004]}>
          <mesh userData={{ accion: `${base}:prior:${plan.prior || 'media'}`, texto: `🎚️ Cambiar prioridad (ahora: ${plan.prior || 'media'})`, al: () => ops.prioridad(plan.id) }}>
            <planeGeometry args={[0.36, FILA * 0.62]} />
            <meshBasicMaterial color={apuntada?.startsWith(`${base}:prior`) ? '#ffffff' : prior.color} />
          </mesh>
          <Text position={[0, 0, 0.002]} fontSize={LETRA * 0.66} color="#1b241f" anchorX="center" anchorY="middle" letterSpacing={0.06}>{prior.texto}</Text>
        </group>
      )}
      <group position={[COL / 2 - 0.1, 0, 0.004]}>
        {/* la clave cambia al pedir confirmación, para que el aviso de abajo se actualice */}
        <mesh userData={{ accion: `${base}:borrar${confirmar ? ':seguro' : ''}`, texto: confirmar ? `✕ Clic otra vez para borrar "${plan.titulo}"` : `✕ Borrar: ${plan.titulo}`, al: () => (confirmar ? ops.borrar(plan.id) : pedirBorrar(plan.id)) }}>
          <planeGeometry args={[0.14, 0.14]} />
          <meshBasicMaterial color={confirmar ? '#ff3b55' : apuntada?.startsWith(`${base}:borrar`) ? '#d9485f' : '#7a2c3a'} />
        </mesh>
        <Text position={[0, 0.005, 0.002]} fontSize={LETRA * 0.95} color={TIZA} anchorX="center" anchorY="middle">{confirmar ? '?' : 'x'}</Text>
      </group>
    </group>
  )
}

function Columna({ titulo, color, lista, x, primera, ops, apuntada, porBorrar, pedirBorrar, nombre }) {
  const porPagina = POR_COLUMNA - (primera ? 1 : 0)
  const paginas = Math.max(1, Math.ceil(lista.length / porPagina))
  const [pagina, setPagina] = useState(0)
  const actual = Math.min(pagina, paginas - 1)
  const visibles = lista.slice(actual * porPagina, (actual + 1) * porPagina)
  const y0 = ALTO / 2 - 0.8
  const clavePagina = `planes:${nombre}:pagina`
  return (
    <group position={[x, 0, 0]}>
      <Text position={[-COL / 2, ALTO / 2 - 0.52, 0.003]} fontSize={LETRA * 1.25} color={color} anchorX="left" anchorY="middle" letterSpacing={0.1}>
        {`${titulo} • ${lista.length}`}
      </Text>
      <mesh position={[0, ALTO / 2 - 0.63, 0.002]}><planeGeometry args={[COL, 0.012]} /><meshBasicMaterial color={color} /></mesh>
      {primera}
      {visibles.map((p, i) => (
        <Fila key={p.id} plan={p} y={y0 - (i + (primera ? 1 : 0)) * FILA} ops={ops} apuntada={apuntada} porBorrar={porBorrar} pedirBorrar={pedirBorrar} />
      ))}
      {lista.length === 0 && (
        <Text position={[0, y0 - (primera ? 2 : 1) * FILA, 0.003]} fontSize={LETRA * 0.9} color="#9fb5a6" anchorX="center" anchorY="middle">
          {primera ? 'todo hecho, amor' : 'aquí irán los planes cumplidos'}
        </Text>
      )}
      {paginas > 1 && (
        <group position={[0, -ALTO / 2 + 0.1, 0.002]}>
          <mesh userData={{ accion: clavePagina, texto: '📄 Ver más planes', al: () => setPagina((p) => (Math.min(p, paginas - 1) + 1) % paginas) }}>
            <planeGeometry args={[1.3, 0.13]} />
            <meshBasicMaterial color={apuntada === clavePagina ? '#3d7558' : '#1b3327'} />
          </mesh>
          <Text position={[0, 0, 0.002]} fontSize={LETRA * 0.8} color={TIZA} anchorX="center" anchorY="middle">{`ver más  (${actual + 1}/${paginas})`}</Text>
        </group>
      )}
    </group>
  )
}

export default function TablaPlanes({ planes, ops, apuntado, escribiendo = null, ...props }) {
  const apuntada = apuntado?.accion || null
  const [porBorrar, setPorBorrar] = useState(null)
  // el aviso de borrar se cancela solo si no se confirma
  useEffect(() => {
    if (!porBorrar) return undefined
    const t = setTimeout(() => setPorBorrar(null), 3500)
    return () => clearTimeout(t)
  }, [porBorrar])

  const porHacer = planes.filter((p) => !p.hecho).sort((a, b) => (ORDEN[a.prior] ?? 1) - (ORDEN[b.prior] ?? 1))
  const hechas = planes.filter((p) => p.hecho)
  const y0 = ALTO / 2 - 0.8
  const tecleando = escribiendo !== null
  const agregar = (
    <group position={[0, y0, 0]}>
      <mesh userData={{ accion: 'planes:nuevo', texto: '✏️ Agregar un plan (se escribe con el teclado)', al: ops.nuevo }}>
        <planeGeometry args={[COL, FILA * 0.9]} />
        <meshStandardMaterial color={tecleando ? '#f4f1e6' : apuntada === 'planes:nuevo' ? '#3d7558' : '#1b3327'} />
      </mesh>
      <Text position={[-COL / 2 + 0.08, 0, 0.003]} fontSize={LETRA} color={tecleando ? '#1b241f' : ORO} anchorX="left" anchorY="middle">
        {tecleando ? `${escribiendo.slice(-34)}_` : '+ agregar plan'}
      </Text>
    </group>
  )
  const comun = { ops, apuntada, porBorrar, pedirBorrar: setPorBorrar }
  return (
    <group {...props}>
      {/* la pizarra y su marco de madera */}
      <mesh position={[0, 0, -0.03]}><boxGeometry args={[ANCHO + 0.16, ALTO + 0.16, 0.05]} /><meshStandardMaterial color="#8a5a3a" roughness={0.7} /></mesh>
      <mesh position={[0, 0, -0.003]}><planeGeometry args={[ANCHO, ALTO]} /><meshStandardMaterial color="#1f3a2c" roughness={0.95} /></mesh>
      <Text position={[0, ALTO / 2 - 0.2, 0.003]} fontSize={0.19} color={TIZA} anchorX="center" anchorY="middle" letterSpacing={0.14}>NUESTROS PLANES</Text>
      <Text position={[0, -ALTO / 2 + 0.1, 0.003]} fontSize={LETRA * 0.62} color="#9fb5a6" anchorX="center" anchorY="middle">
        {tecleando ? 'Enter: guardar  •  Esc: cancelar' : 'clic en un plan: hecho / por hacer'}
      </Text>
      <Columna nombre="porHacer" titulo="POR HACER" color="#ff8fa3" lista={porHacer} x={-ANCHO / 4 - 0.02} primera={agregar} {...comun} />
      <Columna nombre="hechas" titulo="HECHAS" color="#7bd88f" lista={hechas} x={ANCHO / 4 + 0.02} {...comun} />
    </group>
  )
}
