// Zonas del estadio. Cada una abre una o varias secciones de la página.
// cam: dónde se pone la cámara al acercarse; mira: hacia dónde mira.
// anclas: los #enlaces de la página antigua que llevan a esa zona.
// El campo va a lo largo del eje x: Norte en +x, Sur en -x, Occidente en +z, Oriente en -z.
import { ESCALA_ESTADIO } from './Estadio'

const escalar = (z) => ({ ...z, cam: z.cam.map((v) => v * ESCALA_ESTADIO), mira: z.mira.map((v) => v * ESCALA_ESTADIO) })

export const ZONAS = [
  { id: 'cuenta', lugar: 'Videomarcador', nombre: 'Cuenta regresiva', icono: '⏱️', cam: [-12, 12, 0], mira: [-25, 14.2, 0], anclas: ['cuenta'] },
  { id: 'agenda', lugar: 'Camerino', nombre: 'Nuestros planes', icono: '📅', cam: [0, 7, 11.5], mira: [0, 7.5, 20], anclas: ['planes'] },
  { id: 'horarios', lugar: 'Banca • fixture', nombre: 'Nuestros horarios', icono: '🗓️', cam: [-7, 2.4, 4], mira: [-7, 0.8, 8.8], anclas: ['horarios'] },
  { id: 'fotos', lugar: 'Camerino (por el túnel)', nombre: 'Nuestras fotos', icono: '📸', cam: [3.5, 2.2, 3.5], mira: [3.5, 0.8, 9], anclas: ['galeria'] },
  { id: 'musica', lugar: 'Trinchera Norte', nombre: 'Nuestra música', icono: '🎸', cam: [15, 7, 0], mira: [24, 7.5, 0], anclas: ['musica'] },
  { id: 'cartas', lugar: 'Tribuna Sur', nombre: 'Cartas y razones', icono: '💌', cam: [-15, 7, 0], mira: [-24, 7.5, 0], anclas: ['carta', 'contigo'] },
  { id: 'historia', lugar: 'Sala de trofeos • TV', nombre: 'Nuestra historia', icono: '📺', cam: [0, 7, -11.5], mira: [0, 7.5, -20], anclas: ['theater'] },
  { id: 'deudas', lugar: 'Palco (escalera del camerino)', nombre: 'Deudas', icono: '🪙', cam: [0, 6.5, 4], mira: [0, 4.4, 13.5], anclas: ['deudas'] },
  // El chat no es un lugar: es el celular (tecla E, o este botón).
  { id: 'chat', lugar: 'Celular • tecla E', nombre: 'Chat', icono: '📱', cam: [0, 24, 20], mira: [0, 2.5, 0] },
].map(escalar)

export const VISTA_GENERAL = escalar({ cam: [0, 24, 20], mira: [0, 2.5, 0] })

export const zonaPorId = (id) => ZONAS.find((z) => z.id === id)
export const zonaPorAncla = (ancla) => ZONAS.find((z) => z.anclas?.includes(ancla))
