import { useState } from 'react'
import SearchSelect from '../../components/SearchSelect.tsx'
import { maxOrderItemQuantity } from './orderItemQuantity.ts'

export type OrderItemFieldError = { field: 'product' | 'quantity'; message: string }

type Props = {
  options: { id: string; name: string; maxQuantity: number }[]
  error?: OrderItemFieldError
  onChange: (productId: string, quantity: string) => void
}

export default function OrderItemFields({ options, error, onChange }: Props) {
  const [productId, setProductId] = useState('')
  const [quantity, setQuantity] = useState('1')
  const maxQuantity = options.find(option => option.id === productId)?.maxQuantity ?? maxOrderItemQuantity

  const quantityError = error?.field === 'quantity' ? error.message : undefined

  return (
    <div className="order-item-fields">
      <SearchSelect
        label="Producto"
        placeholder="Selecciona un producto"
        value={productId}
        options={options}
        searchable
        error={error?.field === 'product' ? error.message : undefined}
        allowClear={false}
        onSelect={option => {
          const next = option?.id ?? ''
          setProductId(next)
          onChange(next, quantity)
        }}
      />
      <div className="field">
        <label htmlFor="order-item-quantity">Cantidad</label>
        <input
          id="order-item-quantity"
          className="order-item-quantity"
          type="text"
          inputMode="numeric"
          aria-describedby="order-item-quantity-help"
          aria-invalid={Boolean(quantityError)}
          value={quantity}
          onChange={event => {
            const next = event.target.value
            if (!/^[0-9]{0,3}$/.test(next)) return
            setQuantity(next)
            onChange(productId, next)
          }}
        />
        <small id="order-item-quantity-help" className={quantityError ? 'field-error' : undefined} role={quantityError ? 'alert' : undefined}>
          {quantityError ?? (maxQuantity === 0 ? 'Sin stock disponible.' : `Maximo: ${maxQuantity} unidades.`)}
        </small>
      </div>
    </div>
  )
}
