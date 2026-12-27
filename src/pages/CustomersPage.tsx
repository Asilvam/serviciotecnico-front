import AdminListToolbar from '../components/AdminListToolbar.tsx'
import { paginate } from '../utils/pagination.ts'
import { useState } from 'react'
import type { Customer } from '../types/customers.ts'
import CustomerHistory from './customers/CustomerHistory.tsx'
import ListLoadingState from '../components/ListLoadingState.tsx'
import AdminLayout from '../components/AdminLayout.tsx'
import { useCustomers } from './customers/useCustomers.ts'
import CustomerTable from './customers/CustomerTable.tsx'
import CustomerForm from './customers/CustomerForm.tsx'
import { getSession } from '../auth/session.ts'
import { hasCapability } from '../auth/capabilities.ts'

export default function CustomersPage() {
  const [historyCustomer, setHistoryCustomer] = useState<Customer | null>(null)
  const [requestedPage, setRequestedPage] = useState(1)
  const role = getSession()?.role
  const canDeactivate = hasCapability(role, 'deactivate_customers')
  const {
    status,
    query,
    setQuery,
    panelOpen,
    formState,
    setFormState,
    selectedCustomer,
    isSaving,
    isEditing,
    isDirty,
    filteredCustomers,
    resolveCustomerId,
    refreshCustomers,
    customerCount,
    openCreatePanel,
    openEditPanel,
    closePanel,
    handleSubmit,
    handlePermanentDelete,
  } = useCustomers(canDeactivate)

  const pagination = paginate(filteredCustomers, requestedPage)

  return (
    <AdminLayout
      title="Clientes"
      subtitle="Gestiona los contactos y el historial de reparaciones."
      actionLabel="Nuevo cliente"
      onAction={openCreatePanel}
    >
      <AdminListToolbar
        placeholder="Buscar nombre, RUT, correo o telefono…"
        value={query}
        onSearch={value => { setQuery(value); setRequestedPage(1) }}
        onRefresh={refreshCustomers}
        disabled={status === 'loading'}
      />

      {status === 'loading' && (
        <ListLoadingState label="Cargando clientes…" />
      )}

      {status === 'error' && (
        <div className="state-card state-error">
          <p role="alert">No se pudo cargar la lista de clientes.</p>
          <button className="btn btn-secondary" type="button" onClick={refreshCustomers}>
            Reintentar
          </button>
        </div>
      )}

      {status === 'idle' && filteredCustomers.length === 0 && (
        <div className="state-card">
          <p role="status">
            {customerCount ? 'No hay clientes que coincidan con la busqueda.' : 'Todavia no hay clientes registrados.'}
          </p>
          {customerCount ? (
            <button className="btn btn-ghost" type="button" onClick={() => { setQuery(''); setRequestedPage(1) }}>
              Limpiar busqueda
            </button>
          ) : (
            <button className="btn btn-secondary" type="button" onClick={openCreatePanel}>
              Crear primer cliente
            </button>
          )}
        </div>
      )}

      {status === 'idle' && filteredCustomers.length > 0 && (
        <CustomerTable
          customers={pagination.items}
          onHistory={setHistoryCustomer}
          onEdit={openEditPanel}
          onPermanentDelete={handlePermanentDelete}
          canDeletePermanently={canDeactivate}
          resolveCustomerId={resolveCustomerId}
        />
      )}

      {status === 'idle' && filteredCustomers.length > 0 && (
        <nav className="order-pagination" aria-label="Paginacion de clientes">
          <span aria-live="polite">
            Mostrando {pagination.first}–{pagination.last} de {filteredCustomers.length} clientes
          </span>
          <div className="order-pagination-controls">
            <button className="btn btn-ghost btn-small" type="button"
              disabled={pagination.page === 1}
              onClick={() => setRequestedPage(pagination.page - 1)}>Anterior</button>
            <span>Pagina {pagination.page} de {pagination.totalPages}</span>
            <button className="btn btn-ghost btn-small" type="button"
              disabled={pagination.page === pagination.totalPages}
              onClick={() => setRequestedPage(pagination.page + 1)}>Siguiente</button>
          </div>
        </nav>
      )}

      {historyCustomer && (
        <CustomerHistory customer={historyCustomer} customerId={resolveCustomerId(historyCustomer)} onClose={() => setHistoryCustomer(null)} />
      )}

      {panelOpen && (
        <CustomerForm
          selectedCustomer={selectedCustomer}
          formState={formState}
          setFormState={setFormState}
          isSaving={isSaving}
          isEditing={isEditing}
          isDirty={isDirty}
          canChangeStatus={canDeactivate}
          onSubmit={handleSubmit}
          onClose={closePanel}
        />
      )}
    </AdminLayout>
  )
}
