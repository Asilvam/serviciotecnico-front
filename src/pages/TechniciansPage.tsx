import { useFormDialog } from '../ui/dialogFocus.ts'
import AdminListToolbar from '../components/AdminListToolbar.tsx'
import SearchSelect from '../components/SearchSelect.tsx'
import ListLoadingState from '../components/ListLoadingState.tsx'
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import Swal from '../ui/alerts.ts'
import AdminLayout from '../components/AdminLayout.tsx'
import ActionIcon from '../components/ActionIcon.tsx'
import { techniciansApi } from '../api/techniciansApi.ts'
import type { Technician, TechnicianPayload, TechnicianSpecialty } from '../types/technicians.ts'
import { getSession } from '../auth/session.ts'
import { hasCapability } from '../auth/capabilities.ts'

const emptyTechnician: TechnicianPayload = {
  name: '',
  email: '',
  phone: '',
  specialty: 'general',
}

const specialtyLabels: Record<TechnicianSpecialty, string> = {
  electronics: 'Electronica',
  computing: 'Computacion',
  appliances: 'Electrodomesticos',
  general: 'General',
}

export default function TechniciansPage() {
  const canManage = hasCapability(getSession()?.role, 'manage_technicians')
  const [technicians, setTechnicians] = useState<Technician[]>([])
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('loading')
  const [errorMessage, setErrorMessage] = useState('')
  const [query, setQuery] = useState('')
  const [panelOpen, setPanelOpen] = useState(false)
  const [formState, setFormState] = useState<TechnicianPayload>(emptyTechnician)
  const [selectedTechnician, setSelectedTechnician] = useState<Technician | null>(null)
  const isEditing = Boolean(selectedTechnician)
  const [isSaving, setIsSaving] = useState(false)

  const resolveTechnicianId = (technician: Technician) => technician.id ?? technician._id ?? ''

  const normalizePayload = useCallback(
    (state: TechnicianPayload) => ({
      name: state.name.trim(),
      email: state.email.trim(),
      phone: state.phone?.trim() || undefined,
      specialty: state.specialty ?? 'general',
      ...(state.isActive === undefined ? {} : { isActive: state.isActive }),
    }),
    [],
  )

  const initialPayload = useMemo(() => {
    if (!selectedTechnician) {
      return null
    }
    return {
      name: selectedTechnician.name,
      email: selectedTechnician.email,
      phone: selectedTechnician.phone ?? undefined,
      specialty: selectedTechnician.specialty ?? 'general',
      isActive: selectedTechnician.isActive !== false,
    }
  }, [selectedTechnician])

  const isDirty = useMemo(() => {
    if (!selectedTechnician || !initialPayload) {
      return false
    }
    const current = normalizePayload(formState)
    return JSON.stringify(current) !== JSON.stringify(initialPayload)
  }, [selectedTechnician, initialPayload, formState, normalizePayload])

  const filteredTechnicians = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    if (!normalized) {
      return technicians
    }
    return technicians.filter((technician) => {
      return (
        technician.name.toLowerCase().includes(normalized) ||
        technician.email.toLowerCase().includes(normalized) ||
        (technician.phone ?? '').toLowerCase().includes(normalized)
      )
    })
  }, [technicians, query])

  const loadTechnicians = useCallback(async () => {
    setStatus('loading')
    setErrorMessage('')
    try {
      const data = await techniciansApi.list({ loading: 'silent', bypassCache: true })
      setTechnicians(data)
      setStatus('idle')
    } catch (error) {
      const message = error instanceof Error ? error.message : 'No fue posible cargar los tecnicos.'
      setErrorMessage(message)
      setStatus('error')
    }
  }, [])

  const openCreatePanel = () => {
    setSelectedTechnician(null)
    setFormState(emptyTechnician)
    setPanelOpen(true)
  }

  const openEditPanel = (technician: Technician) => {
    setSelectedTechnician(technician)
    setFormState({
      name: technician.name,
      email: technician.email,
      phone: technician.phone ?? '',
      specialty: technician.specialty ?? 'general',
      isActive: technician.isActive !== false,
    })
    setPanelOpen(true)
  }

  const closePanel = useCallback(() => {
    setPanelOpen(false)
    setSelectedTechnician(null)
    setFormState(emptyTechnician)
  }, [])

  const dialog = useFormDialog(panelOpen, isSaving, closePanel)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isSaving) return
    setIsSaving(true)
    const payload: TechnicianPayload = normalizePayload(formState)

    try {
      if (selectedTechnician) {
        const technicianId = resolveTechnicianId(selectedTechnician)
        if (!technicianId) {
          throw new Error('No fue posible identificar al tecnico seleccionado.')
        }
        const updated = await techniciansApi.update(technicianId, payload)
        setTechnicians((prev) =>
          prev.map((item) =>
            resolveTechnicianId(item) === technicianId ? { ...item, ...updated } : item,
          ),
        )
        await Swal.fire({
          icon: 'success',
          title: 'Tecnico actualizado',
          text: 'Los datos fueron guardados correctamente.',
        })
      } else {
        const created = await techniciansApi.create(payload)
        setTechnicians((prev) => [created, ...prev])
        await Swal.fire({
          icon: 'success',
          title: 'Tecnico creado',
          text: 'El nuevo tecnico fue registrado.',
        })
      }
      closePanel()
    } catch (error) {
      const message = error instanceof Error ? error.message : 'No fue posible guardar el tecnico.'
      void Swal.fire({
        icon: 'error',
        title: 'Operacion fallida',
        text: message,
      })
    } finally {
      setIsSaving(false)
    }
  }

  const handleDeletePermanent = async (technician: Technician) => {
    const result = await Swal.fire({
      icon: 'warning',
      title: 'Eliminar tecnico definitivamente',
      text: `Se eliminara a ${technician.name}. Solo sera posible si no tiene ordenes asociadas.`,
      showCancelButton: true,
      focusCancel: true,
      confirmButtonText: 'Si, eliminar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: 'var(--text-error)',
    })

    if (!result.isConfirmed) {
      return
    }

    const technicianId = resolveTechnicianId(technician)
    if (!technicianId) {
      void Swal.fire({
        icon: 'error',
        title: 'Operacion fallida',
        text: 'No fue posible identificar al tecnico.',
      })
      return
    }

    try {
      await techniciansApi.deletePermanent(technicianId)
      setTechnicians((prev) => prev.filter((item) => resolveTechnicianId(item) !== technicianId))
      void Swal.fire({
        icon: 'success',
        title: 'Tecnico eliminado',
        text: 'El tecnico fue eliminado definitivamente.',
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'No fue posible eliminar el tecnico.'
      void Swal.fire({
        icon: 'error',
        title: 'Operacion fallida',
        text: message,
      })
    }
  }

  useEffect(() => {
    let cancelled = false

    const loadInitialTechnicians = async () => {
      try {
        const data = await techniciansApi.list({ loading: 'silent', bypassCache: true })
        if (cancelled) {
          return
        }
        setTechnicians(data)
        setStatus('idle')
      } catch (error) {
        if (cancelled) {
          return
        }
        const message = error instanceof Error ? error.message : 'No fue posible cargar los tecnicos.'
        setErrorMessage(message)
        setStatus('error')
      }
    }

    void loadInitialTechnicians()

    return () => {
      cancelled = true
    }
  }, [])

  return (
    <AdminLayout
      title="Tecnicos"
      subtitle={canManage ? 'Gestiona tu equipo tecnico y sus especialidades.' : 'Consulta el equipo tecnico disponible y sus especialidades.'}
      actionLabel={canManage ? 'Nuevo tecnico' : undefined}
      onAction={canManage ? openCreatePanel : undefined}
    >
      <AdminListToolbar
        placeholder="Buscar nombre, correo o telefono…"
        value={query}
        onSearch={setQuery}
        onRefresh={loadTechnicians}
        disabled={status === 'loading'}
      />

      {status === 'loading' && (
        <ListLoadingState label="Cargando tecnicos..." />
      )}

      {status === 'error' && (
        <div className="state-card state-error" role="alert">
          <p>{errorMessage}</p>
          <button className="btn btn-secondary" type="button" onClick={loadTechnicians}>
            Reintentar
          </button>
        </div>
      )}

      {status === 'idle' && filteredTechnicians.length === 0 && (
        <div className="state-card">
          <p>{canManage ? 'No hay tecnicos registrados.' : 'No hay tecnicos disponibles registrados.'}</p>
          {canManage && <button className="btn btn-secondary" type="button" onClick={openCreatePanel}>
            Crear primer tecnico
          </button>}
        </div>
      )}

      {status === 'idle' && filteredTechnicians.length > 0 && (
        <div className="table-card">
          <table>
            <thead>
              <tr>
                <th>Tecnico</th>
                <th>Contacto</th>
                <th>Especialidad</th>
                <th>Estado</th>
                {canManage && <th>Acciones</th>}
              </tr>
            </thead>
            <tbody>
              {filteredTechnicians.map((technician) => (
                <tr key={resolveTechnicianId(technician) || technician.email}>
                  <td>
                    <div className="technician-name">
                      <span className="tech-avatar" aria-hidden="true">
                        {technician.name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()}
                      </span>
                      <span className="cell-title">{technician.name}</span>
                    </div>
                  </td>
                  <td>
                    {technician.phone || '—'}
                    <div className="cell-subtitle">{technician.email}</div>
                  </td>
                  <td>
                    <span className="badge">{specialtyLabels[technician.specialty ?? 'general']}</span>
                  </td>
                  <td>
                    <span className={`status-badge ${technician.isActive === false ? 'is-inactive' : 'is-active'}`}>
                      {technician.isActive === false ? 'No disponible' : 'Disponible'}
                    </span>
                  </td>
                  {canManage && <td>
                    <div className="row-actions">
                      <button
                        className="btn btn-ghost btn-small btn-icon"
                        type="button"
                        onClick={() => openEditPanel(technician)}
                        aria-label="Editar tecnico"
                        title="Editar"
                      >
                        <ActionIcon name="edit" />
                      </button>
                      <button
                        className="btn btn-danger btn-small btn-icon"
                        type="button"
                        onClick={() => handleDeletePermanent(technician)}
                        aria-label="Eliminar tecnico definitivamente"
                        title="Eliminar definitivamente"
                      >
                        <ActionIcon name="delete" />
                      </button>
                    </div>
                  </td>}
                </tr>
              ))}
            </tbody>
          </table>
          <div className="admin-list-count" role="status">{filteredTechnicians.length} {filteredTechnicians.length === 1 ? 'tecnico' : 'tecnicos'}</div>
        </div>
      )}

      {canManage && panelOpen && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="admin-form-title" {...dialog}>
          <div className="modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 id="admin-form-title">{selectedTechnician ? 'Editar tecnico' : 'Nuevo tecnico'}</h2>
                <p>Registra los datos del equipo tecnico.</p>
              </div>
              <button className="btn btn-ghost" type="button" onClick={closePanel} aria-label="Cerrar" disabled={isSaving}>×</button>
            </div>
            <form className="form-grid" onSubmit={handleSubmit}>
              <label className="field">
                <span>Nombre completo</span>
                <input
                  type="text"
                  value={formState.name}
                  onChange={(event) => setFormState((prev) => ({ ...prev, name: event.target.value }))}
                  required
                />
              </label>
              <label className="field">
                <span>Email</span>
                <input
                  type="email"
                  value={formState.email}
                  onChange={(event) => setFormState((prev) => ({ ...prev, email: event.target.value }))}
                  required
                />
              </label>
              <label className="field">
                <span>Telefono</span>
                <input
                  type="text"
                  value={formState.phone ?? ''}
                  onChange={(event) => setFormState((prev) => ({ ...prev, phone: event.target.value }))}
                />
              </label>
              <SearchSelect label="Especialidad" placeholder="Selecciona una especialidad" value={formState.specialty ?? 'general'} options={Object.entries(specialtyLabels).map(([id, name]) => ({ id, name }))} searchable={false} allowClear={false} onSelect={option => { if (option) setFormState(previous => ({ ...previous, specialty: option.id as TechnicianSpecialty })) }} />
              {selectedTechnician && (
                <label className="field">
                  <span>Estado</span>
                  <select
                    value={formState.isActive === false ? 'inactive' : 'active'}
                    onChange={(event) =>
                      setFormState((prev) => ({
                        ...prev,
                        isActive: event.target.value === 'active',
                      }))
                    }
                  >
                    <option value="active">Disponible</option>
                    <option value="inactive">No disponible</option>
                  </select>
                </label>
              )}
              <div className="form-actions field-full">
                <small>* Campo obligatorio</small>
                <button className="btn btn-ghost" type="button" onClick={closePanel} disabled={isSaving}>
                  Cancelar
                </button>
                <button
                  className="btn btn-primary"
                  type="submit"
                  aria-disabled={isEditing && !isDirty}
                  disabled={isSaving}
                  onClick={(event) => {
                    if (isEditing && !isDirty) {
                      event.preventDefault()
                      void Swal.fire({
                        toast: true,
                        position: 'center',
                        icon: 'info',
                        title: 'No hay cambios para guardar.',
                        showConfirmButton: false,
                        timer: 2000,
                        timerProgressBar: true,
                      })
                    }
                  }}
                >
                  {isSaving && <span className="btn-spinner" aria-hidden="true" />}
                  {isSaving
                    ? 'Guardando...'
                    : selectedTechnician
                      ? 'Guardar cambios'
                      : 'Crear tecnico'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
