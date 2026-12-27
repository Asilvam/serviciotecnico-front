import { createContext } from 'react'

export const ServiceBusinessContext = createContext<{ name: string; setName: (name: string) => void }>({
  name: 'Servicio Tecnico',
  setName: () => {},
})
