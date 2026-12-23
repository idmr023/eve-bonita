// Economía de las Cheva Coins (CC). Todo editable aquí, Iván.
//
// La deuda original era de 100 000 CC, pero con estos precios Cheva tardaría
// años en pagarla, así que el "FMI del amor" la reestructuró: con unos
// 3 o 4 pagos por semana se termina en unos 3 meses. Si quieres que dure más,
// sube DEUDA_INICIAL; si quieres que dure menos, bájala.
export const DEUDA_ORIGINAL = 100000
// Foto de la deudora (archivo dentro de public/ o una URL completa).
export const FOTO_DEUDORA = 'foto_personaje.jpg'
export const urlFotoDeudora = () => (/^https?:/.test(FOTO_DEUDORA) ? FOTO_DEUDORA : import.meta.env.BASE_URL + FOTO_DEUDORA)
export const DEUDA_INICIAL = 6000
export const formatoCC = (n) => `${Math.round(n).toLocaleString('es-PE')} CC`

// Lo que vale cada forma de pago. claves: palabras con las que se reconoce el
// motivo cuando se escribe a mano (sin tildes, en minúsculas).
export const TARIFAS = [
  // dulces
  { id: 'besitos', motivo: 'Sesión de besitos', coins: 30, emoji: '😘', tipo: 'dulce', claves: ['besito', 'piquito'] },
  { id: 'vestirse', motivo: 'Vestirse como le diga Iván', coins: 45, emoji: '👗', tipo: 'juguetón', claves: ['vestir', 'ropa', 'outfit'] },
  { id: 'razon', motivo: 'Obedecer a Iván', coins: 35, emoji: '🫡', tipo: 'juguetón', claves: ['obedec', 'obediente', 'razon'] },
  { id: 'deportivos', motivo: 'Comprarle detalles deportivos a Iván', coins: 90, emoji: '🎁', tipo: 'dulce', claves: ['detalle', 'regalo', 'deportiv', 'camiseta', 'comprar'] },
  // picositos
  { id: 'besos', motivo: 'Sesión de besos intensos', coins: 70, emoji: '💋', tipo: 'picante', claves: ['beso intenso', 'besos intensos', 'besote', 'intenso'] },
  { id: 'masaje', motivo: 'Masajito (él elige dónde)', coins: 75, emoji: '💆', tipo: 'picante', claves: ['masaje', 'masajito'] },
  { id: 'mordida', motivo: 'Mordidita o chupetón donde él diga', coins: 55, emoji: '🧛', tipo: 'picante', claves: ['mordid', 'chupeton'] },
  { id: 'tocamientos', motivo: 'Tocamientos a Iván', coins: 100, emoji: '🔥', tipo: 'picante', claves: ['tocamiento', 'tocar', 'manitos'] },
  { id: 'bikini', motivo: 'Fotos en bikini', coins: 120, emoji: '👙', tipo: 'picante', claves: ['bikini', 'foto'] },
  { id: 'baile', motivo: 'Bailecito privado', coins: 140, emoji: '💃', tipo: 'picante', claves: ['baile', 'bailecito', 'bailar'] },
  { id: 'premio', motivo: 'Pedir su "premio" de cunclillas', coins: 180, emoji: '🏆', tipo: 'picante', claves: ['premio', 'cunclillas', 'cuclillas'] },
  { id: 'lenceria', motivo: 'Sorpresa de lencería', coins: 220, emoji: '🎀', tipo: 'picante', claves: ['lenceria', 'sorpresa'] },
  { id: 'solos', motivo: 'Sesión tiempo a solas', coins: 450, emoji: '🔐', tipo: 'picante', claves: ['solas', 'a solas', 'tiempo a solas'] },
]

const normalizar = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim()

// Busca la tarifa que corresponde a lo que se escribió. Prefiere la clave más larga
// (así "besos intensos" no se confunde con "besitos").
export function buscarTarifa(texto) {
  const t = normalizar(texto || '')
  if (!t) return null
  let mejor = null
  let largo = 0
  for (const tarifa of TARIFAS) {
    for (const c of [normalizar(tarifa.motivo), ...tarifa.claves]) {
      if (t.includes(c) || (t.length >= 4 && c.includes(t))) {
        if (c.length > largo) { mejor = tarifa; largo = c.length }
      }
    }
  }
  return mejor
}

// Multas que hacen crecer la deuda. Cuentan desde `desde` y solo los días ya
// terminados (el de hoy todavía se puede salvar).
export const REGLAS = {
  desde: '2026-12-23', // AAAA-MM-DD: primer día en que rigen
  fotosPorDia: 3, // fotos que Cheva debe mandarle a Iván por el chat cada día
  multaFotos: 300, // CC por cada día en que no llegó a todas sus fotos
  multaSinVerse: 20, // CC por cada día que no se vieron
}
