import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import * as THREE from 'three'
import { B0, D_PALCOS, ESCALA_ESTADIO, H_PALCOS } from './Estadio'
import { NOMBRES } from '../data/contenido'
import { DEUDA_INICIAL, DEUDA_ORIGINAL, REGLAS, TARIFAS, formatoCC, urlFotoDeudora } from '../data/deudas'

// Palco VIP en la Tribuna Occidente, sobre la primera bandeja: ahí está la
// deuda de Cheva. Se llega por dentro: túnel, camerino y la escalera a palcos.
// Todo se ve y se usa en las paredes: se apunta a una tarifa y con clic se paga.
// Medidas sin escalar (va dentro del grupo del estadio).

export const PALCO = {
  x0: -4.2,
  x1: 4.2,
  z0: B0 + D_PALCOS - 2.86, // vidrio que da al campo
  z1: B0 + D_PALCOS - 0.06, // pared del fondo
  piso: H_PALCOS + 0.04,
  alto: 1.6,
}
// Puerta de la escalera, en la pared derecha (x1): baja al camerino.
export const PUERTA_PALCO = { z0: PALCO.z0 + 0.9, z1: PALCO.z0 + 1.6 }

// Mesa de ludo (lado izquierdo) y tele (esquina derecha del fondo).
// Dónde está la tele (para que su sonido se oiga más de cerca).
export const TELE = { x: PALCO.x1 - 0.62, z: PALCO.z1 - 0.34 }
export const MESA_LUDO = { x: PALCO.x0 + 1.25, z: (PALCO.z0 + PALCO.z1) / 2 - 0.05, radio: 0.42 }

const GRANATE = '#8a1f2e'
const ORO = '#d4a93a'
const CREMA = '#efe3c4'
const OSCURO = '#2b0c12'

// Butaca del palco: se apunta y con clic (o E) Cheva se sienta a ver el partido.
function Asiento({ position }) {
  const lugar = { x: position[0] * ESCALA_ESTADIO, z: position[2] * ESCALA_ESTADIO }
  return (
    <group position={position} scale={0.55} userData={{ accion: 'sentarse', asiento: lugar, alcance: 3 }}>
      <mesh position={[0, 0.12, 0]}><boxGeometry args={[0.34, 0.08, 0.3]} /><meshStandardMaterial color={GRANATE} /></mesh>
      <mesh position={[0, 0.28, 0.14]}><boxGeometry args={[0.34, 0.3, 0.06]} /><meshStandardMaterial color={GRANATE} /></mesh>
      <mesh position={[0, 0.04, 0]}><boxGeometry args={[0.05, 0.08, 0.05]} /><meshStandardMaterial color="#333" /></mesh>
    </group>
  )
}

// Tablero con filas: cada fila es una tarifa y se puede "pagar" apuntándola.
const FILA = 0.078
const LETRA = 0.042
function TablaTarifas({ grupos, ancho, apuntada, ...props }) {
  const filas = []
  let y = 0
  grupos.forEach(([titulo, lista]) => {
    filas.push({ tipo: 'titulo', titulo, y })
    y -= FILA * 1.15
    lista.forEach((t) => { filas.push({ tipo: 'tarifa', t, y }); y -= FILA })
    y -= FILA * 0.35
  })
  const alto = -y + FILA * 0.4
  return (
    <group {...props}>
      <mesh position={[0, -alto / 2 + FILA * 0.6, -0.004]}><planeGeometry args={[ancho + 0.06, alto + 0.06]} /><meshStandardMaterial color={OSCURO} /></mesh>
      {filas.map((f) => f.tipo === 'titulo' ? (
        <Text key={f.titulo} position={[-ancho / 2 + 0.03, f.y, 0.002]} fontSize={LETRA * 1.15} color={ORO} anchorX="left" anchorY="middle" letterSpacing={0.08}>
          {f.titulo.toUpperCase()}
        </Text>
      ) : (
        <group key={f.t.id} position={[0, f.y, 0]}>
          <mesh userData={{ accion: 'pagar', tarifa: f.t }}>
            <planeGeometry args={[ancho, FILA * 0.9]} />
            <meshStandardMaterial color={apuntada === f.t.id ? '#ff8fa3' : '#4a1320'} emissive={apuntada === f.t.id ? '#ff4d6d' : '#000'} emissiveIntensity={apuntada === f.t.id ? 0.35 : 0} />
          </mesh>
          <Text position={[-ancho / 2 + 0.03, 0, 0.002]} fontSize={LETRA} maxWidth={ancho - 0.25} color={apuntada === f.t.id ? '#2b0c12' : CREMA} anchorX="left" anchorY="middle">
            {f.t.motivo}
          </Text>
          <Text position={[ancho / 2 - 0.03, 0, 0.002]} fontSize={LETRA} color={apuntada === f.t.id ? '#2b0c12' : '#F5D67B'} anchorX="right" anchorY="middle">
            {f.t.coins}
          </Text>
        </group>
      ))}
    </group>
  )
}

// Tablero de multas: lo que se suma a la deuda por no mandar las fotos del día
// o por no verse. Los botones marcan si hoy (o ayer) se vieron.
function TablaMultas({ multas, alternar, apuntada, ...props }) {
  if (!multas) return null
  const ancho = 1.2
  const izq = -ancho / 2 + 0.04
  const der = ancho / 2 - 0.04
  const fotosHoy = multas.fotosHoy
  const filas = [
    [`Fotos de hoy para ${NOMBRES.el}`, fotosHoy === null ? '?' : `${fotosHoy} de ${REGLAS.fotosPorDia}`, fotosHoy >= REGLAS.fotosPorDia ? '#7CFC9A' : '#F5D67B'],
    [`Días sin sus ${REGLAS.fotosPorDia} fotos: ${multas.diasSinFotos} (+${REGLAS.multaFotos} c/u)`, `+${multas.porFotos}`, '#ff8fa3'],
    [`Días sin verse: ${multas.diasSinVerse} (+${REGLAS.multaSinVerse} c/u)`, `+${multas.porSinVerse}`, '#ff8fa3'],
    ['Total de multas', `+${formatoCC(multas.total)}`, '#ff8fa3'],
  ]
  const botones = [
    ['vistoHoy', 'hoy', multas.vistoHoy, 'Hoy nos vimos'],
    ...(multas.ayerCuenta ? [['vistoAyer', 'ayer', multas.vistoAyer, 'Ayer nos vimos']] : []),
  ]
  return (
    <group {...props}>
      <mesh position={[0, -0.3, -0.004]}><planeGeometry args={[ancho + 0.06, 0.78]} /><meshStandardMaterial color={OSCURO} /></mesh>
      <Text position={[izq, 0, 0.002]} fontSize={LETRA * 1.15} color={ORO} anchorX="left" anchorY="middle" letterSpacing={0.08}>MULTAS</Text>
      {filas.map(([texto, valor, color], i) => (
        <group key={i} position={[0, -0.09 - i * FILA, 0]}>
          <Text position={[izq, 0, 0.002]} fontSize={LETRA * 0.85} maxWidth={ancho - 0.3} color={CREMA} anchorX="left" anchorY="middle">{texto}</Text>
          <Text position={[der, 0, 0.002]} fontSize={LETRA * 0.85} color={color} anchorX="right" anchorY="middle">{valor}</Text>
        </group>
      ))}
      {botones.map(([accion, cual, hecho, texto], i) => {
        const encima = apuntada === accion
        return (
          <group key={accion} position={[0, -0.45 - i * 0.11, 0]} userData={{ accion, texto: `${hecho ? '↺ Desmarcar' : '✓ Marcar'}: ${texto.toLowerCase()}`, al: () => alternar?.(cual) }}>
            <mesh><planeGeometry args={[ancho - 0.08, 0.09]} /><meshStandardMaterial color={encima ? '#ff8fa3' : hecho ? '#1f5a36' : '#4a1320'} /></mesh>
            <Text position={[0, 0, 0.002]} fontSize={0.038} color={encima ? OSCURO : hecho ? '#7CFC9A' : CREMA} anchorX="center" anchorY="middle">
              {hecho ? `✓ ${texto}` : `${texto}: marcar`}
            </Text>
          </group>
        )
      })}
    </group>
  )
}

// Texto que sube y se desvanece al pagar.
function Festejo({ festejo }) {
  const ref = useRef()
  const inicio = useRef(0)
  const ultimo = useRef(null)
  useFrame((state) => {
    if (!ref.current) return
    if (festejo?.id !== ultimo.current) { ultimo.current = festejo?.id; inicio.current = state.clock.elapsedTime }
    const t = state.clock.elapsedTime - inicio.current
    const vivo = festejo && t < 2
    ref.current.visible = !!vivo
    if (vivo) {
      ref.current.position.y = 0.55 + t * 0.12
      ref.current.fillOpacity = Math.max(0, 1 - t / 2)
    }
  })
  return (
    <Text ref={ref} position={[0, 0.55, 0.02]} fontSize={0.09} color="#7CFC9A" anchorX="center" anchorY="middle" outlineWidth={0.004} outlineColor="#0b3d1a">
      {festejo?.texto || ''}
    </Text>
  )
}

// Foto de la deudora como textura (recortada al centro para que quede cuadrada).
function FotoDeudora(props) {
  const tex = useMemo(() => {
    const t = new THREE.TextureLoader().load(urlFotoDeudora(), (cargada) => {
      const { width, height } = cargada.image
      if (width > height) { cargada.repeat.set(height / width, 1); cargada.offset.set((1 - height / width) / 2, 0) }
      else { cargada.repeat.set(1, width / height); cargada.offset.set(0, (1 - width / height) / 2) }
    })
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  useEffect(() => () => tex.dispose(), [tex])
  return (
    <group {...props}>
      <mesh position={[0, 0, -0.001]}><planeGeometry args={[0.54, 0.54]} /><meshBasicMaterial color="#f5d67b" /></mesh>
      <mesh><planeGeometry args={[0.5, 0.5]} /><meshBasicMaterial map={tex} /></mesh>
      <group position={[0.14, 0.2, 0.004]} rotation={[0, 0, -0.2]}>
        <mesh><planeGeometry args={[0.3, 0.075]} /><meshBasicMaterial color="white" /></mesh>
        <Text position={[0, 0, 0.002]} fontSize={0.052} color="#ff4d6d" anchorX="center" anchorY="middle" letterSpacing={0.12} fontWeight={700}>DEUDORA</Text>
      </group>
    </group>
  )
}

// Mesa con el tablero de ludo: se apunta y con clic (o E) se abre la partida.
function texturaLudo() {
  const c = document.createElement('canvas')
  c.width = c.height = 150
  const g = c.getContext('2d')
  g.fillStyle = '#fffdf8'
  g.fillRect(0, 0, 150, 150)
  const u = 10
  for (const [f, col, color] of [[0, 0, '#e0527a'], [9, 9, '#1f5fae'], [0, 9, '#f5d67b'], [9, 0, '#8a1f2e']]) {
    g.fillStyle = color
    g.fillRect(col * u, f * u, 6 * u, 6 * u)
    g.fillStyle = '#ffffff'
    g.fillRect(col * u + u, f * u + u, 4 * u, 4 * u)
  }
  g.fillStyle = '#e0527a'
  g.fillRect(u, 7 * u, 5 * u, u)
  g.fillStyle = '#1f5fae'
  g.fillRect(9 * u, 7 * u, 5 * u, u)
  g.strokeStyle = 'rgba(0,0,0,0.25)'
  for (let i = 0; i <= 15; i++) { g.beginPath(); g.moveTo(i * u, 60); g.lineTo(i * u, 90); g.moveTo(60, i * u); g.lineTo(90, i * u); g.stroke() }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}
function MesaLudo({ position }) {
  const tex = useMemo(texturaLudo, [])
  return (
    <group position={position} userData={{ accion: 'ludo' }}>
      <mesh position={[0, 0.2, 0]}><cylinderGeometry args={[0.05, 0.14, 0.4, 12]} /><meshStandardMaterial color="#3a2a22" /></mesh>
      <mesh position={[0, 0.42, 0]}><boxGeometry args={[0.66, 0.04, 0.66]} /><meshStandardMaterial color="#5a3b2a" /></mesh>
      <mesh position={[0, 0.443, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.56, 0.56]} /><meshStandardMaterial map={tex} roughness={0.6} /></mesh>
      {/* fichas y dado */}
      {[[-0.2, -0.2, '#e0527a'], [-0.14, -0.14, '#e0527a'], [0.2, 0.2, '#1f5fae'], [0.14, 0.2, '#1f5fae']].map(([x, z, color], i) => (
        <mesh key={i} position={[x, 0.465, z]}><cylinderGeometry args={[0.012, 0.02, 0.04, 10]} /><meshStandardMaterial color={color} /></mesh>
      ))}
      <mesh position={[0.05, 0.462, -0.03]} rotation={[0, 0.5, 0]}><boxGeometry args={[0.035, 0.035, 0.035]} /><meshStandardMaterial color="white" /></mesh>
      {/* banquitos, uno frente al otro */}
      {[-0.52, 0.52].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh position={[0, 0.12, 0]}><cylinderGeometry args={[0.03, 0.03, 0.24, 8]} /><meshStandardMaterial color="#333" /></mesh>
          <mesh position={[0, 0.26, 0]}><cylinderGeometry args={[0.13, 0.13, 0.05, 16]} /><meshStandardMaterial color={GRANATE} /></mesh>
        </group>
      ))}
      <Text position={[0, 0.72, 0]} fontSize={0.06} color="#F5D67B" anchorX="center" anchorY="middle" outlineWidth={0.004} outlineColor="#2B2D42">🎲 LUDO • para dos</Text>
    </group>
  )
}

// Tele del palco: una cámara de transmisión mira el campo y lo que ve se pinta
// en la pantalla. Pintarla es dibujar el estadio otra vez, así que se cuida:
// solo trabaja con Cheva en el palco, solo si la pantalla está a la vista, y a
// pocos cuadros por segundo y poca resolución (menos mientras más baja la calidad).
const AJUSTE_TELE = {
  alta: { cuadrosPorSegundo: 12, tam: [384, 216] },
  media: { cuadrosPorSegundo: 6, tam: [320, 180] },
  baja: { cuadrosPorSegundo: 3, tam: [256, 144] },
}
function Tele({ activo, calidad = 'alta', ...props }) {
  const { gl, scene } = useThree()
  const pantalla = useRef()
  const espera = useRef(0)
  const aLaVista = useRef(false)
  const { cuadrosPorSegundo, tam } = AJUSTE_TELE[calidad] || AJUSTE_TELE.alta
  const destino = useMemo(() => new THREE.WebGLRenderTarget(tam[0], tam[1]), [tam])
  const camara = useMemo(() => new THREE.PerspectiveCamera(34, 16 / 9, 1, 500), [])
  useEffect(() => () => destino.dispose(), [destino])
  useFrame((state, dt) => {
    if (!activo || !pantalla.current) return
    espera.current += dt
    // onBeforeRender solo se llama si la pantalla se dibujó en el cuadro anterior:
    // de espaldas a la tele no se gasta nada.
    const seVio = aLaVista.current
    aLaVista.current = false
    if (!seVio || espera.current < 1 / cuadrosPorSegundo) return
    espera.current = 0
    const t = state.clock.elapsedTime
    // paneo lento, como la cámara principal de una transmisión
    camara.position.set(Math.sin(t * 0.06) * 10, 13, 21)
    camara.lookAt(Math.sin(t * 0.21) * 12, 0, Math.cos(t * 0.17) * 4 - 2)
    const antes = gl.getRenderTarget()
    const sombras = gl.shadowMap.autoUpdate
    pantalla.current.visible = false // la pantalla no puede verse a sí misma
    gl.shadowMap.autoUpdate = false
    gl.setRenderTarget(destino)
    gl.render(scene, camara)
    gl.setRenderTarget(antes)
    gl.shadowMap.autoUpdate = sombras
    pantalla.current.visible = true
  })
  return (
    <group {...props}>
      <mesh position={[0, 0, -0.03]}><boxGeometry args={[0.86, 0.5, 0.05]} /><meshStandardMaterial color="#0c0d12" roughness={0.4} /></mesh>
      <mesh ref={pantalla} onBeforeRender={() => { aLaVista.current = true }}><planeGeometry args={[0.8, 0.45]} /><meshBasicMaterial map={destino.texture} /></mesh>
      <mesh position={[-0.33, 0.185, 0.002]}><planeGeometry args={[0.11, 0.045]} /><meshBasicMaterial color="#d81e2c" /></mesh>
      <Text position={[-0.33, 0.185, 0.004]} fontSize={0.026} color="white" anchorX="center" anchorY="middle" fontWeight={700}>● EN VIVO</Text>
      <mesh position={[0, 0.3, -0.12]} rotation={[0.5, 0, 0]}><boxGeometry args={[0.05, 0.05, 0.3]} /><meshStandardMaterial color="#333" /></mesh>
    </group>
  )
}

const fechaCorta = (ms) => (ms ? new Date(ms).toLocaleDateString('es-PE', { day: 'numeric', month: 'short' }) : '')

export function PalcoDeudora({ deudas, apuntada, festejo, activo = false, calidad = 'alta' }) {
  const { x0, x1, z0, z1, piso, alto } = PALCO
  const restante = deudas?.restante ?? DEUDA_INICIAL
  const pagado = deudas?.pagado ?? 0
  const pagos = deudas?.pagos ?? []
  const ancho = x1 - x0
  const fondo = z1 - z0
  const cx = (x0 + x1) / 2
  const cz = (z0 + z1) / 2
  const total = deudas?.total ?? DEUDA_INICIAL
  const avance = Math.min(100, (pagado / total) * 100)
  const puertaZ = (PUERTA_PALCO.z0 + PUERTA_PALCO.z1) / 2
  const dulces = TARIFAS.filter((t) => t.tipo !== 'picante')
  return (
    <group userData={{ soloEn: 'palco' }}>
      {/* estructura */}
      <mesh position={[cx, piso - 0.06, cz]}><boxGeometry args={[ancho + 0.1, 0.12, fondo + 0.02]} /><meshStandardMaterial color="#3a2a22" /></mesh>
      <mesh position={[cx, piso + alto + 0.05, cz]}><boxGeometry args={[ancho + 0.1, 0.1, fondo + 0.02]} /><meshStandardMaterial color="#e9e2d3" /></mesh>
      {[x0, x1].map((x) => (
        <mesh key={x} position={[x, piso + alto / 2, cz]}><boxGeometry args={[0.06, alto, fondo]} /><meshStandardMaterial color="#efe3c4" /></mesh>
      ))}
      <mesh position={[cx, piso + alto / 2, z1]} rotation={[0, Math.PI, 0]}><planeGeometry args={[ancho, alto]} /><meshStandardMaterial color="#f2ead8" side={THREE.DoubleSide} /></mesh>
      {/* frente: baranda granate y vidrio hacia el campo */}
      <mesh position={[cx, piso - 0.2, z0]}><boxGeometry args={[ancho + 0.12, 0.3, 0.06]} /><meshStandardMaterial color={GRANATE} /></mesh>
      <Text position={[cx, piso - 0.2, z0 - 0.04]} rotation={[0, Math.PI, 0]} fontSize={0.14} color={ORO} anchorX="center" anchorY="middle" letterSpacing={0.1}>
        PALCO DE LA DEUDORA
      </Text>
      {/* ventanal de piso a techo: vidrio azulado con marco y parantes de aluminio */}
      <mesh position={[cx, piso + alto / 2, z0]}>
        <planeGeometry args={[ancho, alto]} />
        <meshStandardMaterial color="#8fc4ee" transparent opacity={0.24} roughness={0.05} metalness={0.7} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      {[piso + 0.02, piso + alto - 0.02].map((y) => (
        <mesh key={y} position={[cx, y, z0]}><boxGeometry args={[ancho, 0.04, 0.05]} /><meshStandardMaterial color="#c9ccd2" metalness={0.7} roughness={0.3} /></mesh>
      ))}
      {Array.from({ length: 7 }, (_, i) => x0 + (ancho * i) / 6).map((x) => (
        <mesh key={x} position={[x, piso + alto / 2, z0]}><boxGeometry args={[0.035, alto, 0.05]} /><meshStandardMaterial color="#c9ccd2" metalness={0.7} roughness={0.3} /></mesh>
      ))}
      {/* reflejos en diagonal, para que se note que hay vidrio */}
      {[-3.1, -0.4, 2.3].map((x) => (
        <mesh key={x} position={[cx + x, piso + 0.8, z0 + 0.004]} rotation={[0, 0, 0.5]}>
          <planeGeometry args={[0.1, 1.5]} />
          <meshBasicMaterial color="white" transparent opacity={0.1} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      ))}
      {/* columnas debajo, sobre las gradas */}
      {[x0 + 0.1, x1 - 0.1].map((x) => (
        <mesh key={x} position={[x, piso - 0.9, z0 + 0.1]}><boxGeometry args={[0.1, 1.6, 0.1]} /><meshStandardMaterial color="#d8d0bf" /></mesh>
      ))}
      <pointLight position={[cx, piso + alto - 0.2, cz]} intensity={4.5} distance={7} color="#ffe2b0" />
      <pointLight position={[cx, piso + 1, z1 - 0.7]} intensity={1.2} distance={2.5} color="#fff1d6" />

      {/* asientos mirando al campo */}
      {[-1.3, -0.95, 0.95, 1.3, 2.3, 2.65, 3.0].map((x) => <Asiento key={x} position={[x, piso, z0 + 0.3]} />)}

      <MesaLudo position={[MESA_LUDO.x, piso, MESA_LUDO.z]} />
      {/* tele en la esquina derecha del fondo, girada hacia la sala */}
      <Tele activo={activo} calidad={calidad} position={[x1 - 0.62, piso + 1.12, z1 - 0.34]} rotation={[0, Math.PI + 0.6, 0]} />

      {/* pared del fondo: tarifas | deudora | tarifas picositas. Mirando la pared, +x local queda a la derecha. */}
      <group position={[cx, piso, z1 - 0.02]} rotation={[0, Math.PI, 0]}>
        <TablaTarifas
          position={[-1.32, 1.36, 0]}
          ancho={1.1}
          apuntada={apuntada}
          grupos={[['Dulces', dulces.filter((t) => t.tipo === 'dulce')], ['Juguetones', dulces.filter((t) => t.tipo !== 'dulce')]]}
        />
        <TablaTarifas position={[1.32, 1.36, 0]} ancho={1.1} apuntada={apuntada} grupos={[['Picositos', TARIFAS.filter((t) => t.tipo === 'picante')]]} />

        {/* multas: a la derecha de las tarifas picositas */}
        <TablaMultas position={[2.62, 1.36, 0]} multas={deudas?.multas} alternar={deudas?.alternarVisto} apuntada={apuntada} />

        {/* la deudora */}
        <group position={[0, 0.95, 0]}>
          <mesh position={[0, -0.02, -0.004]}><planeGeometry args={[1.32, 1.02]} /><meshStandardMaterial color={OSCURO} /></mesh>
          <mesh position={[0, -0.02, -0.002]}><planeGeometry args={[1.28, 0.98]} /><meshStandardMaterial color={GRANATE} /></mesh>
          <Text position={[0, 0.42, 0.002]} fontSize={0.045} color={ORO} anchorX="center" anchorY="middle" letterSpacing={0.3}>SE BUSCA</Text>
          <FotoDeudora position={[-0.33, 0.08, 0.003]} />
          <Text position={[0.06, 0.28, 0.002]} fontSize={0.1} color="white" anchorX="left" anchorY="middle">{NOMBRES.apodo}</Text>
          <Text position={[0.06, 0.18, 0.002]} fontSize={0.04} color="#f3d9dd" anchorX="left" anchorY="middle">{`le debe a ${NOMBRES.el}`}</Text>
          <Text position={[0.06, 0.06, 0.002]} fontSize={0.105} color="#F5D67B" anchorX="left" anchorY="middle">{formatoCC(restante)}</Text>
          {/* barra de avance */}
          <mesh position={[0, -0.22, 0.002]}><planeGeometry args={[1.12, 0.045]} /><meshStandardMaterial color="#5a1422" /></mesh>
          {avance > 0 && (
            <mesh position={[-0.56 + (1.12 * avance) / 200, -0.22, 0.003]}><planeGeometry args={[(1.12 * avance) / 100, 0.045]} /><meshStandardMaterial color="#7CFC9A" emissive="#7CFC9A" emissiveIntensity={0.3} /></mesh>
          )}
          <Text position={[0, -0.29, 0.002]} fontSize={0.032} color="#f3d9dd" anchorX="center" anchorY="middle">
            {`pagado ${formatoCC(pagado)} de ${formatoCC(total)}`}
          </Text>
          <Text position={[0, -0.35, 0.002]} fontSize={0.026} color="#c9a3aa" anchorX="center" anchorY="middle" maxWidth={1.2} textAlign="center">
            {`deuda original ${formatoCC(DEUDA_ORIGINAL)}, reestructurada por el FMI del amor`}
          </Text>
          <Text position={[0, -0.44, 0.002]} fontSize={0.035} color={restante === 0 ? '#7CFC9A' : ORO} anchorX="center" anchorY="middle">
            {restante === 0 ? '¡Deuda saldada! Ahora Iván te debe a ti' : 'apunta a una tarifa y haz clic para pagar'}
          </Text>
          <Festejo festejo={festejo} />
        </group>
      </group>

      {/* pared izquierda: historial de pagos */}
      <group position={[x0 + 0.035, piso, cz + 0.15]} rotation={[0, Math.PI / 2, 0]}>
        <mesh position={[0, 0.92, -0.003]}><planeGeometry args={[1.3, 0.92]} /><meshStandardMaterial color={OSCURO} /></mesh>
        <Text position={[-0.6, 1.3, 0]} fontSize={0.05} color={ORO} anchorX="left" anchorY="middle" letterSpacing={0.08}>HISTORIAL DE PAGOS</Text>
        {pagos.length === 0 && (
          <Text position={[0, 0.95, 0]} fontSize={0.04} color="#c9a3aa" anchorX="center" anchorY="middle">todavía no paga nada…</Text>
        )}
        {pagos.slice(0, 8).map((p, i) => (
          <group key={p.id} position={[0, 1.2 - i * 0.075, 0]}>
            <Text position={[-0.6, 0, 0]} fontSize={0.036} maxWidth={0.85} color={CREMA} anchorX="left" anchorY="middle">
              {`${p.motivo}${p.cantidad > 1 ? ` ×${p.cantidad}` : ''}`}
            </Text>
            <Text position={[0.34, 0, 0]} fontSize={0.03} color="#c9a3aa" anchorX="right" anchorY="middle">{fechaCorta(p.creado)}</Text>
            <Text position={[0.6, 0, 0]} fontSize={0.036} color="#7CFC9A" anchorX="right" anchorY="middle">{`-${p.coins}`}</Text>
          </group>
        ))}
        {pagos.length > 0 && (
          <group position={[0, 0.56, 0]} userData={{ accion: 'deshacerPago' }}>
            <mesh><planeGeometry args={[0.7, 0.09]} /><meshStandardMaterial color={apuntada === 'deshacer' ? '#ff8fa3' : '#4a1320'} /></mesh>
            <Text position={[0, 0, 0.002]} fontSize={0.038} color={apuntada === 'deshacer' ? OSCURO : CREMA} anchorX="center" anchorY="middle">
              ↺ deshacer el último pago
            </Text>
          </group>
        )}
      </group>

      {/* puerta de la escalera, en la pared derecha */}
      <group position={[x1 - 0.035, piso, puertaZ]} rotation={[0, -Math.PI / 2, 0]} userData={{ accion: 'volverCamerino' }}>
        <mesh position={[0, 0.55, 0]}><planeGeometry args={[0.6, 1.1]} /><meshStandardMaterial color="#c9ced8" metalness={0.8} roughness={0.25} /></mesh>
        <Text position={[0, 1.22, 0.01]} fontSize={0.08} color={GRANATE} anchorX="center" anchorY="middle">▼ ESCALERA • CAMERINO</Text>
      </group>
    </group>
  )
}
