import { useContext } from 'react'
import { Link } from 'react-router-dom'
import { ServiceBusinessContext } from './serviceBusinessContext.ts'

export default function ServiceBusinessBrand() {
  const { name } = useContext(ServiceBusinessContext)
  return <Link to="/" className="brand service-business-brand">{name}</Link>
}
