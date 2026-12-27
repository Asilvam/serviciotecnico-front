import AppHeader from './AppHeader.tsx'
import type { MouseEventHandler, ReactNode, Ref } from 'react'
import AppFooter from './AppFooter.tsx'

type AdminLayoutProps = {
  title: string
  subtitle: string
  actionRef?: Ref<HTMLButtonElement>
  actionLabel?: string
  onAction?: MouseEventHandler<HTMLButtonElement>
  inert?: boolean
  children: ReactNode
}

export default function AdminLayout({
  title,
  subtitle,
  actionLabel,
  actionRef,
  onAction,
  inert,
  children,
}: AdminLayoutProps) {
  const action = actionLabel && onAction && (
    <button ref={actionRef} className="btn btn-primary" type="button" onClick={onAction}>
      {actionLabel}
    </button>
  )

  return (
    <div className="app-shell" inert={inert}>
      <AppHeader />

      <main className="container main-content admin-main">
        <section className="panel admin-panel">
          <div className="admin-header">
            <div>
              <h1>{title}</h1>
              <p>{subtitle}</p>
            </div>
            {action}
          </div>
          {children}
        </section>
      </main>

      <AppFooter />
    </div>
  )
}
