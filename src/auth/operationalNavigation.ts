import { hasCapability, type Capability } from './capabilities.ts'

const operationalModules = [
  { to: '/service-orders', label: 'Ordenes', capability: 'view_orders' },
  { to: '/customers', label: 'Clientes', capability: 'view_customers' },
  { to: '/products', label: 'Productos', capability: 'view_products' },
  { to: '/technicians', label: 'Tecnicos', capability: 'view_technicians' },
] satisfies { to: string; label: string; capability: Capability }[]

export function operationalLinks(role?: string) {
  return operationalModules.filter(module => hasCapability(role, module.capability))
}
