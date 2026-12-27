import { useFormDialog } from '../ui/dialogFocus.ts'
import AdminListToolbar from '../components/AdminListToolbar.tsx'
import SearchSelect from '../components/SearchSelect.tsx'
import ListLoadingState from '../components/ListLoadingState.tsx'
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import Swal from '../ui/alerts.ts'
import AdminLayout from '../components/AdminLayout.tsx'
import ActionIcon from '../components/ActionIcon.tsx'
import { usersApi } from '../api/usersApi.ts'
import { getProfileRequest } from '../auth/authApi.ts'
import { getSession, setSessionRole } from '../auth/session.ts'
import type { User, UserPayload, UserRole } from '../types/users.ts'
import { techniciansApi } from '../api/techniciansApi.ts'
import type { Technician } from '../types/technicians.ts'

const emptyUser: UserPayload = {
  name: '',
  email: '',
  role: 'receptionist',
  password: '',
  isActive: true,
}

const roleLabels: Record<UserRole, string> = {
  admin: 'Admin',
  technician: 'Tecnico',
  receptionist: 'Recepcion',
}

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([])
  const [technicians, setTechnicians] = useState<Technician[]>([])
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('loading')
  const [errorMessage, setErrorMessage] = useState('')
  const [query, setQuery] = useState('')
  const [panelOpen, setPanelOpen] = useState(false)
  const [formState, setFormState] = useState<UserPayload>(emptyUser)
  const [selectedUser, setSelectedUser] = useState<User | null>(null)
  const [hasAdminAccess, setHasAdminAccess] = useState<boolean | null>(null)
  const isEditing = Boolean(selectedUser)
  const [isSaving, setIsSaving] = useState(false)

  const resolveUserId = (user: User) => user.id ?? user._id ?? ''

  const normalizePayload = useCallback(
    (state: UserPayload) => ({
      name: state.name.trim(),
      email: state.email.trim(),
      role: state.role ?? 'receptionist',
      technicianId: state.role === 'technician' ? state.technicianId?.trim() || undefined : undefined,
      isActive: state.isActive ?? true,
      password: state.password?.trim() || undefined,
    }),
    [],
  )

  const initialPayload = useMemo(() => {
    if (!selectedUser) {
      return null
    }
    return {
      name: selectedUser.name,
      email: selectedUser.email,
      role: selectedUser.role ?? 'receptionist',
      technicianId: selectedUser.technicianId ?? undefined,
      isActive: selectedUser.isActive ?? true,
      password: undefined,
    }
  }, [selectedUser])

  const isDirty = useMemo(() => {
    if (!selectedUser || !initialPayload) {
      return false
    }
    const current = normalizePayload(formState)
    return JSON.stringify({ ...current, password: undefined }) !== JSON.stringify(initialPayload)
  }, [selectedUser, initialPayload, formState, normalizePayload])

  const filteredUsers = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    if (!normalized) {
      return users
    }
    return users.filter((user) => {
      return (
        user.name.toLowerCase().includes(normalized) ||
        user.email.toLowerCase().includes(normalized) ||
        (user.role ?? '').toLowerCase().includes(normalized)
      )
    })
  }, [users, query])

  const [attempt, setAttempt] = useState(0)
  const loadUsers = useCallback(() => {
    setStatus('loading')
    setErrorMessage('')
    setAttempt(value => value + 1)
  }, [])

  const openCreatePanel = () => {
    setSelectedUser(null)
    setFormState(emptyUser)
    setPanelOpen(true)
  }

  const openEditPanel = (user: User) => {
    setSelectedUser(user)
    setFormState({
      name: user.name,
      email: user.email,
      role: user.role ?? 'receptionist',
      technicianId: user.technicianId ?? '',
      isActive: user.isActive ?? true,
      password: '',
    })
    setPanelOpen(true)
  }

  const closePanel = useCallback(() => {
    setPanelOpen(false)
    setSelectedUser(null)
    setFormState(emptyUser)
  }, [])

  const dialog = useFormDialog(panelOpen, isSaving, closePanel)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isSaving) return
    setIsSaving(true)
    const payload: UserPayload = normalizePayload(formState)

    try {
      if (selectedUser) {
        const userId = resolveUserId(selectedUser)
        if (!userId) {
          throw new Error('No fue posible identificar el usuario seleccionado.')
        }
        if (!payload.password) {
          delete payload.password
        }
        const updated = await usersApi.update(userId, payload)
        setUsers((prev) =>
          prev.map((item) => (resolveUserId(item) === resolveUserId(updated) ? updated : item)),
        )
        await Swal.fire({
          icon: 'success',
          title: 'Usuario actualizado',
          text: 'Los datos fueron guardados correctamente.',
        })
      } else {
        if (!payload.password) {
          throw new Error('La contrasena es obligatoria para crear usuarios.')
        }
        const created = await usersApi.create(payload as UserPayload & { password: string })
        setUsers((prev) => [created, ...prev])
        await Swal.fire({
          icon: 'success',
          title: 'Usuario creado',
          text: 'El nuevo usuario fue registrado.',
        })
      }
      closePanel()
    } catch (error) {
      const message = error instanceof Error ? error.message : 'No fue posible guardar el usuario.'
      void Swal.fire({
        icon: 'error',
        title: 'Operacion fallida',
        text: message,
      })
    } finally {
      setIsSaving(false)
    }
  }

  const handleDelete = async (user: User) => {
    const result = await Swal.fire({
      icon: 'warning',
      title: 'Desactivar usuario',
      text: `Se desactivara a ${user.name}.`,
      showCancelButton: true,
      focusCancel: true,
      confirmButtonText: 'Si, desactivar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: 'var(--text-error)',
    })

    if (!result.isConfirmed) {
      return
    }

    const userId = resolveUserId(user)
    if (!userId) {
      void Swal.fire({
        icon: 'error',
        title: 'Operacion fallida',
        text: 'No fue posible identificar el usuario.',
      })
      return
    }

    try {
      await usersApi.remove(userId)
      setUsers((prev) => prev.filter((item) => resolveUserId(item) !== userId))
      void Swal.fire({
        icon: 'success',
        title: 'Usuario desactivado',
        text: 'El usuario ya no aparece en la lista activa.',
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'No fue posible desactivar el usuario.'
      void Swal.fire({
        icon: 'error',
        title: 'Operacion fallida',
        text: message,
      })
    }
  }

  useEffect(() => {
    const request = new AbortController()
    let cancelled = false

    const initializeUsers = async () => {
      const session = getSession()

      if (!session?.token) {
        if (cancelled) {
          return
        }
        setHasAdminAccess(false)
        setStatus('error')
        setErrorMessage('No hay sesion activa para validar permisos.')
        return
      }

      let isAdmin = session.role === 'admin'

      if (!session.role) {
        try {
          const profile = await getProfileRequest(session.token)
          setSessionRole(profile.role)
          isAdmin = profile.role === 'admin'
        } catch (error) {
          if (cancelled) {
            return
          }
          const message =
            error instanceof Error ? error.message : 'No fue posible validar permisos de usuario.'
          setHasAdminAccess(false)
          setStatus('error')
          setErrorMessage(message)
          return
        }
      }

      if (cancelled) {
        return
      }

      setHasAdminAccess(isAdmin)
      if (!isAdmin) {
        setStatus('error')
        setErrorMessage('Tu cuenta no tiene permisos de administrador.')
        return
      }

      try {
        const [data, techniciansData] = await Promise.all([
          usersApi.list({ loading: 'silent', bypassCache: true, signal: request.signal }),
          techniciansApi.list({ loading: 'silent', bypassCache: true, signal: request.signal }),
        ])
        if (cancelled) {
          return
        }
        setUsers(data)
        setTechnicians(techniciansData)
        setStatus('idle')
      } catch (error) {
        if (cancelled) {
          return
        }
        const message = error instanceof Error ? error.message : 'No fue posible cargar los usuarios.'
        if (message.toLowerCase().includes('solo admin')) {
          setHasAdminAccess(false)
          setErrorMessage('Tu cuenta no tiene permisos de administrador.')
        } else {
          setErrorMessage(message)
        }
        setStatus('error')
      }
    }

    void initializeUsers()

    return () => {
      cancelled = true
      request.abort()
    }
  }, [attempt])


  return (
    <AdminLayout
      title="Usuarios"
      subtitle="Gestiona accesos y roles del equipo administrativo."
      actionLabel={hasAdminAccess && status === 'idle' ? 'Nuevo usuario' : undefined}
      onAction={openCreatePanel}
    >
      <AdminListToolbar
        placeholder="Buscar nombre, correo o rol…"
        value={query}
        onSearch={setQuery}
        onRefresh={loadUsers}
        disabled={status === 'loading' || hasAdminAccess !== true}
      />

      {hasAdminAccess === false && (
        <div className="state-card state-error" role="alert">
          <p>Tu cuenta no tiene permisos de administrador.</p>
        </div>
      )}

      {hasAdminAccess !== false && status === 'loading' && (
        <ListLoadingState label="Cargando usuarios..." />
      )}

      {hasAdminAccess !== false && status === 'error' && (
        <div className="state-card state-error" role="alert">
          <p>{errorMessage}</p>
          <button className="btn btn-secondary" type="button" onClick={loadUsers}>
            Reintentar
          </button>
        </div>
      )}

      {hasAdminAccess !== false && status === 'idle' && filteredUsers.length === 0 && (
        <div className="state-card">
          <p>No hay usuarios registrados.</p>
          <button className="btn btn-secondary" type="button" onClick={openCreatePanel}>
            Crear primer usuario
          </button>
        </div>
      )}

      {hasAdminAccess !== false && status === 'idle' && filteredUsers.length > 0 && (
        <div className="table-card">
          <table>
            <thead>
              <tr>
                <th>Usuario</th>
                <th>Rol</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.map((user) => (
                <tr key={resolveUserId(user) || user.email}>
                  <td>
                    <div className="cell-title">{user.name}</div>
                    <span className="cell-subtitle">{user.email}</span>
                  </td>
                  <td>
                    <span className="badge">{roleLabels[user.role ?? 'receptionist']}</span>
                  </td>
                  <td>
                    <span className={`status-badge ${user.isActive ? 'is-active' : 'is-inactive'}`}>
                      {user.isActive ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td>
                    <div className="row-actions">
                      <button
                        className="btn btn-ghost btn-small btn-icon"
                        type="button"
                        onClick={() => openEditPanel(user)}
                        aria-label="Editar usuario"
                        title="Editar"
                      >
                        <ActionIcon name="edit" />
                      </button>
                      <button
                        className="btn btn-secondary btn-small btn-icon"
                        type="button"
                        onClick={() => handleDelete(user)}
                        aria-label="Desactivar usuario"
                        title="Desactivar"
                      >
                        <ActionIcon name="disable" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="admin-list-count" role="status">{filteredUsers.length} {filteredUsers.length === 1 ? 'usuario' : 'usuarios'}</div>
        </div>
      )}

      {hasAdminAccess && panelOpen && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="admin-form-title" {...dialog}>
          <div className="modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 id="admin-form-title">{selectedUser ? 'Editar usuario' : 'Nuevo usuario'}</h2>
                <p>Configura el acceso y el rol del usuario.</p>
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
              <SearchSelect label="Rol" placeholder="Selecciona un rol" value={formState.role ?? 'receptionist'} options={Object.entries(roleLabels).map(([id, name]) => ({ id, name }))} searchable={false} allowClear={false} onSelect={option => { if (option) setFormState(previous => ({ ...previous, role: option.id as UserRole, technicianId: option.id === 'technician' ? previous.technicianId : '' })) }} />
              {formState.role === 'technician' && (
                <label className="field">
                  <span>Perfil tecnico vinculado</span>
                  <select
                    value={formState.technicianId ?? ''}
                    onChange={(event) =>
                      setFormState((prev) => ({ ...prev, technicianId: event.target.value }))
                    }
                    required
                  >
                    <option value="">Selecciona un tecnico activo</option>
                    {technicians.map((technician) => {
                      const technicianId = technician.id ?? technician._id ?? ''
                      return (
                        <option key={technicianId || technician.email} value={technicianId}>
                          {technician.name} ({technician.email})
                        </option>
                      )
                    })}
                  </select>
                </label>
              )}
              <label className="field">
                <span>{selectedUser ? 'Nueva contraseña' : 'Contraseña'}</span>
                <input
                  type="password"
                  autoComplete="new-password"
                  aria-required={!selectedUser}
                  value={formState.password ?? ''}
                  onChange={(event) => setFormState((prev) => ({ ...prev, password: event.target.value }))}
                  placeholder={selectedUser ? 'Opcional' : 'Minimo 6 caracteres'}
                />
              </label>
              <div className="field">
                <span>Estado</span>
                <div className="toggle-group" role="group" aria-label="Estado">
                  <button
                    className={`toggle-option ${formState.isActive ? 'is-active' : ''}`}
                    type="button"
                    aria-pressed={formState.isActive === true}
                    onClick={() => setFormState((prev) => ({ ...prev, isActive: true }))}
                  >
                    Activo
                  </button>
                  <button
                    className={`toggle-option ${!formState.isActive ? 'is-active' : ''}`}
                    type="button"
                    aria-pressed={formState.isActive === false}
                    onClick={() => setFormState((prev) => ({ ...prev, isActive: false }))}
                  >
                    Inactivo
                  </button>
                </div>
              </div>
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
                    : selectedUser
                      ? 'Guardar cambios'
                      : 'Crear usuario'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
