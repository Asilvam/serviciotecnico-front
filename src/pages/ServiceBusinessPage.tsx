import { useContext, useEffect, useState, type FormEvent } from 'react'
import Swal from '../ui/alerts.ts'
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
        setName(data.name)
        setDetails(data)
        setSavedDetails(data)
      }
    }).catch(() => {
      if (!request.signal.aborted) setError('No se pudieron cargar los datos del servicio tecnico.')
    })
    return () => request.abort()
  }, [attempt, setName])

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
    <AdminLayout title="Datos del servicio tecnico"
      subtitle="Configura la identidad comercial y los datos de contacto de las ordenes impresas.">
      {error ? (
        <div className="state-card" role="alert">
          <p>{error}</p>
          <button className="btn btn-secondary" type="button" onClick={() => {
            setError('')
            setAttempt(value => value + 1)
          }}>Reintentar</button>
        </div>
      ) : details ? (
        <div className="settings-layout">
          <form className="panel settings-card" onSubmit={save}>
            <h2>Informacion comercial</h2>
            <label className="field">
              <span>Nombre comercial</span>
              <textarea aria-invalid={!validName} aria-describedby="business-name-help" required rows={3} maxLength={100} value={details.name}
                placeholder={'Space X\nServicio tecnico celulares\nQuintero'}
                disabled={saving} onChange={event => setDetails({ ...details, name: event.target.value })} />
              <small id="business-name-help" className={!validName ? 'field-error' : undefined}>
                Usa Enter para separar hasta tres lineas, sin dejar lineas vacias.
              </small>
            </label>
            <label className="field">
              <span>Telefono de atencion (opcional)</span>
              <input type="tel" maxLength={32} placeholder="+56 9 1234 5678" value={details.phone}
                disabled={saving} onChange={event => setDetails({ ...details, phone: event.target.value })} />
            </label>
            <div className="settings-actions">
              <button className="btn btn-primary" type="submit" disabled={!canSave}>
                {saving ? 'Guardando…' : 'Guardar datos'}
              </button>
            </div>
          </form>
          <section className="panel settings-card">
            <h2>Vista previa</h2>
            <div className="settings-receipt">
              <small>Encabezado de orden impresa</small>
              <strong>{name || 'Nombre comercial'}</strong>
              {phone && <div>{phone}</div>}
              <hr />
              <b>ORDEN DE SERVICIO</b>
            </div>
            <p>Referencia visual. No guarda datos ni envia una impresion.</p>
          </section>
        </div>
      ) : <ListLoadingState label="Cargando datos del servicio tecnico…" />}
    </AdminLayout>
  )
}
