const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const ts = require('typescript')

function fixture({ failAt = 0 } = {}) {
  const calls = []
  const module = { exports: {} }
  const dependencies = name => {
    if (name.includes('apiClient')) return { apiClient: { get: async (path, options) => {
      calls.push({ path, options })
      assert.equal(options.loading, 'silent')
      if (failAt === calls.length) throw new Error('network failure')
      const page = calls.length
      return { items: [{ id: String(page), name: 'Model' }], nextCursor: page < 3 ? String(page) : null }
    } } }
    if (name.includes('catalogPagination')) {
      const pagination = { exports: {} }
      vm.runInNewContext(compile('src/api/catalogPagination.ts'), { exports: pagination.exports, module: pagination, Set, DOMException })
      return pagination.exports
    }
    throw new Error(name)
  }
  function compile(path) {
    return ts.transpileModule(fs.readFileSync(path, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
  }
  vm.runInNewContext(compile('src/api/deviceCatalogApi.ts'), { exports: module.exports, module, require: dependencies, URLSearchParams })
  return { api: module.exports.deviceCatalogApi, calls }
}

test('sequential model pages are silent and share the same cache policy', async () => {
  const f = fixture()
  const result = await f.api.models('samsung')
  assert.equal(result.items.length, 3)
  assert.equal(f.calls.length, 3)
  assert.ok(f.calls.every(({ options }) => !options.bypassCache && options.cacheTtlMs === 3600000))
})

test('retry bypasses cache on every brand page', async () => {
  const f = fixture()
  const signal = new AbortController().signal
  await f.api.brands('', undefined, signal, true)
  assert.equal(f.calls.length, 3)
  assert.ok(f.calls.every(({ options }) => options.bypassCache && options.signal === signal))
})

test('a later page failure reaches the selector without returning a partial list', async () => {
  const f = fixture({ failAt: 2 })
  await assert.rejects(f.api.models('samsung'), /network failure/)
  assert.equal(f.calls.length, 2)
})
