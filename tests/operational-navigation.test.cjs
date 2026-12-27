const assert = require('node:assert/strict')
const { test } = require('node:test')

const navigation = import('../src/auth/operationalNavigation.ts')

test('reception and administrators have all four direct module links', async () => {
  const { operationalLinks } = await navigation
  for (const role of ['receptionist', 'admin']) {
    assert.deepEqual(operationalLinks(role).map(link => link.to), [
      '/service-orders',
      '/customers',
      '/products',
      '/technicians',
    ])
  }
})

test('technicians have only Orders and Products, and unknown roles have no links', async () => {
  const { operationalLinks } = await navigation
  assert.deepEqual(operationalLinks('technician').map(link => link.to), [
    '/service-orders',
    '/products',
  ])
  assert.deepEqual(operationalLinks('unknown'), [])
  assert.deepEqual(operationalLinks(), [])
})
