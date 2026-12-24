import { useMemo } from 'react'
import { Html, Text } from '@react-three/drei'
import * as THREE from 'three'
import { ESCENAS } from '../components/TheaterCurtainScene'
import PantallaObra, { EVENTO_SIGUIENTE } from './ObraTV'
import { FRASES_FONDO, NOMBRES } from '../data/contenido'

// Museo (sala de trofeos), como el del Monumental: paredes negras, muro de
// frases, vitrina con los planes cumplidos como trofeos y la tele donde se ve
// nuestra historia. Se entra desde el camerino (puerta "Sala de trofeos").

const ANCHO = 12
const FONDO = 8
const ALTO = 4.2
const NEGRO = '#141416'
const ORO = '#d4a93a'
const PX = 0.005 // distanceFactor 2

function Copa({ escala = 1, ...props }) {
  const perfil = useMemo(() => [
    [0, 0], [0.22, 0], [0.22, 0.05], [0.08, 0.1], [0.05, 0.3], [0.06, 0.38], [0.2, 0.48], [0.26, 0.7], [0.27, 0.82], [0.25, 0.84],
  ].map(([r, y]) => new THREE.Vector2(r, y)), [])
  return (
    <group scale={escala} {...props}>
      <mesh><latheGeometry args={[perfil, 28]} /><meshStandardMaterial color={ORO} metalness={0.7} roughness={0.25} emissive="#5a4310" emissiveIntensity={0.35} side={THREE.DoubleSide} /></mesh>
      {[-1, 1].map((l) => (
        <mesh key={l} position={[l * 0.28, 0.62, 0]} rotation={[0, 0, l * -0.2]}><torusGeometry args={[0.1, 0.022, 8, 16, Math.PI * 1.4]} /><meshStandardMaterial color={ORO} metalness={0.7} roughness={0.25} /></mesh>
      ))}
    </group>
  )
}

function Placa({ ancho = 220, children, ...props }) {
  return (
    <Html transform distanceFactor={2} pointerEvents="none" zIndexRange={[15, 0]} {...props}>
      <div style={{ width: ancho }} className="select-none rounded bg-black/85 px-2 py-1.5 text-center text-white ring-1 ring-[#d4a93a]/60">{children}</div>
    </Html>
  )
}

// Muro de frases en la pared del fondo (como el muro de 1924 del museo).
function MuroDeFrases() {
  return (
    <group position={[0, 2.3, -FONDO / 2 + 0.03]}>
      <mesh position={[0, 0, -0.01]}><planeGeometry args={[ANCHO - 1.2, 2.6]} /><meshStandardMaterial color="#1c1c20" /></mesh>
      <Html transform distanceFactor={2} pointerEvents="none" zIndexRange={[15, 0]}>
        <div className="w-[2000px] select-none px-8 text-center text-white">
          <p className="font-display text-[150px] font-bold leading-none text-[#d4a93a]">Iván &amp; Cheva</p>
          <p className="mt-2 text-3xl uppercase tracking-[0.6em] text-white/50">desde el primer día</p>
          <div className="mt-8 flex flex-wrap justify-center gap-x-12 gap-y-4">
            {FRASES_FONDO.map((f) => (
              <span key={f} className="font-hand text-5xl text-rosa-claro">“{f}”</span>
            ))}
          </div>
        </div>
      </Html>
    </group>
  )
}

// Televisor con nuestra historia: la obra de teatro se ve en la misma pantalla.
// Clic en la pantalla avanza de capítulo; clic en el borde izquierdo vuelve.
export { EVENTO_SIGUIENTE }
export const CAPITULOS_TV = ESCENAS.length + 1 // + el telón final

function Televisor({ capitulo, ...props }) {
  const ancho = 4
  const alto = 2.25
  const invisible = <meshBasicMaterial transparent opacity={0} depthWrite={false} />
  return (
    <group {...props}>
      {/* mueble */}
      <mesh position={[0, 0.3, 0.25]}><boxGeometry args={[ancho + 0.5, 0.6, 0.6]} /><meshStandardMaterial color="#2a2a2f" /></mesh>
      <mesh position={[0, 0.605, 0.25]}><boxGeometry args={[ancho + 0.56, 0.03, 0.66]} /><meshStandardMaterial color="#3a2a1c" /></mesh>
      {/* barra de sonido */}
      <mesh position={[0, 0.68, 0.3]}><boxGeometry args={[1.8, 0.1, 0.12]} /><meshStandardMaterial color="#0c0c0e" roughness={0.4} /></mesh>
      {/* tele */}
      <group position={[0, 0.82 + alto / 2, 0]}>
        <mesh position={[0, 0, -0.16]}><planeGeometry args={[ancho + 1.4, alto + 1.2]} /><meshBasicMaterial color="#3a1420" transparent opacity={0.35} depthWrite={false} /></mesh>
        <mesh position={[0, 0, -0.06]}><boxGeometry args={[ancho + 0.1, alto + 0.1, 0.1]} /><meshStandardMaterial color="#0c0c0e" roughness={0.3} /></mesh>
        <mesh position={[ancho / 2 - 0.12, -alto / 2 - 0.025, 0]}><circleGeometry args={[0.012, 8]} /><meshBasicMaterial color="#ff4d6d" toneMapped={false} /></mesh>
        <PantallaObra ancho={ancho} alto={alto} capitulo={capitulo} />
        <mesh position={[-ancho * 0.41, 0, 0.004]} userData={{ accion: 'tvAtras' }}><planeGeometry args={[ancho * 0.18, alto]} />{invisible}</mesh>
        <mesh position={[ancho * 0.09, 0, 0.004]} userData={{ accion: 'tvAdelante' }}><planeGeometry args={[ancho * 0.82, alto]} />{invisible}</mesh>
        <Text position={[0, alto / 2 + 0.22, 0]} fontSize={0.2} color={ORO} anchorX="center" anchorY="middle" letterSpacing={0.12}>NUESTRA HISTORIA</Text>
      </group>
    </group>
  )
}

export default function Museo({ planes = [], capituloTV = 0, children }) {
  const cumplidos = planes.filter((p) => p.hecho).slice(0, 6)
  return (
    <group>
      <color attach="background" args={['#0b0b0d']} />
      <ambientLight intensity={0.35} />
      <hemisphereLight args={['#fff1d6', '#141416', 0.35]} />
      {[[-3.5, -2.5], [3.5, -2.5], [0, 0], [4, 2], [-3, 2.5]].map(([x, z]) => (
        <pointLight key={`${x}${z}`} position={[x, ALTO - 0.3, z]} intensity={7} distance={7} color="#ffe2b0" />
      ))}

      {/* piso, techo y paredes negras */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[ANCHO, FONDO]} /><meshStandardMaterial color="#26262b" roughness={0.6} /></mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, ALTO, 0]}><planeGeometry args={[ANCHO, FONDO]} /><meshStandardMaterial color="#0f0f12" /></mesh>
      <mesh position={[0, ALTO / 2, -FONDO / 2]}><planeGeometry args={[ANCHO, ALTO]} /><meshStandardMaterial color={NEGRO} /></mesh>
      <mesh position={[0, ALTO / 2, FONDO / 2]} rotation={[0, Math.PI, 0]}><planeGeometry args={[ANCHO, ALTO]} /><meshStandardMaterial color={NEGRO} /></mesh>
      <mesh position={[-ANCHO / 2, ALTO / 2, 0]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[FONDO, ALTO]} /><meshStandardMaterial color={NEGRO} /></mesh>
      <mesh position={[ANCHO / 2, ALTO / 2, 0]} rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[FONDO, ALTO]} /><meshStandardMaterial color={NEGRO} /></mesh>

      <MuroDeFrases />
      {children}

      {/* vitrina con los planes cumplidos como trofeos */}
      <group position={[ANCHO / 2 - 0.55, 0, -1.25]} rotation={[0, -Math.PI / 2, 0]} userData={{ zona: 'agenda' }}>
        <mesh position={[0, 0.45, 0]}><boxGeometry args={[5, 0.9, 0.9]} /><meshStandardMaterial color="#1f1f23" /></mesh>
        <mesh position={[0, 1.55, 0]}><boxGeometry args={[5, 1.3, 0.9]} /><meshStandardMaterial color="#cfe8ff" transparent opacity={0.12} roughness={0.05} /></mesh>
        <Text position={[0, 2.5, 0]} fontSize={0.22} color={ORO} anchorX="center" anchorY="middle" letterSpacing={0.12}>PLANES CUMPLIDOS</Text>
        {cumplidos.length === 0 && (
          <Text position={[0, 1.4, 0.3]} fontSize={0.12} color="white" anchorX="center" anchorY="middle">los trofeos llegan al cumplir planes</Text>
        )}
        {cumplidos.map((p, i) => {
          const x = (i - (cumplidos.length - 1) / 2) * 0.8
          return (
            <group key={p.id} position={[x, 0.9, 0]}>
              <Copa escala={0.9 + (i % 2) * 0.2} />
              <Placa position={[0, 0.02, 0.47]} ancho={140}>
                <p className="truncate text-[13px] font-bold">{p.titulo}</p>
                {p.fecha && <p className="text-[10px] text-white/60">{p.fecha}</p>}
              </Placa>
            </group>
          )
        })}
      </group>

      {/* copa central: nuestra historia completa */}
      <group position={[0, 0, 0.3]}>
        <mesh position={[0, 0.5, 0]}><cylinderGeometry args={[0.55, 0.65, 1, 24]} /><meshStandardMaterial color="#1f1f23" /></mesh>
        <Copa escala={1.6} position={[0, 1, 0]} />
        <Placa position={[0, 0.65, 0.62]} ancho={240}>
          <p className="text-[11px] uppercase tracking-widest text-[#d4a93a]">Copa</p>
          <p className="font-display text-lg font-bold">Iván &amp; Cheva</p>
        </Placa>
      </group>

      {/* la tele con nuestra historia, junto a su placa de leyenda */}
      <Televisor capitulo={capituloTV} position={[-2.4, 0, FONDO / 2 - 0.45]} rotation={[0, Math.PI, 0]} />
      <group position={[2.6, 1.9, FONDO / 2 - 0.05]} rotation={[0, Math.PI, 0]} userData={{ accion: 'ficha' }}>
        <mesh position={[0, 0, -0.02]}><planeGeometry args={[2.3, 2.6]} /><meshStandardMaterial color="#e9dcc0" /></mesh>
        <Html transform distanceFactor={2} pointerEvents="none" zIndexRange={[15, 0]}>
          <div className="w-[440px] select-none p-4 text-center text-tinta">
            <p className="font-display text-3xl font-bold">&lt;CHEVA&gt;</p>
            <p className="font-display text-6xl font-bold leading-none text-[#8a1f2e]">EVELYN</p>
            <p className="mt-2 text-sm leading-snug">
              Jugadora con garra, fe y pecas. Juega de 10, ama el fútbol, los perritos y los postres.
              Nunca se achica en la cancha y siempre sonríe.
            </p>
            <p className="mt-2 text-2xl tracking-[0.5em] text-[#8a1f2e]">★★★★★</p>
            <p className="mt-1 text-xs uppercase tracking-widest text-tinta/60">toca para ver su ficha</p>
          </div>
        </Html>
      </group>

      {/* puerta al camerino: en la pared de enfrente a la de la explanada, para seguir de largo */}
      <group position={[ANCHO / 2 - 0.02, 0, 2.6]} rotation={[0, -Math.PI / 2, 0]} userData={{ accion: 'volverCamerino' }}>
        <mesh position={[0, 1.4, 0]}><planeGeometry args={[1.7, 2.8]} /><meshStandardMaterial color="#e9e2d3" /></mesh>
        <Text position={[0, 3.1, 0.02]} fontSize={0.2} color={ORO} anchorX="center" anchorY="middle" letterSpacing={0.1}>CAMERINO • CANCHA</Text>
      </group>
      {/* puerta a la explanada (afuera) */}
      <group position={[-ANCHO / 2 + 0.02, 0, 2.5]} rotation={[0, Math.PI / 2, 0]} userData={{ accion: 'explanada' }}>
        <mesh position={[0, 1.4, 0]}><planeGeometry args={[1.5, 2.8]} /><meshStandardMaterial color="#cdd3d8" emissive="#cdd3d8" emissiveIntensity={0.5} /></mesh>
        <Text position={[0, 3.1, 0.02]} fontSize={0.2} color={ORO} anchorX="center" anchorY="middle" letterSpacing={0.1}>EXPLANADA</Text>
      </group>
      <Text position={[-ANCHO / 2 + 0.03, 3.7, -2.4]} rotation={[0, Math.PI / 2, 0]} fontSize={0.28} color={ORO} anchorX="center" anchorY="middle" letterSpacing={0.15}>
        MUSEO • SALA DE TROFEOS
      </Text>
    </group>
  )
}
