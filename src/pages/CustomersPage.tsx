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
  const role = getSession()?.role
  const canDeactivate = hasCapability(role, 'deactivate_customers')
  const {
    status,
    errorMessage,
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
    loadCustomers,
    openCreatePanel,
    openEditPanel,
    closePanel,
    handleSubmit,
    handlePermanentDelete,
  } = useCustomers(canDeactivate)

  return (
    <AdminLayout
      title="Clientes"
      subtitle="Registra y mantiene actualizada la informacion de tus clientes."
      actionLabel="Nuevo cliente"
      onAction={openCreatePanel}
    >
      <div className="admin-toolbar">
        <label className="search-field">
          <span>Buscar</span>
          <input
            type="search"
            placeholder="Nombre, RUT, email o telefono"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <button className="btn btn-ghost" type="button" onClick={loadCustomers}>
          Actualizar lista
        </button>
      </div>

      {status === 'loading' && (
        <ListLoadingState label="Cargando clientes..." />
      )}

      {status === 'error' && (
        <div className="state-card state-error">
          <p>{errorMessage}</p>
          <button className="btn btn-secondary" type="button" onClick={loadCustomers}>
            Reintentar
          </button>
        </div>
      )}

      {status === 'idle' && filteredCustomers.length === 0 && (
        <div className="state-card">
          <p>No hay clientes registrados.</p>
          <button className="btn btn-secondary" type="button" onClick={openCreatePanel}>
            Crear primer cliente
          </button>
        </div>
      )}

      {status === 'idle' && filteredCustomers.length > 0 && (
        <CustomerTable
          customers={filteredCustomers}
          onHistory={setHistoryCustomer}
          onEdit={openEditPanel}
          onPermanentDelete={handlePermanentDelete}
          canDeletePermanently={canDeactivate}
          resolveCustomerId={resolveCustomerId}
        />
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
