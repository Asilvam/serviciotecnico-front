import { useEffect, useId, useRef, useState } from 'react'
import { serviceOrdersApi } from '../../api/serviceOrdersApi.ts'
import ListLoadingState from '../../components/ListLoadingState.tsx'
import type { Customer } from '../../types/customers.ts'
import type { ServiceOrder } from '../../types/serviceOrders.ts'
import { formatChileDate } from '../../utils/chileDateTime.ts'
import { orderStatusLabels } from '../../utils/orderStatusOptions.ts'

type History = { orders: ServiceOrder[] } | { error: string } | null

export default function CustomerHistory({ customer, customerId, onClose }: {
  customer: Customer
  customerId: string
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useId()
  const [history, setHistory] = useState<History>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const panel = dialog.current
    panel?.showModal()
    return () => panel?.close()
  }, [])

  useEffect(() => {
    const request = new AbortController()
    void serviceOrdersApi.listByCustomer(customerId, { signal: request.signal, loading: 'silent', bypassCache: true })
      .then(orders => {
        if (!request.signal.aborted) setHistory({ orders })
      })
      .catch(() => {
        if (!request.signal.aborted) setHistory({ error: 'No se pudo cargar el historial de reparaciones.' })
      })
    return () => request.abort()
  }, [customerId, attempt])

  return (
    <dialog ref={dialog} className="modal customer-history" aria-labelledby={title}
      onCancel={event => { event.preventDefault(); onClose() }}>
      <div className="modal-header">
        <div>
          <h2 id={title}>Historial de reparaciones</h2>
          <p>{customer.name}</p>
        </div>
        <button className="btn btn-ghost" type="button" aria-label="Cerrar" onClick={onClose}>×</button>
      </div>
      <div className="modal-scroll-area">
        {history === null ? <ListLoadingState label="Cargando historial…" /> : 'error' in history ? (
          <div role="alert" className="state-card">
            <p>{history.error}</p>
            <button className="btn btn-secondary" type="button" onClick={() => {
              setHistory(null)
              setAttempt(value => value + 1)
            }}>Reintentar</button>
          </div>
        ) : history.orders.length === 0 ? <p>Este cliente aun no tiene ordenes de servicio.</p> : (
          <div className="customer-history-list">
            {history.orders.map(order => (
              <details key={order.id ?? order._id ?? order.orderNumber}>
                <summary className="customer-history-summary">
                  <div className="customer-history-heading">
                    <strong>{order.orderNumber || 'Sin folio'}</strong>
                    <span className={`order-state order-state--${order.status ?? 'pending'}`}>
                      {orderStatusLabels[order.status ?? 'pending']}
                    </span>
                  </div>
                  <div className="customer-history-meta">
                    <span>{[order.deviceType, order.deviceBrand, order.deviceModel].filter(Boolean).join(' · ')}</span>
                    <span>{formatChileDate(order.createdAt)}</span>
                  </div>
                </summary>
                <dl>
                  <dt>Valor final del servicio</dt>
                  <dd><strong>{order.finalServiceAmount == null ? 'Sin definir' : `$${order.finalServiceAmount.toLocaleString('es-CL')}`}</strong></dd>
                  <dt>Falla informada</dt><dd>{order.problemDescription || 'Sin registro'}</dd>
                  <dt>Diagnostico</dt><dd>{order.diagnosis || 'Sin registro'}</dd>
                  <dt>Trabajo realizado</dt><dd>{order.workDone || 'Sin registro'}</dd>
                </dl>
              </details>
            ))}
          </div>
        )}
      </div>
    </dialog>
  )
}
