import { useMatch } from 'react-router-dom'
import { useEffect, useState, type ReactNode } from 'react'
import { serviceBusinessApi } from '../api/serviceBusinessApi.ts'
import { ServiceBusinessContext } from './serviceBusinessContext.ts'

export default function ServiceBusinessProvider({ children }: { children: ReactNode }) {
  const settings = Boolean(useMatch('/service-business'))
  const [name, setName] = useState<string | null>(null)

  useEffect(() => {
    if (settings || name !== null) return
    const request = new AbortController()
    void serviceBusinessApi.getName(request.signal).then(details => {
      if (!request.signal.aborted) setName(current => current ?? details.name)
    }).catch(() => {
      // The app can show its default name if the branding request fails.
    })
    return () => request.abort()
  }, [settings, name])

  return (
    <ServiceBusinessContext.Provider value={{ name: name ?? 'Servicio Tecnico', setName }}>
      {children}
    </ServiceBusinessContext.Provider>
  )
}
