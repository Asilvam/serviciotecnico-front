import { apiClient } from './apiClient.ts'

export type ServiceBusinessDetails = { name: string; phone: string }

export const serviceBusinessApi = {
  getName(signal: AbortSignal) {
    return apiClient.get<{ name: string }>('/service-business/name', {
      requiresAuth: false,
      loading: 'silent',
      signal,
    })
  },
  getDetails(signal: AbortSignal) {
    return apiClient.get<ServiceBusinessDetails>('/service-business', {
      loading: 'silent',
      bypassCache: true,
      signal,
    })
  },
  save(details: ServiceBusinessDetails) {
    return apiClient.patch<ServiceBusinessDetails>('/service-business', details)
  },
}
