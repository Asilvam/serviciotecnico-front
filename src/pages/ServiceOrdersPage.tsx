import PrinterStatusIndicator from '../components/PrinterStatusIndicator.tsx'
import { createOrReuseCustomer } from './customers/createOrReuseCustomer.ts'
import { paginate } from '../utils/pagination.ts'
import { priorityLabels } from '../utils/orderPriorityLabels.ts'
import { loadOrderResources } from '../api/orderResources.ts'
import { startLoadingAlert } from '../ui/loadingAlert.ts'
import { createRoot, type Root } from 'react-dom/client'
import SearchSelect from '../components/SearchSelect.tsx'
import { orderStatusLabels as statusLabels, orderStatusOptions, technicianStatusTransitions } from '../utils/orderStatusOptions.ts'
import DeviceSelector from '../components/DeviceSelector.tsx'
import ListLoadingState from '../components/ListLoadingState.tsx'
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentProps } from 'react'
import Swal from 'sweetalert2'
import AdminLayout from '../components/AdminLayout.tsx'
import ActionIcon from '../components/ActionIcon.tsx'
import { serviceOrdersApi } from '../api/serviceOrdersApi.ts'
import type {
  CreateServiceOrderPayload,
  PrinterProfile,
  PrintJob,
  PrintJobStatus,
  ServiceOrder,
  ServiceOrderPriority,
  ServiceOrderStatus,
  UpdateServiceOrderPayload,
} from '../types/serviceOrders.ts'
import type { Customer, CustomerPayload } from '../types/customers.ts'
import type { Product } from '../types/products.ts'
import type { Technician } from '../types/technicians.ts'
import { buildDynamicOptions } from '../utils/dynamicOptions.ts'
import { getSession } from '../auth/session.ts'
import { hasCapability } from '../auth/capabilities.ts'
import QuickCustomerForm from './service-orders/QuickCustomerForm.tsx'
import {
  formatChileDate,
  todayInChile,
  toCalendarDateInput,
} from '../utils/chileDateTime.ts'
import { formatChileanRut } from '../utils/chileanRut.ts'


const terminalPrintStatuses = new Set<PrintJobStatus>([
  'sent_to_printer',
  'sent_to_printer_with_warning',
  'failed',
  'unknown',
])

const wait = (milliseconds: number) =>
  new Promise<void>((resolve) => window.setTimeout(resolve, milliseconds))

async function waitForPrintJob(
  jobId: string,
): Promise<{ job: PrintJob; timedOut: boolean }> {
  const deadline = Date.now() + 30000
  let latestJob: PrintJob | undefined
  while (Date.now() < deadline) {
    latestJob = await serviceOrdersApi.getPrintJob(jobId)
    if (terminalPrintStatuses.has(latestJob.status)) {
      return { job: latestJob, timedOut: false }
    }
    await wait(750)
  }
  return {
    job: latestJob ?? (await serviceOrdersApi.getPrintJob(jobId)),
    timedOut: true,
  }
}

async function selectPrintProfile(
  orderNumber?: string,
  orderCreated = false,
  customerName?: string,
  onOpen?: () => void,
): Promise<PrinterProfile | undefined> {
  const result = await Swal.fire({
    html: `
      <h2 id="print-dialog-title" class="print-dialog-title">${orderCreated ? 'Orden creada' : 'Imprimir orden'}</h2>
      <div id="print-dialog-order" class="print-dialog-order">
        <div>${orderNumber ? `N° de orden: <strong>${escapeHtml(orderNumber)}</strong>` : 'Elige una opción'}</div>
        ${customerName ? `<div>${escapeHtml(customerName)}</div>` : ''}
      </div>
    `,
    willOpen: (popup) => {
      popup.setAttribute('aria-labelledby', 'print-dialog-title')
      popup.setAttribute('aria-describedby', 'print-dialog-order')
    },
    didOpen: onOpen,
    customClass: {
      popup: 'print-options-popup',
      input: 'print-options-list',
    },
    input: 'radio',
    inputOptions: {
      thermal_escpos: 'Ticket térmico · 80 mm',
      system_pdf: 'Resumen · Carta',
    },
    inputValue: 'thermal_escpos',
    inputValidator: (value) =>
      value ? undefined : 'Selecciona una opción para continuar.',
    showCancelButton: true,
    confirmButtonText: 'Imprimir',
    cancelButtonText: 'Ahora no',
    confirmButtonColor: '#2c5f7c',
    cancelButtonColor: '#7f8c8d',
  })

  if (
    !result.isConfirmed ||
    (result.value !== 'thermal_escpos' && result.value !== 'system_pdf')
  ) {
    return undefined
  }
  return result.value
}

async function executePrint(
  orderId: string,
  printerProfile: PrinterProfile,
): Promise<void> {
  try {
    const dispatch = await serviceOrdersApi.print(orderId, printerProfile)
    const documentName =
      dispatch.printerProfile === 'system_pdf' ? 'resumen de la orden' : 'ticket térmico'
    void Swal.fire({
      title: `Imprimiendo ${documentName}`,
      text: `Trabajo ${dispatch.jobId.slice(0, 8)} en cola.`,
      allowEscapeKey: false,
      allowOutsideClick: false,
      didOpen: () => Swal.showLoading(),
    })

    const result = await waitForPrintJob(dispatch.jobId)
    const { job } = result
    Swal.close()

    if (result.timedOut) {
      await Swal.fire({
        icon: 'info',
        title: 'La impresion sigue en proceso',
        text: `El trabajo ${job.jobId.slice(0, 8)} permanece ${job.status === 'printing' ? 'en la impresora' : 'en cola'}. No lo reenvies sin verificar primero el documento físico.`,
        confirmButtonText: 'Entendido',
        confirmButtonColor: '#2c5f7c',
      })
      return
    }

    if (job.status === 'failed') {
      throw new Error(job.errorMessage || 'La impresora no pudo completar el trabajo.')
    }

    if (job.status === 'unknown') {
      await Swal.fire({
        icon: 'warning',
        title: 'Resultado de impresion incierto',
        text: `${job.errorMessage || 'La conexion se interrumpio durante el envio.'} Revisa la impresora antes de volver a imprimir.`,
        confirmButtonText: 'Entendido',
        confirmButtonColor: '#e67e22',
      })
      return
    }

    await Swal.fire({
      toast: true,
      position: 'top-end',
      icon: job.status === 'sent_to_printer_with_warning' ? 'warning' : 'success',
      title:
        job.status === 'sent_to_printer_with_warning'
          ? `${job.printerProfile === 'system_pdf' ? 'Resumen' : 'Ticket'} procesado con observaciones. Revisa la cola de impresión.`
          : `${job.printerProfile === 'system_pdf' ? 'Resumen enviado a la cola de impresión' : 'Ticket procesado por la cola de Windows'}.`,
      text: job.warnings?.join(' '),
      showConfirmButton: false,
      timer: 3500,
    })
  } catch (printError) {
    Swal.close()
    const message =
      printError instanceof Error
        ? printError.message
        : 'No fue posible imprimir la orden.'
    await Swal.fire({
      icon: 'error',
      title: 'Error de impresion',
      text: message,
      confirmButtonColor: '#2c5f7c',
    })
  }
}

type ServiceOrderFormState = CreateServiceOrderPayload & {
  status?: ServiceOrderStatus
  diagnosis?: string
  workDone?: string
  laborCost?: number
}

const emptyOrder: ServiceOrderFormState = {
  customerId: '',
  technicianId: '',
  deviceType: 'CELULAR',
  deviceBrand: '',
  deviceModel: '',
  serialNumber: '',
  problemDescription: '',
  status: 'pending',
  priority: 'medium',
  diagnosis: '',
  workDone: '',
  laborCost: undefined,
  estimatedDelivery: '',
  items: [],
}

const trimText = (value?: string | null): string => value?.trim() ?? ''

const normalizeDeviceType = (value?: string | null): string =>
  trimText(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()

const isValidDeviceType = (value: string): boolean => /^[A-Z0-9]+$/.test(value)

const escapeHtml = (value: string): string =>
  value.replace(
    /[&<>"']/g,
    (character) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' })[character] ??
      character,
  )

const selectChangedFields = (
  current: UpdateServiceOrderPayload,
  initial: UpdateServiceOrderPayload,
): UpdateServiceOrderPayload =>
  Object.fromEntries(
    (Object.keys(current) as Array<keyof UpdateServiceOrderPayload>)
      .filter((field) => JSON.stringify(current[field]) !== JSON.stringify(initial[field]))
      .map((field) => [field, current[field]]),
  ) as UpdateServiceOrderPayload

function ItemProductChoice({ options, onSelect }: { options: { id: string; name: string }[]; onSelect: (id: string) => void }) {
  const [value, setValue] = useState('')
  return <SearchSelect label="Producto" placeholder="Selecciona un producto" value={value} options={options} searchable allowClear={false} onSelect={option => { setValue(option?.id ?? ''); onSelect(option?.id ?? '') }} />
}

export default function ServiceOrdersPage() {
  const role = getSession()?.role
  const isAdmin = role === 'admin'
  const isReceptionist = role === 'receptionist'
  const isTechnician = role === 'technician'
  const canCreate = hasCapability(role, 'create_orders')
  const canCancel = hasCapability(role, 'cancel_orders')
  const [orders, setOrders] = useState<ServiceOrder[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [technicians, setTechnicians] = useState<Technician[]>([])
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('loading')
  const [errorMessage, setErrorMessage] = useState('')
  const [query, setQuery] = useState('')
  const [requestedPage, setRequestedPage] = useState(1)
  const [printerRefreshKey, setPrinterRefreshKey] = useState(0)
  const [statusFilter, setStatusFilter] = useState<ServiceOrderStatus | 'all'>('all')
  const [statusChangingId, setStatusChangingId] = useState<string | null>(null)
  const [panelOpen, setPanelOpen] = useState(false)
  const [quickCustomerOpen, setQuickCustomerOpen] = useState(false)
  const [formState, setFormState] = useState<ServiceOrderFormState>(emptyOrder)
  const [deviceTypeError, setDeviceTypeError] = useState('')
  const [selectedOrder, setSelectedOrder] = useState<ServiceOrder | null>(null)
  const isEditing = Boolean(selectedOrder)
  const [isSaving, setIsSaving] = useState(false)

  const selectedStatus = selectedOrder?.status ?? 'pending'
  const canEditIntake = !isEditing
    ? canCreate
    : isAdmin || (isReceptionist && selectedStatus === 'pending')
  const canEditManagement = !isEditing
    ? canCreate
    : isAdmin ||
      (isReceptionist && ['pending', 'in_progress', 'waiting_parts'].includes(selectedStatus))
  const activeTechnicians = technicians.filter(technician => technician.isActive !== false)
  const singleTechnicianId = activeTechnicians.length === 1 ? activeTechnicians[0].id ?? activeTechnicians[0]._id ?? '' : ''
  const effectiveTechnicianId = formState.technicianId || (canEditManagement ? singleTechnicianId : '')
  const today = todayInChile()
  const originalDeliveryDate = toCalendarDateInput(selectedOrder?.estimatedDelivery)
  const keepingHistoricalDate = Boolean(selectedOrder && originalDeliveryDate && originalDeliveryDate < today && formState.estimatedDelivery === originalDeliveryDate)
  const canEditTechnical =
    isEditing && (isAdmin || (isTechnician && !['completed', 'delivered', 'cancelled'].includes(selectedStatus)))
  const canEditLaborCost = isEditing && isAdmin
  const canChangeStatus =
    isEditing &&
    (isAdmin ||
      (isReceptionist && selectedStatus === 'completed') ||
      (isTechnician && (technicianStatusTransitions[selectedStatus]?.length ?? 0) > 0))
  const canSubmit = !isEditing
    ? canCreate
    : canEditIntake || canEditManagement || canEditTechnical || canEditLaborCost || canChangeStatus
  const isReadOnly = isEditing && !canSubmit

  const availableStatuses = useMemo(() => selectedOrder ? orderStatusOptions(role, selectedStatus) : [], [role, selectedOrder, selectedStatus])

  const resolveOrderId = (order: ServiceOrder) => order.id ?? order._id ?? ''
  const resolveCustomerId = (customer: Customer) => customer.id ?? customer._id ?? ''
  const resolveProductId = (product: Product) => product.id ?? product._id ?? ''
  const resolveTechnicianId = (technician: Technician) => technician.id ?? technician._id ?? ''

  const customersById = useMemo(() => {
    return customers.reduce<Record<string, Customer>>((acc, customer) => {
      const id = resolveCustomerId(customer)
      if (id) {
        acc[id] = customer
      }
      return acc
    }, {})
  }, [customers])

  const techniciansById = useMemo(() => {
    return technicians.reduce<Record<string, Technician>>((acc, technician) => {
      const id = resolveTechnicianId(technician)
      if (id) {
        acc[id] = technician
      }
      return acc
    }, {})
  }, [technicians])

  const productsById = useMemo(() => {
    return products.reduce<Record<string, Product>>((acc, product) => {
      const id = resolveProductId(product)
      if (id) {
        acc[id] = product
      }
      return acc
    }, {})
  }, [products])

  const resolveCustomerName = useCallback(
    (customerId?: string, customerName?: string) => {
      if (customerId) {
        return customersById[customerId]?.name || customerName || `Cliente desconocido (ID: ${customerId})`
      }
      return customerName || 'Cliente no disponible'
    },
    [customersById],
  )

  const resolveTechnicianName = useCallback(
    (technicianId?: string | null, technicianName?: string) =>
      technicianId
        ? techniciansById[technicianId]?.name || technicianName || `Tecnico desconocido (ID: ${technicianId})`
        : 'Sin asignar',
    [techniciansById],
  )

  const formatCurrency = (value: number) => `$${value.toLocaleString('es-CL')}`

  const addItemRow = async () => {
    if (products.length === 0) {
      void Swal.fire({
        icon: 'info',
        title: 'Sin productos',
        text: 'No hay productos disponibles para agregar.',
        confirmButtonColor: '#2c5f7c',
      })
      return
    }

    const options = products.map(product => ({ id: resolveProductId(product), name: product.name }))
    let selectedProductId = ''
    let productRoot: Root | undefined

    const result = await Swal.fire({
      title: 'Agregar item',
      html: `
        <div class="swal-form-grid">
          <div id="item-product-root" class="swal-form-field full"></div>
          <div class="swal-form-row">
            <label class="swal-form-field">
              <span>Cantidad</span>
              <input id="item-qty" class="swal2-input" type="number" min="1" value="1">
            </label>
          </div>
        </div>
      `,
      customClass: {
        popup: 'swal-form-popup service-order-item-popup',
        title: 'swal-form-title',
        htmlContainer: 'swal-form-body service-order-item-body',
        confirmButton: 'btn btn-primary swal-form-confirm',
        cancelButton: 'btn btn-secondary swal-form-cancel',
      },
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: 'Agregar',
      cancelButtonText: 'Cancelar',
      didOpen: () => {
        const host = document.getElementById('item-product-root')
        if (host) {
          productRoot = createRoot(host)
          productRoot.render(<ItemProductChoice options={options} onSelect={id => { selectedProductId = id }} />)
        }
      },
      didDestroy: () => { productRoot?.unmount() },
      preConfirm: () => {
        const qtyInput = document.getElementById('item-qty') as HTMLInputElement | null

        const productId = selectedProductId
        const quantity = Number(qtyInput?.value ?? '1')

        if (!productId) {
          Swal.showValidationMessage('Selecciona un producto.')
          return null
        }
        if (!Number.isFinite(quantity) || quantity < 1) {
          Swal.showValidationMessage('La cantidad debe ser al menos 1.')
          return null
        }

        const product = productsById[productId]
        if (!product) {
          Swal.showValidationMessage('Producto no valido.')
          return null
        }

        return {
          productId,
          productName: product.name,
          quantity,
          unitPrice: product.price,
        }
      },
    })

    if (!result.isConfirmed || !result.value) {
      return
    }

    const exists = (formState.items ?? []).some((item) => item.productId === result.value.productId)
    if (exists) {
      void Swal.fire({
        icon: 'info',
        title: 'Item duplicado',
        text: 'Este producto ya fue agregado.',
        confirmButtonColor: '#2c5f7c',
      })
      return
    }

    setFormState((prev) => ({
      ...prev,
      items: [...(prev.items ?? []), result.value],
    }))
  }

  const removeItemRow = async (index: number) => {
    const result = await Swal.fire({
      icon: 'warning',
      title: 'Eliminar item',
      text: 'Esta accion eliminara el item de la orden.',
      showCancelButton: true,
      confirmButtonText: 'Si, eliminar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#e67e22',
      cancelButtonColor: '#7f8c8d',
    })

    if (!result.isConfirmed) {
      return
    }

    setFormState((prev) => ({
      ...prev,
      items: (prev.items ?? []).filter((_, itemIndex) => itemIndex !== index),
    }))
  }

  const sanitizeItems = (items: ServiceOrderFormState['items']): ServiceOrderFormState['items'] => {
    return (items ?? []).filter((item) =>
      item.productId &&
      item.productName &&
      item.unitPrice > 0 &&
      (item.quantity ?? 1) >= 1,
    )
  }

  const normalizeUpdatePayload = useCallback(
    (state: ServiceOrderFormState, order: ServiceOrder): UpdateServiceOrderPayload => {
      const payload: UpdateServiceOrderPayload = {}
      const orderStatus = order.status ?? 'pending'

      if (isAdmin || (isReceptionist && orderStatus === 'pending')) {
        payload.customerId = trimText(state.customerId)
        payload.deviceType = normalizeDeviceType(state.deviceType)
        payload.deviceBrand = trimText(state.deviceBrand)
        payload.deviceBrandId = state.deviceBrandId ?? null
        payload.deviceModelId = state.deviceModelId ?? null
        payload.deviceModel = trimText(state.deviceModel) || null
        payload.serialNumber = trimText(state.serialNumber) || null
        payload.problemDescription = trimText(state.problemDescription)
      }

      if (
        isAdmin ||
        (isReceptionist && ['pending', 'in_progress', 'waiting_parts'].includes(orderStatus))
      ) {
        payload.technicianId = trimText(state.technicianId) || null
        payload.priority = state.priority ?? 'medium'
        payload.estimatedDelivery = trimText(state.estimatedDelivery) || null
      }

      if (isAdmin || isTechnician) {
        payload.diagnosis = trimText(state.diagnosis) || null
        payload.workDone = trimText(state.workDone) || null
        payload.items = sanitizeItems(state.items)
      }

      if (isAdmin) {
        payload.laborCost =
          state.laborCost !== undefined && !Number.isNaN(state.laborCost)
            ? Number(state.laborCost)
            : undefined
      }

      if (state.status && state.status !== orderStatus) {
        payload.status = state.status
      }

      return payload
    },
    [isAdmin, isReceptionist, isTechnician],
  )

  const initialUpdatePayload = useMemo(() => {
    if (!selectedOrder) {
      return null
    }
    const initialState: ServiceOrderFormState = {
      customerId: selectedOrder.customerId ?? '',
      technicianId: selectedOrder.technicianId ?? undefined,
      deviceType: selectedOrder.deviceType ?? '',
      deviceBrand: selectedOrder.deviceBrand ?? '',
      deviceBrandId: selectedOrder.deviceBrandId ?? null,
      deviceModelId: selectedOrder.deviceModelId ?? null,
      deviceModel: selectedOrder.deviceModel ?? undefined,
      serialNumber: selectedOrder.serialNumber ?? undefined,
      problemDescription: selectedOrder.problemDescription ?? '',
      diagnosis: selectedOrder.diagnosis ?? undefined,
      workDone: selectedOrder.workDone ?? undefined,
      status: selectedOrder.status ?? 'pending',
      priority: selectedOrder.priority ?? 'medium',
      laborCost: selectedOrder.laborCost ?? undefined,
      estimatedDelivery: toCalendarDateInput(selectedOrder.estimatedDelivery) || undefined,
      items: sanitizeItems(selectedOrder.items),
    }
    return normalizeUpdatePayload(initialState, selectedOrder)
  }, [selectedOrder, normalizeUpdatePayload])

  const isUpdateDirty = useMemo(() => {
    if (!selectedOrder || !initialUpdatePayload) {
      return false
    }
    const current = normalizeUpdatePayload({ ...formState, technicianId: effectiveTechnicianId }, selectedOrder)
    return JSON.stringify(current) !== JSON.stringify(initialUpdatePayload)
  }, [selectedOrder, initialUpdatePayload, formState, effectiveTechnicianId, normalizeUpdatePayload])

  const customerOptions = useMemo(
    () =>
      buildDynamicOptions({
        items: customers.filter((customer) => customer.isActive !== false),
        currentId: formState.customerId,
        resolveId: resolveCustomerId,
        resolveLabel: (customer) =>
          customer.rut
            ? `${customer.name} · ${formatChileanRut(customer.rut)}`
            : customer.name,
        unknownLabel: (id) =>
          selectedOrder?.customerId === id && selectedOrder.customerName
            ? selectedOrder.customerName
            : `Cliente desconocido (ID: ${id})`,
      }).sort((a, b) => a.label.localeCompare(b.label, 'es', { sensitivity: 'base', numeric: true })),
    [customers, formState.customerId, selectedOrder],
  )

  const technicianOptions = useMemo(
    () =>
      buildDynamicOptions({
        items: technicians.filter((technician) => technician.isActive !== false),
        currentId: formState.technicianId,
        resolveId: resolveTechnicianId,
        resolveLabel: (technician) => technician.name,
        unknownLabel: (id) => {
          const inactiveTechnician = techniciansById[id]
          if (inactiveTechnician?.isActive === false) {
            return `${inactiveTechnician.name} (No disponible)`
          }
          return selectedOrder?.technicianId === id && selectedOrder.technicianName
            ? selectedOrder.technicianName
            : `Tecnico desconocido (ID: ${id})`
        },
      }),
    [technicians, techniciansById, formState.technicianId, selectedOrder],
  )

  const deviceTypeSuggestions = useMemo(() => {
    const normalizedTypes = orders
      .map((order) => normalizeDeviceType(order.deviceType ?? ''))
      .filter((deviceType) => isValidDeviceType(deviceType))

    return Array.from(new Set(normalizedTypes)).sort((a, b) =>
      a.localeCompare(b, 'es'),
    )
  }, [orders])

  const filteredOrders = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    const matchingStatus = orders.filter(order => statusFilter === 'all' || (order.status ?? 'pending') === statusFilter)
    if (!normalized) {
      return matchingStatus
    }
    return matchingStatus.filter((order) => {
      const statusLabel = statusLabels[order.status ?? 'pending'].toLowerCase()
      const priorityLabel = priorityLabels[order.priority ?? 'medium'].toLowerCase()
      const customerName = resolveCustomerName(order.customerId, order.customerName).toLowerCase()
      const customerRut = customersById[order.customerId]?.rut?.toLowerCase() ?? ''
      const technicianName = resolveTechnicianName(order.technicianId, order.technicianName).toLowerCase()
      return (
        (order.orderNumber ?? '').toLowerCase().includes(normalized) ||
        order.customerId.toLowerCase().includes(normalized) ||
        customerName.includes(normalized) ||
        customerRut.includes(normalized) ||
        order.deviceType.toLowerCase().includes(normalized) ||
        order.deviceBrand.toLowerCase().includes(normalized) ||
        technicianName.includes(normalized) ||
        statusLabel.includes(normalized) ||
          priorityLabel.includes(normalized)
      )
    })
  }, [orders, query, statusFilter, customersById, resolveCustomerName, resolveTechnicianName])

  const pagination = paginate(filteredOrders, requestedPage)

  const itemsTotal = useMemo(() => {
    return (formState.items ?? []).reduce((sum, item) => {
      const quantity = item.quantity ?? 1
      return sum + item.unitPrice * quantity
    }, 0)
  }, [formState.items])

  const [exporting, setExporting] = useState(false)
  const exportInProgress = useRef(false)
  const mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  const exportOrders = async () => {
    if (status !== 'idle' || !filteredOrders.length || exportInProgress.current) return
    exportInProgress.current = true
    setExporting(true)
    const finish = startLoadingAlert('Preparando Excel…')
    try {
      const { createServiceOrdersExcel, downloadServiceOrdersExcel } = await import('../utils/serviceOrdersExcel.ts')
      const file = await createServiceOrdersExcel(filteredOrders.map(order => ({ ...order,
        customerName: customersById[order.customerId]?.name || order.customerName || 'Cliente no disponible',
        technicianName: (order.technicianId ? techniciansById[order.technicianId]?.name || order.technicianName : undefined) || 'Sin asignar',
      })), { search: query, state: statusFilter === 'all' ? 'Todos los estados' : statusLabels[statusFilter] })
      if (mounted.current) downloadServiceOrdersExcel(file)
    } catch (error) {
      finish()
      if (mounted.current) await Swal.fire({ icon: 'error', title: 'No se pudo exportar', text: error instanceof Error ? error.message : 'Intenta nuevamente.', confirmButtonColor: '#2c5f7c' })
    } finally {
      finish()
      exportInProgress.current = false
      if (mounted.current) setExporting(false)
    }
  }

  const loadOrders = useCallback((signal?: AbortSignal, bypassCache = false) => {
    return loadOrderResources(isTechnician, signal, bypassCache).then(data => {
      if (signal?.aborted) return
      setOrders(data.orders)
      setProducts(data.products)
      setCustomers(data.customers)
      setTechnicians(data.technicians)
      setStatus('idle')
    }, (error: unknown) => {
      if (signal?.aborted) return
      setErrorMessage(error instanceof Error ? error.message : 'No fue posible cargar las órdenes de servicio.')
      setStatus('error')
    })
  }, [isTechnician])

  const refreshOrders = () => {
    setStatus('loading')
    setErrorMessage('')
    void loadOrders(undefined, true)
  }

  const openCreatePanel = () => {
    setSelectedOrder(null)
    setFormState({ ...emptyOrder, technicianId: singleTechnicianId, estimatedDelivery: todayInChile(), items: [] })
    setDeviceTypeError('')
    setPanelOpen(true)
  }

  const openEditPanel = (order: ServiceOrder) => {
    setSelectedOrder(order)
    setFormState({
      customerId: order.customerId ?? '',
      technicianId: order.technicianId ?? '',
      deviceType: order.deviceType ?? '',
      deviceBrand: order.deviceBrand ?? '',
      deviceBrandId: order.deviceBrandId ?? null,
      deviceModelId: order.deviceModelId ?? null,
      deviceModel: order.deviceModel ?? '',
      serialNumber: order.serialNumber ?? '',
      problemDescription: order.problemDescription ?? '',
      status: order.status ?? 'pending',
      priority: order.priority ?? 'medium',
      diagnosis: order.diagnosis ?? '',
      workDone: order.workDone ?? '',
      laborCost: order.laborCost,
      estimatedDelivery: toCalendarDateInput(order.estimatedDelivery),
      items: order.items ?? [],
    })
    setDeviceTypeError('')
    setPanelOpen(true)
  }

  const closePanel = useCallback(() => {
    setQuickCustomerOpen(false)
    setPanelOpen(false)
    setSelectedOrder(null)
    setFormState(emptyOrder)
    setDeviceTypeError('')
  }, [])

  useEffect(() => {
    if (!panelOpen) {
      return
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !quickCustomerOpen) {
        closePanel()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [panelOpen, quickCustomerOpen, closePanel])

  const handleQuickCustomerCreate = async (payload: CustomerPayload) => {
    const result = await createOrReuseCustomer(payload, true)
    if (!result) return
    const customerId = resolveCustomerId(result.customer)
    if (!customerId) {
      throw new Error('El cliente fue creado, pero la API no devolvió su identificador.')
    }

    setCustomers(previous => [result.customer, ...previous.filter(customer => resolveCustomerId(customer) !== customerId)])
    setFormState((previous) => ({ ...previous, customerId }))
    setQuickCustomerOpen(false)
    await Swal.fire({
      toast: true,
      position: 'top-end',
      icon: 'success',
      title: result.created ? 'Cliente creado y seleccionado.' : 'Cliente existente seleccionado.',
      showConfirmButton: false,
      timer: 2500,
    })
  }

  const handleSubmit: ComponentProps<'form'>['onSubmit'] = async (event) => {
    event.preventDefault()
    const normalizedDeviceType = normalizeDeviceType(formState.deviceType)
    if (!isValidDeviceType(normalizedDeviceType)) {
      setDeviceTypeError('Ingresa solo una palabra en categoria (sin espacios ni simbolos).')
      void Swal.fire({
        icon: 'warning',
        title: 'Categoria invalida',
        text: 'Ingresa solo una palabra para la categoria del equipo. Ejemplos: CELULAR, NOTEBOOK, MAC.',
        confirmButtonColor: '#2c5f7c',
      })
      return
    }

    setDeviceTypeError('')
    setFormState((prev) => ({ ...prev, deviceType: normalizedDeviceType }))
    setIsSaving(true)

    try {
        if (selectedOrder) {
          const newStatus = formState.status ?? 'pending'
          const oldStatus = selectedOrder.status ?? 'pending'
          const isChangingToFinalState =
            ['delivered', 'cancelled'].includes(newStatus) && newStatus !== oldStatus

          if (isChangingToFinalState) {
            const result = await Swal.fire({
              icon: 'warning',
              title: 'Confirmar cambio de estado',
              text: `Estas a punto de cambiar el estado a "${statusLabels[newStatus]}". Una vez guardado, la orden no podra ser editada. ¿Deseas continuar?`,
              showCancelButton: true,
              confirmButtonText: 'Si, continuar',
              cancelButtonText: 'Cancelar',
              confirmButtonColor: '#2c5f7c',
              cancelButtonColor: '#e67e22',
            })

            if (!result.isConfirmed) {
              setIsSaving(false)
              return
            }
          }

          const orderId = resolveOrderId(selectedOrder)
          if (!orderId) {
            await Swal.fire({
              icon: 'error',
              title: 'Operacion fallida',
              text: 'No fue posible identificar la orden seleccionada.',
              confirmButtonColor: '#2c5f7c',
            })
            return
          }

        const currentPayload = normalizeUpdatePayload({ ...formState, technicianId: effectiveTechnicianId }, selectedOrder)
        const payload = selectChangedFields(currentPayload, initialUpdatePayload ?? {})
        const updated = await serviceOrdersApi.update(orderId, payload)
        setOrders((prev) =>
          prev.map((item) =>
            resolveOrderId(item) === orderId ? { ...item, ...updated } : item,
          ),
        )
        await Swal.fire({
          icon: 'success',
          title: 'Orden actualizada',
          text: 'Los datos fueron guardados correctamente.',
          confirmButtonColor: '#2c5f7c',
        })
      } else {
        const payload: CreateServiceOrderPayload = {
          customerId: trimText(formState.customerId),
          technicianId: trimText(effectiveTechnicianId) || undefined,
          deviceType: normalizedDeviceType,
          deviceBrand: trimText(formState.deviceBrand),
          deviceBrandId: formState.deviceBrandId || undefined,
          deviceModelId: formState.deviceModelId || undefined,
          deviceModel: trimText(formState.deviceModel) || undefined,
          serialNumber: trimText(formState.serialNumber) || undefined,
          problemDescription: trimText(formState.problemDescription),
          priority: formState.priority ?? 'medium',
          estimatedDelivery: trimText(formState.estimatedDelivery) || undefined,
          ...(isAdmin ? { items: sanitizeItems(formState.items) } : {}),
        }
        const created = await serviceOrdersApi.create(payload)
        setOrders((prev) => [created.order, ...prev])
        
        const printerProfile = await selectPrintProfile(
          created.order.orderNumber,
          true,
          resolveCustomerName(created.order.customerId, created.order.customerName),
          refreshPrinterStatus,
        )

        if (printerProfile) {
          const orderId = resolveOrderId(created.order)
          if (orderId) {
            await executePrint(orderId, printerProfile)
          }
        }
      }
      closePanel()
    } catch (error) {
      const message = error instanceof Error ? error.message : 'No fue posible guardar la orden.'
      void Swal.fire({
        icon: 'error',
        title: 'Operacion fallida',
        text: message,
        confirmButtonColor: '#2c5f7c',
      })
    } finally {
      setIsSaving(false)
    }
  }

  const refreshPrinterStatus = () => setPrinterRefreshKey(key => key + 1)

  const handlePrint = async (order: ServiceOrder) => {
    const printerProfile = await selectPrintProfile(
      order.orderNumber,
      false,
      resolveCustomerName(order.customerId, order.customerName),
      refreshPrinterStatus,
    )
    if (!printerProfile) {
      return
    }

    const orderId = resolveOrderId(order)
    if (!orderId) {
      void Swal.fire({
        icon: 'error',
        title: 'Operacion fallida',
        text: 'No fue posible identificar la orden.',
        confirmButtonColor: '#2c5f7c',
      })
      return
    }

    await executePrint(orderId, printerProfile)
  }

  const handleCancel = async (order: ServiceOrder) => {
    const result = await Swal.fire({
      icon: 'warning',
      title: 'Cancelar orden',
      text: `Se cancelara la orden ${order.orderNumber ?? ''} y se devolveran sus repuestos al stock.`,
      showCancelButton: true,
      confirmButtonText: 'Si, cancelar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#e67e22',
      cancelButtonColor: '#7f8c8d',
    })

    if (!result.isConfirmed) {
      return
    }

    const orderId = resolveOrderId(order)
    if (!orderId) {
      void Swal.fire({
        icon: 'error',
        title: 'Operacion fallida',
        text: 'No fue posible identificar la orden.',
        confirmButtonColor: '#2c5f7c',
      })
      return
    }

    try {
      const cancelledOrder = await serviceOrdersApi.cancel(orderId)
      setOrders((prev) =>
        prev.map((item) =>
          resolveOrderId(item) === orderId
            ? { ...item, ...cancelledOrder }
            : item,
        ),
      )
      void Swal.fire({
        icon: 'success',
        title: 'Orden cancelada',
        text: 'La orden fue cancelada y el stock asociado fue restaurado.',
        confirmButtonColor: '#2c5f7c',
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'No fue posible cancelar la orden.'
      void Swal.fire({
        icon: 'error',
        title: 'Operacion fallida',
        text: message,
        confirmButtonColor: '#2c5f7c',
      })
    }
  }

  const handleStatusChange = async (order: ServiceOrder) => {
    const orderId = resolveOrderId(order)
    const current = order.status ?? 'pending'
    const choices = orderStatusOptions(role, current).filter(value => value !== current)
    if (!orderId || !choices.length || statusChangingId) return
    setStatusChangingId(orderId)
    try {
      const result = await Swal.fire<ServiceOrder>({
        title: 'Cambiar estado de la OT',
        html: `<strong>${escapeHtml(order.orderNumber || 'Orden de servicio')}</strong><br>Estado actual: ${statusLabels[current]}<br><small>Al completar o entregar la orden, se limitará su edición según tu rol.</small>`,
        input: 'select',
        inputOptions: Object.fromEntries(choices.map(value => [value, statusLabels[value]])),
        inputPlaceholder: 'Selecciona el nuevo estado',
        inputLabel: 'Nuevo estado',
        inputValidator: value => value ? undefined : 'Selecciona el nuevo estado.',
        showCancelButton: true,
        confirmButtonText: 'Guardar estado',
        cancelButtonText: 'Volver',
        showLoaderOnConfirm: true,
        allowOutsideClick: () => !Swal.isLoading(),
        preConfirm: async (value: string) => {
          try {
            return await serviceOrdersApi.update(orderId, { status: value as ServiceOrderStatus })
          } catch (error) {
            Swal.showValidationMessage(error instanceof Error ? error.message : 'No se pudo actualizar el estado.')
            return false
          }
        },
      })
      if (result.isConfirmed && result.value) {
        const updated = result.value
        setOrders(previous => previous.map(item => resolveOrderId(item) === orderId ? { ...item, ...updated } : item))
        void Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Estado actualizado', timer: 1800, showConfirmButton: false })
      }
    } finally {
      setStatusChangingId(null)
    }
  }

  const handlePermanentDelete = async (order: ServiceOrder) => {
    const orderId = resolveOrderId(order)
    if (!orderId) {
      void Swal.fire({
        icon: 'error',
        title: 'Operacion fallida',
        text: 'No fue posible identificar la orden.',
        confirmButtonColor: '#2c5f7c',
      })
      return
    }

    const result = await Swal.fire({
      icon: 'error',
      title: 'Eliminar orden definitivamente',
      html: `La orden <strong>${escapeHtml(order.orderNumber ?? orderId)}</strong> sera borrada fisicamente.<br><br>Esta accion no se puede deshacer. El evento y los datos principales quedaran registrados en auditoria.`,
      showCancelButton: true,
      confirmButtonText: 'Si, eliminar definitivamente',
      cancelButtonText: 'Conservar orden',
      confirmButtonColor: '#e74c3c',
      cancelButtonColor: '#7f8c8d',
      focusCancel: true,
    })

    if (!result.isConfirmed) {
      return
    }

    try {
      await serviceOrdersApi.deletePermanent(orderId)
      setOrders((prev) => prev.filter((item) => resolveOrderId(item) !== orderId))
      void Swal.fire({
        icon: 'success',
        title: 'Orden eliminada',
        text: 'La orden fue eliminada definitivamente y la accion quedo registrada.',
        confirmButtonColor: '#2c5f7c',
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'No fue posible eliminar la orden.'
      void Swal.fire({
        icon: 'error',
        title: 'Operacion fallida',
        text: message,
        confirmButtonColor: '#2c5f7c',
      })
    }
  }

  useEffect(() => {
    const abort = new AbortController()
    void loadOrders(abort.signal)
    return () => abort.abort()
  }, [loadOrders])

  return (
    <AdminLayout
      title={isTechnician ? 'Mis ordenes de servicio' : 'Ordenes de servicio'}
      subtitle={
        isTechnician
          ? 'Consulta y actualiza el trabajo tecnico de las ordenes que tienes asignadas.'
          : 'Administra el ciclo de atencion, prioridad y estado de cada orden.'
      }
      actionLabel={canCreate ? 'Nueva orden' : undefined}
      onAction={canCreate ? openCreatePanel : undefined}
      actionFooter={<PrinterStatusIndicator refreshKey={printerRefreshKey} />}
    >
      <div className="admin-toolbar">
        <label className="search-field">
          <span>Buscar</span>
          <input
            type="search"
            placeholder="Folio, cliente, equipo o estado"
            value={query}
            onChange={(event) => { setQuery(event.target.value); setRequestedPage(1) }}
          />
        </label>
        <div className="order-toolbar-actions">
        <button className="btn btn-secondary" type="button" disabled={status !== 'idle' || exporting || !filteredOrders.length} onClick={() => { void exportOrders() }}>
          {exporting ? 'Preparando Excel…' : `Exportar a Excel (${filteredOrders.length})`}
        </button>
        <button className="btn btn-ghost" type="button" disabled={status === 'loading'} onClick={refreshOrders}>
          <span aria-hidden="true">↻</span> Actualizar
        </button>
        </div>
      </div>

      <div className="order-state-filters" role="group" aria-label="Filtrar por estado de la OT">
        <span className="order-state-filters-label">Estado</span>
        {(['all', ...Object.keys(statusLabels)] as (ServiceOrderStatus | 'all')[]).map(value => {
          const count = value === 'all' ? orders.length : orders.filter(order => (order.status ?? 'pending') === value).length
          const label = value === 'all' ? 'Todas' : statusLabels[value]
          return <button key={value} type="button" className={`order-state-filter${statusFilter === value ? ' is-selected' : ''}`} aria-pressed={statusFilter === value} aria-label={`${label}: ${count} órdenes`} onClick={() => { setStatusFilter(value); setRequestedPage(1) }}><span>{label}</span><span className="order-state-count">{count}</span></button>
        })}
      </div>

      {status === 'loading' && (
        <ListLoadingState label="Cargando órdenes de servicio..." />
      )}

      {status === 'error' && (
        <div className="state-card state-error">
          <p>{errorMessage}</p>
          <button className="btn btn-secondary" type="button" onClick={refreshOrders}>
            Reintentar
          </button>
        </div>
      )}

      {status === 'idle' && filteredOrders.length === 0 && (
        <div className="state-card">
          <p>{orders.length ? 'No hay órdenes que coincidan con los filtros.' : isTechnician ? 'No tienes ordenes asignadas.' : 'No hay ordenes de servicio activas.'}</p>
          {orders.length > 0 && <button className="btn btn-ghost" type="button" onClick={() => { setQuery(''); setStatusFilter('all'); setRequestedPage(1) }}>Limpiar filtros</button>}
          {canCreate && !orders.length && <button className="btn btn-secondary" type="button" onClick={openCreatePanel}>
            Crear primera orden
          </button>}
        </div>
      )}

      {status === 'idle' && filteredOrders.length > 0 && (
        <div className="table-card service-orders-table">
          <table>
            <thead>
              <tr>
                <th>Creacion</th>
                <th className="col-order">Orden</th>
                <th>Equipo</th>
                <th className="col-status">Estado</th>
                <th>Prioridad</th>
                <th>Total</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {pagination.items.map((order) => (
                <tr key={resolveOrderId(order) || `${order.customerId}-${order.deviceType}`}>
                  <td className="cell-date">{formatChileDate(order.createdAt)}</td>
                  <td className="col-order">
                    <div className="cell-title order-number">{order.orderNumber || 'Sin folio'}</div>
                    <span className="cell-subtitle">
                      {resolveCustomerName(order.customerId, order.customerName)}
                    </span>
                  </td>
                  <td>
                    <div className="cell-title">{order.deviceType}</div>
                    <span className="cell-subtitle">{order.deviceBrand}</span>
                  </td>
                  <td className="col-status">
                    {orderStatusOptions(role, order.status ?? 'pending').some(value => value !== (order.status ?? 'pending')) ? (
                      <button type="button" className={`order-state order-state--${order.status ?? 'pending'} order-state-editable`} disabled={Boolean(statusChangingId)} onClick={() => { void handleStatusChange(order) }} aria-label={`Cambiar estado de ${order.orderNumber || 'la orden'}. Estado actual: ${statusLabels[order.status ?? 'pending']}`} title="Cambiar estado de la orden">
                        <span className="order-state-dot" aria-hidden="true" />{statusLabels[order.status ?? 'pending']}<span aria-hidden="true">▾</span>
                      </button>
                    ) : <span className={`order-state order-state--${order.status ?? 'pending'}`}><span className="order-state-dot" aria-hidden="true" />{statusLabels[order.status ?? 'pending']}</span>}

                  </td>
                  <td>{priorityLabels[order.priority ?? 'medium']}</td>
                  <td>${(order.totalCost ?? 0).toLocaleString('es-CL')}</td>
                  <td>
                    <div className="row-actions">
                      {['delivered', 'cancelled'].includes(order.status ?? 'pending') ? (
                        <button
                          className="btn btn-ghost btn-small btn-icon"
                          type="button"
                          onClick={() => openEditPanel(order)}
                          aria-label="Ver orden"
                          title="Ver"
                        >
                          <ActionIcon name="view" />
                        </button>
                      ) : (
                        <button
                          className="btn btn-ghost btn-small btn-icon"
                          type="button"
                          onClick={() => openEditPanel(order)}
                          aria-label="Editar orden"
                          title="Editar"
                        >
                          <ActionIcon name="edit" />
                        </button>
                      )}
                      <button
                        className="btn btn-ghost btn-small btn-icon"
                        type="button"
                        onClick={() => handlePrint(order)}
                        aria-label="Imprimir orden"
                        title="Imprimir documento"
                      >
                        <ActionIcon name="print" />
                      </button>
                      {canCancel &&
                        !['delivered', 'cancelled'].includes(order.status ?? 'pending') && (
                          <button
                            className="btn btn-secondary btn-small btn-icon"
                            type="button"
                            onClick={() => handleCancel(order)}
                            aria-label="Cancelar orden"
                            title="Cancelar"
                          >
                            <ActionIcon name="disable" />
                          </button>
                        )}
                      {isAdmin && (
                        <button
                          className="btn btn-danger btn-small btn-icon"
                          type="button"
                          onClick={() => handlePermanentDelete(order)}
                          aria-label="Eliminar orden definitivamente"
                          title="Eliminar definitivamente"
                        >
                          <ActionIcon name="delete" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {status === 'idle' && filteredOrders.length > 0 && (
        <nav className="order-pagination" aria-label="Paginación de órdenes">
          <span aria-live="polite">Mostrando {pagination.first}–{pagination.last} de {filteredOrders.length} órdenes</span>
          <div className="order-pagination-controls">
            <button className="btn btn-ghost btn-small" type="button" disabled={pagination.page === 1} onClick={() => setRequestedPage(pagination.page - 1)}>Anterior</button>
            <span>Página {pagination.page} de {pagination.totalPages}</span>
            <button className="btn btn-ghost btn-small" type="button" disabled={pagination.page === pagination.totalPages} onClick={() => setRequestedPage(pagination.page + 1)}>Siguiente</button>
          </div>
        </nav>
      )}

      {panelOpen && (
        <div className="modal-overlay" role="dialog" aria-modal="true" onClick={closePanel}>
          <div className="modal modal-lg" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2>
                  {isReadOnly
                    ? 'Detalle de la orden'
                    : isEditing
                      ? 'Seguimiento de la orden'
                      : 'Ingreso de equipo'}
                </h2>
                <p>
                  {isReadOnly
                    ? 'Esta orden esta finalizada y se muestra en modo de consulta.'
                    : isEditing
                      ? 'Actualiza el avance tecnico, los repuestos, los servicios y los costos.'
                      : 'Registra al cliente, el equipo recibido y la falla informada.'}
                </p>
              </div>
              <button className="btn btn-secondary" type="button" onClick={closePanel}>
                Cerrar
              </button>
            </div>
            <form className="modal-form-wrapper" onSubmit={handleSubmit}>
              <div className="modal-scroll-area">
                <fieldset className="form-section">
                  <legend>Datos de recepcion</legend>
                  <p className="form-section-help">
                    {isEditing
                      ? 'Estos datos corresponden al ingreso original del equipo.'
                      : 'Identifica al cliente y describe el equipo que queda en el servicio tecnico.'}
                  </p>
                  <div className="form-grid">
                    <SearchSelect label="Cliente" placeholder="Selecciona un cliente" value={formState.customerId} selectedName={customerOptions.find(customer => customer.id === formState.customerId)?.label} options={customerOptions.map(customer => ({ id: customer.id, name: customer.label, searchText: `${customer.label} ${(customersById[customer.id]?.rut ?? '').replace(/[^0-9kK]/g, '')}` }))} required disabled={!canEditIntake} onSelect={customer => { if (customer) setFormState(previous => ({ ...previous, customerId: customer.id })) }} labelAction={!isEditing && canCreate ? <button className="btn btn-ghost btn-small" type="button" onClick={() => setQuickCustomerOpen(true)}>+ Nuevo cliente</button> : undefined} />
                    <label className="field">
                      <span>Categoria o tipo de equipo</span>
                      <input
                        type="text"
                        list="device-type-suggestions"
                        value={formState.deviceType}
                        onChange={(event) => {
                          setFormState((prev) => ({ ...prev, deviceType: event.target.value, deviceBrandId: null, deviceModelId: null }))
                          if (deviceTypeError) {
                            setDeviceTypeError('')
                          }
                        }}
                        onBlur={() => {
                          const normalizedValue = normalizeDeviceType(formState.deviceType)
                          setFormState((prev) => ({ ...prev, deviceType: normalizedValue }))
                          if (!isValidDeviceType(normalizedValue)) {
                            setDeviceTypeError('Ingresa solo una palabra en categoria (sin espacios ni simbolos).')
                            return
                          }
                          setDeviceTypeError('')
                        }}
                        placeholder="Ej. Celular, notebook, monitor"
                        required
                        disabled={!canEditIntake}
                      />
                      {deviceTypeError && <small className="field-error">{deviceTypeError}</small>}
                      <datalist id="device-type-suggestions">
                        {deviceTypeSuggestions.map((deviceType) => (
                          <option key={deviceType} value={deviceType} />
                        ))}
                      </datalist>
                    </label>
                    <DeviceSelector
                      key={selectedOrder ? resolveOrderId(selectedOrder) : 'new'}
                      deviceType={formState.deviceType}
                      deviceBrand={formState.deviceBrand}
                      deviceModel={formState.deviceModel}
                      deviceBrandId={formState.deviceBrandId}
                      deviceModelId={formState.deviceModelId}
                      disabled={!canEditIntake}
                      onChange={(values) => setFormState((previous) => ({ ...previous, ...values, deviceModel: values.deviceModel ?? '' }))}
                    />
                    <label className="field field-full">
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
                    <label className="field field-full">
                      <span>Falla informada por el cliente</span>
                      <textarea
                        rows={3}
                        value={formState.problemDescription}
                        onChange={(event) =>
                          setFormState((prev) => ({ ...prev, problemDescription: event.target.value }))
                        }
                        required
                        disabled={!canEditIntake}
                      />
                    </label>
                  </div>
                </fieldset>

                <fieldset className="form-section">
                  <legend>{isEditing ? 'Gestion de la orden' : 'Gestion inicial'}</legend>
                  <p className="form-section-help">
                    {isEditing
                      ? 'Administra responsable, prioridad, avance y fecha comprometida.'
                      : 'Define la prioridad, el responsable y la fecha estimada de entrega.'}
                  </p>
                  <div className="form-grid">
                    {isEditing && (
                      <label className="field">
                        <span>Estado</span>
                        <select
                          value={formState.status ?? 'pending'}
                          onChange={(event) =>
                            setFormState((prev) => ({
                              ...prev,
                              status: event.target.value as ServiceOrderStatus,
                            }))
                          }
                          disabled={!canChangeStatus}
                        >
                          {availableStatuses.map((statusValue) => (
                            <option key={statusValue} value={statusValue}>
                              {statusLabels[statusValue]}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    <div className="field">
                      <span id="order-priority-label">Prioridad</span>
                      <div className="priority-checks" role="radiogroup" aria-labelledby="order-priority-label">
                        {Object.entries(priorityLabels).map(([value, label]) => (
                          <label key={value} className={(formState.priority ?? 'medium') === value ? 'is-selected' : ''}>
                            <input type="radio" name="order-priority" value={value} checked={(formState.priority ?? 'medium') === value} disabled={!canEditManagement} onChange={() => setFormState(previous => ({ ...previous, priority: value as ServiceOrderPriority }))} />
                            <span>{label}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                    <SearchSelect label="Técnico asignado" placeholder="Selecciona un técnico" value={effectiveTechnicianId} selectedName={technicianOptions.find(technician => technician.id === effectiveTechnicianId)?.label} options={technicianOptions.map(technician => ({ id: technician.id, name: technician.label }))} disabled={!canEditManagement} emptyLabel="Sin asignar" allowClear={activeTechnicians.length !== 1} onSelect={technician => setFormState(previous => ({ ...previous, technicianId: technician?.id ?? '' }))} />
                    <label className="field">
                      <span>Fecha estimada</span>
                      <input
                        type="date"
                        min={keepingHistoricalDate ? undefined : today}
                        onInvalid={(event) => { event.preventDefault(); void Swal.fire({ icon: 'warning', title: 'Fecha inválida', text: 'La fecha estimada no puede ser anterior a hoy.' }) }}
                        value={formState.estimatedDelivery ?? ''}
                        onChange={(event) =>
                          setFormState((prev) => ({
                            ...prev,
                            estimatedDelivery: event.target.value,
                          }))
                        }
                        disabled={!canEditManagement}
                      />
                    </label>
                  </div>
                </fieldset>

                {isEditing && (
                  <fieldset className="form-section">
                    <legend>Trabajo tecnico y costos</legend>
                    <p className="form-section-help">
                      Registra el diagnostico, el trabajo realizado y los items utilizados.
                    </p>
                    <div className="form-grid">
                      <label className="field field-full">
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
                      <label className="field field-full">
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
                        <span>Costo mano de obra</span>
                        <input
                          type="number"
                          min="0"
                          value={formState.laborCost ?? ''}
                          onChange={(event) => {
                            const value = event.target.value
                            setFormState((prev) => ({
                              ...prev,
                              laborCost: value === '' ? undefined : Number(value),
                            }))
                          }}
                          disabled={!canEditLaborCost}
                        />
                      </label>
                    </div>
                  </fieldset>
                )}
              </div>
              <div className="form-actions modal-footer-actions">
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
                <button className="btn btn-secondary" type="button" onClick={closePanel}>
                  {isReadOnly ? 'Cerrar' : 'Cancelar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {panelOpen && quickCustomerOpen && (
        <QuickCustomerForm
          onCreate={handleQuickCustomerCreate}
          onClose={() => setQuickCustomerOpen(false)}
        />
      )}
    </AdminLayout>
  )
}
