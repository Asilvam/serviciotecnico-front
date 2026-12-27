import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { serviceOrdersApi } from '../api/serviceOrdersApi.ts'
import { hasCapability } from '../auth/capabilities.ts'
import { getSession } from '../auth/session.ts'
import AppFooter from '../components/AppFooter.tsx'
import AppHeader from '../components/AppHeader.tsx'
import ListLoadingState from '../components/ListLoadingState.tsx'
import PrinterStatusIndicator from '../components/PrinterStatusIndicator.tsx'
import type { ServiceOrderListPage } from '../types/serviceOrders.ts'
import { orderStatusLabels } from '../utils/orderStatusOptions.ts'

const metrics = [
  ['pending', 'Pendientes'],
  ['in_progress', 'En reparacion'],
  ['completed', 'Listos para entrega'],
] as const

export default function DashboardPage() {
  const role = getSession()?.role
  const [page, setPage] = useState<ServiceOrderListPage | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const request = new AbortController()
    const timer = window.setTimeout(() => {
      void serviceOrdersApi.listPage({ view: 'work', page: 1 }, {
        signal: request.signal, loading: 'silent',
      }).then(result => {
        if (!request.signal.aborted) setPage(result)
      }).catch(() => {
        if (!request.signal.aborted) setFailed(true)
      })
    }, 0)
    return () => {
      window.clearTimeout(timer)
      request.abort()
    }
  }, [attempt])

  return (
    <div className="app-shell">
      <AppHeader />
      <main className="container dashboard">
        <div className="admin-header">
          <div>
            <h1>Panel principal</h1>
            <p>{role === 'technician' ? 'Consulta las ordenes que tienes asignadas.' : 'Gestiona las operaciones de tu servicio tecnico.'}</p>
          </div>
          {hasCapability(role, 'create_orders') && (
            <Link to="/service-orders" state={{ newOrder: true }} className="btn btn-primary">
              <span aria-hidden="true">＋</span> Nueva orden
            </Link>
          )}
        </div>
        {failed ? (
          <div className="state-card">
            <p role="alert">No se pudieron cargar las ordenes.</p>
            <button className="btn btn-secondary" onClick={() => {
              setFailed(false)
              setAttempt(value => value + 1)
            }}>Reintentar</button>
          </div>
        ) : !page ? <ListLoadingState label="Cargando ordenes…" /> : (
          <>
            <dl className="dashboard-stats">
              {metrics.map(([key, label]) => (
                <div key={key} className="panel">
                  <dt>{label}</dt>
                  <dd>{page.counts[key] ?? 0}</dd>
                </div>
              ))}
            </dl>
            <section className="panel">
              <div className="dashboard-heading">
                <h2>Ultimas ordenes</h2>
                <Link to="/service-orders">Ver todas →</Link>
              </div>
              {page.items.length === 0 && <p>No hay ordenes en esta vista.</p>}
              <ul>
                {page.items.slice(0, 3).map(order => {
                  const status = order.status ?? 'pending'
                  return (
                    <li key={order.id ?? order._id ?? order.orderNumber}>
                      <div>
                        <strong>{[order.deviceBrand, order.deviceModel].filter(Boolean).join(' ') || order.deviceType}</strong>
                        <small>{order.orderNumber}</small>
                      </div>
                      <span className={`order-state order-state--${status}`}>
                        <span className="order-state-dot" aria-hidden="true" />{orderStatusLabels[status]}
                      </span>
                    </li>
                  )
                })}
              </ul>
            </section>
          </>
        )}
        {hasCapability(role, 'print_orders') && (
          <section className="panel">
            <h2>Estado del sistema</h2>
            <PrinterStatusIndicator refreshKey={0} />
          </section>
        )}
      </main>
      <AppFooter />
    </div>
  )
}
