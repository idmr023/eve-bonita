import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html, Text } from '@react-three/drei'
import * as THREE from 'three'
import { NOMBRES } from '../data/contenido'
import { Afuera, PUERTA_AFUERA } from './Ciudad'
import FachadaReal from './FachadaReal'
import { Cajas, Copias, caja, marco } from './instancias'

// Explanada: la parte de afuera, como la del Monumental. El monolito negro,
// el mural curvo de ídolos (aquí, nuestras fotos en blanco y negro), el muro
// de la frase y las estrellas, la rampa en espiral con barandas amarillas y
// la fachada del estadio. Se sale desde la sala de trofeos.

const PX = 0.005 // distanceFactor 2
const AMARILLO = '#f2c230'
const GRANATE = '#8a1f2e'
const CREMA = '#efe3c4'
const CONCRETO = '#b9b6ae'
const NEGRO = '#111113'

// Medidas que también usa caminar.js para no atravesar nada.
export const MURAL = { cx: 0, cz: 3, radio: 11, alto: 3.4 }
export const MONOLITO = { x: 3.2, z: 1.5, radio: 1.9 }
export const RAMPA = { x: -4.6, z: -1.2, radio: 2.3 }
export const FACHADA_Z = 8
export const COLUMNAS = [-6, -2, 2, 6].map((x) => ({ x, z: 5.6 }))

// Lo que va en la pared del mural, de izquierda a derecha (grados de arco).
const TEXTO_MURAL = 'I&C' // donde el mural real dice 1924
const FRASE = `“Para querer a ${NOMBRES.apodo} hay que ser honrado, trabajador y gente de bien. Quien no se sienta capaz de cuidarla, que ni siquiera piense en ser su hincha.”`
const LEMAS = ['UNA HISTORIA', 'DE GARRA', 'Y TRIUNFOS', `${NOMBRES.el.toUpperCase()} & ${NOMBRES.apodo.toUpperCase()}`, 'LA CASA', `DE ${NOMBRES.apodo.toUpperCase()}`, 'DALE', 'Y DALE', 'CHEVA', 'CAMPEONA']
const FILAS_ESTRELLAS = 3
const ESTRELLAS_POR_FILA = 9

function tramosDelMural() {
  const partes = [
    ...Array.from({ length: 7 }, (_, i) => ({ tipo: 'cara', i, grados: 10 })),
    { tipo: 'anio', grados: 12 },
    { tipo: 'frase', grados: 24 },
    { tipo: 'estrellas', grados: 24 },
  ]
  let a = -65
  return partes.map((p) => {
    const a0 = a
    a += p.grados
    const medio = THREE.MathUtils.degToRad((a0 + a) / 2)
    const mitad = THREE.MathUtils.degToRad(p.grados) / 2
    // Cada tramo es plano: sus bordes tocan el círculo, así no quedan rendijas.
    const d = MURAL.radio * Math.cos(mitad)
    return {
      ...p,
      ancho: 2 * MURAL.radio * Math.sin(mitad),
      pos: [MURAL.cx + d * Math.sin(medio), 0, MURAL.cz - d * Math.cos(medio)],
      giro: -medio,
    }
  })
}

// ¿La cámara está dentro de la plaza? Solo ahí se permite el HTML de respaldo:
// el HTML se dibuja encima de todo, y desde afuera se vería a través de autos y rejas.
function useDentroDeLaPlaza() {
  const [dentro, setDentro] = useState(true)
  useFrame(({ camera }) => {
    const c = camera.position
    const ahora = Math.abs(c.x) < MURAL.radio * 0.9 && c.z < FACHADA_Z && (c.z > MURAL.cz - MURAL.radio * 0.42 || Math.hypot(c.x - MURAL.cx, c.z - MURAL.cz) < MURAL.radio - 0.15)
    if (ahora !== dentro) setDentro(ahora)
  })
  return dentro
}

// Pinta el panel de un ídolo en un lienzo: franja amarilla y la foto en blanco y negro, difuminada.
function pintarCara(img) {
  const c = document.createElement('canvas')
  c.width = 384
  c.height = 680
  const g = c.getContext('2d')
  g.fillStyle = NEGRO
  g.fillRect(0, 0, c.width, c.height)
  g.fillStyle = AMARILLO
  g.fillRect(0, 0, c.width, c.height * 0.42)
  const alto = c.height * 0.88
  const f = document.createElement('canvas')
  f.width = c.width
  f.height = alto
  const gf = f.getContext('2d')
  const escala = Math.max(f.width / img.width, f.height / img.height)
  gf.filter = 'grayscale(1) contrast(1.35) brightness(1.05)'
  gf.drawImage(img, (f.width - img.width * escala) / 2, (f.height - img.height * escala) / 2, img.width * escala, img.height * escala)
  gf.filter = 'none'
  gf.globalCompositeOperation = 'destination-in'
  gf.translate(f.width / 2, f.height * 0.46)
  gf.scale(f.width * 0.62, f.height * 0.58)
  const borde = gf.createRadialGradient(0, 0, 0, 0, 0, 1)
  borde.addColorStop(0.62, '#000')
  borde.addColorStop(1, 'transparent')
  gf.fillStyle = borde
  gf.fillRect(-2, -2, 4, 4)
  g.drawImage(f, 0, c.height - alto)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

// Panel de una foto: pintado como textura (así lo tapan los autos, las rejas y todo lo demás).
// Si la foto no deja usarse como textura (CORS de Storage), queda el HTML, pero solo desde dentro de la plaza.
function Cara({ foto, ancho, tapan, dentro }) {
  const [textura, setTextura] = useState(null) // null: cargando o sin foto; false: no se pudo
  useEffect(() => {
    if (!foto) { setTextura(null); return undefined }
    let viva = true
    let hecha = null
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      if (!viva) return
      try { hecha = pintarCara(img); setTextura(hecha) } catch { setTextura(false) }
    }
    img.onerror = () => { if (viva) setTextura(false) }
    img.src = foto.url
    return () => { viva = false; hecha?.dispose() }
  }, [foto?.url])
  return (
    <>
      {textura
        ? <mesh position={[0, MURAL.alto / 2, 0.012]}><planeGeometry args={[ancho, MURAL.alto]} /><meshStandardMaterial map={textura} /></mesh>
        : <mesh position={[0, MURAL.alto * 0.79, 0.012]}><planeGeometry args={[ancho, MURAL.alto * 0.42]} /><meshStandardMaterial color={AMARILLO} /></mesh>}
      {textura === false && dentro && foto && (
        <Html transform distanceFactor={2} pointerEvents="none" zIndexRange={[15, 0]} occlude={tapan} position={[0, MURAL.alto * 0.44, 0.03]}>
          <div style={{ width: ancho / PX, height: (MURAL.alto * 0.88) / PX }} className="relative select-none overflow-hidden">
            <img
              src={foto.url}
              alt=""
              draggable={false}
              className="absolute inset-0 h-full w-full object-cover"
              style={{
                filter: 'grayscale(1) contrast(1.35) brightness(1.05)',
                WebkitMaskImage: 'radial-gradient(ellipse 62% 58% at 50% 46%, #000 62%, transparent 100%)',
                maskImage: 'radial-gradient(ellipse 62% 58% at 50% 46%, #000 62%, transparent 100%)',
              }}
            />
          </div>
        </Html>
      )}
    </>
  )
}

function formaEstrella() {
  const f = new THREE.Shape()
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.42 : 1
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2
    if (i) f.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    else f.moveTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  f.closePath()
  return new THREE.ShapeGeometry(f)
}

function Mural({ fotos, hechos, tapan }) {
  const tramos = useMemo(tramosDelMural, [])
  const estrella = useMemo(formaEstrella, [])
  const dentro = useDentroDeLaPlaza()
  const total = FILAS_ESTRELLAS * ESTRELLAS_POR_FILA
  const estrellas = useMemo(() => Array.from({ length: total }, (_, i) => {
    const f = Math.floor(i / ESTRELLAS_POR_FILA)
    const c = i % ESTRELLAS_POR_FILA
    return {
      matriz: marco([(c - (ESTRELLAS_POR_FILA - 1) / 2) * 0.46, MURAL.alto * 0.72 - f * 0.5, 0.015], 0, 0, 0.19),
      color: i < hechos ? '#e0b43c' : '#3a3528',
    }
  }), [total, hechos])
  return (
    <group>
      {tramos.map((t, n) => {
        const foto = t.tipo === 'cara' && fotos.length ? fotos[t.i % fotos.length] : null
        return (
          <group key={n} position={t.pos} rotation={[0, t.giro, 0]} userData={foto ? { foto } : undefined}>
            {/* pared, y encima la franja con el lema */}
            <mesh position={[0, MURAL.alto / 2, 0]}><planeGeometry args={[t.ancho + 0.02, MURAL.alto]} /><meshStandardMaterial color={t.tipo === 'anio' ? '#b3141e' : NEGRO} side={THREE.DoubleSide} /></mesh>
            <mesh position={[0, MURAL.alto + 0.35, 0]}><planeGeometry args={[t.ancho + 0.02, 0.7]} /><meshStandardMaterial color="#f4f1e8" side={THREE.DoubleSide} /></mesh>
            <Text position={[0, MURAL.alto + 0.35, 0.02]} fontSize={0.2} color={GRANATE} anchorX="center" anchorY="middle" letterSpacing={0.06}>
              {LEMAS[n % LEMAS.length]}
            </Text>
            {t.tipo === 'cara' && <Cara foto={foto} ancho={t.ancho} tapan={tapan} dentro={dentro} />}
            {t.tipo === 'anio' && (
              <Text position={[0, MURAL.alto / 2, 0.02]} fontSize={1.05} color={AMARILLO} anchorX="center" anchorY="middle" maxWidth={t.ancho}>
                {TEXTO_MURAL}
              </Text>
            )}
            {t.tipo === 'frase' && (
              <>
                <Text position={[0, MURAL.alto * 0.56, 0.02]} fontSize={0.26} lineHeight={1.25} color="#ffffff" anchorX="center" anchorY="middle" maxWidth={t.ancho - 0.6}>
                  {FRASE}
                </Text>
                <Text position={[t.ancho / 2 - 0.35, 0.55, 0.02]} fontSize={0.36} color="#e9e6dd" anchorX="right" anchorY="middle" fontStyle="italic">
                  {NOMBRES.el}
                </Text>
              </>
            )}
            {t.tipo === 'estrellas' && (
              <>
                <Copias lista={estrellas} forma={<primitive object={estrella} attach="geometry" />}>
                  <meshStandardMaterial />
                </Copias>
                <Text position={[0, 0.72, 0.02]} fontSize={0.12} color="#9a968c" anchorX="center" anchorY="middle" letterSpacing={0.22}>
                  {`${Math.min(hechos, total)} ${hechos === 1 ? 'ESTRELLA' : 'ESTRELLAS'} • UNA POR CADA PLAN CUMPLIDO`}
                </Text>
              </>
            )}
          </group>
        )
      })}
    </group>
  )
}

// Monolito negro (el de Lolo en el Monumental): aquí es el de Cheva.
function Monolito({ refObjeto }) {
  const ALTO = 3.2
  const inclinacion = Math.atan(0.2 / ALTO)
  const frente = (y) => 0.75 - (0.2 * y) / ALTO + 0.012
  const linea = (y, props, texto) => (
    <Text position={[0, y, frente(y)]} rotation={[-inclinacion, 0, 0]} anchorX="center" anchorY="middle" color="#9a9a9f" maxWidth={2.2} textAlign="center" {...props}>{texto}</Text>
  )
  return (
    <group ref={refObjeto} position={[MONOLITO.x, 0, MONOLITO.z]} userData={{ accion: 'ficha' }}>
      <mesh position={[0, 0.06, 0]}><boxGeometry args={[3.5, 0.12, 2]} /><meshStandardMaterial color="#2a2a2d" /></mesh>
      {/* pirámide truncada: 3 de ancho abajo y la mitad de fondo */}
      <group position={[0, ALTO / 2 + 0.12, 0]} scale={[1, 1, 0.5]}>
        <mesh rotation={[0, Math.PI / 4, 0]}>
          <cylinderGeometry args={[1.1 * Math.SQRT2, 1.5 * Math.SQRT2, ALTO, 4]} />
          <meshStandardMaterial color="#0c0c0e" roughness={0.18} metalness={0.55} />
        </mesh>
      </group>
      <group position={[0, 0.12, 0]}>
        {/* el escudo: aro con su inicial */}
        <mesh position={[0, 2.55, frente(2.55) + 0.02]} rotation={[-inclinacion, 0, 0]}><torusGeometry args={[0.36, 0.045, 10, 36]} /><meshStandardMaterial color="#77777c" roughness={0.3} metalness={0.6} /></mesh>
        {linea(2.55, { fontSize: 0.42, color: '#8a8a90' }, 'U')}
        {linea(1.95, { fontSize: 0.13, letterSpacing: 0.18 }, `${NOMBRES.ella.toUpperCase()} • LA 10 DE ${NOMBRES.el.toUpperCase()}`)}
        {linea(1.58, { fontSize: 0.36, letterSpacing: 0.06, color: '#b5b5ba' }, `«${NOMBRES.apodo.toUpperCase()}»`)}
        {linea(1.2, { fontSize: 0.12, letterSpacing: 0.12 }, 'DESDE EL PRIMER DÍA · ∞')}
        {linea(0.8, { fontSize: 0.085, lineHeight: 1.35 }, '“Contigo todo es mejor. Eres mi lugar favorito, y te quiero con garra, con cariño, con amor.”')}
        <mesh position={[0, 0.35, frente(0.35) + 0.01]} rotation={[-inclinacion, 0, 0]}><torusGeometry args={[0.11, 0.012, 8, 24]} /><meshStandardMaterial color="#77777c" /></mesh>
        {linea(0.35, { fontSize: 0.11 }, '10')}
      </group>
    </group>
  )
}

// Rampa en espiral que baja, rodeada por la baranda amarilla.
function Rampa({ refObjeto }) {
  const HONDO = 3
  const tramos = useMemo(() => Array.from({ length: 26 }, (_, i) => {
    const a = (i / 26) * Math.PI * 2.5
    return caja(marco([Math.sin(a) * 1.5, -0.1 - (i / 26) * (HONDO - 0.3), Math.cos(a) * 1.5], a), [0, 0, 0], [1.4, 0.12, 1.5])
  }), [])
  const r = RAMPA.radio
  const postes = useMemo(() => Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2
    return { matriz: marco([Math.sin(a) * (r + 0.08), 0.4, Math.cos(a) * (r + 0.08)]) }
  }), [r])
  return (
    <group position={[RAMPA.x, 0, RAMPA.z]}>
      <mesh position={[0, -HONDO / 2, 0]}><cylinderGeometry args={[r, r, HONDO, 40, 1, true]} /><meshStandardMaterial color={CONCRETO} side={THREE.BackSide} /></mesh>
      <mesh position={[0, -HONDO, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[r, 40]} /><meshStandardMaterial color="#9d9a92" /></mesh>
      <mesh position={[0, -HONDO / 2 - 0.4, 0]}><cylinderGeometry args={[0.75, 0.75, HONDO - 0.8, 24]} /><meshStandardMaterial color="#c9c6be" /></mesh>
      <Cajas lista={tramos}><meshStandardMaterial color="#d2cfc7" /></Cajas>
      {/* baranda amarilla con malla */}
      <group ref={refObjeto}>
        {[0.42, 0.8].map((y) => (
          <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[r + 0.08, 0.035, 8, 48]} /><meshStandardMaterial color={AMARILLO} /></mesh>
        ))}
        <Copias lista={postes} forma={<cylinderGeometry args={[0.03, 0.03, 0.8, 8]} />}><meshStandardMaterial color={AMARILLO} /></Copias>
        <mesh position={[0, 0.4, 0]}><cylinderGeometry args={[r + 0.08, r + 0.08, 0.76, 48, 1, true]} /><meshStandardMaterial color="#3b3b3b" wireframe transparent opacity={0.35} /></mesh>
      </group>
    </group>
  )
}

// Fachada del estadio con el pasillo techado de columnas granates y la puerta del museo.
function Fachada({ refColumnas }) {
  const ANCHO = 26
  return (
    <group position={[0, 0, FACHADA_Z]} rotation={[0, Math.PI, 0]}>
      {/* los edificios, la marquesina y el letrero los dibuja FachadaReal */}
      {/* puerta del museo */}
      <group userData={{ accion: 'trofeos' }}>
        <mesh position={[0, 1.4, 0.05]}><planeGeometry args={[1.9, 2.8]} /><meshStandardMaterial color="#14151f" /></mesh>
        <mesh position={[0, 2.95, 0.06]}><planeGeometry args={[2.4, 0.22]} /><meshStandardMaterial color="#d4a93a" metalness={0.5} roughness={0.3} /></mesh>
        <Text position={[0, 3.55, 0.08]} fontSize={0.3} color="#b8862a" anchorX="center" anchorY="middle" letterSpacing={0.1}>MUSEO</Text>
      </group>
      {/* techo del pasillo y columnas (este grupo mira hacia la plaza, por eso z positivo) */}
      <mesh position={[0, 4.05, 1.3]}><boxGeometry args={[ANCHO, 0.25, 2.8]} /><meshStandardMaterial color="#8d8b86" /></mesh>
      <group ref={refColumnas}>
        {COLUMNAS.map((c) => (
          <mesh key={c.x} position={[-c.x, 2, FACHADA_Z - c.z]}><cylinderGeometry args={[0.28, 0.28, 4, 16]} /><meshStandardMaterial color={GRANATE} /></mesh>
        ))}
      </group>
    </group>
  )
}

// Baranda recta amarilla con malla, para los costados de la plaza.
function Baranda({ largo, ...props }) {
  const postes = Math.round(largo / 1.6)
  const lista = useMemo(() => Array.from({ length: postes + 1 }, (_, i) => ({ matriz: marco([(i / postes - 0.5) * largo, 0.88, 0]) })), [postes, largo])
  return (
    <group {...props}>
      <mesh position={[0, 0.25, 0]}><boxGeometry args={[largo, 0.5, 0.25]} /><meshStandardMaterial color={CONCRETO} /></mesh>
      {[0.85, 1.25].map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.035, 0.035, largo, 8]} /><meshStandardMaterial color={AMARILLO} /></mesh>
      ))}
      <Copias lista={lista} forma={<cylinderGeometry args={[0.035, 0.035, 0.78, 8]} />}><meshStandardMaterial color={AMARILLO} /></Copias>
      <mesh position={[0, 0.88, 0]}><planeGeometry args={[largo, 0.74, Math.round(largo * 5), 4]} /><meshStandardMaterial color="#3b3b3b" wireframe transparent opacity={0.3} side={THREE.DoubleSide} /></mesh>
    </group>
  )
}

export default function Explanada({ fotos = [], planes = [] }) {
  const monolito = useRef()
  const baranda = useRef()
  const columnas = useRef()
  const tapan = useMemo(() => [monolito, baranda, columnas], [])
  const hechos = planes.filter((p) => p.hecho).length

  // Piso de asfalto con el hueco de la rampa.
  const piso = useMemo(() => {
    const forma = new THREE.Shape()
    // solo el recinto: de la reja a la fachada (afuera, el suelo lo pone la ciudad)
    forma.moveTo(-36.4, -8.5); forma.lineTo(50, -8.5); forma.lineTo(50, 11); forma.lineTo(-36.4, 11); forma.closePath()
    const hueco = new THREE.Path()
    hueco.absarc(RAMPA.x, -RAMPA.z, RAMPA.radio, 0, Math.PI * 2, true)
    forma.holes.push(hueco)
    return new THREE.ShapeGeometry(forma, 40)
  }, [])

  // Costados: del final del mural a la fachada.
  const fin = THREE.MathUtils.degToRad(65)
  const xLado = MURAL.radio * Math.sin(fin)
  const zLado = MURAL.cz - MURAL.radio * Math.cos(fin)
  const largoLado = FACHADA_Z - zLado

  return (
    <>
      {/* cielo gris de Lima (van fuera del grupo para que se peguen a la escena) */}
      <color attach="background" args={['#cdd3d8']} />
      <fog attach="fog" args={['#cdd3d8', 60, 260]} />
      <group>
      <hemisphereLight args={['#ffffff', '#8f8c84', 1.15]} />
      <ambientLight intensity={0.35} />
      <directionalLight position={[-12, 26, -8]} intensity={1.1} />

      <mesh geometry={piso} rotation={[-Math.PI / 2, 0, 0]}><meshStandardMaterial color="#77787a" roughness={0.95} /></mesh>

      <Mural fotos={fotos} hechos={hechos} tapan={tapan} />
      <Monolito refObjeto={monolito} />
      <Rampa refObjeto={baranda} />
      <Fachada refColumnas={columnas} />
      <FachadaReal z={FACHADA_Z} />

      {/* las barandas dejan un hueco a cada lado: por ahí se entra desde los estacionamientos */}
      {[-xLado, xLado].map((x) => (
        <group key={x}>
          <Baranda largo={PUERTA_AFUERA.z0 - 0.5 - zLado} position={[x, 0, (zLado + PUERTA_AFUERA.z0 - 0.5) / 2]} rotation={[0, Math.PI / 2, 0]} />
          <Baranda largo={FACHADA_Z - PUERTA_AFUERA.z1 - 0.5} position={[x, 0, (FACHADA_Z + PUERTA_AFUERA.z1 + 0.5) / 2]} rotation={[0, Math.PI / 2, 0]} />
        </group>
      ))}
      <Afuera />

      </group>
    </>
  )
}
