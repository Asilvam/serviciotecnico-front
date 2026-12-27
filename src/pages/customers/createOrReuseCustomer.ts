import Swal from '../../ui/alerts.ts'
import { customersApi } from '../../api/customersApi.ts'
import { ApiError } from '../../api/apiClient.ts'
import type { CustomerPayload } from '../../types/customers.ts'
import { formatChileanRut, normalizeChileanRut } from '../../utils/chileanRut.ts'

const normalizeName = (value: string) => value.normalize('NFD')
  .replace(/\p{M}/gu, '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('es')

function normalizePhone(value = '') {
  const digits = value.replace(/\D/g, '')
  return /^(?:00)?56\d{9}$/.test(digits) ? digits.slice(-9) : digits
}

async function reviewMatches(payload: CustomerPayload, forOrder: boolean, rutOnly = false) {
  const customers = await customersApi.list({ bypassCache: true, loading: 'silent' })
  const rut = normalizeChileanRut(payload.rut ?? '')
  const phone = normalizePhone(payload.phone)
  const name = normalizeName(payload.name)
  const matches = customers.map(customer => ({
    customer,
    rut: Boolean(rut && rut === normalizeChileanRut(customer.rut ?? '')),
    name: Boolean(name && name === normalizeName(customer.name)),
    phone: Boolean(phone && phone === normalizePhone(customer.phone)),
  }))
  const sameRut = matches.filter(match => match.rut)
  const blocking = sameRut.length > 0
  const candidates = blocking ? sameRut : rutOnly ? [] : matches.filter(match => match.name || match.phone)
  if (!candidates.length) return { proceed: !rutOnly, matched: false }

  const selectable = candidates.filter(({ customer }) =>
    Boolean(customer.id ?? customer._id) && (!forOrder || customer.isActive !== false))
  const options = Object.fromEntries(selectable.map(({ customer, rut, name, phone }, index) => {
    const reasons = [rut && 'RUT', name && 'nombre', phone && 'telefono'].filter(Boolean)
    return [String(index), [customer.name, customer.rut && formatChileanRut(customer.rut),
      customer.phone, customer.isActive === false && 'Inactivo', `Coincide: ${reasons.join(', ')}`].filter(Boolean).join(' · ')]
  }))
  const result = await Swal.fire({
    icon: 'warning',
    title: blocking ? 'El RUT ya esta registrado' : 'Posible cliente repetido',
    text: selectable.length ? 'Selecciona una ficha existente o vuelve al formulario.'
      : 'La ficha coincidente no esta disponible para seleccionar en la orden.',
    ...(selectable.length ? {
      input: 'select' as const,
      inputOptions: options,
      inputPlaceholder: 'Selecciona un cliente',
      inputValidator: (value: string) => value === '' ? 'Selecciona un cliente.' : undefined,
    } : {}),
    showConfirmButton: selectable.length > 0,
    confirmButtonText: 'Usar cliente existente',
    showDenyButton: !blocking,
    denyButtonText: 'Crear de todas formas',
    showCancelButton: true,
    cancelButtonText: 'Volver',
  })
  return {
    matched: true,
    proceed: result.isDenied && !blocking,
    existing: result.isConfirmed ? selectable[Number(result.value)]?.customer : undefined,
  }
}

export async function createOrReuseCustomer(payload: CustomerPayload, forOrder = false) {
  const decision = await reviewMatches(payload, forOrder)
  if (decision.existing) return { customer: decision.existing, created: false }
  if (!decision.proceed) return
  try {
    return { customer: await customersApi.create(payload), created: true }
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 409 || !payload.rut) throw error
    const retry = await reviewMatches(payload, forOrder, true)
    if (retry.existing) return { customer: retry.existing, created: false }
    if (!retry.matched) throw error
  }
}
