import { useContext, useEffect, useState, type FormEvent } from 'react'
import Swal from 'sweetalert2'
import { serviceBusinessApi, type ServiceBusinessDetails } from '../api/serviceBusinessApi.ts'
import AdminLayout from '../components/AdminLayout.tsx'
import ListLoadingState from '../components/ListLoadingState.tsx'
import { ServiceBusinessContext } from '../components/serviceBusinessContext.ts'

export default function ServiceBusinessPage() {
  const { setName } = useContext(ServiceBusinessContext)
  const [details, setDetails] = useState<ServiceBusinessDetails | null>(null)
  const [savedDetails, setSavedDetails] = useState<ServiceBusinessDetails | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const request = new AbortController()
    void serviceBusinessApi.getDetails(request.signal).then(data => {
      if (!request.signal.aborted) {
        setDetails(data)
        setSavedDetails(data)
      }
    }).catch(() => {
      if (!request.signal.aborted) setError('No se pudieron cargar los datos del servicio técnico.')
    })
    return () => request.abort()
  }, [attempt])

  const name = details?.name.trim().split('\n').map(line => line.trim()).join('\n') ?? ''
  const nameLines = name.split('\n')
  const validName = nameLines.length <= 3 && nameLines.every(line => line.length > 0)
  const phone = details?.phone.trim() ?? ''
  const canSave = Boolean(savedDetails && validName && !saving && (
    name !== savedDetails.name.trim() || phone !== savedDetails.phone.trim()
  ))

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canSave) return
    setSaving(true)
    try {
      const saved = await serviceBusinessApi.save({ name, phone })
      setDetails(saved)
      setSavedDetails(saved)
      setName(saved.name)
      void Swal.fire({ icon: 'success', title: 'Datos guardados', toast: true, position: 'top-end', showConfirmButton: false, timer: 2500 })
    } catch (error) {
      void Swal.fire({
        icon: 'error',
        title: 'No se pudieron guardar los datos',
        text: error instanceof Error ? error.message : 'Intenta nuevamente.',
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <AdminLayout title="Datos del servicio técnico"
      subtitle="Configura el nombre de la aplicación y los datos de contacto que aparecen en las órdenes impresas.">
      {error ? (
        <div className="state-card" role="alert">
          <p>{error}</p>
          <button className="btn btn-secondary" type="button" onClick={() => {
            setError('')
            setAttempt(value => value + 1)
          }}>Reintentar</button>
        </div>
      ) : details ? (
        <form className="form-grid" onSubmit={save}>
          <label className="field">
            Nombre comercial
            <textarea required rows={3} maxLength={100} value={details.name}
              placeholder={'Space X\nServicio tecnico celulares\nQuintero'}
              disabled={saving} onChange={event => setDetails({ ...details, name: event.target.value })} />
            <small className={name && !validName ? 'field-error' : undefined}>
              Usa Enter para separar hasta tres líneas, sin dejar líneas vacías.
            </small>
          </label>
          <label className="field">
            Teléfono de atención (opcional)
            <input type="tel" maxLength={32} placeholder="+56 9 1234 5678" value={details.phone}
              disabled={saving} onChange={event => setDetails({ ...details, phone: event.target.value })} />
          </label>
          <div className="field-full">
            <button className="btn btn-primary" type="submit" disabled={!canSave}>
              {saving ? 'Guardando…' : 'Guardar datos'}
            </button>
          </div>
        </form>
      ) : <ListLoadingState label="Cargando datos del servicio técnico…" />}
    </AdminLayout>
  )
}
