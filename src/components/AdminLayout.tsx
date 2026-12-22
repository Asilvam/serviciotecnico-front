import ServiceBusinessBrand from './ServiceBusinessBrand.tsx'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { getSession } from '../auth/session.ts'
import { useLogout } from '../auth/useLogout.ts'
import AppFooter from './AppFooter.tsx'

type AdminLayoutProps = {
  title: string
  subtitle: string
  actionLabel?: string
  onAction?: () => void
  actionFooter?: ReactNode
  children: ReactNode
}

export default function AdminLayout({
  title,
  subtitle,
  actionLabel,
  onAction,
  actionFooter,
  children,
}: AdminLayoutProps) {
  const session = getSession()
  const handleLogout = useLogout()

  const action = actionLabel && onAction && (
    <button className="btn btn-primary" type="button" onClick={onAction}>
      {actionLabel}
    </button>
  )

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="container topbar-inner">
          <ServiceBusinessBrand />
          <nav className="topbar-actions">
            <span className="session-email">{session?.email}</span>
            <Link to="/dashboard" className="btn btn-secondary">
              Dashboard
            </Link>
            <button type="button" className="btn btn-ghost" onClick={handleLogout}>
              Cerrar sesion
            </button>
          </nav>
        </div>
      </header>

      <main className="container main-content admin-main">
        <section className="panel admin-panel">
          <div className="admin-header">
            <div>
              <h1>{title}</h1>
              <p>{subtitle}</p>
            </div>
            {actionFooter ? (
              <div className="admin-header-actions">
                {action}
                {actionFooter}
              </div>
            ) : action}
          </div>
          {children}
        </section>
      </main>

      <AppFooter />
    </div>
  )
}
