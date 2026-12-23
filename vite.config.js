import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Paquetes que van juntos en un mismo archivo. Lo que no está aquí (efectos,
// íconos, confeti...) se queda con la pantalla que lo usa.
const GRUPOS = [
  // React aparte: si no, cae dentro de "three" y el chat lo descargaría entero.
  // Con él van los ayudantes internos de Vite, que usa la página de entrada.
  ['react', /node_modules\/(react|react-dom|scheduler)\/|vite\/preload-helper|commonjsHelpers/],
  ['firebase', /node_modules\/(firebase|@firebase)\//],
  ['motion', /node_modules\/(framer-motion|motion-dom|motion-utils)\//],
  ['three', /node_modules\/(three|@react-three\/(fiber|drei))\//],
]

export default defineConfig({
  base: '/eve-bonita/',
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const ruta = id.replace(/\\/g, '/')
          return GRUPOS.find(([, patron]) => patron.test(ruta))?.[0]
        },
      },
    },
  },
})
