const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const ts = require('typescript')
const mod = { exports: {} }
vm.runInThisContext('(function(exports,module){' + ts.transpileModule(fs.readFileSync('src/utils/orderPagination.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText + '\n})')(mod.exports, mod)
const { paginateOrders } = mod.exports

test('shows 25 per page and keeps the full filtered set for export', () => {
  const orders = Array.from({ length: 51 }, (_, id) => ({ id }))
  assert.equal(paginateOrders(orders, 1).items.length, 25)
  const second = paginateOrders(orders, 2)
  assert.equal(second.first, 26)
  assert.equal(second.last, 50)
  assert.equal(second.items[0].id, 25)
  assert.equal(paginateOrders(orders, 3).items.length, 1)
  assert.equal(orders.length, 51)
})
test('clamps a vanished last page after cancellation or removal', () => {
  const result = paginateOrders(Array(25).fill(0), 2)
  assert.equal(result.page, 1)
  assert.equal(result.totalPages, 1)
  assert.equal(result.last, 25)
  assert.equal(paginateOrders([], 4).first, 0)
})
