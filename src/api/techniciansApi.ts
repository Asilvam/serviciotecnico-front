import { apiClient, type RequestOptions } from './apiClient.ts'
import type { Technician, TechnicianPayload } from '../types/technicians.ts'

export const techniciansApi = {
  list(options: RequestOptions = {}) {
    return apiClient.get<Technician[]>('/technicians', options)
  },
  create(payload: TechnicianPayload) {
    return apiClient.post<Technician>('/technicians', payload, { loading: 'silent' })
  },
  update(id: string, payload: Partial<TechnicianPayload>) {
    return apiClient.patch<Technician>(`/technicians/${id}`, payload, { loading: 'silent' })
  },
  remove(id: string) {
    return apiClient.delete<void>(`/technicians/${id}`)
  },
  deletePermanent(id: string) {
    return apiClient.delete<void>(`/technicians/${id}/permanent`)
  },
}
