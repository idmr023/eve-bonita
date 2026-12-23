import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html, Text } from '@react-three/drei'
import * as THREE from 'three'
import TablaPlanes from './TablaPlanes'
import { VERSICULO } from '../data/contenido'

// Camerino: se entra por el túnel. Las fotos de la galería van colgadas en las
// paredes y pegadas en las puertas de los casilleros.

const ANCHO = 14
const FONDO = 9
const ALTO = 4.2
const CREMA = '#efe3c4'
const GRANATE = '#8a1f2e'

// Las fotos se ponen como HTML dentro de la escena: así se ven también las que
// vienen de Firebase Storage, que no se pueden usar como textura por CORS.
// Con distanceFactor 2, cada píxel mide 2/400 = 0.005 unidades.
const PX = 0.005

function Foto({ foto, ancho = 300, alto = 220, ...props }) {
  const w = ancho * PX + 0.12
  const h = (alto + 44) * PX + 0.12
  return (
    <group {...props} userData={{ foto }}>
      <mesh position={[0, 0, -0.03]}>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial color="#4a3426" />
      </mesh>
      <Html transform distanceFactor={2} pointerEvents="none" zIndexRange={[15, 0]}>
        <div style={{ width: ancho }} className="select-none bg-white p-2 pb-1 shadow-lg">
          <img src={foto.url} alt="" draggable={false} style={{ height: alto }} className="w-full object-cover" />
          <div className="truncate text-center font-hand text-xl leading-7 text-tinta">{foto.titulo}</div>
        </div>
      </Html>
    </group>
  )
}

function PuertaCasillero({ foto }) {
  return (
    <>
      <mesh position={[0, 1.5, 0.405]}><planeGeometry args={[1.36, 2.86]} /><meshStandardMaterial color="#9b2a3a" roughness={0.5} side={THREE.DoubleSide} /></mesh>
      {[2.75, 2.65, 2.55].map((y) => (
        <mesh key={y} position={[0, y, 0.41]}><planeGeometry args={[0.9, 0.03]} /><meshStandardMaterial color="#5c1520" /></mesh>
      ))}
      <mesh position={[0.55, 1.4, 0.43]}><boxGeometry args={[0.05, 0.3, 0.04]} /><meshStandardMaterial color="#d8d0bf" metalness={0.6} roughness={0.3} /></mesh>
      {foto && <Foto foto={foto} ancho={150} alto={110} position={[0, 1.65, 0.45]} />}
    </>
  )
}

function Casillero({ x, numero, nombre, foto, especial, abierto }) {
  const bisagra = useRef()
  useFrame((_, dt) => {
    if (!bisagra.current) return
    const objetivo = abierto ? -1.9 : 0
    bisagra.current.rotation.y += (objetivo - bisagra.current.rotation.y) * (1 - Math.exp(-dt * 6))
  })
  return (
    <group position={[x, 0, -FONDO / 2 + 0.4]} userData={especial ? { accion: 'casillero' } : undefined}>
      {especial ? (
        <>
          {/* casillero hueco: fondo, costados, techo y piso */}
          <mesh position={[0, 1.5, -0.2]}><boxGeometry args={[1.5, 3, 0.4]} /><meshStandardMaterial color={GRANATE} roughness={0.6} /></mesh>
          {[-0.74, 0.74].map((lx) => (
            <mesh key={lx} position={[lx, 1.5, 0.2]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[0.4, 3]} /><meshStandardMaterial color={GRANATE} side={THREE.DoubleSide} /></mesh>
          ))}
          {[0.01, 2.99].map((y) => (
            <mesh key={y} position={[0, y, 0.2]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[1.5, 0.4]} /><meshStandardMaterial color="#5c1520" side={THREE.DoubleSide} /></mesh>
          ))}
          {/* adentro: camiseta colgada, la cartita y su ficha */}
          <mesh position={[0, 1.5, 0.005]}><planeGeometry args={[1.45, 2.95]} /><meshStandardMaterial color="#2a0d13" /></mesh>
          <mesh position={[0, 2.05, 0.03]}><planeGeometry args={[0.75, 0.85]} /><meshStandardMaterial color={CREMA} /></mesh>
          <Text position={[0, 2.1, 0.04]} fontSize={0.22} color={GRANATE} anchorX="center" anchorY="middle">10</Text>
          <Text position={[0, 2.35, 0.04]} fontSize={0.08} color={GRANATE} anchorX="center" anchorY="middle">CHEVA</Text>
          <mesh position={[-0.25, 1.05, 0.05]} rotation={[0, 0, 0.15]}><planeGeometry args={[0.5, 0.32]} /><meshStandardMaterial color="#FFD6DE" /></mesh>
          <Text position={[-0.25, 1.05, 0.06]} rotation={[0, 0, 0.15]} fontSize={0.12} color="#FF8FA3" anchorX="center" anchorY="middle">♥</Text>
          <mesh position={[0.3, 1.0, 0.05]} rotation={[0, 0, -0.1]}><planeGeometry args={[0.36, 0.5]} /><meshStandardMaterial color="#F5D67B" /></mesh>
          <Text position={[0.3, 1.02, 0.06]} rotation={[0, 0, -0.1]} fontSize={0.14} color="#2B2D42" anchorX="center" anchorY="middle">99</Text>
          <group ref={bisagra} position={[-0.7, 0, 0]}>
            <group position={[0.7, 0, 0]}><PuertaCasillero foto={foto} /></group>
          </group>
          <Text position={[0, 3.2, 0.41]} fontSize={0.13} color={GRANATE} anchorX="center" anchorY="middle">
            {abierto ? 'su casillero' : 'ábreme'}
          </Text>
        </>
      ) : (
        <>
          <mesh position={[0, 1.5, 0]}><boxGeometry args={[1.5, 3, 0.8]} /><meshStandardMaterial color={GRANATE} roughness={0.6} /></mesh>
          <PuertaCasillero foto={foto} />
        </>
      )}
      <Text position={[0, 0.55, 0.42]} fontSize={0.32} color={CREMA} anchorX="center" anchorY="middle">{numero}</Text>
      <Text position={[0, 0.25, 0.42]} fontSize={0.13} color={CREMA} anchorX="center" anchorY="middle" letterSpacing={0.1}>{nombre}</Text>
    </group>
  )
}

// Póster "Jugadora del mes" junto a la puerta.
function Poster(props) {
  const foto = { id: 'poster', url: `${import.meta.env.BASE_URL}foto_personaje.jpg`, titulo: 'Jugadora del mes: Cheva' }
  return (
    <group {...props} userData={{ foto }}>
      <mesh position={[0, 0, -0.02]}><planeGeometry args={[1.45, 1.95]} /><meshStandardMaterial color={GRANATE} /></mesh>
      <Html transform distanceFactor={2} pointerEvents="none" zIndexRange={[15, 0]}>
        <div className="w-[270px] select-none overflow-hidden rounded-lg bg-gradient-to-b from-[#8a1f2e] to-[#4e111b] p-3 text-center text-white">
          <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-dorado">Jugadora del mes</p>
          <div className="mx-auto mt-2 aspect-[3/4] w-[190px] overflow-hidden rounded-t-[95px] rounded-b-xl border-4 border-white">
            <img src={foto.url} alt="" draggable={false} className="h-full w-full object-cover" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold leading-none">Cheva <span className="text-dorado">10</span></p>
          <p className="font-hand text-xl text-rosa-claro">así te veo yo</p>
        </div>
      </Html>
    </group>
  )
}

const NOMBRES_CASILLEROS = ['IVÁN', 'FE', 'PERRITOS', 'CHEVA', 'POSTRES', 'MÚSICA', 'BARÇA']
const NUMEROS = [9, 7, 4, 10, 8, 11, 3]

// Rincón de oración del camerino (como el del Monumental): cruz, velas y su versículo.
function Capilla(props) {
  const llama = useRef()
  useFrame((state) => {
    if (llama.current) llama.current.intensity = 1.6 + Math.sin(state.clock.elapsedTime * 7) * 0.25
  })
  return (
    <group {...props}>
      <mesh position={[0, 2.1, 0]}><planeGeometry args={[2.2, 3.2]} /><meshStandardMaterial color="#f7f1e3" /></mesh>
      <mesh position={[0, 2.55, 0.04]}><boxGeometry args={[0.09, 1.1, 0.05]} /><meshStandardMaterial color="#6b4a2b" /></mesh>
      <mesh position={[0, 2.8, 0.04]}><boxGeometry args={[0.6, 0.09, 0.05]} /><meshStandardMaterial color="#6b4a2b" /></mesh>
      <Text position={[0, 1.7, 0.02]} fontSize={0.12} maxWidth={1.9} textAlign="center" color="#4a3426" anchorX="center" anchorY="top" lineHeight={1.3}>
        {`“${VERSICULO.texto}”`}
      </Text>
      <Text position={[0, 1.22, 0.02]} fontSize={0.09} color={GRANATE} anchorX="center" anchorY="middle">{VERSICULO.ref}</Text>
      {/* mesita con velas */}
      <mesh position={[0, 0.45, 0.3]}><boxGeometry args={[1.1, 0.9, 0.45]} /><meshStandardMaterial color="#8b6b4a" roughness={0.7} /></mesh>
      <mesh position={[0, 0.91, 0.3]}><boxGeometry args={[1.15, 0.02, 0.5]} /><meshStandardMaterial color="white" /></mesh>
      {[-0.3, 0.3].map((x) => (
        <group key={x} position={[x, 0.92, 0.3]}>
          <mesh position={[0, 0.1, 0]}><cylinderGeometry args={[0.035, 0.035, 0.2, 10]} /><meshStandardMaterial color="#fffaf0" /></mesh>
          <mesh position={[0, 0.24, 0]}><sphereGeometry args={[0.025, 8, 8]} /><meshStandardMaterial color="#ffcf6b" emissive="#ffb347" emissiveIntensity={2} /></mesh>
        </group>
      ))}
      <pointLight ref={llama} position={[0, 1.4, 0.6]} distance={3} color="#ffc27a" />
    </group>
  )
}

export default function Camerino({ fotos, planes = [], planesOps, planNuevo = null, apuntado = null, casilleroAbierto = false }) {
  // 8 cuadros en las paredes laterales y 7 en los casilleros. Si hay menos
  // fotos que lugares, se repiten.
  const foto = (i) => (fotos.length ? fotos[i % fotos.length] : null)
  const lateral = [-3, -1, 1, 3]

  return (
    <group>
      <color attach="background" args={['#1a1b2e']} />
      <ambientLight intensity={0.55} />
      <hemisphereLight args={['#fff6e0', '#3a4a3f', 0.6]} />
      {[-4.5, 0, 4.5].map((x) => <pointLight key={x} position={[x, ALTO - 0.4, 0]} intensity={10} distance={9} color="#fff1d6" />)}

      {/* piso, techo y paredes */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[ANCHO, FONDO]} /><meshStandardMaterial color="#3a4a3f" roughness={0.95} /></mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, ALTO, 0]}><planeGeometry args={[ANCHO, FONDO]} /><meshStandardMaterial color="#e9e2d3" /></mesh>
      {[-4.5, 0, 4.5].map((x) => (
        <mesh key={x} rotation={[Math.PI / 2, 0, 0]} position={[x, ALTO - 0.01, 0]}>
          <planeGeometry args={[2.4, 0.5]} />
          <meshStandardMaterial color="#fffbe8" emissive="#fff6d5" emissiveIntensity={1.4} />
        </mesh>
      ))}
      <mesh position={[0, ALTO / 2, -FONDO / 2]}><planeGeometry args={[ANCHO, ALTO]} /><meshStandardMaterial color={CREMA} /></mesh>
      <mesh position={[0, ALTO / 2, FONDO / 2]} rotation={[0, Math.PI, 0]}><planeGeometry args={[ANCHO, ALTO]} /><meshStandardMaterial color={CREMA} /></mesh>
      <mesh position={[-ANCHO / 2, ALTO / 2, 0]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[FONDO, ALTO]} /><meshStandardMaterial color={CREMA} /></mesh>
      <mesh position={[ANCHO / 2, ALTO / 2, 0]} rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[FONDO, ALTO]} /><meshStandardMaterial color={CREMA} /></mesh>
      {/* zócalo granate */}
      <mesh position={[-ANCHO / 2 + 0.01, 0.55, 0]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[FONDO, 1.1]} /><meshStandardMaterial color={GRANATE} /></mesh>
      <mesh position={[ANCHO / 2 - 0.01, 0.55, 0]} rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[FONDO, 1.1]} /><meshStandardMaterial color={GRANATE} /></mesh>
      <mesh position={[0, 0.55, FONDO / 2 - 0.01]} rotation={[0, Math.PI, 0]}><planeGeometry args={[ANCHO, 1.1]} /><meshStandardMaterial color={GRANATE} /></mesh>

      <Text position={[0, ALTO - 0.45, -FONDO / 2 + 0.02]} fontSize={0.32} color={GRANATE} anchorX="center" anchorY="middle" letterSpacing={0.12}>
        CAMERINO • NUESTROS RECUERDOS
      </Text>

      {/* casilleros con fotos en las puertas */}
      {NUMEROS.map((n, i) => (
        <Casillero key={n} x={(i - 3) * 1.65} numero={n} nombre={NOMBRES_CASILLEROS[i]} foto={foto(8 + i)} especial={n === 10} abierto={casilleroAbierto} />
      ))}

      {/* banca frente a los casilleros */}
      <mesh position={[0, 0.8, -FONDO / 2 + 1.45]}><boxGeometry args={[11.5, 0.18, 0.7]} /><meshStandardMaterial color="#b88a5a" roughness={0.7} /></mesh>
      {[-5, -1.7, 1.7, 5].map((x) => (
        <mesh key={x} position={[x, 0.4, -FONDO / 2 + 1.45]}><boxGeometry args={[0.12, 0.8, 0.5]} /><meshStandardMaterial color="#6b7280" /></mesh>
      ))}

      {/* cuadros en las paredes laterales */}
      {lateral.filter((z) => z !== 3 && z !== -1).map((z, i) => (
        <Foto key={`izq${z}`} foto={foto(i)} position={[-ANCHO / 2 + 0.05, 2.5, z]} rotation={[0, Math.PI / 2, 0]} />
      ))}
      {lateral.filter((z) => z !== 3 && z !== -1).map((z, i) => (
        <Foto key={`der${z}`} foto={foto(4 + i)} position={[ANCHO / 2 - 0.05, 2.5, z]} rotation={[0, -Math.PI / 2, 0]} />
      ))}

      <Capilla position={[-ANCHO / 2 + 0.03, 0, 3]} rotation={[0, Math.PI / 2, 0]} />

      {/* pasillo interno con la escalera a los palcos */}
      <group position={[-ANCHO / 2 + 0.02, 0, -1]} rotation={[0, Math.PI / 2, 0]} userData={{ accion: 'subirPalco' }}>
        <mesh position={[0, 1.4, 0]}><planeGeometry args={[1.6, 2.8]} /><meshStandardMaterial color="#3a3d45" /></mesh>
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh key={i} position={[0, 0.12 + i * 0.32, 0.01 + i * 0.002]}><planeGeometry args={[1.4, 0.05]} /><meshStandardMaterial color="#d4a93a" /></mesh>
        ))}
        <mesh position={[0, 3.0, 0.01]}><planeGeometry args={[2, 0.24]} /><meshStandardMaterial color={GRANATE} /></mesh>
        <Text position={[0, 3.0, 0.02]} fontSize={0.15} color={CREMA} anchorX="center" anchorY="middle" letterSpacing={0.1}>PALCOS ▲ OCCIDENTE</Text>
      </group>

      {/* puerta a los baños y duchas (pared derecha) */}
      <group position={[ANCHO / 2 - 0.02, 0, -1]} rotation={[0, -Math.PI / 2, 0]} userData={{ accion: 'banos' }}>
        <mesh position={[0, 1.4, 0]}><planeGeometry args={[1.6, 2.8]} /><meshStandardMaterial color="#dfe6ec" /></mesh>
        <mesh position={[0, 3.0, 0.01]}><planeGeometry args={[2, 0.24]} /><meshStandardMaterial color={GRANATE} /></mesh>
        <Text position={[0, 3.0, 0.02]} fontSize={0.15} color={CREMA} anchorX="center" anchorY="middle" letterSpacing={0.1}>BAÑOS • DUCHAS</Text>
      </group>

      {/* puerta a la sala de trofeos */}
      <group position={[ANCHO / 2 - 0.02, 0, 3]} rotation={[0, -Math.PI / 2, 0]} userData={{ accion: 'trofeos' }}>
        <mesh position={[0, 1.4, 0]}><planeGeometry args={[1.7, 2.8]} /><meshStandardMaterial color="#14151f" /></mesh>
        <mesh position={[0, 2.95, 0.01]}><planeGeometry args={[2.1, 0.22]} /><meshStandardMaterial color="#d4a93a" metalness={0.5} roughness={0.3} /></mesh>
        <Text position={[0, 3.35, 0.02]} fontSize={0.22} color="#b8862a" anchorX="center" anchorY="middle" letterSpacing={0.1}>MUSEO • SALA DE TROFEOS</Text>
      </group>

      <Poster position={[-4, 2, FONDO / 2 - 0.05]} rotation={[0, Math.PI, 0]} />
      <TablaPlanes planes={planes} ops={planesOps} apuntado={apuntado} escribiendo={planNuevo} position={[4.2, 2.52, FONDO / 2 - 0.05]} rotation={[0, Math.PI, 0]} />

      {/* puerta de salida al campo */}
      <group position={[0, 0, FONDO / 2 - 0.02]} rotation={[0, Math.PI, 0]} userData={{ accion: 'salir' }}>
        <mesh position={[0, 1.5, 0]}><planeGeometry args={[2.2, 3]} /><meshStandardMaterial color="#14151f" /></mesh>
        <mesh position={[0, 3.1, 0.01]}><planeGeometry args={[2.6, 0.25]} /><meshStandardMaterial color={GRANATE} /></mesh>
        <Text position={[0, 3.55, 0.02]} fontSize={0.24} color={GRANATE} anchorX="center" anchorY="middle" letterSpacing={0.1}>
          SALIDA AL CAMPO
        </Text>
      </group>
    </group>
  )
}
