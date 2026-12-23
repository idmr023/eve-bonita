import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ALTO_GRADA, BANDEJAS, FONDO_GRADA, puntoBorde } from './Estadio'
import { NOMBRES } from '../data/contenido'

// Lo que pasa en una noche de partido en el Monumental:
//  - Telon: el telón gigante que la Trinchera Norte baja sobre la tribuna.
//  - Linternas: los celulares prendidos que titilan por toda la grada.
//  - FuegosArtificiales: las bombardas que revientan sobre el estadio.
// Medidas sin escalar (va dentro del grupo del estadio).

const GRANATE = '#8a1f2e'
const CREMA = '#efe3c4'

const hash = (n) => {
  const s = Math.sin(n * 127.1) * 43758.5453
  return s - Math.floor(s)
}

// ---------- Telón ----------
function texturaTelon() {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 512
  const g = c.getContext('2d')
  g.fillStyle = CREMA
  g.fillRect(0, 0, 1024, 512)
  g.fillStyle = GRANATE
  g.fillRect(0, 0, 1024, 70)
  g.fillRect(0, 442, 1024, 70)
  // la franja diagonal, como la banda de una camiseta
  g.save()
  g.translate(512, 256)
  g.rotate(-0.42)
  g.globalAlpha = 0.14
  g.fillRect(-900, -70, 1800, 140)
  g.restore()
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillStyle = GRANATE
  g.font = '900 150px Georgia, serif'
  g.fillText(`${NOMBRES.el.toUpperCase()} ♥ ${NOMBRES.apodo.toUpperCase()}`, 512, 230, 940)
  g.font = '700 58px Georgia, serif'
  g.fillText('Y DALE, Y DALE, Y DALE', 512, 360, 900)
  g.fillStyle = CREMA
  g.font = '700 40px Georgia, serif'
  g.fillText('★  ★  ★  LA MÁS GRANDE DE MI VIDA  ★  ★  ★', 512, 37, 980)
  g.fillText('★  ★  ★  SIEMPRE CONTIGO  ★  ★  ★', 512, 478, 980)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

const CICLO = 75 // cada cuánto baja el telón (segundos)
const ANCHO_TELON = 12.5
// Cuánto está desplegado (0 a 1): las banderas que quedan debajo se bajan para no atravesarlo.
export const telon = { abierto: 0, ancho: ANCHO_TELON }

export function Telon() {
  const g = BANDEJAS.alta
  const largo = (g.filas - 2.5) * Math.hypot(g.paso, g.sube)
  const malla = useRef()
  const mapa = useMemo(texturaTelon, [])
  const geo = useMemo(() => {
    const p = new THREE.PlaneGeometry(ANCHO_TELON, largo, 28, 12)
    p.translate(0, -largo / 2, 0) // cuelga de su borde de arriba
    return p
  }, [largo])
  const base = useMemo(() => Float32Array.from(geo.attributes.position.array), [geo])
  const b = puntoBorde(0) // centro de la Trinchera Norte
  const fila = g.filas - 1
  const d = g.d0 + g.paso * fila
  const h = g.h0 + g.sube * (fila + 1) + 0.95 // por encima de las cabezas
  const inclinacion = Math.PI / 2 - Math.atan2(g.sube, g.paso)

  useFrame((s) => {
    const m = malla.current
    if (!m) return
    const t = (s.clock.elapsedTime + 50) % CICLO
    // baja en 5 s, se queda 16 s, sube en 5 s
    const abierto = t < 5 ? t / 5 : t < 21 ? 1 : t < 26 ? 1 - (t - 21) / 5 : 0
    telon.abierto = abierto
    m.visible = abierto > 0.01
    if (!m.visible) return
    const k = abierto * abierto * (3 - 2 * abierto)
    m.scale.y = Math.max(0.02, k)
    // la gente lo mueve por debajo: olas en la tela
    const pos = geo.attributes.position
    const T = s.clock.elapsedTime
    for (let i = 0; i < pos.count; i++) {
      const x = base[i * 3]
      const y = base[i * 3 + 1]
      pos.setZ(i, Math.sin(x * 1.3 + T * 2.6) * 0.1 + Math.sin(y * 2.1 - T * 3.4 + x * 0.5) * 0.08)
    }
    pos.needsUpdate = true
  })

  return (
    <group position={[b.x + b.nx * d, h, b.z + b.nz * d]} rotation={[0, Math.atan2(-b.nx, -b.nz), 0]}>
      <mesh ref={malla} geometry={geo} rotation={[-inclinacion, 0, 0]} visible={false}>
        <meshLambertMaterial map={mapa} side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}

// ---------- Linternas de celular ----------
const VERT = /* glsl */ `
  attribute float fase;
  uniform float tiempo;
  varying float brillo;
  void main() {
    // cada una se prende y apaga a su ritmo; unas pocas quedan fijas
    float onda = sin(tiempo * (0.6 + fract(fase * 7.3) * 1.6) + fase * 40.0);
    brillo = smoothstep(0.55, 1.0, onda) + step(0.93, fract(fase * 3.1)) * 0.6;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = (5.0 + brillo * 9.0) * (90.0 / -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`
const FRAG = /* glsl */ `
  varying float brillo;
  void main() {
    float r = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, r) * brillo;
    if (a < 0.02) discard;
    gl_FragColor = vec4(vec3(3.2, 3.1, 2.7) * a, a);
  }
`

export function Linternas({ cantidad = 700 }) {
  const material = useRef()
  const geo = useMemo(() => {
    const pos = new Float32Array(cantidad * 3)
    const fase = new Float32Array(cantidad)
    for (let i = 0; i < cantidad; i++) {
      const g = hash(i * 2.3) < 0.4 ? BANDEJAS.baja : BANDEJAS.alta
      const b = puntoBorde(hash(i * 5.7) * Math.PI * 2)
      const fila = Math.floor(hash(i * 9.1) * g.filas)
      const d = g.d0 + g.paso * (fila + 0.5)
      pos.set([b.x + b.nx * d, g.h0 + g.sube * (fila + 1) + 0.62, b.z + b.nz * d], i * 3)
      fase[i] = hash(i * 13.7)
    }
    const geometria = new THREE.BufferGeometry()
    geometria.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geometria.setAttribute('fase', new THREE.BufferAttribute(fase, 1))
    return geometria
  }, [cantidad])
  const uniforms = useMemo(() => ({ tiempo: { value: 0 } }), [])
  useFrame((s) => { uniforms.tiempo.value = s.clock.elapsedTime })
  return (
    <points geometry={geo} frustumCulled={false}>
      <shaderMaterial ref={material} vertexShader={VERT} fragmentShader={FRAG} uniforms={uniforms} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </points>
  )
}

// ---------- Fuegos artificiales ----------
const CHISPAS = 70
const COLORES = [[2.4, 0.5, 0.6], [2.4, 2.1, 1.3], [2.5, 1.9, 0.6], [2.2, 2.2, 2.2]]

// Cada gol dispara una salva: se avisa con lanzarFuegosDeGol() y la suelta <FuegosDeGol />.
const salva = { numero: 0 }
export const lanzarFuegosDeGol = () => { salva.numero += 1 }

// Las bombardas de toda la noche, de a pocas y con descansos largos.
export const FuegosArtificiales = () => <Bombardas />
// La salva del gol: muchas juntas desde toda la azotea, en dos tandas seguidas.
export const FuegosDeGol = ({ cantidad = 12 }) => <Bombardas cantidad={cantidad} deGol />

function Bombardas({ cantidad: BOMBAS = 4, deGol = false }) {
  const puntos = useRef()
  const vista = useRef(salva.numero)
  const total = BOMBAS * (CHISPAS + 1)
  const { geo, bombas, vel } = useMemo(() => {
    const geometria = new THREE.BufferGeometry()
    geometria.setAttribute('position', new THREE.BufferAttribute(new Float32Array(total * 3).fill(-999), 3))
    geometria.setAttribute('color', new THREE.BufferAttribute(new Float32Array(total * 3), 3))
    // cada bomba: cuándo sale (espera), fase y de dónde
    const bombas = Array.from({ length: BOMBAS }, (_, i) => ({ espera: deGol ? Infinity : 6 + i * 1.3, tandas: 0, t: -1, origen: [0, 0, 0], tope: 0, color: COLORES[i % COLORES.length], n: i }))
    return { geo: geometria, bombas, vel: new Float32Array(BOMBAS * CHISPAS * 3) }
  }, [total, BOMBAS, deGol])

  useFrame((_, dtCrudo) => {
    const dt = Math.min(dtCrudo, 0.1)
    if (deGol) {
      if (vista.current !== salva.numero) {
        vista.current = salva.numero
        bombas.forEach((bomba, k) => {
          bomba.tandas = 2
          if (bomba.t < 0) bomba.espera = k * 0.16
        })
      }
      // sin gol no hay nada que mover
      if (bombas.every((bomba) => bomba.t < 0 && bomba.espera === Infinity)) return
    }
    const pos = geo.attributes.position
    const col = geo.attributes.color
    bombas.forEach((bomba, k) => {
      const i0 = k * (CHISPAS + 1)
      if (bomba.t < 0) {
        bomba.espera -= dt
        if (bomba.espera > 0) return
        // sale desde la azotea de los palcos, en un punto distinto cada vez
        bomba.n += BOMBAS
        const b = puntoBorde(hash(bomba.n * 3.3) * Math.PI * 2)
        bomba.origen = [b.x + b.nx * (FONDO_GRADA - 1), ALTO_GRADA, b.z + b.nz * (FONDO_GRADA - 1)]
        bomba.tope = ALTO_GRADA + 9 + hash(bomba.n * 7.7) * 7
        bomba.color = COLORES[Math.floor(hash(bomba.n * 1.7) * COLORES.length)]
        bomba.t = 0
        bomba.reventada = false
      }
      bomba.t += dt
      const subida = 1.3
      if (bomba.t < subida) {
        // el cohete sube: un solo punto
        const u = bomba.t / subida
        pos.setXYZ(i0, bomba.origen[0], bomba.origen[1] + (bomba.tope - bomba.origen[1]) * (1 - (1 - u) ** 2), bomba.origen[2])
        col.setXYZ(i0, 2, 1.7, 1)
        return
      }
      if (!bomba.reventada) {
        bomba.reventada = true
        pos.setXYZ(i0, 0, -999, 0)
        for (let j = 0; j < CHISPAS; j++) {
          // direcciones repartidas en una esfera
          const a = hash(bomba.n * 11 + j * 1.3) * Math.PI * 2
          const c = hash(bomba.n * 17 + j * 2.9) * 2 - 1
          const r = Math.sqrt(1 - c * c)
          const fuerza = 3.6 + hash(bomba.n + j * 4.1) * 1.6
          vel.set([Math.cos(a) * r * fuerza, c * fuerza, Math.sin(a) * r * fuerza], (k * CHISPAS + j) * 3)
          pos.setXYZ(i0 + 1 + j, bomba.origen[0], bomba.tope, bomba.origen[2])
        }
      }
      const vida = (bomba.t - subida) / 2.6
      const apagado = Math.max(0, 1 - vida) ** 1.5
      for (let j = 0; j < CHISPAS; j++) {
        const v = (k * CHISPAS + j) * 3
        const i = i0 + 1 + j
        vel[v] *= 1 - dt * 1.1
        vel[v + 1] = vel[v + 1] * (1 - dt * 1.1) - 2.2 * dt // caen de a pocos
        vel[v + 2] *= 1 - dt * 1.1
        pos.setXYZ(i, pos.getX(i) + vel[v] * dt, pos.getY(i) + vel[v + 1] * dt, pos.getZ(i) + vel[v + 2] * dt)
        col.setXYZ(i, bomba.color[0] * apagado, bomba.color[1] * apagado, bomba.color[2] * apagado)
      }
      if (vida >= 1) {
        for (let j = 0; j <= CHISPAS; j++) pos.setXYZ(i0 + j, 0, -999, 0)
        bomba.t = -1
        // tandas: tras la última bomba viene un descanso largo
        if (deGol) {
          bomba.tandas -= 1
          bomba.espera = bomba.tandas > 0 ? 0.2 + hash(bomba.n) * 0.9 : Infinity
        } else bomba.espera = k === BOMBAS - 1 ? 34 + hash(bomba.n) * 20 : 36 + k * 1.4 + hash(bomba.n) * 20
      }
    })
    pos.needsUpdate = true
    col.needsUpdate = true
  })

  return (
    <points ref={puntos} geometry={geo} frustumCulled={false}>
      <pointsMaterial vertexColors size={0.42} sizeAttenuation transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} fog={false} />
    </points>
  )
}
