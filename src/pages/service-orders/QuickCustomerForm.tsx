import { formatCustomerName } from '../../utils/customerName.ts'
import { useState, type FormEvent } from 'react'
import OrderDialog from './OrderDialog.tsx'
import { confirmDraftDiscard } from './confirmDraftDiscard.ts'
import type { CustomerPayload } from '../../types/customers.ts'
import {
  formatChileanRut,
  isValidChileanRut,
  normalizeChileanRut,
} from '../../utils/chileanRut.ts'

type QuickCustomerFormProps = {
  onCreate: (payload: CustomerPayload) => Promise<void>
  onClose: () => void
  returnFocus: HTMLElement | null
}

const emptyCustomer: CustomerPayload = {
  name: '',
  rut: '',
  email: '',
  phone: '',
  address: '',
}

export default function QuickCustomerForm({
  onCreate,
  onClose,
  returnFocus,
}: QuickCustomerFormProps) {
  const [formState, setFormState] = useState<CustomerPayload>(emptyCustomer)
  const [isSaving, setIsSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const rutIsInvalid = Boolean(formState.rut?.trim()) && !isValidChileanRut(formState.rut ?? '')

  const requestClose = async () => {
    if (isSaving) return
    const changed = Object.values(formState).some(value => typeof value === 'string' && value.trim() !== '')
    if (changed && !await confirmDraftDiscard()) return
    onClose()
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setErrorMessage('')

    if (formState.rut?.trim() && !isValidChileanRut(formState.rut)) {
      setErrorMessage('Ingresa un RUT chileno valido con su digito verificador.')
      return
    }

    setIsSaving(true)
    try {
      await onCreate({
        name: formatCustomerName(formState.name),
        rut: formState.rut?.trim() ? normalizeChileanRut(formState.rut) : undefined,
        email: formState.email?.trim() || undefined,
        phone: formState.phone?.trim() || undefined,
        address: formState.address?.trim() || undefined,
      })
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'No fue posible crear el cliente.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <OrderDialog
      title="Nuevo cliente"
      description="Se creara y quedara seleccionado en la orden."
      nested
      saving={isSaving}
      returnFocus={returnFocus}
      onClose={() => { void requestClose() }}
    >
      <form className="modal-form-wrapper" onSubmit={handleSubmit}>
        <div className="modal-scroll-area form-grid">
          <label className="field">
            <span>Nombre completo</span>
            <input
              type="text"
              autoComplete="name"
              onBlur={() =>
                setFormState((previous) => ({ ...previous, name: formatCustomerName(previous.name) }))
              }
              value={formState.name}
              onChange={(event) =>
                setFormState((previous) => ({ ...previous, name: event.target.value }))
              }
              required
              data-order-initial-focus
            />
          </label>
          <label className="field">
            <span>RUT</span>
            <input
              type="text"
              value={formState.rut ?? ''}
              onChange={(event) =>
                setFormState((previous) => ({ ...previous, rut: event.target.value }))
              }
              onBlur={() =>
                setFormState((previous) => ({
                  ...previous,
                  rut: previous.rut ? formatChileanRut(previous.rut) : '',
                }))
              }
              placeholder="12.345.678-5"
              aria-invalid={rutIsInvalid}
            />
            {rutIsInvalid && (
              <small className="field-error">El RUT y su digito verificador no son validos.</small>
            )}
          </label>
          <label className="field">
            <span>Email</span>
            <input
              type="email"
              value={formState.email ?? ''}
              onChange={(event) =>
                setFormState((previous) => ({ ...previous, email: event.target.value }))
              }
            />
          </label>
          <label className="field">
            <span>Telefono</span>
            <input
              type="tel"
              value={formState.phone ?? ''}
              onChange={(event) =>
                setFormState((previous) => ({ ...previous, phone: event.target.value }))
              }
            />
          </label>
          <label className="field field-full">
            <span>Direccion</span>
            <input
              type="text"
              value={formState.address ?? ''}
              onChange={(event) =>
                setFormState((previous) => ({ ...previous, address: event.target.value }))
              }
            />
          </label>

          {errorMessage && <p className="api-error field-full" role="alert">{errorMessage}</p>}
        </div>
        <div className="form-actions modal-footer-actions">
          <small>* Campo obligatorio</small>
          <button className="btn btn-ghost" type="button" onClick={() => { void requestClose() }} disabled={isSaving}>
            Cancelar
          </button>
          <button className="btn btn-primary" type="submit" disabled={isSaving}>
            {isSaving && <span className="btn-spinner" aria-hidden="true" />}
            {isSaving ? 'Creando...' : 'Crear y seleccionar'}
          </button>
        </div>
      </form>
    </OrderDialog>
  )
}
