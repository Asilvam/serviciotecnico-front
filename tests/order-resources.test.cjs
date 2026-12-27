const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const ts = require('typescript')
function fixture() {
  const pending = [], calls = []
  const mod = { exports: {} }
  const api = name => {
    const list = options => {
      calls.push({ name, options })
      assert.equal(options.loading, 'silent')
      return new Promise((resolve, reject) => pending.push({ resolve, reject }))
    }
    return {
      list,
      listPage(filters, options) {
        assert.deepEqual(filters, { view: 'work', page: 1 })
        return list(options)
      },
    }
  }
  const code = ts.transpileModule(fs.readFileSync('src/api/orderResources.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
  vm.runInNewContext(code, { exports: mod.exports, module: mod, require: name => {
    const key = name.split('/').pop().replace('.ts', '')
    return { [key]: api(key) }
  } })
  return { load: (...args) => mod.exports.loadOrderResources({ view: 'work', page: 1 }, ...args), pending, calls }
}

test('list resources start in parallel and stay silent until all have settled', async () => {
  const f = fixture()
  let settled = false
  const result = f.load(false).then(value => { settled = true; return value })
  assert.equal(f.calls.length, 4)
  f.pending.slice(0, 3).forEach(p => p.resolve([]))
  await Promise.resolve()
  assert.equal(settled, false)
  f.pending[3].resolve([])
  await result
  assert.equal(settled, true)
})

test('technician skips restricted directories and manual refresh bypasses cache', async () => {
  const f = fixture()
  const signal = new AbortController().signal
  const result = f.load(true, signal, true)
  assert.deepEqual(f.calls.map(call => call.name), ['serviceOrdersApi', 'productsApi'])
  assert.ok(f.calls.every(call => call.options.bypassCache && call.options.signal === signal))
  f.pending.forEach(p => p.resolve([]))
  await result
})

test('failure waits for remaining resources before showing a retry', async () => {
  const f = fixture()
  let settled = false
  const rejection = assert.rejects(f.load(false).finally(() => { settled = true }), /network/)
  f.pending[0].reject(new Error('network'))
  await Promise.resolve()
  assert.equal(settled, false)
  f.pending.slice(1).forEach(p => p.resolve([]))
  await rejection
  assert.equal(settled, true)
})
