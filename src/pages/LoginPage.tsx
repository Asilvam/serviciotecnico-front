import AppHeader from '../components/AppHeader.tsx'
import { useId, useRef, useState, type ComponentProps } from 'react'
import Swal from '../ui/alerts.ts'
import { useNavigate } from 'react-router-dom'
import { getProfileRequest, loginRequest } from '../auth/authApi.ts'
import { saveSession, setSessionRole } from '../auth/session.ts'
import AppFooter from '../components/AppFooter.tsx'

type LoginErrors = {
  email?: string
  password?: string
}

function validate(email: string, password: string): LoginErrors {
  const errors: LoginErrors = {}
  const normalizedEmail = email.trim()

  if (!normalizedEmail) {
    errors.email = 'Ingresa tu correo electronico.'
  } else {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(normalizedEmail)) {
      errors.email = 'Ingresa un correo electronico valido.'
    }
  }

  if (!password) {
    errors.password = 'Ingresa tu contraseña.'
  } else if (password.length < 6) {
    errors.password = 'La contraseña debe tener al menos 6 caracteres.'
  }

  return errors
}

export default function LoginPage() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [password, setPassword] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const formId = useId()
  const emailInput = useRef<HTMLInputElement>(null)
  const passwordInput = useRef<HTMLInputElement>(null)
  const emailErrorId = `${formId}-email-error`
  const passwordErrorId = `${formId}-password-error`
  const errors = submitted ? validate(email, password) : {}
  const [apiError, setApiError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit: ComponentProps<'form'>['onSubmit'] = async (event) => {
    event.preventDefault()
    if (isSubmitting) return
    setApiError('')

    const formErrors = validate(email, password)
    setSubmitted(true)
    if (formErrors.email || formErrors.password) {
      const invalidInput = formErrors.email ? emailInput : passwordInput
      requestAnimationFrame(() => invalidInput.current?.focus())
      return
    }

    setIsSubmitting(true)

    try {
      const token = await loginRequest({
        email: email.trim(),
        password,
      })

      saveSession(token, email.trim())
      try {
        const profile = await getProfileRequest(token)
        setSessionRole(profile.role)
      } catch {
        setSessionRole(undefined)
      }
      await Swal.fire({
        icon: 'success',
        title: 'Sesion iniciada',
        text: 'Acceso correcto. Seras redirigido al dashboard.',
        confirmButtonText: 'Continuar',
      })
      navigate('/dashboard', { replace: true })
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Error inesperado al iniciar sesion.'
      setApiError(message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="app-shell login-screen">
      <AppHeader publicView />

      <main className="container main-content auth-main">
        <section className="panel auth-card">
          <div className="login-symbol" aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <rect x="5" y="10" width="14" height="11" rx="2" />
              <path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" />
            </svg>
          </div>
          <h1>Iniciar sesion</h1>
          <p>Accede a tu plataforma de servicio tecnico.</p>

          <form className="form-grid" onSubmit={handleSubmit} noValidate>
            <div className="field">
              <label className="field-label" htmlFor={`${formId}-email`}>Correo electronico</label>
              <input
                ref={emailInput}
                id={`${formId}-email`}
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="admin@example.com"
                required
                aria-invalid={errors.email ? true : undefined}
                aria-describedby={errors.email ? emailErrorId : undefined}
              />
              {errors.email && <small id={emailErrorId} className="field-error">{errors.email}</small>}
            </div>

            <div className="field">
              <label className="field-label" htmlFor={`${formId}-password`}>Contraseña</label>
              <div className="password-row">
                <input
                  ref={passwordInput}
                  id={`${formId}-password`}
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="******"
                  required
                  aria-invalid={errors.password ? true : undefined}
                  aria-describedby={errors.password ? passwordErrorId : undefined}
                />
                <button type="button" className="btn btn-ghost" aria-controls={`${formId}-password`}
                  onClick={() => setShowPassword(value => !value)}>
                  {showPassword ? 'Ocultar' : 'Mostrar'}
                </button>
              </div>
              {errors.password && (
                <small id={passwordErrorId} className="field-error">{errors.password}</small>
              )}
            </div>

            {apiError && <p className="api-error" role="alert">{apiError}</p>}

            <button className="btn btn-primary" type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Ingresando...' : 'Ingresar'}{!isSubmitting && <span aria-hidden="true">→</span>}
            </button>
          </form>
        </section>
      </main>

      <AppFooter />
    </div>
  )
}
