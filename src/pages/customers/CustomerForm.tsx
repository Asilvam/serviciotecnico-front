import { useFormDialog } from '../../ui/dialogFocus.ts'
import { formatCustomerName } from '../../utils/customerName.ts'
import { useId, useRef, useState, type FormEvent } from 'react'
import Swal from '../../ui/alerts.ts'
import type { Customer, CustomerPayload } from '../../types/customers.ts'
import {
  formatChileanRut,
  isValidChileanRut,
} from '../../utils/chileanRut.ts'

/**
 * Propiedades requeridas para el componente {@link CustomerForm}.
 */
type CustomerFormProps = {
  /** Objeto de datos del cliente seleccionado en caso de estar editando; `null` si se está creando un cliente nuevo. */
  selectedCustomer: Customer | null
  /** Estado reactivo local con los datos actuales del formulario. */
  formState: CustomerPayload
  /** Función dispatch para actualizar el estado de los datos del formulario. */
  setFormState: React.Dispatch<React.SetStateAction<CustomerPayload>>
  /** Bandera booleana que indica si hay una petición asíncrona de guardado en curso. */
  isSaving: boolean
  /** Bandera booleana que indica si el formulario está en modo edición. */
  isEditing: boolean
  /** Bandera booleana que determina si el formulario ha sufrido modificaciones respecto a los valores iniciales. */
  isDirty: boolean
  /** Permite cambiar disponibilidad; reservado para administración. */
  canChangeStatus: boolean
  /**
   * Callback invocado al enviar el formulario válido.
   * @param event Evento del envío del formulario.
   */
  onSubmit: (event: FormEvent<HTMLFormElement>) => Promise<void>
  /** Callback invocado para cerrar el modal o cancelar la operación. */
  onClose: () => void
}

/**
 * Componente de presentación que renderiza el formulario para crear o editar un cliente.
 * 
 * Se muestra dentro de una capa superpuesta (`modal-overlay`) simulando una ventana modal.
 * Maneja internamente el evento de la tecla `Escape` para un cierre accesible y cómodo de la interfaz,
 * y valida si existen cambios pendientes antes de proceder a la llamada de persistencia.
 * 
 * @component
 * @param {CustomerFormProps} props Propiedades del componente.
 * 
 * @example
 * ```tsx
 * <CustomerForm
 *   selectedCustomer={selectedCustomer}
 *   formState={formState}
 *   setFormState={setFormState}
 *   isSaving={isSaving}
 *   isEditing={isEditing}
 *   isDirty={isDirty}
 *   onSubmit={handleSubmit}
 *   onClose={closePanel}
 * />
 * ```
 */
export default function CustomerForm({
  selectedCustomer,
  formState,
  setFormState,
  isSaving,
  isEditing,
  isDirty,
  canChangeStatus,
  onSubmit,
  onClose,
}: CustomerFormProps) {
  const formId = useId()
  const nameInput = useRef<HTMLInputElement>(null)
  const rutInput = useRef<HTMLInputElement>(null)
  const emailInput = useRef<HTMLInputElement>(null)
  const [submitted, setSubmitted] = useState(false)
  const [rutTouched, setRutTouched] = useState(false)
  const [emailTypeMismatch, setEmailTypeMismatch] = useState(false)
  const nameInvalid = !formState.name.trim()
  const rut = formState.rut?.trim() ?? ''
  const rutInvalid = Boolean(rut) && !isValidChileanRut(rut)
  const showNameError = submitted && nameInvalid
  const showRutError = (submitted || rutTouched) && rutInvalid
  const showEmailError = submitted && emailTypeMismatch
  const dialog = useFormDialog(true, isSaving, onClose)

  /**
   * Valida si hay cambios pendientes antes de procesar el submit.
   * Si está en modo edición y no hay cambios detectados, interrumpe el evento y muestra una alerta.
   */
  const handleValidationAndSubmit = (event: FormEvent<HTMLFormElement>) => {
    setSubmitted(true)
    const emailInvalid = emailInput.current?.validity.typeMismatch ?? false
    setEmailTypeMismatch(emailInvalid)
    if (nameInvalid || rutInvalid || emailInvalid) {
      event.preventDefault()
      const invalidInput = nameInvalid ? nameInput : rutInvalid ? rutInput : emailInput
      requestAnimationFrame(() => invalidInput.current?.focus())
      return
    }
    if (isEditing && !isDirty) {
      event.preventDefault()
      void Swal.fire({
        toast: true,
        position: 'center',
        icon: 'info',
        title: 'No hay cambios para guardar.',
        showConfirmButton: false,
        timer: 2000,
        timerProgressBar: true,
      })
      return
    }
    void onSubmit(event)
  }

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby={`${formId}-title`} {...dialog}>
      <div className="modal" onClick={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 id={`${formId}-title`}>{selectedCustomer ? 'Editar cliente' : 'Nuevo cliente'}</h2>
            <p>Registra los datos de contacto.</p>
          </div>
          <button className="btn btn-ghost" type="button" onClick={onClose} aria-label="Cerrar" disabled={isSaving}>×</button>
        </div>
        <form className="form-grid" onSubmit={handleValidationAndSubmit} noValidate>
          <div className="field">
            <label className="field-label" htmlFor={`${formId}-name`}>Nombre completo</label>
            <input
              ref={nameInput}
              id={`${formId}-name`}
              type="text"
              autoComplete="name"
              onBlur={() =>
                setFormState((previous) => ({ ...previous, name: formatCustomerName(previous.name) }))
              }
              value={formState.name}
              onChange={(event) => setFormState((prev) => ({ ...prev, name: event.target.value }))}
              required
              aria-invalid={showNameError ? true : undefined}
              aria-describedby={showNameError ? `${formId}-name-error` : undefined}
            />
            {showNameError && <small id={`${formId}-name-error`} className="field-error">Ingresa el nombre completo.</small>}
          </div>
          <div className="field">
            <label className="field-label" htmlFor={`${formId}-rut`}>RUT</label>
            <input
              ref={rutInput}
              id={`${formId}-rut`}
              type="text"
              inputMode="text"
              autoComplete="off"
              value={formState.rut ?? ''}
              onChange={(event) =>
                setFormState((prev) => ({ ...prev, rut: event.target.value }))
              }
              onBlur={() => {
                setRutTouched(true)
                setFormState((prev) => ({
                  ...prev,
                  rut: prev.rut ? formatChileanRut(prev.rut) : '',
                }))
              }}
              placeholder="12.345.678-5"
              aria-invalid={showRutError ? true : undefined}
              aria-describedby={showRutError ? `${formId}-rut-error` : undefined}
            />
            {showRutError && (
              <small id={`${formId}-rut-error`} className="field-error">Revisa el RUT y su digito verificador.</small>
            )}
          </div>
          <div className="field">
            <label className="field-label" htmlFor={`${formId}-email`}>Correo electronico</label>
            <input
              ref={emailInput}
              id={`${formId}-email`}
              type="email"
              autoComplete="email"
              value={formState.email ?? ''}
              onChange={(event) => {
                setEmailTypeMismatch(event.currentTarget.validity.typeMismatch)
                setFormState((prev) => ({ ...prev, email: event.target.value }))
              }}
              aria-invalid={showEmailError ? true : undefined}
              aria-describedby={showEmailError ? `${formId}-email-error` : undefined}
            />
            {showEmailError && (
              <small id={`${formId}-email-error`} className="field-error">Ingresa un correo electronico valido.</small>
            )}
          </div>
          <label className="field">
            <span>Telefono</span>
            <input
              type="text"
              value={formState.phone ?? ''}
              onChange={(event) => setFormState((prev) => ({ ...prev, phone: event.target.value }))}
            />
          </label>
          <label className="field field-full">
            <span>Direccion</span>
            <input
              type="text"
              value={formState.address ?? ''}
              onChange={(event) => setFormState((prev) => ({ ...prev, address: event.target.value }))}
            />
          </label>
          {isEditing && canChangeStatus && (
            <label className="field">
              <span>Estado</span>
              <select
                value={formState.isActive === false ? 'inactive' : 'active'}
                onChange={(event) =>
                  setFormState((prev) => ({
                    ...prev,
                    isActive: event.target.value === 'active',
                  }))
                }
              >
                <option value="active">Disponible</option>
                <option value="inactive">No disponible</option>
              </select>
            </label>
          )}
          <div className="form-actions field-full">
            <small>* Campo obligatorio</small>
            <button className="btn btn-ghost" type="button" onClick={onClose} disabled={isSaving}>
              Cancelar
            </button>
            <button
              className="btn btn-primary"
              type="submit"
              aria-disabled={isEditing && !isDirty}
              disabled={isSaving}
            >
              {isSaving && <span className="btn-spinner" aria-hidden="true" />}
              {isSaving
                ? 'Guardando...'
                : selectedCustomer
                  ? 'Guardar cambios'
                  : 'Crear cliente'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
