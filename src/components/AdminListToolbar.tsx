type Props = {
  placeholder: string
  value: string
  onSearch: (value: string) => void
  onRefresh: () => void
  disabled: boolean
}

export default function AdminListToolbar({ placeholder, value, onSearch, onRefresh, disabled }: Props) {
  return (
    <div className="admin-list-toolbar">
      <input type="search" aria-label={placeholder} placeholder={placeholder} value={value}
        onChange={event => onSearch(event.target.value)} />
      <button className="btn btn-ghost" type="button" disabled={disabled}
        onClick={onRefresh} title="Actualizar lista" aria-label="Actualizar lista">
        <span aria-hidden="true">↻</span>
      </button>
    </div>
  )
}
