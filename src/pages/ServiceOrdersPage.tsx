import { useLocation, useNavigate } from 'react-router-dom'
import { customDeviceTypeMaxLength, deviceTypeChoiceFor, normalizeDeviceType } from './service-orders/deviceTypes.ts'
import SearchSelect from '../components/SearchSelect.tsx'
import { withoutAccents } from '../ui/withoutAccents.ts'
import PrinterStatusIndicator from '../components/PrinterStatusIndicator.tsx'
import { createOrReuseCustomer } from './customers/createOrReuseCustomer.ts'
import { loadOrderResources } from '../api/orderResources.ts'
import { confirmCreatedOrder, executePrint, selectPrintProfile, showOrderProgress } from './service-orders/orderReceipt.tsx'
import { createRoot, type Root } from 'react-dom/client'
import OrderItemFields, { type OrderItemFieldError } from './service-orders/OrderItemFields.tsx'
import { maxOrderItemQuantity } from './service-orders/orderItemQuantity.ts'
import { orderStatusLabels as statusLabels, orderStatusOptions, technicianStatusTransitions } from '../utils/orderStatusOptions.ts'
import ListLoadingState from '../components/ListLoadingState.tsx'
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, type ComponentProps, type MouseEventHandler } from 'react'
import Swal, { showOrderSuccess } from '../ui/alerts.ts'
import ActionIcon from '../components/ActionIcon.tsx'
import AdminLayout from '../components/AdminLayout.tsx'
import { serviceOrdersApi } from '../api/serviceOrdersApi.ts'
import type {
  CreateServiceOrderPayload,
  ServiceOrder,
  ServiceOrderListFilters,
  ServiceOrderListPage,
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
import OrderDialog from './service-orders/OrderDialog.tsx'
import OrderForm, { type ServiceOrderFormState } from './service-orders/OrderForm.tsx'
import OrdersTable from './service-orders/OrdersTable.tsx'
import { confirmDraftDiscard } from './service-orders/confirmDraftDiscard.ts'
import {
  todayInChile,
  toCalendarDateInput,
} from '../utils/chileDateTime.ts'
import { formatChileanRut } from '../utils/chileanRut.ts'


const emptyOrder: ServiceOrderFormState = {
  customerId: '',
  technicianId: '',
  deviceType: 'CELULAR',
  deviceTypeChoice: 'CELULAR',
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

const historyMonthFormatter = new Intl.DateTimeFormat('es-CL', {
  month: 'long', year: 'numeric', timeZone: 'UTC',
})

const historyMonthLabel = (month: string) =>
  withoutAccents(historyMonthFormatter.format(new Date(`${month}-01T00:00:00Z`)))

export default function ServiceOrdersPage() {
  const role = getSession()?.role
  const isAdmin = role === 'admin'
  const isReceptionist = role === 'receptionist'
  const isTechnician = role === 'technician'
  const location = useLocation()
  const navigate = useNavigate()
  const createButton = useRef<HTMLButtonElement>(null)
  const canCreate = hasCapability(role, 'create_orders')
  const canCancel = hasCapability(role, 'cancel_orders')
  const [orderPage, setOrderPage] = useState<ServiceOrderListPage | null>(null)
  const [customers, setCustomers] = useState<Customer[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [technicians, setTechnicians] = useState<Technician[]>([])
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('loading')
  const creating = useRef(false)
  const [recentId, setRecentId] = useState('')
  const hasOrderPage = Boolean(orderPage)
  useEffect(() => {
    if (!recentId || !hasOrderPage) return
    const timer = window.setTimeout(() => setRecentId(''), 5000)
    return () => window.clearTimeout(timer)
  }, [recentId, hasOrderPage])

  const [reloadAttempt, setReloadAttempt] = useState(0)
  const [view, setView] = useState<ServiceOrderListFilters['view']>('work')
  const [historyMonth, setHistoryMonth] = useState('')
  const [query, setQuery] = useState('')
  const lastReload = useRef(0)
  const isHistory = view === 'history'
  const [requestedPage, setRequestedPage] = useState(1)
  const [printerRefreshKey, setPrinterRefreshKey] = useState(0)
  const [statusFilter, setStatusFilter] = useState<ServiceOrderStatus | 'all'>('all')
  const [statusChangingId, setStatusChangingId] = useState<string | null>(null)
  const [statusSavingId, setStatusSavingId] = useState<string | null>(null)
  const statusChangeInProgress = useRef(false)
  const [panelOpen, setPanelOpen] = useState(false)
  const [quickCustomerOpen, setQuickCustomerOpen] = useState(false)
  const [formState, setFormState] = useState<ServiceOrderFormState>(emptyOrder)
  const initialDraft = useRef<ServiceOrderFormState>(emptyOrder)
  const [orderOpener, setOrderOpener] = useState<HTMLElement | null>(null)
  const [customerOpener, setCustomerOpener] = useState<HTMLElement | null>(null)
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
    (customerId?: string, customerName?: string) =>
      (customerId ? customersById[customerId]?.name?.trim() : undefined) ||
      customerName?.trim() ||
      'Cliente no disponible',
    [customersById],
  )

  const addItemRow = async () => {
    if (products.length === 0) {
      void Swal.fire({
        icon: 'info',
        title: 'Sin productos',
        text: 'No hay productos disponibles para agregar.',
      })
      return
    }

    const originalQuantities = new Map(selectedOrder?.items?.map(item => [item.productId, item.quantity ?? 1]))
    const options = products.map(product => {
      const id = resolveProductId(product)
      const available = (product.stock ?? 0) + (originalQuantities.get(id) ?? 0)
      const maxQuantity = product.type === 'service'
        ? maxOrderItemQuantity
        : Math.max(0, Math.min(maxOrderItemQuantity, Math.floor(available)))
      return { id, name: product.name, maxQuantity }
    })
    let selectedProductId = ''
    let quantityValue = '1'
    let productRoot: Root | undefined
    let fieldError: OrderItemFieldError | undefined

    const renderFields = () => {
      productRoot?.render(
        <OrderItemFields options={options} error={fieldError} onChange={(productId, quantity) => {
          selectedProductId = productId
          quantityValue = quantity
          if (fieldError) {
            fieldError = undefined
            renderFields()
          }
        }} />,
      )
    }

    const reportError = (field: OrderItemFieldError['field'], message: string) => {
      fieldError = { field, message }
      renderFields()
      const selector = field === 'product' ? '.search-select-trigger' : '#order-item-quantity'
      Swal.getPopup()?.querySelector<HTMLElement>(selector)?.focus()
      return false
    }

    const result = await Swal.fire({
      title: 'Agregar item',
      html: '<div id="item-product-root"></div>',
      customClass: {
        popup: 'swal-form-popup service-order-item-popup',
        title: 'swal-form-title',
        htmlContainer: 'swal-form-body service-order-item-body',
        confirmButton: 'btn btn-primary swal-form-confirm',
        cancelButton: 'btn btn-secondary swal-form-cancel',
      },
      focusConfirm: false,
      showCancelButton: true,
      reverseButtons: true,
      confirmButtonText: 'Agregar',
      cancelButtonText: 'Cancelar',
      didOpen: () => {
        const host = document.getElementById('item-product-root')
        if (host) {
          productRoot = createRoot(host)
          renderFields()
        }
      },
      didDestroy: () => { productRoot?.unmount() },
      preConfirm: () => {
        const productId = selectedProductId
        const product = productsById[productId]
        const option = options.find(item => item.id === productId)
        if (!product || !option) {
          return reportError('product', 'Selecciona un producto.')
        }
        if ((formState.items ?? []).some(item => item.productId === productId)) {
          return reportError('product', 'Este producto ya fue agregado.')
        }

        const quantity = Number(quantityValue)
        if (option.maxQuantity === 0) {
          return reportError('quantity', 'El producto no tiene stock disponible.')
        }
        if (!Number.isInteger(quantity) || quantity < 1 || quantity > option.maxQuantity) {
          const message = quantityValue === ''
            ? 'Ingresa una cantidad.'
            : `Ingresa un entero entre 1 y ${option.maxQuantity}.`
          return reportError('quantity', message)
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
      focusCancel: true,
      confirmButtonText: 'Si, eliminar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: 'var(--text-error)',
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
      item.unitPrice >= 0 &&
      (item.quantity ?? 1) >= 1,
    )
  }

  const normalizeUpdatePayload = useCallback(
    (state: ServiceOrderFormState, order: ServiceOrder): UpdateServiceOrderPayload => {
      const payload: UpdateServiceOrderPayload = {}
      const orderStatus = order.status ?? 'pending'

      if (isAdmin || (isReceptionist && orderStatus === 'pending')) {
        payload.customerId = trimText(state.customerId)
        payload.deviceType = state.deviceType === (order.deviceType ?? '')
          ? state.deviceType
          : normalizeDeviceType(state.deviceType)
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
        payload.finalServiceAmount = state.finalServiceAmount ?? null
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
      deviceTypeChoice: deviceTypeChoiceFor(selectedOrder.deviceType ?? ''),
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
      finalServiceAmount: selectedOrder.finalServiceAmount,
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
          resolveCustomerName(id, selectedOrder?.customerId === id ? selectedOrder.customerName : undefined),
      }).sort((a, b) => a.label.localeCompare(b.label, 'es', { sensitivity: 'base', numeric: true }))
        .map(({ id, label }) => ({
          id,
          name: label,
          searchText: `${label} ${(customersById[id]?.rut ?? '').replace(/[^0-9kK]/g, '')}`,
        })),
    [customers, customersById, formState.customerId, resolveCustomerName, selectedOrder],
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
      }).map(({ id, label }) => ({ id, name: label })),
    [technicians, techniciansById, formState.technicianId, selectedOrder],
  )


  const filters = useMemo<ServiceOrderListFilters>(() => ({
    view,
    search: query.trim() || undefined,
    status: statusFilter === 'all' ? undefined : statusFilter,
    month: isHistory && historyMonth ? historyMonth : undefined,
  }), [view, query, statusFilter, isHistory, historyMonth])

  const total = orderPage?.total ?? 0
  const hasFilters = Boolean(filters.search || filters.status || filters.month)
  const changeFilters = (update: () => void) => {
    setStatus('loading')
    setRequestedPage(1)
    update()
  }

  const changeView = (next: ServiceOrderListFilters['view'], reset = false) => {
    if (next === view && !reset) return
    changeFilters(() => {
      setView(next)
      setQuery('')
      setStatusFilter('all')
      setHistoryMonth('')
      setOrderPage(null)
    })
  }

  const [exporting, setExporting] = useState(false)
  const exportInProgress = useRef(false)
  const mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  const exportOrders = async () => {
    if (status !== 'idle' || !total || exportInProgress.current) return
    exportInProgress.current = true
    setExporting(true)
    try {
      const [{ createServiceOrdersExcel, downloadServiceOrdersExcel }, exportedOrders] = await Promise.all([
        import('../utils/serviceOrdersExcel.ts'),
        serviceOrdersApi.listForExport(filters),
      ])
      const file = await createServiceOrdersExcel(exportedOrders.map(order => ({ ...order,
        customerName: resolveCustomerName(order.customerId, order.customerName),
        technicianName: (order.technicianId ? techniciansById[order.technicianId]?.name || order.technicianName : undefined) || 'Sin asignar',
      })), {
        search: filters.search ?? '',
        state: filters.status ? statusLabels[filters.status] : 'Todos los estados',
        view: isHistory ? 'Historial' : 'Ordenes',
        month: filters.month ? historyMonthLabel(filters.month) : undefined,
      })
      if (mounted.current) downloadServiceOrdersExcel(file)
    } catch (error) {
      if (mounted.current) await Swal.fire({ icon: 'error', title: 'No se pudo exportar', text: error instanceof Error ? error.message : 'Intenta nuevamente.' })
    } finally {
      exportInProgress.current = false
      if (mounted.current) setExporting(false)
    }
  }

  const refreshOrders = () => {
    setStatus('loading')
    setReloadAttempt(attempt => attempt + 1)
  }

  const openPanel = (draft: ServiceOrderFormState, order: ServiceOrder | null, opener: HTMLElement) => {
    initialDraft.current = draft
    setOrderOpener(opener)
    setSelectedOrder(order)
    setFormState(draft)
    setDeviceTypeError('')
    setPanelOpen(true)
  }

  const createOrder = (opener: HTMLButtonElement) => {
    openPanel({
      ...emptyOrder,
      technicianId: singleTechnicianId,
      estimatedDelivery: todayInChile(),
      items: [],
    }, null, opener)
  }

  const openCreatePanel: MouseEventHandler<HTMLButtonElement> = event => createOrder(event.currentTarget)
  const openFromDashboard = useEffectEvent(() => {
    if (!panelOpen && createButton.current) createOrder(createButton.current)
  })

  useEffect(() => {
    if (!location.state?.newOrder || status !== 'idle') return
    if (canCreate && !isHistory) openFromDashboard()
    navigate(location.pathname, { replace: true, state: null })
  }, [location.state, location.pathname, status, canCreate, isHistory, navigate])

  const openEditPanel = (order: ServiceOrder, opener: HTMLElement) => {
    openPanel({
      customerId: order.customerId ?? '',
      technicianId: order.technicianId ?? '',
      deviceType: order.deviceType ?? '',
      deviceTypeChoice: deviceTypeChoiceFor(order.deviceType ?? ''),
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
      finalServiceAmount: order.finalServiceAmount,
      laborCost: order.laborCost,
      estimatedDelivery: toCalendarDateInput(order.estimatedDelivery),
      items: order.items ?? [],
    }, order, opener)
  }

  const closePanel = () => {
    setQuickCustomerOpen(false)
    setPanelOpen(false)
    setSelectedOrder(null)
    setFormState(emptyOrder)
    setDeviceTypeError('')
  }

  const requestClosePanel = async () => {
    if (isSaving) return
    const initial = initialDraft.current
    const fields = new Set([...Object.keys(initial), ...Object.keys(formState)] as Array<keyof ServiceOrderFormState>)
    const changed = [...fields].some(field =>
      JSON.stringify(initial[field] ?? '') !== JSON.stringify(formState[field] ?? ''),
    )
    if (!isReadOnly && changed && !await confirmDraftDiscard()) return
    closePanel()
  }

  const handleQuickCustomerCreate = async (payload: CustomerPayload) => {
    const result = await createOrReuseCustomer(payload, true)
    if (!result) return
    const customerId = resolveCustomerId(result.customer)
    if (!customerId) {
      throw new Error('El cliente fue creado, pero la API no devolvio su identificador.')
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

  const confirmOrderStatus = async (order: ServiceOrder, destination: 'completed' | 'delivered') => {
    const completing = destination === 'completed'
    const verb = completing ? 'COMPLETADA' : 'ENTREGADA'
    const orderLabel = order.orderNumber ? `la ${order.orderNumber}` : 'esta orden'
    const result = await Swal.fire({
      icon: 'warning',
      title: `¿Marcar ${orderLabel} como ${verb.toLowerCase()}?`,
      text: isTechnician && completing
        ? 'Al completarla, el tecnico ya no podra modificar el diagnostico ni los repuestos.'
        : completing
          ? 'La orden quedara lista para registrar su entrega.'
          : 'Confirma que el equipo ya fue entregado al cliente.',
      showCancelButton: true,
      confirmButtonText: `Marcar como ${verb.toLowerCase()}`,
      cancelButtonText: 'Volver',
      focusCancel: true,
    })
    return result.isConfirmed
  }

  const handleSubmit: ComponentProps<'form'>['onSubmit'] = async (event) => {
    event.preventDefault()
    if (isSaving || creating.current) return
    const normalizedDeviceType = normalizeDeviceType(formState.deviceType)
    const typeChanged = !selectedOrder || formState.deviceType !== (selectedOrder.deviceType ?? '')
    if (canEditIntake && typeChanged && (!normalizedDeviceType || normalizedDeviceType.length > customDeviceTypeMaxLength)) {
      setDeviceTypeError(normalizedDeviceType
        ? `Usa hasta ${customDeviceTypeMaxLength} caracteres.`
        : 'Escribe el tipo de equipo.')
      event.currentTarget.querySelector<HTMLInputElement>('#order-custom-device-type')?.focus()
      return
    }

    setDeviceTypeError('')
    setIsSaving(true)

    let newOrder: ServiceOrder | undefined
    try {
        if (selectedOrder) {
          const newStatus = formState.status ?? 'pending'
          const oldStatus = selectedOrder.status ?? 'pending'
          if (newStatus !== oldStatus) {
            if (newStatus === 'completed' || newStatus === 'delivered') {
              if (!await confirmOrderStatus(selectedOrder, newStatus)) return
            }
            if (newStatus === 'cancelled') {
              const result = await Swal.fire({
                icon: 'warning',
                title: 'Confirmar cambio de estado',
                text: `Estas a punto de cambiar el estado a "${statusLabels[newStatus]}". Una vez guardado, la orden no podra ser editada. ¿Deseas continuar?`,
                showCancelButton: true,
                confirmButtonText: 'Si, continuar',
                cancelButtonText: 'Cancelar',
              })
              if (!result.isConfirmed) return
            }
          }

          const orderId = resolveOrderId(selectedOrder)
          if (!orderId) {
            await Swal.fire({
              icon: 'error',
              title: 'Operacion fallida',
              text: 'No fue posible identificar la orden seleccionada.',
            })
            return
          }

        const currentPayload = normalizeUpdatePayload({ ...formState, technicianId: effectiveTechnicianId }, selectedOrder)
        const payload = selectChangedFields(currentPayload, initialUpdatePayload ?? {})
        await serviceOrdersApi.update(orderId, payload)
        setReloadAttempt(attempt => attempt + 1)
        showOrderSuccess('Orden actualizada', selectedOrder.orderNumber, 'Cambios guardados')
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
        creating.current = true
        showOrderProgress('Creando orden de servicio...')
        const created = await serviceOrdersApi.create(payload)
        newOrder = created.order
        changeView('work', true)
        setReloadAttempt(attempt => attempt + 1)
      }
      closePanel()
    } catch (error) {
      const message = error instanceof Error ? error.message : 'No fue posible guardar la orden.'
      void Swal.fire({
        icon: 'error',
        title: selectedOrder ? 'Operacion fallida' : 'No se pudo crear la orden',
        text: message,
      })
    } finally {
      creating.current = false
      setIsSaving(false)
    }

    if (newOrder) {
      const id = resolveOrderId(newOrder)
      const print = await confirmCreatedOrder(
        newOrder.orderNumber || 'Sin folio',
        resolveCustomerName(newOrder.customerId, newOrder.customerName),
        Boolean(id && hasCapability(role, 'print_orders')),
      )
      if (print) await handlePrint(newOrder)
      if (mounted.current) {
        setRecentId(id)
        orderOpener?.focus({ preventScroll: true })
      }
    }
  }

  const refreshPrinterStatus = () => setPrinterRefreshKey(key => key + 1)

  const handlePrint = async (order: ServiceOrder) => {
    const printerProfile = await selectPrintProfile(
      order.orderNumber || 'Sin folio',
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
      confirmButtonText: 'Si, cancelar orden',
      cancelButtonText: 'Conservar orden',
      confirmButtonColor: 'var(--text-error)',
      focusCancel: true,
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
      })
      return
    }

    try {
      await serviceOrdersApi.cancel(orderId)
      setReloadAttempt(attempt => attempt + 1)
      showOrderSuccess('Orden cancelada', order.orderNumber, 'Stock asociado restaurado')
    } catch (error) {
      const message = error instanceof Error ? error.message : 'No fue posible cancelar la orden.'
      void Swal.fire({
        icon: 'error',
        title: 'Operacion fallida',
        text: message,
      })
    }
  }

  const handleStatusChange = async (order: ServiceOrder, destination: ServiceOrderStatus) => {
    const orderId = resolveOrderId(order)
    const current = order.status ?? 'pending'
    if (!orderId || statusChangeInProgress.current || destination === current ||
      !orderStatusOptions(role, current).includes(destination)) return

    statusChangeInProgress.current = true
    setStatusChangingId(orderId)
    try {
      if (destination === 'completed' || destination === 'delivered') {
        if (!await confirmOrderStatus(order, destination)) return
      }
      setStatusSavingId(orderId)
      await serviceOrdersApi.update(orderId, { status: destination })
      setReloadAttempt(attempt => attempt + 1)
      void Swal.fire({
        toast: true,
        position: 'top-end',
        icon: 'success',
        title: `Estado actualizado a ${statusLabels[destination]}`,
        timer: 1800,
        showConfirmButton: false,
      })
    } finally {
      statusChangeInProgress.current = false
      setStatusChangingId(null)
      setStatusSavingId(null)
    }
  }

  const handlePermanentDelete = async (order: ServiceOrder) => {
    const orderId = resolveOrderId(order)
    if (!orderId) {
      void Swal.fire({
        icon: 'error',
        title: 'Operacion fallida',
        text: 'No fue posible identificar la orden.',
      })
      return
    }

    const icons: Root[] = []
    const result = await Swal.fire({
      customClass: { popup: 'delete-order-popup' },
      title: '<span class="delete-order-title"><span class="delete-icon"></span>Eliminar orden definitivamente</span>',
      html: `
        <div class="delete-order-number">N.º de orden<strong>${escapeHtml(order.orderNumber || orderId)}</strong></div>
        <p>La orden será eliminada del sistema. El evento y sus datos principales quedarán almacenados en el registro de auditoría.</p>
        <div class="delete-order-warning">
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
            <path d="M10.3 4a2 2 0 0 1 3.4 0l8 14a2 2 0 0 1-1.7 3H4a2 2 0 0 1-1.7-3zM12 9v4m0 4h.01"/>
          </svg>
          Esta acción no se puede deshacer.
        </div>`,
      willOpen: popup => {
        popup.querySelectorAll<HTMLElement>('.delete-icon').forEach(host => {
          const root = createRoot(host)
          root.render(<ActionIcon name="delete" />)
          icons.push(root)
        })
      },
      didDestroy: () => icons.forEach(root => root.unmount()),
      showCancelButton: true,
      reverseButtons: true,
      confirmButtonText: '<span class="delete-icon"></span> Eliminar orden',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: 'var(--text-error)',
      focusCancel: true,
    })

    if (!result.isConfirmed) {
      return
    }

    try {
      await serviceOrdersApi.deletePermanent(orderId)
      setReloadAttempt(attempt => attempt + 1)
      showOrderSuccess('Orden eliminada', order.orderNumber, 'Eliminación registrada en auditoría')
    } catch (error) {
      const message = error instanceof Error ? error.message : 'No fue posible eliminar la orden.'
      void Swal.fire({
        icon: 'error',
        title: 'Operacion fallida',
        text: message,
      })
    }
  }

  useEffect(() => {
    const request = new AbortController()
    const timer = window.setTimeout(() => {
      const bypassCache = lastReload.current !== reloadAttempt
      void loadOrderResources({ ...filters, page: requestedPage }, isTechnician, request.signal, bypassCache).then(data => {
        if (request.signal.aborted) return
        lastReload.current = reloadAttempt
        const lastPage = Math.max(1, Math.ceil(data.orders.total / data.orders.pageSize))
        if (requestedPage > lastPage) {
          setRequestedPage(lastPage)
          return
        }
        setOrderPage(data.orders)
        setProducts(data.products)
        setCustomers(data.customers)
        setTechnicians(data.technicians)
        setStatus('idle')
      }).catch(() => {
        if (!request.signal.aborted) setStatus('error')
      })
    }, filters.search ? 250 : 0)
    return () => {
      window.clearTimeout(timer)
      request.abort()
    }
  }, [isTechnician, filters, requestedPage, reloadAttempt])

  const statuses: (ServiceOrderStatus | 'all')[] = isHistory
    ? ['all', 'delivered', 'cancelled']
    : ['all', ...Object.keys(statusLabels) as ServiceOrderStatus[]]
  const months = orderPage?.months ?? []
  const availableMonths = historyMonth && !months.includes(historyMonth) ? [historyMonth, ...months] : months

  return (
    <div className="service-orders-page">
    <AdminLayout
      title={isTechnician ? 'Mis ordenes de servicio' : 'Ordenes de servicio'}
      subtitle={
        isTechnician
          ? 'Consulta y actualiza el trabajo tecnico de las ordenes que tienes asignadas.'
          : 'Gestiona los ingresos y las reparaciones.'
      }
      actionRef={createButton}
      actionLabel={canCreate && !isHistory ? 'Nueva orden' : undefined}
      onAction={canCreate && !isHistory ? openCreatePanel : undefined}
      inert={panelOpen}
    >
      <PrinterStatusIndicator refreshKey={printerRefreshKey} />
      <div className="order-list-panel">
        <div className="order-list-views" role="group" aria-label="Vista de ordenes">
          <button type="button" className="btn btn-ghost" aria-pressed={!isHistory} onClick={() => changeView('work')}>Ordenes</button>
          <button type="button" className="btn btn-ghost" aria-pressed={isHistory} onClick={() => changeView('history')}>Historial</button>
          <button type="button" className="btn btn-ghost order-refresh" disabled={status !== 'idle'}
            aria-label="Actualizar lista" title="Actualizar lista" onClick={refreshOrders}>
            <span aria-hidden="true">↻</span>
          </button>
        </div>
        <div className={isHistory ? 'order-list-toolbar history-toolbar' : 'order-list-toolbar'}>
          <input
            type="search"
            aria-label={isHistory ? 'Buscar en historial' : 'Buscar ordenes'}
            placeholder={isHistory ? 'Buscar folio o cliente…' : 'Buscar folio, cliente, equipo o estado…'}
            maxLength={120}
            value={query}
            onChange={event => changeFilters(() => setQuery(event.target.value))}
          />
          {isHistory && (
            <SearchSelect
              label="Mes de ingreso"
              placeholder="Todos los meses"
              value={historyMonth}
              options={[
                { id: '', name: 'Todos los meses' },
                ...availableMonths.map(month => ({ id: month, name: historyMonthLabel(month) })),
              ]}
              searchable={false}
              allowClear={false}
              disabled={status === 'loading' && !orderPage}
              onSelect={month => {
                const next = month?.id ?? ''
                if (next !== historyMonth) changeFilters(() => setHistoryMonth(next))
              }}
            />
          )}
          <SearchSelect
            label="Filtrar por estado"
            placeholder="Todos los estados"
            value={statusFilter}
            searchable={false}
            allowClear={false}
            options={statuses.map(value => {
              const label = value === 'all' ? 'Todos los estados' : statusLabels[value]
              const count = value === 'all' ? orderPage?.all : orderPage?.counts[value] ?? 0
              return { id: value, name: orderPage && status === 'idle' ? `${label} (${count})` : label }
            })}
            onSelect={option => {
              const next = statuses.find(value => value === option?.id)
              if (next && next !== statusFilter) changeFilters(() => setStatusFilter(next))
            }}
          />
          <button className="btn btn-ghost" type="button" disabled={status !== 'idle' || exporting || !total} onClick={() => { void exportOrders() }}>
            <span aria-hidden="true">↓</span>{exporting ? 'Preparando Excel…' : `Exportar a Excel (${total})`}
          </button>
        </div>

        {status === 'loading' && (
          <ListLoadingState label={isHistory ? 'Cargando historial…' : 'Cargando ordenes de servicio…'} />
        )}

        {status === 'error' && (
          <div className="state-card state-error">
            <p role="alert">No se pudo cargar la lista de ordenes.</p>
            <button className="btn btn-secondary" type="button" onClick={refreshOrders}>
              Reintentar
            </button>
          </div>
        )}

        {status === 'idle' && total === 0 && (
          <div className="state-card">
            <p role="status">{hasFilters ? 'No hay ordenes que coincidan con los filtros.' : isHistory ? 'Todavia no hay ordenes en el historial.' : 'No hay ordenes en esta vista.'}</p>
            {hasFilters && (
              <button className="btn btn-ghost" type="button" onClick={() => changeFilters(() => {
                setQuery('')
                setStatusFilter('all')
                setHistoryMonth('')
              })}>Limpiar filtros</button>
            )}
          </div>
        )}

        {status === 'idle' && orderPage && total > 0 && (
          <OrdersTable
            recentId={recentId}
            pagination={orderPage}
            role={role}
            isAdmin={isAdmin}
            canCancel={canCancel}
            statusChangingId={statusChangingId}
            statusSavingId={statusSavingId}
            resolveCustomerName={resolveCustomerName}
            onEdit={openEditPanel}
            onPrint={handlePrint}
            onStatusChange={handleStatusChange}
            onCancelOrder={handleCancel}
            onDelete={handlePermanentDelete}
            onPageChange={page => {
              setStatus('loading')
              setRequestedPage(page)
            }}
          />
        )}
      </div>
    </AdminLayout>

      {panelOpen && (
        <OrderDialog
          title={isReadOnly ? 'Detalle de la orden' : isEditing ? 'Seguimiento de la orden' : 'Nueva orden de servicio'}
          description={
            isReadOnly
              ? 'Esta orden esta finalizada y se muestra en modo de consulta.'
              : isEditing
                ? 'Actualiza el avance tecnico, los repuestos, los servicios y los costos.'
                : 'Ingreso de equipo · Registra una nueva recepcion.'
          }
          inactive={quickCustomerOpen}
          saving={isSaving}
          returnFocus={orderOpener}
          onClose={() => { void requestClosePanel() }}
        >
          <OrderForm
            formState={formState}
            setFormState={setFormState}
            permissions={{ canEditIntake, canEditManagement, canChangeStatus, canEditTechnical, canEditLaborCost, canSubmit }}
            isEditing={isEditing}
            isReadOnly={isReadOnly}
            isUpdateDirty={isUpdateDirty}
            isSaving={isSaving}
            customerOptions={customerOptions}
            technicianOptions={technicianOptions}
            effectiveTechnicianId={effectiveTechnicianId}
            allowClearTechnician={activeTechnicians.length !== 1}
            availableStatuses={availableStatuses}
            today={today}
            deviceSelectorKey={selectedOrder ? resolveOrderId(selectedOrder) : 'new'}
            deviceTypeError={deviceTypeError}
            clearDeviceTypeError={() => setDeviceTypeError('')}
            onNewCustomer={!isEditing && canCreate ? opener => {
              setCustomerOpener(opener)
              setQuickCustomerOpen(true)
            } : undefined}
            addItemRow={addItemRow}
            removeItemRow={removeItemRow}
            onSubmit={handleSubmit}
            onClose={() => { void requestClosePanel() }}
          />
        </OrderDialog>
      )}

      {panelOpen && quickCustomerOpen && (
        <QuickCustomerForm
          onCreate={handleQuickCustomerCreate}
          returnFocus={customerOpener}
          onClose={() => setQuickCustomerOpen(false)}
        />
      )}
    </div>
  )
}
