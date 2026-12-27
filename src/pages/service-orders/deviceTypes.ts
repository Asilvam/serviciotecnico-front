import { withoutAccents } from '../../ui/withoutAccents.ts'

export const deviceTypeOptions = [
  { id: 'CELULAR', name: 'Celular' },
  { id: 'TABLET', name: 'Tablet' },
  { id: 'CONSOLA', name: 'Consola' },
  { id: 'NOTEBOOK', name: 'Notebook' },
  { id: 'PC DE ESCRITORIO', name: 'PC de escritorio' },
  { id: 'MONITOR', name: 'Monitor' },
  { id: 'other', name: 'Otro' },
] as const

export type DeviceTypeChoice = (typeof deviceTypeOptions)[number]['id']
export const customDeviceTypeMaxLength = 60

export function normalizeDeviceType(value: string) {
  return withoutAccents(value.trim().replace(/\s+/g, ' ')).toLocaleUpperCase('es-CL')
}

export function deviceTypeChoiceFor(value: string): DeviceTypeChoice {
  const normalized = normalizeDeviceType(value)
  return deviceTypeOptions.find(option => option.id === normalized)?.id ?? 'other'
}
