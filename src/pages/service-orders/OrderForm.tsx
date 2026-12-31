import { flushSync } from 'react-dom'
import { normalizeDeviceType, customDeviceTypeMaxLength, deviceTypeOptions, type DeviceTypeChoice } from './deviceTypes.ts'
import { useMemo, useState, type ComponentProps, type Dispatch, type SetStateAction } from 'react'
import Swal from '../../ui/alerts.ts'
import ActionIcon from '../../components/ActionIcon.tsx'
import DeviceSelector from '../../components/DeviceSelector.tsx'
import EstimatedDatePicker from './EstimatedDatePicker.tsx'
import SearchSelect from '../../components/SearchSelect.tsx'
import type { CreateServiceOrderPayload, ServiceOrderPriority, ServiceOrderStatus } from '../../types/serviceOrders.ts'
import { priorityLabels } from '../../utils/orderPriorityLabels.ts'
import { orderStatusLabels as statusLabels } from '../../utils/orderStatusOptions.ts'

export type ServiceOrderFormState = CreateServiceOrderPayload & {
  deviceTypeChoice: DeviceTypeChoice
  status?: ServiceOrderStatus
  diagnosis?: string
  workDone?: string
  laborCost?: number
  finalServiceAmount?: number | null
}

type Props = {
  formState: ServiceOrderFormState
  setFormState: Dispatch<SetStateAction<ServiceOrderFormState>>
  permissions: {
    canEditIntake: boolean
    canEditManagement: boolean
    canChangeStatus: boolean
    canEditTechnical: boolean
    canEditLaborCost: boolean
    canSubmit: boolean
  }
  isEditing: boolean
  isReadOnly: boolean
  isUpdateDirty: boolean
  isSaving: boolean
  customerOptions: ComponentProps<typeof SearchSelect>['options']
  technicianOptions: ComponentProps<typeof SearchSelect>['options']
  effectiveTechnicianId: string
  allowClearTechnician: boolean
  availableStatuses: ServiceOrderStatus[]
  today: string
  deviceSelectorKey: string
  deviceTypeError: string
  clearDeviceTypeError: () => void
  onNewCustomer?: (opener: HTMLElement) => void
  addItemRow: () => Promise<void>
  removeItemRow: (index: number) => Promise<void>
  onSubmit: NonNullable<ComponentProps<'form'>['onSubmit']>
  onClose: () => void
}

const formatCurrency = (value: number) => `$${value.toLocaleString('es-CL')}`

export default function OrderForm({
  formState, setFormState, permissions, isEditing, isReadOnly, isUpdateDirty, isSaving,
  customerOptions, technicianOptions, effectiveTechnicianId, allowClearTechnician,
  availableStatuses, today, deviceSelectorKey,
  deviceTypeError: savedTypeError, clearDeviceTypeError, onNewCustomer, addItemRow,
  removeItemRow, onSubmit, onClose,
}: Props) {
  const { canEditIntake, canEditManagement, canChangeStatus, canEditTechnical, canEditLaborCost, canSubmit } = permissions
  const [attempted, setAttempted] = useState(false)
  const validateIntake = attempted && !isEditing && canEditIntake
  const missingProblem = validateIntake && !formState.problemDescription.trim()
  const deviceTypeError = validateIntake && formState.deviceTypeChoice === 'other' && !normalizeDeviceType(formState.deviceType)
    ? 'Escribe el tipo de equipo.'
    : savedTypeError

  const submit: Props['onSubmit'] = event => {
    if (!isEditing) {
      event.preventDefault()
      // Render all messages before focusing the first visible control in form order.
      flushSync(() => setAttempted(true))
      const firstInvalid = event.currentTarget.querySelector<HTMLElement>('[aria-invalid="true"]:enabled')
      if (firstInvalid) {
        firstInvalid.focus()
        return
      }
    }
    return onSubmit(event)
  }

  const [editingAmount, setEditingAmount] = useState(false)
  const itemsTotal = useMemo(() => {
    return (formState.items ?? []).reduce((sum, item) => {
      const quantity = item.quantity ?? 1
      return sum + item.unitPrice * quantity
    }, 0)
  }, [formState.items])
  const subtotal = itemsTotal + (formState.laborCost ?? 0)
  const amount = formState.finalServiceAmount
  const setAmount = (finalServiceAmount: number | null) =>
    setFormState(prev => ({ ...prev, finalServiceAmount }))

  return (
    <form className="modal-form-wrapper" noValidate={!isEditing} onSubmit={submit}>
      <div className="modal-scroll-area">
        <fieldset className="form-section">
          <legend>01 · Cliente y equipo</legend>
          <div className="form-grid">
            <div className="field-full order-customer">
              <SearchSelect
                label="Cliente"
                placeholder="Selecciona un cliente"
                value={formState.customerId}
                options={customerOptions}
                required
                showRequiredError={validateIntake}
                disabled={!canEditIntake}
                onSelect={customer => {
                  if (customer) setFormState(previous => ({ ...previous, customerId: customer.id }))
                }}
              />
              {onNewCustomer && (
                <button className="btn btn-ghost btn-small" type="button" onClick={event => onNewCustomer(event.currentTarget)}>
                  + Nuevo cliente
                </button>
              )}
            </div>
            <SearchSelect
              label="Tipo de equipo"
              placeholder="Selecciona un tipo"
              value={formState.deviceTypeChoice}
              options={[...deviceTypeOptions]}
              searchable={false}
              allowClear={false}
              disabled={!canEditIntake}
              onSelect={option => {
                const choice = deviceTypeOptions.find(type => type.id === option?.id)?.id
                if (!choice || choice === formState.deviceTypeChoice) return
                clearDeviceTypeError()
                setFormState(previous => ({
                  ...previous,
                  deviceTypeChoice: choice,
                  deviceType: choice === 'other' ? '' : choice,
                  deviceBrandId: null,
                  deviceModelId: null,
                }))
              }}
            />
            <label className="field">
              <span>Numero de serie o IMEI</span>
              <input
                type="text"
                value={formState.serialNumber ?? ''}
                onChange={(event) =>
                  setFormState((prev) => ({ ...prev, serialNumber: event.target.value }))
                }
                placeholder="Segun corresponda al equipo"
                disabled={!canEditIntake}
              />
            </label>
            {formState.deviceTypeChoice === 'other' && (
              <label className="field field-full">
                <span>Especifica el tipo de equipo</span>
                <input
                  id="order-custom-device-type"
                  placeholder="Ej. Reloj inteligente"
                  value={formState.deviceType}
                  maxLength={customDeviceTypeMaxLength}
                  disabled={!canEditIntake}
                  aria-required="true"
                  aria-invalid={Boolean(deviceTypeError)}
                  aria-describedby={deviceTypeError ? 'device-type-error' : undefined}
                  onChange={event => {
                    const deviceType = event.target.value
                    setFormState(previous => ({ ...previous, deviceType }))
                    if (deviceTypeError) clearDeviceTypeError()
                  }}
                />
                {deviceTypeError && <small id="device-type-error" role="alert" className="field-error">{deviceTypeError}</small>}
              </label>
            )}
            <DeviceSelector
              key={`${deviceSelectorKey}-${formState.deviceTypeChoice}`}
              showRequiredError={validateIntake}
              catalogEnabled={formState.deviceTypeChoice === 'CELULAR'}
              deviceBrand={formState.deviceBrand}
              deviceModel={formState.deviceModel}
              deviceBrandId={formState.deviceBrandId}
              deviceModelId={formState.deviceModelId}
              disabled={!canEditIntake}
              onChange={(values) => setFormState((previous) => ({ ...previous, ...values, deviceModel: values.deviceModel ?? '' }))}
            />
          </div>
        </fieldset>

        <fieldset className="form-section">
          <legend>02 · Falla informada</legend>
          <div className="form-grid">
            <label className="field field-full">
              <span>Falla informada por el cliente</span>
              <textarea
                rows={3}
                placeholder="Describe el problema informado por el cliente"
                aria-invalid={missingProblem || undefined}
                aria-describedby={missingProblem ? 'order-problem-error' : undefined}
                value={formState.problemDescription}
                onChange={(event) =>
                  setFormState((prev) => ({ ...prev, problemDescription: event.target.value }))
                }
                required
                disabled={!canEditIntake}
              />
              {missingProblem && <small id="order-problem-error" role="alert" className="field-error">Describe la falla informada por el cliente.</small>}
            </label>
          </div>
        </fieldset>

        <fieldset className="form-section">
          <legend>03 · {isEditing ? 'Gestion de la orden' : 'Gestion inicial'}</legend>
          <div className="form-grid">
            {isEditing && (
              <SearchSelect
                label="Estado"
                placeholder="Selecciona un estado"
                value={formState.status ?? 'pending'}
                options={availableStatuses.map(status => ({ id: status, name: statusLabels[status] }))}
                searchable={false}
                allowClear={false}
                disabled={!canChangeStatus}
                onSelect={option => {
                  const status = availableStatuses.find(value => value === option?.id)
                  if (status) setFormState(previous => ({ ...previous, status }))
                }}
              />
            )}
            <div className={isEditing ? 'field' : 'field field-full'}>
              <span id="order-priority-label">Prioridad</span>
              <div className="priority-checks" role="radiogroup" aria-labelledby="order-priority-label">
                {Object.entries(priorityLabels).map(([value, label]) => (
                  <label key={value}>
                    <input type="radio" name="order-priority" value={value} checked={(formState.priority ?? 'medium') === value} disabled={!canEditManagement} onChange={() => setFormState(previous => ({ ...previous, priority: value as ServiceOrderPriority }))} />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </div>
            <SearchSelect
              label="Tecnico asignado"
              placeholder="Selecciona un tecnico"
              value={effectiveTechnicianId}
              options={technicianOptions}
              disabled={!canEditManagement}
              emptyLabel="Sin asignar"
              allowClear={allowClearTechnician}
              onSelect={technician => setFormState(previous => ({ ...previous, technicianId: technician?.id ?? '' }))}
            />
            <EstimatedDatePicker
              value={formState.estimatedDelivery ?? ''}
              today={today}
              disabled={!canEditManagement}
              onChange={estimatedDelivery => setFormState(previous => ({ ...previous, estimatedDelivery }))}
            />
          </div>
        </fieldset>

        {isEditing && (
          <fieldset className="form-section">
            <legend>04 · Trabajo técnico y valores del servicio</legend>
            <div className="form-grid">
              <label className="field">
                <span>Diagnostico</span>
                <textarea
                  rows={3}
                  value={formState.diagnosis ?? ''}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, diagnosis: event.target.value }))
                  }
                  disabled={!canEditTechnical}
                />
              </label>
              <label className="field">
                <span>Trabajo realizado</span>
                <textarea
                  rows={3}
                  value={formState.workDone ?? ''}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, workDone: event.target.value }))
                  }
                  disabled={!canEditTechnical}
                />
              </label>
              <div className="table-card field-full">
                <div className="admin-toolbar items-toolbar">
                  <strong>Repuestos y servicios</strong>
                  <div className="row-actions">
                    <button
                      className="btn btn-secondary btn-small"
                      type="button"
                      onClick={addItemRow}
                      disabled={!canEditTechnical}
                    >
                      Agregar item
                    </button>
                  </div>
                </div>
                <table className="items-table">
                  <thead>
                    <tr>
                      <th>Producto</th>
                      <th>Cantidad</th>
                      <th>Precio Unit.</th>
                      <th>Subtotal</th>
                      <th className="items-actions">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(formState.items ?? []).length === 0 && (
                      <tr>
                        <td colSpan={5}>Sin items asociados.</td>
                      </tr>
                    )}
                    {(formState.items ?? []).map((item, index) => {
                      const quantity = item.quantity ?? 1
                      const unitPrice = Number.isFinite(item.unitPrice)
                        ? item.unitPrice
                        : 0
                      const subtotal = unitPrice * quantity
                      return (
                        <tr key={`${item.productId}-${index}`}>
                          <td>{item.productName}</td>
                          <td>{quantity}</td>
                          <td>{formatCurrency(unitPrice)}</td>
                          <td>{formatCurrency(subtotal)}</td>
                          <td className="items-actions">
                            <button
                              className="btn btn-ghost btn-small btn-icon"
                              type="button"
                              onClick={() => removeItemRow(index)}
                              aria-label="Eliminar item"
                              title="Eliminar"
                              disabled={!canEditTechnical}
                            >
                              <ActionIcon name="delete" />
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                    {(formState.items ?? []).length > 0 && (
                      <tr>
                        <td colSpan={3}>Total items</td>
                        <td>{formatCurrency(itemsTotal)}</td>
                        <td></td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <label className="field">
                <span>Mano de obra</span>
                <input
                  type="number"
                  min="0"
                  value={formState.laborCost ?? ''}
                  onChange={(event) => {
                    const value = event.target.value
                    setFormState((prev) => ({
                      ...prev,
                      laborCost: value === '' ? 0 : Number(value),
                    }))
                  }}
                  disabled={!canEditLaborCost}
                />
              </label>
              <div className="field">
                <span>Subtotal calculado</span>
                <output className="order-subtotal">{formatCurrency(subtotal)}</output>
              </div>
              <section className="field-full order-agreement">
                <h3>Valor final del servicio {canEditLaborCost && <ActionIcon name="edit" />}</h3>
                {canEditLaborCost ? (
                  <label>
                    <span aria-hidden="true">$</span>
                    <input
                      aria-label="Valor final del servicio"
                      inputMode="numeric"
                      type="text"
                      placeholder="Sin definir"
                      value={amount == null ? '' : editingAmount ? String(amount) : amount.toLocaleString('es-CL')}
                      onFocus={() => setEditingAmount(true)}
                      onBlur={() => setEditingAmount(false)}
                      onChange={({ target: { value } }) => {
                        if (value === '') setAmount(null)
                        else if (/^[0-9]+$/.test(value) && Number.isSafeInteger(Number(value))) setAmount(Number(value))
                      }}
                    />
                  </label>
                ) : <strong>{amount == null ? 'Sin definir' : formatCurrency(amount)}</strong>}
                <small>Monto total acordado con el cliente</small>
                {canEditLaborCost && (
                  <button type="button" className="btn btn-ghost"
                    disabled={!Number.isSafeInteger(subtotal) || subtotal < 0}
                    onClick={() => setAmount(subtotal)}>
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" aria-hidden="true">
                      <rect x="2" y="1" width="12" height="14" rx="2" />
                      <path d="M5 4h6M5 7h1m1.5 0h1m1.5 0h1M5 10h1m1.5 0h1m1.5 0h1M5 13h1m1.5 0h1m1.5 0h1" />
                    </svg>
                    Usar subtotal calculado
                  </button>
                )}
              </section>
            </div>
          </fieldset>
        )}
      </div>
      <div className="form-actions modal-footer-actions">
        {canEditIntake && <small>* Campo obligatorio</small>}
        <button className="btn btn-ghost" type="button" onClick={() => { onClose() }} disabled={isSaving}>
          {isReadOnly ? 'Cerrar' : 'Cancelar'}
        </button>
        {canSubmit ? (
          <button
            className="btn btn-primary"
            type="submit"
            aria-disabled={isEditing && !isUpdateDirty}
            disabled={isSaving}
            onClick={(event) => {
              if (isEditing && !isUpdateDirty) {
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
              }
            }}
          >
            {isSaving && <span className="btn-spinner" aria-hidden="true" />}
            {isSaving
              ? 'Guardando...'
              : isEditing
                ? 'Guardar seguimiento'
                : 'Registrar ingreso'}
          </button>
        ) : null}
      </div>
    </form>
  )
}
