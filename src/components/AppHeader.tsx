import { useContext, useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { operationalLinks } from '../auth/operationalNavigation.ts'
import { getSession } from '../auth/session.ts'
import { useLogout } from '../auth/useLogout.ts'
import { ServiceBusinessContext } from './serviceBusinessContext.ts'

type Menu = 'account' | 'admin'

export default function AppHeader({ publicView = false }: { publicView?: boolean }) {
  const { name } = useContext(ServiceBusinessContext)
  const [title, ...lines] = name.split('\n')
  const session = publicView ? null : getSession()
  const logout = useLogout()
  const { pathname } = useLocation()
  const [open, setOpen] = useState<Menu | null>(null)
  const account = useRef<HTMLDivElement>(null)
  const admin = useRef<HTMLDivElement>(null)
  const inAdmin = pathname === '/users' || pathname === '/service-business'

  useEffect(() => {
    if (!open) return
    const container = open === 'account' ? account.current : admin.current
    const outside = (event: Event) => {
      if (event.target instanceof Node && !container?.contains(event.target)) setOpen(null)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(null)
        container?.querySelector('button')?.focus()
      }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open])

  return (
    <header className="topbar st-header">
      <div className="container topbar-inner">
        <Link className="st-brand" to={session ? '/dashboard' : '/'}>
          <span aria-hidden="true">ST</span>
          <div>
            {title}
            <small>{lines.length ? lines.join('\n') : 'Gestion de reparaciones'}</small>
          </div>
        </Link>
        {session ? (
          <div ref={account} className="st-menu">
            <button className="btn btn-ghost" type="button" aria-expanded={open === 'account'}
              onClick={() => setOpen(open === 'account' ? null : 'account')}>
              Mi cuenta <span aria-hidden="true">▾</span>
            </button>
            {open === 'account' && (
              <div className="st-menu-panel">
                <span>{session.email}</span>
                <button type="button" onClick={() => {
                  setOpen(null)
                  account.current?.querySelector('button')?.focus()
                  void logout()
                }}>Cerrar sesion</button>
              </div>
            )}
          </div>
        ) : pathname !== '/' && <Link className="btn btn-ghost" to="/">Inicio</Link>}
      </div>
      {session && (
        <nav className="container admin-module-nav" aria-label="Modulos de trabajo">
          <NavLink to="/dashboard" className="admin-module-link">Inicio</NavLink>
          {operationalLinks(session.role).map(({ to, label }) => (
            <NavLink key={to} to={to} className="admin-module-link" end>{label}</NavLink>
          ))}
          {session.role === 'admin' && (
            <div ref={admin} className="st-menu">
              <button type="button" className={inAdmin ? 'admin-module-link current' : 'admin-module-link'}
                aria-expanded={open === 'admin'} onClick={() => setOpen(open === 'admin' ? null : 'admin')}>
                Administracion <span aria-hidden="true">▾</span>
              </button>
              {open === 'admin' && (
                <div className="st-menu-panel">
                  <NavLink to="/service-business" onClick={() => setOpen(null)}>Datos del servicio tecnico</NavLink>
                  <NavLink to="/users" onClick={() => setOpen(null)}>Usuarios</NavLink>
                </div>
              )}
            </div>
          )}
        </nav>
      )}
    </header>
  )
}
