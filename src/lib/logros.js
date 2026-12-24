// Los trofeos: cada uno se gana cuando su condición se cumple.
// s trae los contadores de "juegos/logros" más lo que se calcula de otros datos:
//   goles, penales, tesoros, trivia, selfies, ritmo, sobres, viajes, emotes, cine
//   planes (cumplidos), albumCompleto, compras

export const LOGROS = [
  { id: 'gol1', icono: '⚽', nombre: 'Primer gol', detalle: 'Mete un gol en la cancha', si: (s) => s.goles >= 1 },
  { id: 'gol25', icono: '🥅', nombre: 'Goleadores', detalle: '25 goles entre los dos', si: (s) => s.goles >= 25 },
  { id: 'penales', icono: '🧤', nombre: 'Tanda de penales', detalle: 'Terminen una tanda de penales', si: (s) => s.penales >= 1 },
  { id: 'tesoro', icono: '🎁', nombre: 'Tesoro encontrado', detalle: 'Encuentra un regalo escondido', si: (s) => s.tesoros >= 1 },
  { id: 'tesoro5', icono: '🧭', nombre: 'Exploradores', detalle: 'Encuentren 5 tesoros', si: (s) => s.tesoros >= 5 },
  { id: 'trivia', icono: '🧠', nombre: 'Te conozco', detalle: '5 respuestas correctas en la trivia', si: (s) => s.trivia >= 5 },
  { id: 'selfie', icono: '📸', nombre: 'Primera selfie', detalle: 'Tómense una selfie', si: (s) => s.selfies >= 1 },
  { id: 'ritmo', icono: '🥁', nombre: 'Jefe de la barra', detalle: '80% o más en la coreografía', si: (s) => s.ritmo >= 80 },
  { id: 'album', icono: '📒', nombre: 'Álbum lleno', detalle: 'Completa el álbum de figuritas', si: (s) => s.albumCompleto },
  { id: 'tienda', icono: '🧣', nombre: 'A la moda', detalle: 'Compra algo en la tienda', si: (s) => s.compras >= 1 },
  { id: 'viaje', icono: '🌀', nombre: 'Viajeros', detalle: 'Crucen un portal', si: (s) => s.viajes >= 1 },
  { id: 'cine', icono: '🎬', nombre: 'Noche de cine', detalle: 'Vean un video en el videomarcador', si: (s) => s.cine >= 1 },
  { id: 'planes10', icono: '🏆', nombre: '10 planes cumplidos', detalle: 'Cumplan 10 planes juntos', si: (s) => s.planes >= 10 },
]

export function resumenLogros({ logros, album, tienda, planes = [], figuritas = 0 }) {
  const s = { goles: 0, penales: 0, tesoros: 0, trivia: 0, selfies: 0, ritmo: 0, viajes: 0, cine: 0, ...(logros || {}) }
  delete s.id
  s.planes = planes.filter((p) => p.hecho).length
  s.compras = ['cheva', 'ivan'].reduce((n, p) => n + Object.keys(tienda?.[p]?.tiene || {}).length, 0)
  s.albumCompleto = figuritas > 0 && ['cheva', 'ivan'].some((p) => Object.values(album?.[p]?.fig || {}).filter((n) => n > 0).length >= figuritas)
  return s
}

export const logrosGanados = (s) => LOGROS.filter((l) => l.si(s))
