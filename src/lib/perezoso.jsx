import { Suspense, lazy } from 'react'

// Componente que se descarga recién cuando hace falta. Trae su propio Suspense
// para que, mientras llega, no se esconda el resto de la pantalla.
export default function perezoso(cargar, espera = null) {
  const Pieza = lazy(cargar)
  return function Perezoso(props) {
    return (
      <Suspense fallback={espera}>
        <Pieza {...props} />
      </Suspense>
    )
  }
}
