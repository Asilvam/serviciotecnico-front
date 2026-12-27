import AppHeader from './components/AppHeader.tsx'
import { useEffect, useState } from 'react'
import Swal from './ui/alerts.ts'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { getSession } from './auth/session.ts'
import AppFooter from './components/AppFooter.tsx'
import homeHero from './assets/servicio-tecnico-home-1.jpg'
import homeThumbOne from './assets/servicio-tecnico-2.jpg'
import homeThumbTwo from './assets/servicio-tecnico-3.jpg'

const mediaItems = [
  { src: homeHero, alt: 'Manos de un tecnico reparando un celular' },
  { src: homeThumbOne, alt: 'Celulares de distintos modelos sobre una mesa' },
  { src: homeThumbTwo, alt: 'Herramientas de precision ordenadas sobre una mesa' },
]

function App() {
  const location = useLocation()
  const navigate = useNavigate()
  const session = getSession()
  const [activeMediaIndex, setActiveMediaIndex] = useState(0)
  const activeMedia = mediaItems[activeMediaIndex] ?? mediaItems[0]

  useEffect(() => {
    if (!location.state || typeof location.state !== 'object') {
      return
    }

    const state = location.state as { sessionExpired?: boolean }
    if (!state.sessionExpired) {
      return
    }

    void Swal.fire({
      icon: 'warning',
      title: 'Sesion expirada',
      text: 'Tu sesion ha expirado por seguridad. Inicia sesion nuevamente para continuar.',
      confirmButtonText: 'Entendido',
    }).finally(() => {
      navigate('/', { replace: true })
    })
  }, [location.state, navigate])

  return (
    <div className="app-shell">
      <AppHeader />

      <main className="container main-content admin-main">
        <section className="panel landing-panel home-panel">
          <div className="home-hero">
            <div className="home-copy">
              <h1>Gestion del servicio tecnico</h1>
              <p>
                Registra equipos, sigue el avance de las reparaciones y consulta el historial de tus clientes.
              </p>
              <div className="home-actions">
                <Link
                  to={session ? '/dashboard' : '/login'}
                  className="btn btn-primary"
                >
                  {session ? 'Ir al panel principal' : 'Iniciar sesion'}
                </Link>
              </div>
            </div>
            <div className="home-media">
              <img
                className="home-hero-image"
                src={activeMedia.src}
                alt={activeMedia.alt}
              />
              <div className="home-thumbs" role="group" aria-label="Galeria del servicio tecnico">
                {mediaItems.map((item, index) => (
                  <button
                    key={item.src}
                    type="button"
                    className="home-thumb-button"
                    onClick={() => setActiveMediaIndex(index)}
                    aria-label={`Ver foto: ${item.alt}`}
                    aria-pressed={index === activeMediaIndex}
                  >
                    <img src={item.src} alt="" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      <AppFooter />
    </div>
  )
}

export default App
