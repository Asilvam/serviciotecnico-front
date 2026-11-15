const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const ts = require('typescript')
function fixture(cached = false) {
  const pending = [], calls = []
  let starts = 0, finishes = 0
  const mod = { exports: {} }
  const api = name => ({ list: options => {
    calls.push(name)
    assert.equal(options.loading, 'silent')
    if (!cached) options.onNetworkStart()
    return new Promise((resolve, reject) => pending.push({ resolve, reject }))
  } })
  const code = ts.transpileModule(fs.readFileSync('src/api/orderResources.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
  vm.runInNewContext(code, { exports: mod.exports, module: mod, require: name => {
    if (name.includes('loadingAlert')) return { startLoadingAlert: title => { assert.equal(title, 'Cargando órdenes de servicio…'); starts++; return () => { finishes++ } } }
    const key = name.split('/').pop().replace('.ts', '')
    return { [key]: api(key) }
  } })
  return { load: mod.exports.loadOrderResources, pending, calls, starts: () => starts, finishes: () => finishes }
}
test('all four resources start in parallel and share one loading until the last settles', async () => {
  const f = fixture(), result = f.load(false)
  assert.equal(f.calls.length, 4)
  assert.equal(f.starts(), 1)
  f.pending.slice(0, 3).forEach(p => p.resolve([]))
  await Promise.resolve()
  assert.equal(f.finishes(), 0)
  f.pending[3].resolve([])
  await result
  assert.equal(f.finishes(), 1)
})
test('cached technician view skips restricted directories and loading', async () => {
  const f = fixture(true), result = f.load(true)
  assert.deepEqual(f.calls, ['serviceOrdersApi', 'productsApi'])
  f.pending.forEach(p => p.resolve([]))
  await result
  assert.equal(f.starts(), 0)
  assert.equal(f.finishes(), 0)
})
test('failure waits for remaining requests and always releases loading', async () => {
  const f = fixture(), result = f.load(false)
  const rejection = assert.rejects(result, /network/)
  f.pending[0].reject(new Error('network'))
  await Promise.resolve()
  assert.equal(f.finishes(), 0)
  f.pending.slice(1).forEach(p => p.resolve([]))
  await rejection
  assert.equal(f.finishes(), 1)
})
