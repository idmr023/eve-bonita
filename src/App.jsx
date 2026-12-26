import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, PerformanceMonitor, Stars } from '@react-three/drei'
import { AnimatePresence, motion } from 'framer-motion'
import * as THREE from 'three'
import HeroCountdown from './components/HeroCountdown'
import Horarios from './components/Horarios'
import Cartita from './components/Cartita'
import FotoCreativa from './components/FotoCreativa'
import Galeria from './components/Galeria'
import Razones from './components/Razones'
import MusicVinyl from './components/MusicVinyl'
import usePlanes from './hooks/usePlanes'
import { actualizar, borrar } from './lib/db'
import useFotos from './hooks/useFotos'
import useCartas from './hooks/useCartas'
import useBarra from './hooks/useBarra'
import useHorasLibres from './hooks/useHorasLibres'
import FichaJugadora from './components/FichaJugadora'
import perezoso from './lib/perezoso'
import BarraChat from './components/BarraChat'
import BarraTiro from './components/BarraTiro'
import PanelPartido from './components/PanelPartido'
import { usePartido } from './lib/partido'
import useDeudas from './hooks/useDeudas'
import { FRASES_FONDO, NOMBRES, RAZONES } from './data/contenido'
import Estadio, { ESCALA_ESTADIO } from './estadio/Estadio'
import Camerino from './estadio/Camerino'
import Museo, { CAPITULOS_TV, EVENTO_SIGUIENTE } from './estadio/Museo'
import Explanada from './estadio/Explanada'
import { Alrededores } from './estadio/Ciudad'
import Banos from './estadio/Banos'
import { espejo } from './estadio/espejo'
import { Bombo, Fixture, Fuegos, Pancartas, TableroPartido, Trapos, ZonaMixta } from './estadio/Decoracion'
import { PalcoDeudora } from './estadio/PalcoDeudora'
import Cerros from './estadio/Cerros'
import Publico from './estadio/Publico'
import Estructura from './estadio/Estructura'
import Pelota from './estadio/Pelota'
import { Banderas, Bengalas, Cielo, GenteDeCancha, Papelitos, SonidoTribuna, VallasLED } from './estadio/Ambiente'
import { FuegosArtificiales, FuegosDeGol, Linternas, Telon } from './estadio/Fiesta'
import { estaEnSilencio, ponerSilencio, sonarClic, sonarMoneda, sonarNo, sonarPortal, sonarPuerta, sonarTele } from './estadio/sonidos'
import Jugador from './estadio/Jugador'
import ControlesTactiles from './estadio/ControlesTactiles'
import { ContenidoNube } from './estadio/Cheva'
import AvatarCheva, { crearEstadoJugador } from './estadio/Avatar'
import Multijugador from './estadio/Multijugador'
import Isla from './estadio/Isla'
import SalaPortales, { ArcoPortal } from './estadio/Portales'
import { BOMBO, PORTAL_EXPLANADA } from './estadio/caminar'
import SonidoMundo from './estadio/SonidoMundo'
import DimensionRota from './estadio/DimensionRota'
import { PantallaCine, Tesoro3D, VitrinaLogros } from './estadio/Extras'
import { DURACION_GESTO, GESTOS } from './estadio/Gesto'
import RuedaGestos from './components/RuedaGestos'
import { EVENTO_BOLA } from './estadio/BolasDeNieve'
import { EVENTO_AVISO, contar, useJuego } from './lib/juegos'
import { puestoDe } from './components/apps/Tienda'
import { useResumenLogros } from './components/apps/Logros'
import { mismoEspacio } from './components/apps/Tesoro'
import { datosDe, escribirRed, escucharRed, guardarPersonaje, leerPersonaje, nombreDe, useRed } from './lib/multi'
import { VISTA_GENERAL, ZONAS, zonaPorAncla, zonaPorId } from './estadio/zonas'

// Se descargan aparte, recién cuando se usan.
const Celular = perezoso(() => import('./components/Celular'))
const Ludo = perezoso(() => import('./components/Ludo'))
const Efectos = perezoso(() => import('./estadio/Efectos'))

const ZONAS_POR_ID =Object.fromEntries(ZONAS.map((z) => [z.id, z]))
const FRASES_LED = [...RAZONES.map((r) => r.titulo), ...FRASES_FONDO]
const TITULOS = { rota: 'Dimensión rota', estadio: 'Estadio Monumental de Cheva', palco: 'Palco de la deudora', camerino: 'Camerino', museo: 'Sala de trofeos', explanada: 'Explanada del Monumental',banos: 'Baños y duchas', isla: 'Isla de Navidad', portales: 'Sala de portales' }
const enEstadio = (lugar) => lugar === 'estadio' || lugar === 'palco'

// La música del bombo se oye más fuerte cerca de la Trinchera Norte; en los salones, bajita.
function VolumenBarra({ audio, lugar, estado }) {
  useFrame(() => {
    const a = audio.current
    if (!a) return
    let v = 0.12
    if (lugar === 'palco') v = 0.04 // detrás del vidrio casi no se oye
    else if (enEstadio(lugar)) {
      const p = estado.current.pos
      const d = Math.hypot(p.x - BOMBO.x * ESCALA_ESTADIO, p.z - BOMBO.z * ESCALA_ESTADIO)
      v = Math.max(0.05, 1 - d / (22 * ESCALA_ESTADIO))
    }
    a.volume += (v - a.volume) * 0.08
  })
  return null
}
const esTactil = () => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches

// Vista aérea: lleva la cámara hacia la zona elegida (o a la vista general) y avisa al llegar.
function Camara({ foco, onLlegada }) {
  const { camera, controls, size } = useThree()
  const volando = useRef(true)
  const destino = useRef({ cam: new THREE.Vector3(), mira: new THREE.Vector3() })

  useEffect(() => {
    const zona = foco && zonaPorId(foco)
    const vista = zona || VISTA_GENERAL
    destino.current.cam.set(...vista.cam)
    destino.current.mira.set(...vista.mira)
    // En pantallas angostas (celular vertical) la vista general se aleja para que entre el estadio.
    if (!zona && size.width < size.height) destino.current.cam.multiplyScalar(1.55)
    volando.current = true
  }, [foco, size.width, size.height])

  useFrame((_, dt) => {
    if (!controls || !volando.current) return
    controls.enabled = false
    const k = 1 - Math.exp(-dt * 2.4)
    camera.position.lerp(destino.current.cam, k)
    controls.target.lerp(destino.current.mira, k)
    camera.lookAt(controls.target)
    if (camera.position.distanceTo(destino.current.cam) < 0.05 && controls.target.distanceTo(destino.current.mira) < 0.05) {
      volando.current = false
      controls.enabled = !foco
      onLlegada(foco)
    }
  })
  return null
}

function Escena({ calidad, modo, lugar, desde, vista, foco, fotos, planes, planesOps, planNuevo, cartas, dias, barra, casilleroAbierto, capituloTV, deudas, apuntada, apuntadoCerca, festejo, camiseta, setCamiseta, nube, setNube, onElegir, onLlegada, jugador, estado, personaje, accesorios, trofeos }) {
  const aereo = modo === 'aereo'
  const primeraPersona = !aereo && vista === 'primera'
  return (
    <>
      <VolumenBarra audio={barra.audio} lugar={lugar} estado={estado} />
      <SonidoTribuna lugar={lugar} aereo={aereo} estado={estado} sonando={!!barra.actual} />
      <SonidoMundo lugar={lugar} aereo={aereo} estado={estado} />
      {lugar === 'camerino' ? (
        <Camerino fotos={fotos} planes={planes} planesOps={planesOps} planNuevo={planNuevo} apuntado={apuntadoCerca} casilleroAbierto={casilleroAbierto} />
      ) : lugar === 'museo' ? (
        <Museo planes={planes} capituloTV={capituloTV}>
          <VitrinaLogros s={trofeos} position={[-5.65, 0, -0.9]} rotation={[0, Math.PI / 2, 0]} />
        </Museo>
      ) : lugar === 'explanada' ? (
        <>
          <Explanada fotos={fotos} planes={planes} />
          <ArcoPortal color="#b39bff" texto="SALA DE PORTALES" position={[PORTAL_EXPLANADA.x, 0, PORTAL_EXPLANADA.z]} rotation={[0, -2.38, 0]} />
        </>
      ) : lugar === 'banos' ? (
        <Banos apuntado={apuntadoCerca} />
      ) : lugar === 'isla' ? (
        <Isla calidad={calidad} estado={estado} activo={jugador.activo} />
      ) : lugar === 'portales' ? (
        <SalaPortales />
      ) : lugar === 'rota' ? (
        <DimensionRota calidad={calidad} />
      ) : (
        <>
          <color attach="background" args={['#11132a']} />
          <fog attach="fog" args={['#11132a', 45 * ESCALA_ESTADIO, 110 * ESCALA_ESTADIO]} />
          <Stars radius={120 * ESCALA_ESTADIO} depth={40 * ESCALA_ESTADIO} count={2500} factor={4} fade speed={0.6} />
          {/* De noche: poca luz de ambiente y de luna; el campo lo alumbran las cuatro torres (en Estadio). */}
          <hemisphereLight args={['#c9d3ff', '#2D6A4F', 0.7]} />
          <ambientLight intensity={0.3} />
          <directionalLight position={[-18, 30, -24]} intensity={0.45} color="#c9d3ff" />

          <Estadio zonas={ZONAS_POR_ID} onElegir={onElegir} mostrarEtiquetas={aereo && !foco} calidad={calidad}>
            <Cielo />
            <Alrededores />
            <Publico sonando={!!barra.actual} calidad={calidad} />
            <Estructura calidad={calidad} />
            <VallasLED frases={FRASES_LED} />
            <GenteDeCancha />
            <Banderas />
            <Bengalas />
            <Papelitos sonando={!!barra.actual} />
            <Telon />
            {calidad !== 'baja' && <Linternas cantidad={calidad === 'alta' ? 700 : 350} />}
            {calidad !== 'baja' && <FuegosArtificiales />}
            <FuegosDeGol cantidad={calidad === 'baja' ? 6 : 12} />
            <Trapos frases={FRASES_LED} />
            <Pancartas cartas={cartas} />
            <Bombo sonando={!!barra.actual} />
            <ZonaMixta />
            <TableroPartido />
            <Cerros />
            <PalcoDeudora deudas={deudas} apuntada={apuntada} festejo={festejo} activo={lugar === 'palco'} calidad={calidad} />
            <Fixture dias={dias} />
            <Fuegos />
            <PantallaCine />
          </Estadio>
          <Pelota estado={estado} activo={!aereo && lugar === 'estadio'} personaje={personaje} />
        </>
      )}

      {/* Cheva: la maneja quien juega. En primera persona no se ve (vas en sus ojos). */}
      <AvatarCheva
        estado={estado}
        visible={!primeraPersona}
        camiseta={camiseta}
        setCamiseta={setCamiseta}
        nube={nube}
        setNube={setNube}
        nube3d={!primeraPersona}
        personaje={personaje}
        accesorios={accesorios}
      />
      {/* Los demás jugadores conectados. */}
      <Multijugador estado={estado} lugar={lugar} camiseta={camiseta} personaje={personaje} accesorios={accesorios} />
      {/* El regalo escondido de la búsqueda del tesoro. */}
      <Tesoro3D estado={estado} lugar={lugar} personaje={personaje} />

      {aereo ? (
        <>
          <OrbitControls
            makeDefault
            enablePan={false}
            minDistance={5}
            maxDistance={60 * ESCALA_ESTADIO}
            maxPolarAngle={Math.PI * 0.47}
            autoRotate={!foco}
            autoRotateSpeed={0.35}
          />
          <Camara foco={foco} onLlegada={onLlegada} />
        </>
      ) : (
        <Jugador lugar={lugar} desde={desde} vista={vista} estado={estado} {...jugador} />
      )}

      {/* Resplandor de reflectores, pantallas y bengalas (en celular no, por rendimiento). */}
      {calidad !== 'baja' && lugar !== 'isla' && lugar !== 'rota' && <Efectos calidad={calidad} />}
    </>
  )
}

function Panel({ zona, onCerrar, volver = '← Volver al estadio', children }) {
  useEffect(() => {
    const tecla = (e) => { if (e.key === 'Escape') onCerrar() }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [onCerrar])
  return (
    <motion.div className="fixed inset-0 z-50 flex items-end md:items-center justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="absolute inset-0 bg-noche/50 backdrop-blur-[2px]" onClick={onCerrar} />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="panel-titulo"
        initial={{ y: 60, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 60, opacity: 0 }}
        transition={{ type: 'spring', damping: 26, stiffness: 240 }}
        className="relative w-full md:w-[min(1150px,94vw)] h-[92dvh] md:h-[90dvh] bg-crema rounded-t-[28px] md:rounded-[28px] shadow-2xl overflow-hidden flex flex-col"
      >
        <header className="flex items-center gap-3 px-4 py-3 border-b border-rosa-claro bg-white/90">
          <button type="button" autoFocus onClick={onCerrar} className="shrink-0 rounded-full bg-tinta text-white px-4 py-2 text-sm font-bold hover:bg-tinta/90">
            {volver}
          </button>
          <div className="min-w-0">
            <div className="text-[11px] uppercase tracking-widest text-tinta/50">{zona.lugar}</div>
            <h2 id="panel-titulo" className="font-display font-bold text-lg truncate">{zona.icono} {zona.nombre}</h2>
          </div>
        </header>
        <div className="flex-1 overflow-y-auto overscroll-contain">{children}</div>
      </motion.div>
    </motion.div>
  )
}

function VerFoto({ foto, onCerrar }) {
  useEffect(() => {
    const tecla = (e) => { if (e.key === 'Escape') onCerrar() }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [onCerrar])
  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={foto.titulo}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onCerrar}
      className="fixed inset-0 z-50 grid cursor-pointer place-items-center bg-tinta/80 p-4 backdrop-blur"
    >
      <figure className="text-center">
        <img src={foto.url} alt={foto.titulo} className="max-h-[80vh] max-w-[92vw] rounded-[18px] border-4 border-white shadow-2xl" />
        <figcaption className="mt-3 font-hand text-3xl text-white">{foto.titulo} 💛</figcaption>
        {foto.sub && <p className="text-sm text-white/80">{foto.sub}</p>}
        <button type="button" autoFocus onClick={onCerrar} className="mt-3 rounded-full bg-white px-4 py-2 text-sm font-bold text-tinta">Cerrar</button>
      </figure>
    </motion.div>
  )
}

function VerCarta({ carta, onCerrar }) {
  useEffect(() => {
    const tecla = (e) => { if (e.key === 'Escape') onCerrar() }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [onCerrar])
  return (
    <motion.div role="dialog" aria-modal="true" aria-label={carta.titulo} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 grid place-items-center bg-tinta/70 p-4 backdrop-blur" onClick={onCerrar}>
      <motion.article initial={{ y: 30, rotate: -2 }} animate={{ y: 0, rotate: 0 }} onClick={(e) => e.stopPropagation()}
        className="max-h-[85dvh] w-full max-w-lg overflow-y-auto rounded-[24px] bg-white p-6 shadow-2xl">
        <div className="mb-3 h-2 rounded-full" style={{ background: carta.color || '#FF8FA3' }} />
        <h2 className="font-display text-2xl font-bold">{carta.titulo}</h2>
        <p className="mt-3 whitespace-pre-line text-tinta/85 leading-relaxed">{carta.texto}</p>
        {carta.firma && <p className="mt-4 text-right font-hand text-2xl text-rosa">{carta.firma}</p>}
        <button type="button" autoFocus onClick={onCerrar} className="mt-4 rounded-full bg-tinta px-4 py-2 text-sm font-bold text-white">Cerrar</button>
      </motion.article>
    </motion.div>
  )
}

const ACCIONES = {
  salir: '🏟️ Salir al campo',
  sentarse: '🪑 Sentarse',
  nube: `💭 Lo que ama ${NOMBRES.apodo}`,
  casillero: `🔟 Abrir el casillero de ${NOMBRES.apodo}`,
  bombo: '🥁 Tocar el bombo (cambia la canción)',
  partido: '⚽ Partido: elegir arcos y empezar',
  trofeos: '🏆 Entrar a la sala de trofeos',
  volverCamerino: '🚪 Volver al camerino',
  explanada: '🌤️ Salir a la explanada',
  ficha: `⭐ Leer la placa de ${NOMBRES.apodo}`,
  subirPalco: '🪜 Subir a los palcos',
  deshacerPago: '↺ Deshacer el último pago',
  banos: '🚿 Entrar a los baños',
  espejo: '🪞 Encender / apagar la cámara del espejo',
  espejoFoto: '📸 Tomar foto',
  espejoComparar: '🎨 Comparar todos los colores',
  espejoVivo: '🪞 Volver a en vivo',
  espejoGuardar: '💾 Guardar la foto',
  tvAdelante: '📺 Siguiente capítulo',
  tvAtras: '📺 Capítulo anterior',
  ludo: '🎲 Jugar ludo',
}

function textoDe(u) {
  if (!u) return ''
  if (u.lejos) return `Acércate más: ${textoDe({ ...u, lejos: false })}`
  if (u.texto) return u.texto
  if (u.zona) { const z = zonaPorId(u.zona); return z ? `${z.icono} ${z.nombre}` : '' }
  if (u.foto) return `🔍 Ver "${u.foto.titulo}"`
  if (u.carta) return `💌 Leer "${u.carta.titulo}"`
  if (u.tarifa) return `🪙 Pagar: ${u.tarifa.motivo} (${u.tarifa.coins} CC)`
  if (u.tinte) return `💇 Probar: ${u.tinte.nombre}`
  return ACCIONES[u.accion] || ''
}

const FICHA = { id: 'ficha', lugar: 'Casillero 10', icono: '⭐', nombre: `Ficha de ${NOMBRES.apodo}` }

const anclaActual = () => window.location.hash.replace(/^#/, '')

export default function App() {
  const { planes, setPlanes, remoto, agregarPlan } = usePlanes()
  const fotos = useFotos()
  const cartas = useCartas()
  const barra = useBarra()
  const dias = useHorasLibres()
  const deudas = useDeudas()
  const [capituloTV, setCapituloTV] = useState(0)
  const [festejo, setFestejo] = useState(null)
  const [silencio, setSilencio] = useState(estaEnSilencio)
  const [modo, setModo] = useState('caminar')
  const [vista, setVista] = useState('primera')
  const [yaSeMovio, setYaSeMovio] = useState(false)
  const estadoJugador = useRef(null)
  if (!estadoJugador.current) estadoJugador.current = crearEstadoJugador()
  const [lugar, setLugar] = useState(() => ({ galeria: 'camerino', planes: 'camerino', explanada: 'explanada', deudas: 'palco', theater: 'museo', isla: 'isla', portales: 'portales', rota: 'rota' }[anclaActual()] || 'portales'))
  // Al abrir la página se aparece en la sala de portales; de ahí se elige el estadio o la isla.
  const [desde, setDesde] = useState(() => (anclaActual() ? null : 'inicio'))
  const lugarActual = useRef(lugar)
  // Con quién se juega (Cheva o Iván) y quién más está conectado.
  const [personaje, setPersonaje] = useState(leerPersonaje)
  const red = useRed()
  const redActual = useRef(red)
  redActual.current = red
  // Lo que lleva puesto de la tienda, los trofeos ganados y los avisos de los minijuegos.
  const tienda = useJuego('tienda')
  const accesorios = puestoDe(tienda, personaje)
  const trofeos = useResumenLogros(planes, fotos)
  const [avisoJuego, setAvisoJuego] = useState(null)
  useEffect(() => {
    let id
    const ver = (e) => { setAvisoJuego(e.detail); clearTimeout(id); id = setTimeout(() => setAvisoJuego(null), 4200) }
    window.addEventListener(EVENTO_AVISO, ver)
    return () => { window.removeEventListener(EVENTO_AVISO, ver); clearTimeout(id) }
  }, [])
  // Gestos (teclas 1 a 4, o la rueda del clic central): el avatar lo hace un momento y el otro lo ve.
  const hacerGesto = useCallback((i) => {
    const g = GESTOS[i]
    if (!g) return
    estadoJugador.current.emote = g.id
    estadoJugador.current.emoteHasta = performance.now() + DURACION_GESTO
  }, [])
  // Selfie: se dibuja la escena una vez desde una cámara puesta delante del avatar
  // (y del otro, si está a pocos pasos) y se devuelve como imagen.
  const r3f = useRef(null)
  const tomarSelfie = useCallback(() => {
    const s = r3f.current
    if (!s) return null
    const e = estadoJugador.current
    const frente = new THREE.Vector3(Math.sin(e.rumbo), 0, Math.cos(e.rumbo))
    const centro = e.pos.clone()
    let distancia = 1.7
    for (const o of redActual.current.otros) {
      const d = datosDe(o.id)
      if (!d || !mismoEspacio(o.lugar, lugarActual.current)) continue
      const lejos = Math.hypot(d.x - e.pos.x, d.z - e.pos.z)
      if (lejos < 5 && Math.abs(d.y - e.pos.y) < 2) {
        centro.lerp(new THREE.Vector3(d.x, d.y, d.z), 0.5)
        distancia = 1.8 + lejos * 0.8
        break
      }
    }
    const lienzoGL = s.gl.domElement
    const cam = new THREE.PerspectiveCamera(55, lienzoGL.width / lienzoGL.height, 0.1, 800)
    cam.position.copy(centro).addScaledVector(frente, distancia)
    cam.position.y += 1.15
    cam.lookAt(centro.x, centro.y + 0.85, centro.z)
    const modelo = e.modelo
    const seVeia = modelo?.visible
    if (modelo) modelo.visible = true // en primera persona el avatar está oculto
    s.gl.setRenderTarget(null)
    s.gl.render(s.scene, cam)
    const url = lienzoGL.toDataURL('image/jpeg', 0.9)
    if (modelo) modelo.visible = seVeia
    s.invalidate()
    return url
  }, [])
  const [marcador, setMarcador] = useState(null)
  useEffect(() => escucharRed('marcador', setMarcador), [])
  // La tele de la sala de trofeos es una sola: el capítulo se comparte.
  const capituloActual = useRef(capituloTV)
  capituloActual.current = capituloTV
  const moverTV = useCallback((paso) => {
    const c = (capituloActual.current + paso + CAPITULOS_TV) % CAPITULOS_TV
    capituloActual.current = c
    setCapituloTV(c)
    escribirRed('tv', c)
  }, [])
  useEffect(() => escucharRed('tv', (c) => {
    if (Number.isInteger(c) && c >= 0 && c < CAPITULOS_TV) setCapituloTV(c)
  }), [])
  // En la sala de trofeos la obra de la tele avanza sola; un clic en la pantalla la adelanta.
  useEffect(() => {
    const seguir = () => moverTV(1)
    window.addEventListener(EVENTO_SIGUIENTE, seguir)
    return () => window.removeEventListener(EVENTO_SIGUIENTE, seguir)
  }, [moverTV])
  lugarActual.current = lugar
  const [casilleroAbierto, setCasilleroAbierto] = useState(false)
  const [fichaVista, setFichaVista] = useState(false)
  const [cartaVista, setCartaVista] = useState(null)
  const [foco, setFoco] = useState(null)
  const [abierta, setAbierta] = useState(() => {
    const zona = zonaPorAncla(anclaActual())
    // Fotos, deudas, historia y planes no son paneles: son salas a las que se entra.
    return zona && !['fotos', 'deudas', 'historia', 'agenda'].includes(zona.id) ? zona.id : null
  })
  const [camiseta, setCamiseta] = useState('u')
  // La nube con sus gustos empieza cerrada; #avatars (enlace antiguo) la abre.
  const [nube, setNube] = useState(() => anclaActual() === 'avatars')
  const [apuntado, setApuntado] = useState(null)
  const [fotoVista, setFotoVista] = useState(null)
  // Celular: null (guardado), 'vista' (en la mano, con los últimos mensajes) o 'chat' (acercado, con el chat).
  const [celular, setCelular] = useState(null)
  // Lo básico del chat va en una barrita abajo (foco = se está escribiendo); lo demás, en el celular.
  const [appCelular, setAppCelular] = useState('menu')
  const [chatFoco, setChatFoco] = useState(false)
  // #ludo abre la partida directo (sirve para mandarle el enlace al otro).
  const [ludo, setLudo] = useState(() => anclaActual() === 'ludo')
  // El partido de la cancha (quién defiende cada arco y el marcador) y su panel.
  const partido = usePartido()
  const [partidoVisto, setPartidoVisto] = useState(false)
  const [fundido, setFundido] = useState(false)
  const [bloqueado, setBloqueado] = useState(false)
  const [tactil] = useState(esTactil)
  // Si la compu no da (menos de ~35 cuadros por segundo), se baja la calidad sola y ya no sube.
  // Calidad en computadora: 0 alta, 1 media, 2 baja. Arranca en media si el equipo
  // es modesto y baja un escalón cada vez que los cuadros por segundo no alcanzan.
  const [nivel, setNivel] = useState(() => ((navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4 ? 1 : 0))
  const calidad = tactil || nivel === 2 ? 'baja' : nivel === 1 ? 'media' : 'alta'
  const lienzo = useRef(null)
  const entrada = useRef({ mx: 0, mz: 0, mirarX: 0, mirarY: 0, correr: false, saltar: false })
  const cambiando = useRef(false)
  const focoActual = useRef(foco)
  focoActual.current = foco
  const modoActual = useRef(modo)
  modoActual.current = modo

  useEffect(() => {
    const cambio = () => setBloqueado(document.pointerLockElement === lienzo.current)
    document.addEventListener('pointerlockchange', cambio)
    return () => document.removeEventListener('pointerlockchange', cambio)
  }, [])

  const soltarMouse = () => { if (document.pointerLockElement) document.exitPointerLock() }

  // Pasar del campo al camerino (y de vuelta) con un fundido a negro.
  const irALugar = useCallback((destino) => {
    if (cambiando.current) return
    cambiando.current = true
    // por un portal se va y se llega con su propio sonido; lo demás son puertas
    const porPortal = destino === 'portales' || lugarActual.current === 'portales'
    if (porPortal) sonarPortal()
    else sonarPuerta()
    setFundido(true)
    setTimeout(() => {
      if (porPortal) sonarPortal(true)
      if (destino === 'portales' || lugarActual.current === 'portales') contar('viajes')
      setDesde(lugarActual.current)
      setLugar(destino)
      setFundido(false)
      cambiando.current = false
    }, 350)
  }, [])

  // Abre una zona según el modo: caminando se abre su panel (o el camerino);
  // en la vista aérea la cámara vuela hasta ella y el panel se abre al llegar.
  const abrirZona = useCallback((id) => {
    const zona = zonaPorId(id)
    if (!zona) return
    if (id === 'chat') { soltarMouse(); setCelular('vista'); return }
    if (zona.anclas) history.replaceState(null, '', '#' + zona.anclas[0])
    // Nuestra historia solo se ve en la tele de la sala de trofeos, las deudas en el palco
    // y los planes en la pizarra del camerino.
    const sala = { historia: 'museo', deudas: 'palco', agenda: 'camerino' }[id]
    if (sala) {
      setFoco(null)
      setAbierta(null)
      setModo('caminar')
      if (lugarActual.current !== sala) irALugar(sala)
      return
    }
    if (modoActual.current === 'caminar') {
      if (zona.enlace) { soltarMouse(); window.location.hash = zona.enlace; return }
      if (id === 'fotos') { irALugar('camerino'); return }
      soltarMouse()
      setAbierta(id)
      return
    }
    if (focoActual.current === id && !zona.enlace) { setAbierta(id); return }
    setAbierta(null)
    setFoco(id)
  }, [irALugar])

  // Los enlaces antiguos (#planes, #galeria, ...) llevan a su zona del estadio.
  useEffect(() => {
    const alCambiar = () => {
      const zona = zonaPorAncla(anclaActual())
      if (zona) abrirZona(zona.id)
      else if (anclaActual() === 'avatars') setNube(true)
      else if (anclaActual() === 'ludo') setLudo(true)
      else if (anclaActual() === 'explanada') { setModo('caminar'); irALugar('explanada') }
    }
    window.addEventListener('hashchange', alCambiar)
    return () => window.removeEventListener('hashchange', alCambiar)
  }, [abrirZona])

  const alLlegar = useCallback((id) => {
    if (!id) return
    const zona = zonaPorId(id)
    if (zona?.enlace) { window.location.hash = zona.enlace; return }
    setAbierta(id)
  }, [])

  const cerrar = useCallback(() => {
    setAbierta(null)
    setFoco(null)
    history.replaceState(null, '', window.location.pathname + window.location.search)
  }, [])

  const usar = useCallback((u) => {
    if (!u) return
    if (u.lejos) { sonarNo(); return }
    // lo que trae su propia función (p. ej. las filas de la pizarra de planes)
    if (u.al) { sonarClic(); u.al(); return }
    if (u.tarifa) {
      if (deudas.restante <= 0) { sonarNo(); return }
      const coins = Math.min(u.tarifa.coins, deudas.restante)
      deudas.pagar({ motivo: u.tarifa.motivo, coins, emoji: u.tarifa.emoji })
      sonarMoneda()
      setFestejo({ id: Date.now(), texto: `-${coins} CC` })
      return
    }
    if (u.accion === 'deshacerPago') {
      if (deudas.pagos[0]) { deudas.deshacer(deudas.pagos[0]); sonarClic() } else sonarNo()
      return
    }
    if (u.accion?.startsWith('tv')) sonarTele()
    else sonarClic()
    if (u.zona) abrirZona(u.zona)
    else if (u.foto) { soltarMouse(); setFotoVista(u.foto) }
    else if (u.carta) { soltarMouse(); setCartaVista(u.carta) }
    else if (u.accion === 'salir') irALugar('estadio')
    else if (u.accion === 'trofeos') irALugar('museo')
    else if (u.accion === 'volverCamerino') irALugar('camerino')
    else if (u.accion === 'explanada') irALugar('explanada')
    else if (u.accion === 'nube') setNube((v) => !v)
    else if (u.accion === 'bombo') barra.siguiente()
    else if (u.accion === 'partido') { soltarMouse(); setPartidoVisto(true) }
    else if (u.accion === 'ficha') { soltarMouse(); setFichaVista(true) }
    else if (u.accion === 'ludo') { soltarMouse(); setLudo(true) }
    else if (u.accion === 'sentarse') {
      // se sienta mirando a la cancha; con WASD o espacio se levanta
      const e = estadoJugador.current
      e.sentado = u.asiento
      e.pos.x = u.asiento.x
      e.pos.z = u.asiento.z
      // las butacas miran a la cancha; un sillón trae hacia dónde mira
      e.yaw = u.asiento.yaw ?? 0
      e.rumbo = u.asiento.rumbo ?? Math.PI
    }
    else if (u.accion === 'subirPalco') irALugar('palco')
    else if (u.accion === 'banos') irALugar('banos')
    else if (u.tinte) espejo().tinte(u.tinte.indice)
    else if (u.accion === 'espejo') espejo().alternar()
    else if (u.accion === 'espejoFoto') espejo().tomarFoto()
    else if (u.accion === 'espejoComparar') espejo().comparar()
    else if (u.accion === 'espejoVivo') espejo().enVivo()
    else if (u.accion === 'espejoGuardar') espejo().guardar()
    else if (u.accion === 'tvAdelante') moverTV(1)
    else if (u.accion === 'tvAtras') moverTV(-1)
    else if (u.accion === 'casillero') {
      setCasilleroAbierto(true)
      // Primero se abre la puerta; luego aparece lo que hay adentro.
      setTimeout(() => { soltarMouse(); setFichaVista(true) }, 650)
    }
  }, [abrirZona, irALugar, barra, deudas, moverTV])

  const cambiarModo = () => {
    soltarMouse()
    setAbierta(null)
    setFoco(null)
    setApuntado(null)
    if (modo === 'caminar') { setLugar('estadio'); setDesde(null); setModo('aereo') } else setModo('caminar')
  }

  const contenido = useMemo(() => ({
    cuenta: <HeroCountdown />,
    horarios: <Horarios planes={planes} onPlan={agregarPlan} />,
    fotos: <><Galeria /><FotoCreativa /></>,
    musica: <MusicVinyl />,
    cartas: (
      <>
        <Cartita />
        <Razones />
        <div className="py-8 text-center">
          <a href="#/cartitas" className="inline-block rounded-full bg-rosa px-6 py-3 font-bold text-white shadow hover:bg-rosa/90">Ver todas las cartitas 💌</a>
        </div>
      </>
    ),
  }), [planes, agregarPlan])

  // La pizarra de planes del camerino: todo se hace ahí mismo, con clic.
  const remotoActual = useRef(remoto)
  remotoActual.current = remoto
  const planesActuales = useRef(planes)
  planesActuales.current = planes
  // null: no se está escribiendo; texto: lo que va del plan nuevo
  const [planNuevo, setPlanNuevo] = useState(null)
  const planNuevoActual = useRef(planNuevo)
  planNuevoActual.current = planNuevo
  const planesOps = useMemo(() => {
    const cambiar = (id, datos) => {
      setPlanes((ps) => ps.map((p) => (p.id === id ? { ...p, ...datos } : p)))
      if (remotoActual.current) actualizar('planes', id, datos).catch(() => {})
    }
    const crear = (titulo) => {
      const limpio = (titulo || '').trim()
      if (limpio) agregarPlan({ titulo: limpio, prior: 'media', categoria: 'citas', fecha: '', hora: '' })
    }
    return {
      alternar: (id) => { const p = planesActuales.current.find((x) => x.id === id); if (p) cambiar(id, { hecho: !p.hecho }) },
      prioridad: (id) => {
        const p = planesActuales.current.find((x) => x.id === id)
        if (p) cambiar(id, { prior: { alta: 'media', media: 'baja', baja: 'alta' }[p.prior] || 'alta' })
      },
      borrar: (id) => {
        setPlanes((ps) => ps.filter((p) => p.id !== id))
        if (remotoActual.current) borrar('planes', id).catch(() => {})
      },
      crear,
      // con teclado se escribe sobre la pizarra; en el celular se pregunta con el teclado del sistema
      nuevo: () => {
        if (esTactil()) { crear(window.prompt('¿Qué plan agregamos?')); return }
        if (planNuevoActual.current !== null) { crear(planNuevoActual.current); setPlanNuevo(null) } else setPlanNuevo('')
      },
    }
  }, [setPlanes, agregarPlan])
  // Mientras se escribe un plan, el teclado es de la pizarra (Cheva no camina).
  const escribiendoPlan = planNuevo !== null
  useEffect(() => {
    if (!escribiendoPlan) return undefined
    const tecla = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      e.stopImmediatePropagation()
      if (e.key === 'Enter') { planesOps.crear(planNuevoActual.current); setPlanNuevo(null) }
      else if (e.key === 'Escape') setPlanNuevo(null)
      else if (e.key === 'Backspace') setPlanNuevo((t) => (t || '').slice(0, -1))
      else if (e.key.length === 1) setPlanNuevo((t) => ((t || '') + e.key).slice(0, 60))
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', tecla, true)
    return () => window.removeEventListener('keydown', tecla, true)
  }, [escribiendoPlan, planesOps])
  // Al salir del camerino se deja de escribir.
  useEffect(() => { if (lugar !== 'camerino') setPlanNuevo(null) }, [lugar])

  const zonaAbierta = abierta && zonaPorId(abierta)
  const caminando = modo === 'caminar'
  const sinPanel = !zonaAbierta && !fotoVista && !fichaVista && !cartaVista && !celular && !ludo && !partidoVisto
  const activo = caminando && sinPanel && !fundido && !chatFoco
  const volverAlJuego = useCallback(() => {
    document.activeElement?.blur?.()
    if (!tactil) {
      try { lienzo.current?.requestPointerLock()?.catch?.(() => {}) } catch { /* el navegador pide un clic: pedirMouse lo retoma */ }
    }
  }, [tactil])
  const sacarCelular = useCallback(() => { soltarMouse(); setAppCelular('menu'); setCelular('vista') }, [])
  const abrirAppChat = useCallback(() => { soltarMouse(); setAppCelular('chat'); setCelular('chat') }, [])
  // Al guardar el celular el control vuelve solo a Cheva: sin foco en el chat y con el mouse capturado.
  const guardarCelular = useCallback(() => {
    setCelular(null)
    volverAlJuego()
  }, [volverAlJuego])
  const abrirChat = useCallback(() => setCelular('chat'), [])
  const cerrarLudo = useCallback(() => setLudo(false), [])
  const cerrarPartido = useCallback(() => { setPartidoVisto(false); volverAlJuego() }, [volverAlJuego])
  // En la cancha, P abre el panel del partido.
  useEffect(() => {
    if (!activo || lugar !== 'estadio') return undefined
    const tecla = (e) => {
      if (e.code !== 'KeyP' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '') || e.target?.isContentEditable) return
      soltarMouse()
      setPartidoVisto(true)
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [activo, lugar])
  // Con un panel encima no hace falta seguir dibujando el estadio.
  const enPausa = !!zonaAbierta || celular === 'chat' || ludo

  // Al abrir la sección de música se calla el bombo para que no suenen dos canciones.
  const { parar } = barra
  useEffect(() => { if (abierta === 'musica') parar() }, [abierta, parar])
  const cerrarFicha = useCallback(() => { setFichaVista(false); setCasilleroAbierto(false) }, [])
  const jugador = {
    activo,
    entrada,
    onApuntar: setApuntado,
    onUsar: usar,
    onCelular: sacarCelular,
    onIrA: irALugar,
    onMover: () => setYaSeMovio(true),
    onCambiarVista: () => setVista((v) => (v === 'primera' ? 'tercera' : 'primera')),
    onGesto: hacerGesto,
  }
  const pedirMouse = () => {
    if (activo && !tactil && document.pointerLockElement !== lienzo.current) lienzo.current?.requestPointerLock()
  }
  const textoApuntado = textoDe(apuntado)

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-noche">
      <div className="absolute inset-0" onMouseDown={pedirMouse}>
        <Canvas
          camera={{ position: [3.5, 2.3, 6.2], fov: 45, near: 0.1, far: 400 * ESCALA_ESTADIO }}
          dpr={nivel === 2 ? 1 : [1, 1.5]}
          shadows
          gl={{ antialias: tactil, powerPreference: 'high-performance' }}
          frameloop={enPausa ? 'demand' : 'always'}
          onCreated={(s) => { lienzo.current = s.gl.domElement; r3f.current = s }}
        >
          {!tactil && nivel < 2 && !enPausa && <PerformanceMonitor key={nivel} bounds={() => [nivel === 0 ? 35 : 24, 200]} flipflops={0} onDecline={() => setNivel((n) => Math.min(2, n + 1))} />}
          <Suspense fallback={null}>
            <Escena
              calidad={calidad}
              modo={modo}
              lugar={lugar}
              desde={desde}
              vista={vista}
              planes={planes}
              planesOps={planesOps}
              planNuevo={planNuevo}
              cartas={cartas}
              dias={dias}
              barra={barra}
              casilleroAbierto={casilleroAbierto}
              capituloTV={capituloTV}
              deudas={deudas}
              apuntada={apuntado && !apuntado.lejos ? (apuntado.tarifa?.id || (apuntado.accion === 'deshacerPago' ? 'deshacer' : apuntado.accion?.startsWith('visto') ? apuntado.accion : null)) : null}
              festejo={festejo}
              apuntadoCerca={apuntado && !apuntado.lejos ? apuntado : null}
              estado={estadoJugador}
              foco={foco}
              fotos={fotos}
              personaje={personaje}
              accesorios={accesorios}
              trofeos={trofeos}
              camiseta={camiseta}
              setCamiseta={setCamiseta}
              nube={nube}
              setNube={setNube}
              onElegir={abrirZona}
              onLlegada={alLlegar}
              jugador={jugador}
            />
          </Suspense>
        </Canvas>
      </div>

      {/* Mira y acción al caminar */}
      {activo && (
        <div className="pointer-events-none absolute inset-0 z-20 grid place-items-center">
          <div className="flex flex-col items-center">
            <span className={`block h-2.5 w-2.5 rounded-full border-2 ${apuntado && !apuntado.lejos ? 'border-rosa bg-rosa' : 'border-white/80'}`} />
          </div>
        </div>
      )}
      {activo && tactil && (
        <ControlesTactiles entrada={entrada} apuntado={apuntado && !apuntado.lejos ? apuntado : null} textoUsar={textoApuntado} onUsar={() => usar(apuntado)} pelota={lugar === 'estadio'} />
      )}

      {activo && lugar === 'estadio' && <BarraTiro tactil={tactil} />}

      {/* Indicaciones: no tapan nada y se van al empezar a caminar */}
      {activo && !tactil && !yaSeMovio && !bloqueado && (
        <div className="pointer-events-none absolute inset-x-0 bottom-28 z-30 flex justify-center px-4">
          <div className="rounded-[20px] bg-white/90 px-5 py-3 text-center text-sm text-tinta/80 shadow-xl">
            <p><b>WASD</b> o flechas para caminar • <b>Shift</b> correr • <b>Espacio</b> saltar • <b>C</b> cambiar a 3ª persona • <b>1-4</b> o <b>clic central</b>: gestos</p>
            <p><b>Clic</b> en la pantalla para mirar con el mouse • apunta y <b>clic</b> o <b>E</b> para entrar • <b>E</b> sin apuntar: celular 📱 • <b>Enter</b> chat 💬 • <b>Esc</b> suelta el mouse</p>
            <p><b>En la cancha</b>: clic patea (mantén para apuntar y cargar) • <b>P</b> partido • <b>X</b> pelota al centro • <b>R</b> volver al centro</p>
            <p className="text-xs text-tinta/50 mt-1">Siempre de frente: ingreso → explanada → sala de trofeos → camerino → cancha. Del camerino salen los baños y la escalera a los palcos</p>
          </div>
        </div>
      )}
      {activo && tactil && !yaSeMovio && (
        <div className="pointer-events-none absolute inset-x-0 top-28 z-30 flex justify-center px-4">
          <p className="rounded-full bg-white/90 px-4 py-2 text-center text-xs text-tinta/80 shadow">Joystick para caminar • arrastra a la derecha para mirar</p>
        </div>
      )}
      {activo && !tactil && yaSeMovio && !bloqueado && (
        <div className="pointer-events-none absolute inset-x-0 top-24 z-30 flex justify-center">
          <p className="rounded-full bg-noche/70 px-3 py-1 text-xs text-white">🖱️ Clic en la pantalla para mirar con el mouse</p>
        </div>
      )}
      {caminando && vista === 'primera' && nube && lugar === 'estadio' && (
        <div className="absolute left-3 top-28 z-30 md:left-5">
          <ContenidoNube onCerrar={() => setNube(false)} camiseta={camiseta} setCamiseta={setCamiseta} />
        </div>
      )}

      {/* Encabezado y menú de zonas */}
      <div className="pointer-events-none absolute inset-0 z-30 flex flex-col justify-between">
        <header className="flex items-start justify-between gap-3 p-3 md:p-5">
          <div className="pointer-events-auto rounded-2xl bg-noche/70 backdrop-blur px-4 py-2 text-white shadow-lg">
            <p className="font-hand text-dorado text-lg md:text-xl leading-none">para mi {NOMBRES.apodo}, de {NOMBRES.el}</p>
            <h1 className="font-display font-bold text-lg md:text-2xl leading-tight">
              {TITULOS[lugar]}
            </h1>
            {red.otros.length > 0 && (
              <p className="mt-1 text-xs text-emerald-300">
                🟢 {red.otros.map((o) => `${nombreDe(o.personaje)} · ${(TITULOS[o.lugar] || 'por ahí').toLowerCase()}`).join(' • ')}
              </p>
            )}
            {lugar === 'estadio' && partido.lado !== 0 && (
              <p className="mt-0.5 text-sm font-bold text-dorado">🏁 Partido: {nombreDe('cheva')} {partido.cheva} – {partido.ivan} {nombreDe('ivan')}</p>
            )}
            {lugar === 'estadio' && marcador && (
              <p className="mt-0.5 text-xs text-white/80">⚽ Goles de siempre: {nombreDe('cheva')} {marcador.cheva || 0} · {marcador.ivan || 0} {nombreDe('ivan')}</p>
            )}
          </div>
          <div className="pointer-events-auto flex flex-col items-end gap-2 md:flex-row">
            {!caminando && foco && !zonaAbierta && (
              <button type="button" onClick={cerrar} className="rounded-full bg-white/90 px-4 py-2 text-sm font-bold shadow-lg hover:bg-white">
                ← Vista del estadio
              </button>
            )}
            {caminando && (
              <button type="button" onClick={() => setVista((v) => (v === 'primera' ? 'tercera' : 'primera'))} className="rounded-full bg-white/90 px-4 py-2 text-sm font-bold text-tinta shadow-lg hover:bg-white">
                {vista === 'primera' ? '🎥 3ª persona (C)' : '👀 1ª persona (C)'}
              </button>
            )}
            <button type="button" aria-label="Cambiar de personaje" title="Con quién juegas"
              onClick={() => { const p = personaje === 'cheva' ? 'ivan' : 'cheva'; guardarPersonaje(p); setPersonaje(p) }}
              className="rounded-full bg-white/90 px-3 py-2 text-sm font-bold text-tinta shadow-lg hover:bg-white">
              👤 Soy {nombreDe(personaje)}
            </button>
            <button type="button" onClick={sacarCelular} title="Sacar el celular (E)" aria-label="Sacar el celular"
              className="rounded-full bg-white/90 px-3 py-2 text-sm font-bold text-tinta shadow-lg hover:bg-white">
              📱
            </button>
            <button type="button" aria-pressed={silencio} title={silencio ? 'Activar sonido' : 'Silenciar'}
              onClick={() => { ponerSilencio(!silencio); setSilencio(!silencio) }}
              className="rounded-full bg-white/90 px-3 py-2 text-sm font-bold text-tinta shadow-lg hover:bg-white">
              {silencio ? '🔇' : '🔊'}
            </button>
            <button type="button" onClick={cambiarModo} className="rounded-full bg-white/90 px-4 py-2 text-sm font-bold text-tinta shadow-lg hover:bg-white">
              {caminando ? '🛰️ Vista aérea' : '🚶 Caminar'}
            </button>
            {lugar === 'estadio' && caminando && (
              <button type="button" onClick={() => { soltarMouse(); setPartidoVisto(true) }} title="Partido (P)"
                className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-bold shadow-lg transition ${partido.lado ? 'bg-dorado text-tinta' : 'bg-white/90 text-tinta hover:bg-white'}`}>
                ⚽ {partido.lado ? `${partido.cheva} – ${partido.ivan}` : 'Partido'}
              </button>
            )}
            {lugar === 'estadio' && (
              <button type="button" aria-pressed={nube} onClick={() => setNube((v) => !v)}
                className={`rounded-full px-4 py-2 text-sm font-bold shadow-lg transition ${nube ? 'bg-rosa text-white' : 'bg-white/90 text-tinta hover:bg-white'}`}>
                💭 Lo que ama {NOMBRES.apodo}
              </button>
            )}
          </div>
        </header>

        <nav aria-label="Zonas del estadio" className={`pointer-events-auto p-3 pr-16 md:p-5 ${caminando ? 'hidden' : ''}`}>
          {!caminando && (
            <p className="text-center text-white/70 text-xs mb-2 font-ui">Arrastra para girar • acerca o aleja • toca a Cheva para ver lo que ama, o una tribuna para entrar</p>
          )}
          <div className="flex gap-2 overflow-x-auto scrollbar-none pb-1 md:flex-wrap md:justify-center">
            {ZONAS.map((z) => (
              <button
                key={z.id}
                type="button"
                onClick={() => abrirZona(z.id)}
                aria-current={foco === z.id ? 'true' : undefined}
                className={`shrink-0 flex items-center gap-2 rounded-2xl px-2.5 py-1.5 text-left shadow-lg transition ${foco === z.id ? 'bg-rosa text-white' : 'bg-white/90 text-tinta hover:bg-white'}`}
              >
                <span className="text-lg">{z.icono}</span>
                <span className="leading-tight">
                  <span className="block text-xs md:text-sm font-bold">{z.nombre}</span>
                  <span className={`block text-[10px] uppercase tracking-wider ${foco === z.id ? 'text-white/80' : 'text-tinta/50'}`}>{z.lugar}</span>
                </span>
              </button>
            ))}
          </div>
        </nav>
      </div>

      {/* Gestos: la rueda (clic central, o su botón con el dedo); con teclado, 1 a 4 son los primeros */}
      <RuedaGestos activo={activo} tactil={tactil} estado={estadoJugador} onGesto={hacerGesto} />
      {activo && tactil && (
        <div className="absolute left-3 top-1/2 z-30 flex -translate-y-1/2 flex-col gap-2">
          {lugar === 'isla' && (
            <button type="button" aria-label="Lanzar bola de nieve" onClick={() => window.dispatchEvent(new Event(EVENTO_BOLA))} className="grid h-10 w-10 place-items-center rounded-full bg-white/80 text-xl shadow-lg active:scale-90">❄️</button>
          )}
        </div>
      )}
      {sinPanel && caminando && (
        <BarraChat activo={activo} tactil={tactil} personaje={personaje} onAbrirApp={abrirAppChat} onFoco={setChatFoco} onVolver={volverAlJuego} />
      )}
      {avisoJuego && (
        <div className="pointer-events-none absolute inset-x-0 top-36 z-[70] flex justify-center px-4">
          <p className="max-w-[90vw] rounded-2xl bg-dorado px-5 py-2.5 text-center text-sm font-bold text-tinta shadow-xl">{avisoJuego}</p>
        </div>
      )}

      {barra.aviso && (
        <div className="pointer-events-none absolute inset-x-0 top-24 z-30 flex justify-center px-4">
          <p className="rounded-full bg-noche/80 px-4 py-2 text-center text-sm font-bold text-white shadow-lg">{barra.aviso}</p>
        </div>
      )}

      <div className={`pointer-events-none absolute inset-0 z-40 bg-black transition-opacity duration-300 ${fundido ? 'opacity-100' : 'opacity-0'}`} />

      <AnimatePresence>
        {zonaAbierta && (
          <Panel key={zonaAbierta.id} zona={zonaAbierta} onCerrar={cerrar}>
            {contenido[zonaAbierta.id]}
          </Panel>
        )}
        {celular && <Celular key="celular" appInicial={appCelular} etapa={celular} onAbrir={abrirChat} onCerrar={guardarCelular} ctx={{ estado: estadoJugador, lugar, personaje, fotos, planes, selfie: tomarSelfie }} />}
        {ludo && <Ludo key="ludo" onCerrar={cerrarLudo} />}
        {partidoVisto && <PanelPartido key="partido" onCerrar={cerrarPartido} barra={barra} />}
        {fotoVista && <VerFoto key="foto" foto={fotoVista} onCerrar={() => setFotoVista(null)} />}
        {cartaVista && <VerCarta key="carta" carta={cartaVista} onCerrar={() => setCartaVista(null)} />}
        {fichaVista && (
          <Panel key="ficha" zona={FICHA} onCerrar={cerrarFicha} volver="← Cerrar">
            <FichaJugadora />
            {lugar === 'camerino' && <Cartita />}
          </Panel>
        )}
      </AnimatePresence>
    </div>
  )
}
