import ActionIcon from '../../components/ActionIcon.tsx'
import type { ServiceOrder, ServiceOrderListPage, ServiceOrderStatus } from '../../types/serviceOrders.ts'
import { formatChileDate } from '../../utils/chileDateTime.ts'
import { priorityLabels } from '../../utils/orderPriorityLabels.ts'
import { orderStatusOptions } from '../../utils/orderStatusOptions.ts'
import OrderMoreActions from './OrderMoreActions.tsx'
import OrderStatusPicker from './OrderStatusPicker.tsx'

type Props = {
  recentId: string
  pagination: ServiceOrderListPage
  role?: string
  isAdmin: boolean
  canCancel: boolean
  statusChangingId: string | null
  statusSavingId: string | null
  resolveCustomerName: (id: string, snapshot?: string) => string
  onEdit: (order: ServiceOrder, opener: HTMLElement) => void
  onPrint: (order: ServiceOrder) => Promise<void>
  onStatusChange: (order: ServiceOrder, destination: ServiceOrderStatus) => Promise<void>
  onCancelOrder: (order: ServiceOrder) => Promise<void>
  onDelete: (order: ServiceOrder) => Promise<void>
  onPageChange: (page: number) => void
}

export default function OrdersTable({
  recentId, pagination, role, isAdmin, canCancel, statusChangingId, statusSavingId,
  resolveCustomerName, onEdit, onPrint, onStatusChange, onCancelOrder, onDelete, onPageChange,
}: Props) {
  const { items, page, pageSize, total } = pagination
  const first = (page - 1) * pageSize + 1
  const last = first + items.length - 1
  const totalPages = Math.ceil(total / pageSize)
  const firstPage = Math.max(1, Math.min(page - 2, totalPages - 4))
  const pages = Array.from({ length: Math.min(5, totalPages) }, (_, index) => firstPage + index)
  return (
    <>
      <div className="table-card service-orders-table">
        <table>
          <thead>
            <tr>
              <th className="col-ingress">Fecha ingreso</th>
              <th className="col-order">Orden / Cliente</th>
              <th className="col-order-equipment">Equipo</th>
              <th className="col-status">Estado / Prioridad</th>
              <th className="col-order-actions">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {items.map(order => {
              const id = order.id ?? order._id ?? ''
              const recent = Boolean(id && id === recentId)
              const status = order.status ?? 'pending'
              const date = formatChileDate(order.createdAt)
              const priority = priorityLabels[order.priority ?? 'medium']
              const customerName = resolveCustomerName(order.customerId, order.customerName)
              const equipment = [order.deviceBrand?.trim(), order.deviceModel?.trim()].filter(Boolean).join(' ') || 'Sin marca ni modelo'
              const category = order.deviceType?.trim() || 'Sin categoria'
              const choices = id ? orderStatusOptions(role, status).filter(destination => destination !== status) : []
              return (
                <tr className={recent ? 'recent-order' : undefined} key={id || `${order.customerId}-${order.deviceType}`}>
                  <td className="col-ingress">
                    {date}
                    {recent && <span className="receipt-badge">Recién creada</span>}
                  </td>
                  <td className="col-order">
                    <div className="cell-title order-number">{order.orderNumber || 'Sin folio'}</div>
                    <span className="cell-subtitle order-cell-preview" title={customerName}>{customerName}</span>
                  </td>
                  <td className="col-order-equipment">
                    <div className="cell-title order-cell-preview" title={equipment}>{equipment}</div>
                    <span className="cell-subtitle order-cell-preview order-equipment-category" title={category}>{category}</span>
                  </td>
                  <td className="col-status">
                    <OrderStatusPicker
                      status={status}
                      orderNumber={order.orderNumber}
                      choices={choices}
                      locked={Boolean(statusChangingId)}
                      saving={Boolean(id && statusSavingId === id)}
                      onChange={destination => onStatusChange(order, destination)}
                    />

                    <span className="cell-subtitle">Prioridad {priority}</span>
                  </td>
                  <td className="col-order-actions">
                    <div className="row-actions order-row-actions">
                      {['delivered', 'cancelled'].includes(order.status ?? 'pending') ? (
                        <button
                          className="btn btn-ghost btn-small btn-icon"
                          type="button"
                          onClick={event => onEdit(order, event.currentTarget)}
                          aria-label="Ver orden"
                          title="Ver"
                        >
                          <ActionIcon name="view" />
                        </button>
                      ) : (
                        <button
                          className="btn btn-ghost btn-small btn-icon"
                          type="button"
                          onClick={event => onEdit(order, event.currentTarget)}
                          aria-label="Editar orden"
                          title="Editar"
                        >
                          <ActionIcon name="edit" />
                        </button>
                      )}
                      <button
                        className="btn btn-ghost btn-small btn-icon"
                        type="button"
                        onClick={() => onPrint(order)}
                        aria-label="Imprimir orden"
                        title="Imprimir documento"
                      >
                        <ActionIcon name="print" />
                      </button>
                      {(isAdmin || canCancel) && (
                        <OrderMoreActions
                          orderNumber={order.orderNumber}
                          onCancel={canCancel && !['delivered', 'cancelled'].includes(order.status ?? 'pending')
                            ? () => { void onCancelOrder(order) }
                            : undefined}
                          onDelete={isAdmin ? () => { void onDelete(order) } : undefined}
                        />
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <nav className="order-pagination" aria-label="Paginacion de ordenes">
        <span aria-live="polite">Mostrando {first}–{last} de {total} ordenes</span>
        <div className="order-pagination-controls">
          <button className="btn btn-ghost btn-small" type="button" disabled={page === 1} onClick={() => onPageChange(page - 1)}>Anterior</button>
          {pages.map(number => (
            <button key={number} className="btn btn-ghost btn-small order-page" type="button"
              aria-label={`Pagina ${number} de ${totalPages}`}
              aria-current={number === page ? 'page' : undefined}
              onClick={() => { if (number !== page) onPageChange(number) }}>
              {number}
            </button>
          ))}
          <button className="btn btn-ghost btn-small" type="button" disabled={page === totalPages} onClick={() => onPageChange(page + 1)}>Siguiente</button>
        </div>
      </nav>
    </>
  )
}
