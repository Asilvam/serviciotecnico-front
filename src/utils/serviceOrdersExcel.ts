import ExcelJS from 'exceljs'
import type { ServiceOrder } from '../types/serviceOrders.ts'
import { orderStatusLabels } from './orderStatusOptions.ts'
import { priorityLabels } from './orderPriorityLabels.ts'
import { formatChileCalendarDate, formatChileDateTime, todayInChile } from './chileDateTime.ts'

const CLP = '"$"#,##0;[Red]-"$"#,##0'
export type ExportOrder = ServiceOrder & { customerName: string; technicianName: string }
export type ExportFilters = { search: string; state: string; view?: string; month?: string }

function sheet(workbook: ExcelJS.Workbook, name: string, headers: string[], widths: number[], context: string) {
  const ws = workbook.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 4 }], pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 } })
  ws.columns = widths.map(width => ({ width }))
  for (const row of [1, 2, 3]) ws.mergeCells(row, 1, row, headers.length)
  ws.getCell('A1').value = `Servicio Técnico · ${name}`
  ws.getCell('A1').font = { name: 'Calibri', size: 16, bold: true, color: { argb: 'FF2C5F7C' } }
  ws.getRow(1).height = 32
  ws.getCell('A2').value = context
  ws.getRow(2).height = 30
  ws.getCell('A2').alignment = { wrapText: true }
  ws.getCell('A3').value = 'Costos registrados en CLP; no representan pagos cobrados. Fechas y horas de Chile.'
  ws.getCell('A3').font = { size: 10, color: { argb: 'FF647780' } }
  ws.getRow(4).values = headers
  ws.getRow(4).height = 32
  ws.getRow(4).eachCell(cell => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2C5F7C' } }
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } }
    cell.alignment = { wrapText: true, vertical: 'middle' }
  })
  ws.pageSetup.printTitlesRow = '1:4'
  return ws
}
function finish(ws: ExcelJS.Worksheet, moneyColumns: number[] = []) {
  ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: Math.max(4, ws.rowCount), column: ws.columnCount } }
  for (let i = 5; i <= ws.rowCount; i++) {
    const row = ws.getRow(i)
    row.height = 42
    row.eachCell(cell => {
      cell.font = { name: 'Calibri', size: 11 }
      cell.alignment = { wrapText: true, vertical: 'top' }
      if (i % 2) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF0F6F8' } }
    })
  }
  moneyColumns.forEach(column => { ws.getColumn(column).numFmt = CLP })
}
const amountKeys = ['laborCost', 'partsCost', 'totalCost', 'finalServiceAmount'] as const

function amountSum(orders: ExportOrder[], key: typeof amountKeys[number]) {
  if (key === 'finalServiceAmount' && !orders.some(order => order[key] != null)) return null
  return orders.reduce((sum, order) => sum + (order[key] ?? 0), 0)
}

function subtotal(ws: ExcelJS.Worksheet, columns: number[], orders: ExportOrder[]) {
  const last = ws.rowCount
  const row = ws.addRow(['Total registrado (incluye canceladas)'])
  row.font = { bold: true }
  columns.forEach((column, i) => {
    const key = amountKeys[i]
    const result = amountSum(orders, key)
    if (result == null) return
    const letter = ws.getColumn(column).letter
    row.getCell(column).value = { formula: `SUBTOTAL(109,${letter}5:${letter}${last})`, result }
  })
}
export function buildServiceOrdersWorkbook(orders: ExportOrder[], filters: ExportFilters, now = new Date()) {
  if (!orders.length) throw new Error('No hay órdenes para exportar.')
  const wb = new ExcelJS.Workbook()
  wb.creator = 'Servicio Técnico'
  wb.created = now
  wb.calcProperties.fullCalcOnLoad = true
  const scope = filters.view ? `Vista: ${filters.view}${filters.month ? ` · Mes: ${filters.month}` : ''} · ` : ''
  const context = `${scope}Generado: ${formatChileDateTime(now.toISOString())} · Estado: ${filters.state} · Búsqueda: ${filters.search || 'Sin filtro'} · ${orders.length} órdenes`
  const main = sheet(wb, 'Órdenes', ['N.º OT', 'Creación (Chile)', 'Cliente', 'Categoría', 'Marca', 'Modelo', 'Serie / IMEI', 'Estado', 'Prioridad', 'Técnico', 'Fecha estimada', 'Entrega (Chile)', 'Mano de obra (CLP)', 'Repuestos (CLP)', 'Subtotal calculado (CLP)', 'Valor final del servicio (CLP)'], [28, 24, 32, 18, 20, 28, 26, 24, 16, 28, 22, 24, 22, 30, 34], context)
  const detail = sheet(wb, 'Detalle', ['N.º OT', 'Producto / servicio', 'Cantidad', 'Precio unitario (CLP)', 'Subtotal (CLP)'], [28, 50, 14, 24, 24], context)
  for (const order of orders) {
    const number = order.orderNumber || 'Sin número'
    main.addRow([number, formatChileDateTime(order.createdAt, ''), order.customerName, order.deviceType, order.deviceBrand, order.deviceModel ?? '', order.serialNumber ?? '', orderStatusLabels[order.status ?? 'pending'], priorityLabels[order.priority ?? 'medium'], order.technicianName, formatChileCalendarDate(order.estimatedDelivery, ''), formatChileDateTime(order.deliveredAt, ''), order.laborCost ?? 0, order.partsCost ?? 0, order.totalCost ?? 0, order.finalServiceAmount ?? null])
    for (const item of order.items ?? []) detail.addRow([number, item.productName, item.quantity ?? 1, item.unitPrice, item.unitPrice * (item.quantity ?? 1)])
  }
  finish(main, [13, 14, 15, 16]); subtotal(main, [13, 14, 15, 16], orders)
  finish(detail, [4, 5])
  const summary = sheet(wb, 'Resumen', ['Estado', 'Órdenes', 'Mano de obra (CLP)', 'Repuestos (CLP)', 'Subtotal calculado (CLP)', 'Valor final del servicio (CLP)'], [30, 14, 24, 24, 30, 34], context)
  for (const [status, label] of Object.entries(orderStatusLabels)) {
    const group = orders.filter(order => (order.status ?? 'pending') === status)
    summary.addRow([label, group.length, ...amountKeys.map(key => amountSum(group, key))])
  }
  const active = orders.filter(order => order.status !== 'cancelled')
  summary.addRow(['Total sin canceladas', active.length, ...amountKeys.map(key => amountSum(active, key))])
  finish(summary, [3, 4, 5, 6])
  return wb
}
export async function createServiceOrdersExcel(orders: ExportOrder[], filters: ExportFilters, now = new Date()) {
  const buffer = await buildServiceOrdersWorkbook(orders, filters, now).xlsx.writeBuffer()
  const bytes = new Uint8Array(buffer.byteLength)
  bytes.set(new Uint8Array(buffer))
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Santiago', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now).replace(':', '')
  return { blob: new Blob([bytes.buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), filename: `Ordenes-servicio-${todayInChile(now).replaceAll('-', '')}-${time}.xlsx` }
}
export function downloadServiceOrdersExcel(file: { blob: Blob; filename: string }) {
  const url = URL.createObjectURL(file.blob)
  const anchor = document.createElement('a')
  anchor.href = url; anchor.download = file.filename
  document.body.appendChild(anchor)
  try { anchor.click() } finally { anchor.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 1000) }
}
