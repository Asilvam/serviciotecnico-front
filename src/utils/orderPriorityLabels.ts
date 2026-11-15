import type { ServiceOrderPriority } from '../types/serviceOrders.ts'
export const priorityLabels: Record<ServiceOrderPriority, string> = {
  low: 'Baja',
  medium: 'Media',
  high: 'Alta',
  urgent: 'Urgente',
}

