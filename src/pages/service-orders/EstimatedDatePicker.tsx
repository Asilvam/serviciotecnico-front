import { withoutAccents } from '../../ui/withoutAccents.ts'
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'

type Props = {
  value: string
  today: string
  disabled: boolean
  onChange: (date: string) => void
}

const monthLabel = new Intl.DateTimeFormat('es-CL', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const dayLabel = new Intl.DateTimeFormat('es-CL', { dateStyle: 'full', timeZone: 'UTC' })
const weekdays = ['Lunes', 'Martes', 'Miercoles', 'Jueves', 'Viernes', 'Sabado', 'Domingo']
const asDate = (value: string) => new Date(`${value}T00:00:00Z`)
const asValue = (date: Date) => date.toISOString().slice(0, 10)
const monthOf = (value: string) => value.slice(0, 7)

function addDays(value: string, amount: number) {
  const date = asDate(value)
  date.setUTCDate(date.getUTCDate() + amount)
  return asValue(date)
}

function addMonths(value: string, amount: number) {
  const date = asDate(value)
  const day = date.getUTCDate()
  date.setUTCDate(1)
  date.setUTCMonth(date.getUTCMonth() + amount + 1, 0)
  date.setUTCDate(Math.min(day, date.getUTCDate()))
  return asValue(date)
}

const horizontalGap = 8
const verticalGap = 6

export default function EstimatedDatePicker({ value, today, disabled, onChange }: Props) {
  const labelId = useId()
  const valueId = useId()
  const calendarId = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const calendar = useRef<HTMLDivElement>(null)
  const focusDay = useRef(false)
  const [open, setOpen] = useState(false)
  const [activeDate, setActiveDate] = useState(today)
  const month = monthOf(activeDate)
  const firstDay = `${month}-01`
  const leadingDays = (asDate(firstDay).getUTCDay() + 6) % 7

  const close = () => {
    calendar.current?.hidePopover()
    trigger.current?.focus({ preventScroll: true })
  }

  useLayoutEffect(() => {
    if (!open || !focusDay.current) return
    focusDay.current = false
    calendar.current?.querySelector<HTMLButtonElement>('button[data-date][tabindex="0"]')?.focus()
  }, [activeDate, open])

  useEffect(() => {
    if (!open) return

    const dismiss = (event: Event) => {
      const panel = calendar.current
      if (!panel?.matches(':popover-open')) return
      if (event.target instanceof Node && panel.contains(event.target)) return
      const restoreFocus = panel.contains(document.activeElement)
      panel.hidePopover()
      if (restoreFocus) trigger.current?.focus({ preventScroll: true })
    }
    window.addEventListener('resize', dismiss)
    window.addEventListener('scroll', dismiss, true)
    return () => {
      window.removeEventListener('resize', dismiss)
      window.removeEventListener('scroll', dismiss, true)
    }
  }, [open])

  const prepare = () => {
    const panel = calendar.current
    const bounds = trigger.current?.getBoundingClientRect()
    if (!panel || !bounds || panel.matches(':popover-open')) return

    setActiveDate(value >= today ? value : today)
    const viewport = document.documentElement
    const below = viewport.clientHeight - bounds.bottom - verticalGap - horizontalGap
    const above = bounds.top - verticalGap - horizontalGap
    const opensAbove = below < 400 && above > below

    panel.style.left = `${Math.max(horizontalGap, Math.min(bounds.left, viewport.clientWidth - 344 - horizontalGap))}px`
    panel.style.top = opensAbove ? 'auto' : `${bounds.bottom + verticalGap}px`
    panel.style.bottom = opensAbove ? `${viewport.clientHeight - bounds.top + verticalGap}px` : 'auto'
    panel.style.maxHeight = `${opensAbove ? above : below}px`
  }

  const select = (date: string) => {
    if (date && date < today) return
    onChange(date)
    close()
  }

  const navigateDay = (event: KeyboardEvent<HTMLButtonElement>, date: string) => {
    const weekday = (asDate(date).getUTCDay() + 6) % 7
    let next: string
    switch (event.key) {
      case 'ArrowLeft': next = addDays(date, -1); break
      case 'ArrowRight': next = addDays(date, 1); break
      case 'ArrowUp': next = addDays(date, -7); break
      case 'ArrowDown': next = addDays(date, 7); break
      case 'Home': next = addDays(date, -weekday); break
      case 'End': next = addDays(date, 6 - weekday); break
      case 'PageUp': next = addMonths(date, event.shiftKey ? -12 : -1); break
      case 'PageDown': next = addMonths(date, event.shiftKey ? 12 : 1); break
      default: return
    }
    event.preventDefault()
    if (next < today) next = today
    if (next === date) return
    focusDay.current = true
    setActiveDate(next)
  }

  return (
    <div
      className="field estimated-date"
      onKeyDown={event => {
        if (event.key !== 'Escape' || !calendar.current?.matches(':popover-open')) return
        event.preventDefault()
        event.stopPropagation()
        close()
      }}
    >
      <span id={labelId}>Fecha estimada</span>
      <button
        ref={trigger}
        className="estimated-date-trigger"
        type="button"
        aria-labelledby={`${labelId} ${valueId}`}
        aria-expanded={open}
        popoverTarget={calendarId}
        disabled={disabled}
        onClick={prepare}
      >
        <span id={valueId}>{value ? value.split('-').reverse().join('-') : 'Selecciona una fecha'}</span>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
          <rect x="4" y="6" width="16" height="15" rx="2" />
          <path d="M8 3v6m8-6v6M4 11h16" />
        </svg>
      </button>
      <div
        ref={calendar}
        id={calendarId}
        popover="auto"
        className="estimated-date-calendar"
        role="group"
        aria-label="Calendario de fecha estimada"
        onToggle={event => {
          const isOpen = event.currentTarget.matches(':popover-open')
          focusDay.current = isOpen
          setOpen(isOpen)
        }}
        onBlur={event => {
          const next = event.relatedTarget
          if (next && next !== trigger.current && !event.currentTarget.contains(next)) {
            event.currentTarget.hidePopover()
          }
        }}
      >
        <div className="estimated-date-month">
          <button type="button" aria-label="Mes anterior" disabled={month <= monthOf(today)} onClick={() => {
            const previous = addMonths(activeDate, -1)
            if (previous < today) setActiveDate(today)
            else setActiveDate(previous)
          }}>‹</button>
          <strong aria-live="polite">{withoutAccents(monthLabel.format(asDate(firstDay)))}</strong>
          <button type="button" aria-label="Mes siguiente" onClick={() => setActiveDate(addMonths(activeDate, 1))}>›</button>
        </div>
        <div className="estimated-date-grid">
          {weekdays.map(day => <abbr title={day} key={day}>{day.slice(0, 2)}</abbr>)}
          {Array.from({ length: 42 }, (_, index) => {
            const date = addDays(firstDay, index - leadingDays)
            if (monthOf(date) !== month) return <div key={date} aria-hidden="true" />
            return (
              <button
                key={date}
                type="button"
                data-date={date}
                tabIndex={date === activeDate ? 0 : -1}
                aria-label={withoutAccents(dayLabel.format(asDate(date)))}
                aria-current={date === today ? 'date' : undefined}
                aria-pressed={date === value}
                disabled={date < today}
                onKeyDown={event => navigateDay(event, date)}
                onClick={() => select(date)}
              >
                {Number(date.slice(-2))}
              </button>
            )
          })}
        </div>
        <div className="estimated-date-footer">
          <button type="button" className="btn btn-ghost" disabled={!value} onClick={() => select('')}>Quitar fecha</button>
          <button type="button" className="btn btn-secondary" onClick={() => select(today)}>Hoy</button>
        </div>
      </div>
    </div>
  )
}
