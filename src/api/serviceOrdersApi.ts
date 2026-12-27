import { apiClient, type RequestOptions } from './apiClient.ts'
import type {
  CreateServiceOrderPayload,
  PrintJob,
  PrinterProfile,
  PrintTicketResult,
  ServiceOrder,
  ServiceOrderCreateResponse,
  ServiceOrderListFilters,
  ServiceOrderListPage,
  UpdateServiceOrderPayload,
} from '../types/serviceOrders.ts'

function listQuery(filters: ServiceOrderListFilters) {
  const query = new URLSearchParams({ view: filters.view })
  if (filters.search) query.set('search', filters.search)
  if (filters.status) query.set('status', filters.status)
  if (filters.month) query.set('month', filters.month)
  return query
}

export const serviceOrdersApi = {
  listPage(filters: ServiceOrderListFilters & { page: number }, options: RequestOptions = {}) {
    const query = listQuery(filters)
    query.set('page', String(filters.page))
    return apiClient.get<ServiceOrderListPage>(`/service-orders/list?${query}`, { ...options, bypassCache: true, cacheTtlMs: 0 })
  },
  listForExport(filters: ServiceOrderListFilters) {
    return apiClient.get<ServiceOrder[]>(`/service-orders/export?${listQuery(filters)}`, {
      bypassCache: true, cacheTtlMs: 0, loading: 'silent',
    })
  },
  listByCustomer(customerId: string, options: RequestOptions = {}) {
    const query = new URLSearchParams({ customerId })
    return apiClient.get<ServiceOrder[]>(`/service-orders?${query}`, options)
  },
  async create(payload: CreateServiceOrderPayload) {
    const result = await apiClient.post<ServiceOrderCreateResponse>(
      '/service-orders',
      payload,
      { loading: 'silent' },
    )
    if (
      !payload.deviceBrandId ||
      (payload.deviceModel && !payload.deviceModelId)
    )
      apiClient.invalidateCache('/device-catalog')
    return result
  },
  async update(id: string, payload: UpdateServiceOrderPayload) {
    const result = await apiClient.patch<ServiceOrder>(
      `/service-orders/${id}`,
      payload,
      { loading: 'silent' },
    )
    if (
      (payload.deviceBrand && !payload.deviceBrandId) ||
      (payload.deviceModel && !payload.deviceModelId)
    )
      apiClient.invalidateCache('/device-catalog')
    return result
  },
  cancel(id: string) {
    return apiClient.delete<ServiceOrder>(`/service-orders/${id}`)
  },
  deletePermanent(id: string) {
    return apiClient.delete<void>(`/service-orders/${id}/permanent`)
  },
  print(id: string, printerProfile: PrinterProfile) {
    return apiClient.post<PrintTicketResult>(`/service-orders/${id}/print`, {
      printerProfile,
    }, { loading: 'silent' })
  },
  getPrintJob(jobId: string) {
    return apiClient.get<PrintJob>(`/print-jobs/${jobId}`, {
      bypassCache: true,
    })
  },
}
