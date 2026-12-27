const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const path = require('node:path')
const ts = require('typescript')
function load(file) {
  const mod = { exports: {} }
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText
  vm.runInThisContext('(function(exports,module,require){' + code + '\n})')(mod.exports, mod, dep => dep.startsWith('.') ? load(path.resolve(path.dirname(file), dep)) : require(dep))
  return mod.exports
}
const { buildServiceOrdersWorkbook, createServiceOrdersExcel } = load(path.resolve('src/utils/serviceOrdersExcel.ts'))
const orders = [
  { orderNumber: 'OT-20261107-6972', customerName: '=Cliente', technicianName: 'Roberto Nuñez', deviceType: 'CELULAR', deviceBrand: 'SAMSUNG', deviceModel: 'S21', serialNumber: '000123456789012345', status: 'pending', priority: 'high', createdAt: '2026-11-14T01:00:00Z', estimatedDelivery: '2026-11-14', laborCost: 5000, partsCost: 7000, totalCost: 12000, finalServiceAmount: 9000, items: [{ productName: '=Pantalla', quantity: 2, unitPrice: 3500 }] },
  { orderNumber: 'OT-20261107-1111', customerName: 'Otro', technicianName: 'Sin asignar', deviceType: 'CELULAR', deviceBrand: 'APPLE', status: 'cancelled', totalCost: 2000 },
]
test('XLSX round trip preserves OT, text identifiers, numeric costs and separated cancelled totals', async () => {
  const wb = buildServiceOrdersWorkbook(orders, { search: 'cliente', state: 'Todos los estados' })
  const data = await wb.xlsx.writeBuffer()
  const ExcelJS = require('exceljs')
  const result = new ExcelJS.Workbook()
  await result.xlsx.load(data)
  assert.equal(result.worksheets.length, 3)
  const main = result.getWorksheet('Órdenes')
  assert.equal(main.getCell('A4').value, 'N.º OT')
  assert.equal(main.getCell('A5').value, orders[0].orderNumber)
  assert.equal(main.getCell('C5').value, '=Cliente')
  assert.equal(main.getCell('G5').value, '000123456789012345')
  assert.equal(main.getCell('H5').value, 'Pendiente')
  assert.equal(main.getCell('I5').value, 'Alta')
  assert.equal(main.getCell('P5').value, 9000)
  assert.equal(main.getCell('P6').value, null)
  assert.equal(result.getWorksheet('Resumen').getCell('F11').value, 9000)
  assert.equal(main.getCell('O5').value, 12000)
  assert.match(main.getCell('K5').value, /14/)
  assert.match(main.getCell('B5').value, /13/)
  assert.equal(main.getCell('O7').value.result, 14000)
  assert.equal(main.views[0].ySplit, 4)
  assert.ok(main.autoFilter)
  const detail = result.getWorksheet('Detalle')
  assert.equal(detail.getCell('A5').value, orders[0].orderNumber)
  assert.equal(detail.getCell('B5').value, '=Pantalla')
  assert.equal(detail.getCell('E5').value, 7000)
  assert.equal(result.getWorksheet('Resumen').getCell('E11').value, 12000)
})
test('filtered subset exports only selected orders, handles no detail and refuses empty list', () => {
  const wb = buildServiceOrdersWorkbook([orders[1]], { search: '', state: 'Cancelada' })
  assert.equal(wb.getWorksheet('Órdenes').getCell('A5').value, orders[1].orderNumber)
  assert.equal(wb.getWorksheet('Detalle').rowCount, 4)
  assert.throws(() => buildServiceOrdersWorkbook([], {}), /No hay órdenes/)
})
test('download filename uses Chile day and time at UTC day boundary', async () => {
  const file = await createServiceOrdersExcel(orders, { search: '', state: 'Todas' }, new Date('2026-11-14T01:00:00Z'))
  assert.equal(file.filename, 'Ordenes-servicio-20261113-2200.xlsx')
  assert.ok(file.blob.size > 1000)
})
