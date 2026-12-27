import { apiClient, type RequestOptions } from './apiClient.ts'
import type { User, UserPayload } from '../types/users.ts'

export const usersApi = {
  list(options: RequestOptions = {}) {
    return apiClient.get<User[]>('/users', options)
  },
  create(payload: UserPayload & { password: string }) {
    return apiClient.post<User>('/users', payload, { loading: 'silent' })
  },
  update(id: string, payload: Partial<UserPayload>) {
    return apiClient.patch<User>(`/users/${id}`, payload, { loading: 'silent' })
  },
  remove(id: string) {
    return apiClient.delete<void>(`/users/${id}`)
  },
}
