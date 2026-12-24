import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html, RoundedBox, Text, useCursor } from '@react-three/drei'
import * as THREE from 'three'
import { GUSTOS_CHEVA } from '../data/contenido'

const PIEL = '#FFD9B8'
const PIEL_SOMBRA = '#F2BF9A'
const PELO = '#2B1B12'
const PECA = '#C6866A'

const ESTILOS_CAMISETA = {
  u: { base: '#F1E6C8', detalle: '#7A1F2B', manga: '#F1E6C8', puno: '#7A1F2B', numero: '#7A1F2B' },
  barca: { base: '#A50044', detalle: '#EDBB00', manga: '#004D98', puno: '#EDBB00', numero: '#EDBB00' },
}

// La textura se envuelve alrededor del torso: el centro del lienzo es el pecho
// y los bordes izquierdo y derecho se juntan en la espalda.
function texturaCamiseta(tipo) {
  const e = ESTILOS_CAMISETA[tipo]
  const W = 512
  const H = 256
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')
  g.fillStyle = e.base
  g.fillRect(0, 0, W, H)
  if (tipo === 'barca') {
    for (let i = 0; i < 12; i++) {
      g.fillStyle = i % 2 ? '#004D98' : '#A50044'
      g.fillRect((i * W) / 12, 0, W / 12 + 1, H)
    }
  } else {
    // franjas granates a los costados
    g.fillStyle = e.detalle
    g.fillRect(W * 0.23, 0, 10, H)
    g.fillRect(W * 0.77 - 10, 0, 10, H)
  }
  // cuello
  g.fillStyle = e.detalle
  g.fillRect(0, 0, W, 16)
  g.beginPath()
  g.moveTo(W / 2 - 34, 0); g.lineTo(W / 2, 40); g.lineTo(W / 2 + 34, 0)
  g.fill()
  // escudo en el pecho
  const ex = W / 2 + 46
  const ey = 78
  g.fillStyle = tipo === 'barca' ? '#EDBB00' : e.detalle
  g.beginPath(); g.arc(ex, ey, 20, 0, Math.PI * 2); g.fill()
  g.fillStyle = tipo === 'barca' ? '#A50044' : e.base
  g.font = 'bold 26px sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(tipo === 'barca' ? 'B' : 'U', ex, ey + 1)
  // número en la espalda (partido entre los dos bordes)
  g.fillStyle = tipo === 'barca' ? '#FFFFFF' : e.numero
  g.font = 'bold 96px sans-serif'
  g.fillText('10', 0, 140)
  g.fillText('10', W, 140)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

// Coordenada z de la superficie de la cara, para pegar ojos, pecas, etc.
const R_CABEZA = 0.3
const ESC_CABEZA = [1, 1.05, 0.97]
function sobreCara(x, y, sobresale = 0.004) {
  const u = 1 - (x / R_CABEZA) ** 2 - (y / (R_CABEZA * ESC_CABEZA[1])) ** 2
  return ESC_CABEZA[2] * R_CABEZA * Math.sqrt(Math.max(u, 0)) + sobresale
}

const PECAS = [
  [-0.06, -0.02], [-0.09, -0.035], [-0.12, -0.015], [-0.075, -0.06], [-0.14, -0.05],
  [0.06, -0.02], [0.09, -0.04], [0.12, -0.015], [0.08, -0.065], [0.14, -0.05], [0.02, 0.0], [-0.025, 0.005],
]

export function Balon(props) {
  const parches = useMemo(() => {
    const dirs = [[0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0.6, 0.6, 0.5], [-0.6, -0.5, 0.6]]
    return dirs.map((d) => {
      const v = new THREE.Vector3(...d).normalize()
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), v)
      return { p: v.clone().multiplyScalar(0.161), q }
    })
  }, [])
  return (
    <group {...props}>
      <mesh><sphereGeometry args={[0.16, 24, 24]} /><meshStandardMaterial color="white" roughness={0.5} /></mesh>
      {parches.map((x, i) => (
        <mesh key={i} position={x.p} quaternion={x.q}><circleGeometry args={[0.055, 5]} /><meshStandardMaterial color="#1b1b1b" /></mesh>
      ))}
    </group>
  )
}

function Brazo({ lado, refBrazo, estilo }) {
  return (
    <group ref={refBrazo} position={[lado * 0.3, 1.7, 0]}>
      <mesh position={[0, -0.15, 0]}><capsuleGeometry args={[0.088, 0.2, 6, 12]} /><meshStandardMaterial color={estilo.manga} /></mesh>
      <mesh position={[0, -0.29, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.085, 0.02, 6, 16]} /><meshStandardMaterial color={estilo.puno} /></mesh>
      <mesh position={[0, -0.48, 0]}><capsuleGeometry args={[0.066, 0.28, 6, 12]} /><meshStandardMaterial color={PIEL} /></mesh>
      <mesh position={[0, -0.71, 0]}><sphereGeometry args={[0.075, 14, 14]} /><meshStandardMaterial color={PIEL} /></mesh>
    </group>
  )
}

// el: la cara de Iván (sin rubor ni pecas)
function Cara({ el = false }) {
  return (
    <group>
      {[-1, 1].map((l) => {
        const x = l * 0.105
        const y = 0.03
        return (
          <group key={l}>
            <mesh position={[x, y, sobreCara(x, y, -0.01)]} scale={[1, 1.3, 0.5]}><sphereGeometry args={[0.046, 14, 14]} /><meshStandardMaterial color="#3A2415" roughness={0.3} /></mesh>
            <mesh position={[x + 0.016, y + 0.022, sobreCara(x, y, 0.012)]}><sphereGeometry args={[0.013, 8, 8]} /><meshBasicMaterial color="white" /></mesh>
            <mesh position={[x, y + 0.095, sobreCara(x, y + 0.095, 0.006)]} rotation={[0, 0, -l * 0.12]}><boxGeometry args={[0.085, 0.016, 0.02]} /><meshStandardMaterial color={PELO} /></mesh>
            {!el && (
              <mesh position={[l * 0.165, -0.06, sobreCara(l * 0.165, -0.06, 0.003)]} rotation={[0, l * 0.55, 0]}>
                <circleGeometry args={[0.05, 20]} />
                <meshBasicMaterial color="#FF8FA3" transparent opacity={0.45} depthWrite={false} />
              </mesh>
            )}
            <mesh position={[l * 0.292, 0, 0]}><sphereGeometry args={[0.055, 10, 10]} /><meshStandardMaterial color={PIEL_SOMBRA} /></mesh>
          </group>
        )
      })}
      <mesh position={[0, -0.03, sobreCara(0, -0.03, 0.005)]}><sphereGeometry args={[0.03, 10, 10]} /><meshStandardMaterial color={PIEL_SOMBRA} /></mesh>
      {/* sonrisa */}
      <mesh position={[0, -0.1, sobreCara(0, -0.1, -0.004)]} rotation={[0.15, 0, Math.PI]}>
        <torusGeometry args={[0.058, 0.012, 8, 16, Math.PI]} />
        <meshStandardMaterial color="#9C3B32" />
      </mesh>
      {!el && PECAS.map(([x, y], i) => (
        <mesh key={i} position={[x, y, sobreCara(x, y, 0.001)]}><sphereGeometry args={[0.008, 6, 6]} /><meshStandardMaterial color={PECA} /></mesh>
      ))}
    </group>
  )
}

// corto: solo el casco de pelo y el flequillo (Iván)
function Pelo({ refMelena, corto = false }) {
  return (
    <group>
      <mesh position={[0, 0.03, -0.015]} rotation={[-0.3, 0, 0]} scale={[1.06, 1.08, 1.05]}>
        <sphereGeometry args={[R_CABEZA, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
        <meshStandardMaterial color={PELO} roughness={0.6} />
      </mesh>
      {/* flequillo */}
      {[-0.16, -0.06, 0.05, 0.15].map((x, i) => (
        <mesh key={x} position={[x, 0.19 - Math.abs(x) * 0.25, sobreCara(x, 0.17, -0.03)]} rotation={[0.4, 0, x * 1.6]} scale={[1.25, 0.6, 0.55]}>
          <sphereGeometry args={[0.085 + (i % 2) * 0.01, 12, 10]} />
          <meshStandardMaterial color={PELO} roughness={0.6} />
        </mesh>
      ))}
      {/* mechones a los lados de la cara */}
      {!corto && [-1, 1].map((l) => (
        <mesh key={l} position={[l * 0.27, -0.16, 0.04]} rotation={[0, 0, l * 0.08]}><capsuleGeometry args={[0.065, 0.36, 6, 10]} /><meshStandardMaterial color={PELO} roughness={0.6} /></mesh>
      ))}
      {/* melena larga en la espalda */}
      {!corto && (
        <group ref={refMelena} position={[0, 0.05, -0.1]}>
          <mesh position={[0, -0.33, -0.05]} scale={[1, 1, 0.55]}><capsuleGeometry args={[0.27, 0.5, 8, 16]} /><meshStandardMaterial color={PELO} roughness={0.6} /></mesh>
        </group>
      )}
    </group>
  )
}

// controlada: la mueve quien juega (movimiento.current.velocidad dice qué tan rápido camina).
// Si no, se queda en su sitio y se voltea a mirar la cámara.
// personaje: 'cheva' o 'ivan' (mismo cuerpo, con pelo corto, pantalón oscuro y su nombre en la espalda).
// accesorios: lo que lleva puesto de la tienda, p. ej. "bufanda,gorro".
// Poses de los gestos de la rueda. Por cada brazo: [giro z, giro x] (z abre el brazo hacia
// afuera y arriba; x negativo lo lleva al frente). cabeza: [x, y, z]. salto: cuánto brinca.
const POSES = {
  festejo: (t) => ({ der: [-2.8 + Math.sin(t * 10) * 0.2, 0], izq: [2.8 - Math.sin(t * 10) * 0.2, 0], cabeza: [-0.25, 0, 0], salto: Math.abs(Math.sin(t * 7)) * 0.22 }),
  aplauso: (t) => { const a = 0.32 + Math.sin(t * 16) * 0.24; return { der: [a, -1.4], izq: [-a, -1.4] } },
  corazon: (t) => ({ der: [-2.25, -0.25], izq: [2.25, -0.25], cabeza: [0, 0, Math.sin(t * 3) * 0.18], salto: Math.abs(Math.sin(t * 3)) * 0.04 }),
  risa: (t) => ({ der: [0.5, -0.9], izq: [-0.5, -0.9], cabeza: [-0.32 + Math.sin(t * 18) * 0.06, 0, 0], salto: Math.abs(Math.sin(t * 16)) * 0.05 }),
  si: (t) => ({ der: [-0.1, -1.5], izq: [0.14, 0], cabeza: [0.12 + Math.sin(t * 9) * 0.2, 0, 0] }),
  no: (t) => ({ der: [0.9, -1.15], izq: [-0.9, -1.15], cabeza: [0, Math.sin(t * 9) * 0.5, 0] }),
  llanto: (t) => ({ der: [0.42, -2.25], izq: [-0.42, -2.25], cabeza: [0.45, 0, Math.sin(t * 9) * 0.06], salto: Math.abs(Math.sin(t * 9)) * 0.02 }),
  enojo: (t) => ({ der: [-0.75, 0.35], izq: [0.75, 0.35], cabeza: [0.15, Math.sin(t * 20) * 0.08, 0], salto: Math.abs(Math.sin(t * 12)) * 0.05 }),
}

export function ChevaModelo({ camiseta = 'u', onElegir, controlada = false, movimiento, conBalon = true, personaje = 'cheva', accesorios = '' }) {
  const lleva = (a) => accesorios.split(',').includes(a)
  const el = personaje === 'ivan'
  const pantalon = el ? '#2B2D42' : '#7D8597'
  const raiz = useRef()
  const torso = useRef()
  const cabeza = useRef()
  const brazoDer = useRef()
  const brazoIzq = useRef()
  const melena = useRef()
  const piernaIzq = useRef()
  const piernaDer = useRef()
  const fase = useRef(0)
  const [encima, setEncima] = useState(false)
  useCursor(encima)

  const texturas = useMemo(() => ({ u: texturaCamiseta('u'), barca: texturaCamiseta('barca') }), [])
  useEffect(() => () => { texturas.u.dispose(); texturas.barca.dispose() }, [texturas])
  const estilo = ESTILOS_CAMISETA[camiseta]

  const perfilTorso = useMemo(() => [
    [0.3, 0], [0.31, 0.12], [0.29, 0.3], [0.31, 0.46], [0.3, 0.56], [0.22, 0.64], [0.09, 0.68],
  ].map(([r, y]) => new THREE.Vector2(r, y)), [])

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime
    const k = 1 - Math.exp(-dt * 4)
    const kp = 1 - Math.exp(-dt * 14) // brazos y piernas siguen el paso más rápido
    // gesto (saludo, abrazo, beso, baile) y si va nadando: solo cuando la maneja alguien
    const gesto = controlada ? movimiento?.current?.emote || null : null
    const nada = controlada && !!movimiento?.current?.nadando
    const baile = gesto === 'baile'
    const pose = POSES[gesto]?.(t) // los demás gestos de la rueda
    const abrazo = gesto === 'abrazo'
    const v = nada ? 1 : controlada ? Math.min(movimiento?.current?.velocidad || 0, 1.6) : 0
    fase.current += dt * (4 + v * 6) * (v > 0.05 ? 1 : 0)
    const paso = Math.sin(fase.current)
    if (piernaIzq.current) {
      piernaIzq.current.rotation.x += (paso * 0.55 * v - piernaIzq.current.rotation.x) * kp
      piernaDer.current.rotation.x += (-paso * 0.55 * v - piernaDer.current.rotation.x) * kp
    }
    if (controlada && raiz.current) {
      raiz.current.position.y = pose?.salto ? pose.salto : baile ? Math.abs(Math.sin(t * 8)) * 0.14 : nada ? 0 : Math.abs(paso) * 0.05 * v
      raiz.current.rotation.y += ((baile ? Math.sin(t * 4) * 0.6 : 0) - raiz.current.rotation.y) * kp
    } else if (raiz.current) {
      // Siempre se voltea a mirar a quien la visita.
      const cam = state.camera.position
      const objetivo = Math.atan2(cam.x, cam.z)
      let delta = objetivo - raiz.current.rotation.y
      delta = Math.atan2(Math.sin(delta), Math.cos(delta))
      raiz.current.rotation.y += delta * (1 - Math.exp(-dt * 2))
      raiz.current.position.y = Math.abs(Math.sin(t * 1.6)) * 0.025
    }
    if (torso.current) torso.current.scale.set(1 + Math.sin(t * 2) * 0.012, 1, 1 + Math.sin(t * 2) * 0.012)
    if (cabeza.current) {
      // Al caminar mira al frente; quieta, mira a los lados.
      cabeza.current.rotation.y = Math.sin(t * 0.7) * 0.22 * Math.max(0, 1 - v)
      cabeza.current.rotation.z = Math.sin(t * 0.9) * 0.06
      cabeza.current.rotation.x = nada ? -0.9 : gesto === 'beso' ? 0.25 : 0
      if (pose?.cabeza) { cabeza.current.rotation.x = pose.cabeza[0]; cabeza.current.rotation.y = pose.cabeza[1]; cabeza.current.rotation.z = pose.cabeza[2] }
    }
    if (brazoDer.current) {
      // Saluda de vez en cuando, solo si está quieta.
      const saluda = gesto === 'saludo' || (!gesto && !nada && v < 0.05 && t % 7 < 2.2)
      const z = pose ? pose.der[0] : baile ? -2.7 + Math.sin(t * 10) * 0.3 : abrazo ? -0.55 : saluda ? -2.6 + Math.sin(t * 9) * 0.35 : -0.14
      const x = pose ? pose.der[1] : nada ? -2.7 + paso * 1.1 : abrazo ? -1.35 : gesto === 'beso' ? -1.9 : saluda || baile ? 0 : paso * 0.5 * v
      brazoDer.current.rotation.z += (z - brazoDer.current.rotation.z) * (gesto ? kp : k)
      brazoDer.current.rotation.x += (x - brazoDer.current.rotation.x) * kp
    }
    if (brazoIzq.current) {
      const z = pose ? pose.izq[0] : baile ? 2.7 + Math.sin(t * 10 + 1) * 0.3 : abrazo ? 0.55 : 0.14 + Math.sin(t * 1.3) * 0.04
      const x = pose ? pose.izq[1] : nada ? -2.7 - paso * 1.1 : abrazo ? -1.35 : baile ? 0 : -paso * 0.5 * v
      brazoIzq.current.rotation.z += (z - brazoIzq.current.rotation.z) * kp
      brazoIzq.current.rotation.x += (x - brazoIzq.current.rotation.x) * kp
    }
    if (melena.current) melena.current.rotation.x = Math.sin(t * 1.5) * 0.06
  })

  return (
    <group
      ref={raiz}
      onClick={(e) => { if (e.delta > 4) return; e.stopPropagation(); onElegir?.('cheva') }}
      onPointerOver={(e) => { e.stopPropagation(); setEncima(true) }}
      onPointerOut={() => setEncima(false)}
    >
      {/* piernas: pantalón suelto y zapatillas, giran desde la cadera al caminar */}
      {[-1, 1].map((l) => (
        <group key={l} ref={l < 0 ? piernaDer : piernaIzq} position={[l * 0.14, 0.92, 0]}>
          <mesh position={[0, -0.4, 0]}><cylinderGeometry args={[0.15, 0.19, 0.84, 16]} /><meshStandardMaterial color={pantalon} roughness={0.9} /></mesh>
          <group position={[0, -0.85, 0.05]}>
            <RoundedBox args={[0.22, 0.14, 0.38]} radius={0.05} smoothness={3}><meshStandardMaterial color="#FAFAF5" /></RoundedBox>
            <mesh position={[0, -0.055, 0]}><boxGeometry args={[0.23, 0.035, 0.39]} /><meshStandardMaterial color={estilo.detalle} /></mesh>
          </group>
        </group>
      ))}
      <mesh position={[0, 1.0, 0]}><cylinderGeometry args={[0.3, 0.31, 0.3, 24]} /><meshStandardMaterial color={pantalon} roughness={0.9} /></mesh>

      {/* camiseta */}
      <group ref={torso} position={[0, 1.1, 0]}>
        <mesh scale={[1, 1, 0.72]}>
          <latheGeometry args={[perfilTorso, 40, Math.PI, Math.PI * 2]} />
          <meshStandardMaterial map={texturas[camiseta]} roughness={0.8} />
        </mesh>
        <Text position={[0, 0.5, -0.235]} rotation={[0, Math.PI, 0]} fontSize={0.075} color={camiseta === 'barca' ? '#FFFFFF' : estilo.numero} anchorX="center" anchorY="middle" letterSpacing={0.1}>
          {el ? 'IVÁN' : 'CHEVA'}
        </Text>
      </group>
      <Brazo lado={-1} refBrazo={brazoDer} estilo={estilo} />
      <Brazo lado={1} refBrazo={brazoIzq} estilo={estilo} />

      {/* cuello y cabeza */}
      <mesh position={[0, 1.85, 0]}><cylinderGeometry args={[0.075, 0.08, 0.16, 12]} /><meshStandardMaterial color={PIEL} /></mesh>
      <group ref={cabeza} position={[0, 2.15, 0]}>
        <mesh scale={ESC_CABEZA}><sphereGeometry args={[R_CABEZA, 32, 32]} /><meshStandardMaterial color={PIEL} roughness={0.7} /></mesh>
        <Cara el={el} />
        <Pelo refMelena={melena} corto={el} />
        {lleva('lentes') && (
          <group position={[0, 0.03, 0.3]}>
            {[-1, 1].map((l) => <mesh key={l} position={[l * 0.105, 0, 0]}><boxGeometry args={[0.13, 0.085, 0.03]} /><meshStandardMaterial color="#111318" roughness={0.2} /></mesh>)}
            <mesh><boxGeometry args={[0.09, 0.018, 0.02]} /><meshStandardMaterial color="#111318" /></mesh>
          </group>
        )}
        {lleva('gorro') ? (
          <group position={[0, 0.2, -0.02]} rotation={[-0.15, 0, 0]}>
            <mesh position={[0, 0.2, 0]}><coneGeometry args={[0.27, 0.5, 20]} /><meshStandardMaterial color="#c81e2e" roughness={0.9} /></mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.27, 0.065, 10, 24]} /><meshStandardMaterial color="#ffffff" roughness={1} /></mesh>
            <mesh position={[0, 0.47, 0]}><sphereGeometry args={[0.075, 12, 12]} /><meshStandardMaterial color="#ffffff" roughness={1} /></mesh>
          </group>
        ) : lleva('corona') && (
          <group position={[0, 0.3, 0]}>
            <mesh><cylinderGeometry args={[0.19, 0.17, 0.09, 20, 1, true]} /><meshStandardMaterial color="#f5c542" metalness={0.8} roughness={0.25} side={THREE.DoubleSide} /></mesh>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <mesh key={i} position={[Math.sin((i / 6) * Math.PI * 2) * 0.185, 0.09, Math.cos((i / 6) * Math.PI * 2) * 0.185]}><coneGeometry args={[0.04, 0.1, 6]} /><meshStandardMaterial color="#f5c542" metalness={0.8} roughness={0.25} /></mesh>
            ))}
          </group>
        )}
      </group>
      {lleva('bufanda') && (
        <group position={[0, 1.8, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.13, 0.07, 10, 20]} /><meshStandardMaterial color="#7A1F2B" roughness={1} /></mesh>
          <mesh position={[0.1, -0.2, 0.16]} rotation={[0.15, 0, -0.1]}><boxGeometry args={[0.12, 0.36, 0.04]} /><meshStandardMaterial color="#F1E6C8" roughness={1} /></mesh>
        </group>
      )}
      {lleva('flotador') && (
        <mesh position={[0, 1.08, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.4, 0.13, 12, 28]} /><meshStandardMaterial color="#ff7a3d" roughness={0.5} /></mesh>
      )}

      {conBalon && <Balon position={[0.48, 0.16, 0.3]} />}
    </group>
  )
}

// Contenido de la nube: sus gustos y el cambio de camiseta.
export function ContenidoNube({ onCerrar, camiseta, setCamiseta }) {
  return (
    <div className="relative w-[min(320px,70vw)] rounded-[28px] bg-white/95 p-3 pt-2 shadow-xl">
      <div className="relative flex items-center justify-between gap-2 mb-2">
        <p className="font-display font-bold text-tinta">💭 Lo que ama Cheva</p>
        <button type="button" onClick={onCerrar} aria-label="Cerrar la nube de gustos" className="grid h-7 w-7 place-items-center rounded-full bg-crema text-tinta/60 hover:bg-rosa hover:text-white">✕</button>
      </div>
      <div className="flex flex-wrap gap-1">
        {GUSTOS_CHEVA.map((g) => (
          <span key={g.id} title={g.desc} className="rounded-full border bg-white px-2 py-0.5 text-[11px] font-semibold text-tinta" style={{ borderColor: g.color }}>
            {g.emoji} {g.label}
          </span>
        ))}
      </div>
      <div className="mt-2 flex items-center gap-1 text-[11px]">
        <span className="text-tinta/60 font-semibold mr-1">Camiseta:</span>
        {[['u', '🟡🔴 La U'], ['barca', '🔵🔴 Barça']].map(([id, texto]) => (
          <button key={id} type="button" aria-pressed={camiseta === id} onClick={() => setCamiseta(id)}
            className={`rounded-full px-2 py-0.5 font-bold transition ${camiseta === id ? 'bg-rosa text-white' : 'bg-crema text-tinta/70 hover:bg-rosa-claro'}`}>
            {texto}
          </button>
        ))}
      </div>
    </div>
  )
}

// Nubecita de pensamiento junto a su cabeza (en 3D).
export function NubeGustos({ visible, altura, ...props }) {
  if (!visible) return null
  return (
    <Html position={[0, altura, 0]} zIndexRange={[25, 0]}>
      <div className="relative" style={{ transform: 'translate(30px, -100%)' }}>
        {/* bolitas que salen de su cabeza */}
        <span className="absolute -bottom-4 left-1 h-4 w-4 rounded-full bg-white/95 shadow" />
        <span className="absolute -bottom-8 -left-3 h-2.5 w-2.5 rounded-full bg-white/95 shadow" />
        {/* bultitos de la nube */}
        <span className="absolute -top-4 left-8 h-12 w-12 rounded-full bg-white/95" />
        <span className="absolute -top-6 left-20 h-16 w-16 rounded-full bg-white/95" />
        <span className="absolute -top-3 right-10 h-12 w-12 rounded-full bg-white/95" />
        <ContenidoNube {...props} />
      </div>
    </Html>
  )
}
