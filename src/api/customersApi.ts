import { apiClient, type RequestOptions } from './apiClient.ts'
import type { Customer, CustomerPayload } from '../types/customers.ts'

export const customersApi = {
  list(options: RequestOptions = {}) {
    return apiClient.get<Customer[]>('/customers', options)
  },
  create(payload: CustomerPayload) {
    return apiClient.post<Customer>('/customers', payload)
  },
  update(id: string, payload: Partial<CustomerPayload>) {
    return apiClient.patch<Customer>(`/customers/${id}`, payload)
  },
  remove(id: string) {
    return apiClient.delete<Customer>(`/customers/${id}`)
  },
  deletePermanent(id: string) {
    return apiClient.delete<void>(`/customers/${id}/permanent`)
  },
}
