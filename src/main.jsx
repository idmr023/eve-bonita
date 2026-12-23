import React from 'react'
import ReactDOM from 'react-dom/client'
import perezoso from './lib/perezoso.jsx'
import useRuta from './hooks/useRuta.js'
import './index.css'

// Cada ruta baja solo su parte: el chat y las cartitas no cargan el estadio 3D.
const App = perezoso(() => import('./App.jsx'), <div className="h-[100dvh] w-full bg-noche" />)
const Admin = perezoso(() => import('./admin/Admin.jsx'))
const Cartitas = perezoso(() => import('./components/Cartitas.jsx'))
const Chat = perezoso(() => import('./components/Chat.jsx'))
const ChatFlotante = perezoso(() => import('./components/ChatFlotante.jsx'))

function Root() {
  const ruta = useRuta()
  const esAdmin = ruta === '/admin' || ruta.startsWith('/admin/') || ruta === 'admin'
  const esCartitas = ruta === '/cartitas' || ruta.startsWith('/cartitas/')
  const esChat = ruta === '/chat' || ruta.startsWith('/chat/')
  if (esAdmin) return <Admin />
  if (esChat) return <Chat />
  // En el estadio el chat es el celular (tecla E); el botón flotante queda para las cartitas.
  return esCartitas ? <><Cartitas /><ChatFlotante /></> : <App />
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>,
)
