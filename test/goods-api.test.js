const test = require('node:test')
const assert = require('node:assert/strict')
const jwt = require('jsonwebtoken')
const config = require('../config')
const { createApp } = require('../app')

const validGoodsBody = {
  stock: 0,
  name: 'Test goods',
  price: 300,
  onSale: 250,
  category: 1,
  tag: [1, 2],
  cover: '/storeGoods/cover.jpg',
  imgs: ['/storeGoods/1.jpg', '/storeGoods/2.jpg', '/storeGoods/3.jpg', '/storeGoods/4.jpg'],
  status: true,
  flavor: 'Berry',
  flavorDetail: 'Berry flavor',
  roast: 'Light',
  acidity: 5,
  info: 'Product info'
}

const withServer = async (goodsService, callback) => {
  const registerService = { register: async () => assert.fail('register must not be called') }
  const loginService = { login: async () => assert.fail('login must not be called') }
  const server = createApp({ registerService, loginService, goodsService }).listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  const { port } = server.address()
  try {
    await callback(`http://127.0.0.1:${port}`)
  } finally {
    await new Promise((resolve, reject) => server.close((err) => err ? reject(err) : resolve()))
  }
}

const tokenFor = (accountType) => jwt.sign({ sub: 'user-id', accountType }, config.secret.jwtSecret, { expiresIn: '1h' })

test('public goods list and detail do not require authentication', async () => {
  const goodsService = {
    getList: async (query) => ({ query, list: [], total: 0 }),
    getDetail: async (id) => ({ id, name: 'Coffee' })
  }
  await withServer(goodsService, async (baseUrl) => {
    const listResponse = await fetch(`${baseUrl}/api/v1/goods?page=2&pageSize=6&category=1&keyword=Coffee`)
    const detailResponse = await fetch(`${baseUrl}/api/v1/goods/3`)
    const listBody = await listResponse.json()

    assert.equal(listResponse.status, 200)
    assert.deepEqual(listBody.data.query, { page: 2, pageSize: 6, category: 1, keyword: 'Coffee' })
    assert.equal(detailResponse.status, 200)
  })
})

test('goods writes use one 401 response for unusable credentials and 403 for customers', async () => {
  const goodsService = { create: async () => assert.fail('unauthorized request must not reach service') }
  await withServer(goodsService, async (baseUrl) => {
    const expired = jwt.sign(
      { sub: 'user-id', accountType: 'staff' },
      config.secret.jwtSecret,
      { expiresIn: -1 }
    )
    for (const authorization of [undefined, 'Basic invalid', 'Bearer invalid', `Bearer ${expired}`]) {
      const headers = { 'content-type': 'application/json' }
      if (authorization) headers.authorization = authorization
      const response = await fetch(`${baseUrl}/api/v1/goods`, {
        method: 'POST', headers, body: JSON.stringify(validGoodsBody)
      })
      assert.equal(response.status, 401)
      assert.deepEqual(await response.json(), { status: 'failed', message: 'Authentication required' })
    }
    const customerToken = await fetch(`${baseUrl}/api/v1/goods`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${tokenFor('customer')}` },
      body: JSON.stringify(validGoodsBody)
    })

    assert.equal(customerToken.status, 403)
  })
})

test('staff token can create, update and request deletion', async () => {
  const calls = []
  const goodsService = {
    create: async (input, userId) => { calls.push(['create', userId, input.status]); return { id: 1 } },
    update: async (id, input, userId) => { calls.push(['update', id, userId, input.status]); return { id } },
    remove: async (id) => {
      calls.push(['remove', id])
      return { id }
    }
  }
  const headers = {
    'content-type': 'application/json',
    authorization: `Bearer ${tokenFor('staff')}`
  }

  await withServer(goodsService, async (baseUrl) => {
    const missingStock = await fetch(`${baseUrl}/api/v1/goods`, {
      method: 'POST', headers, body: JSON.stringify({ ...validGoodsBody, stock: undefined })
    })
    assert.equal(missingStock.status, 400)
    assert.deepEqual((await missingStock.json()).details, [{ field: 'stock', message: 'Stock is required' }])

    const created = await fetch(`${baseUrl}/api/v1/goods`, { method: 'POST', headers, body: JSON.stringify(validGoodsBody) })
    const updated = await fetch(`${baseUrl}/api/v1/goods/1`, {
      method: 'PATCH', headers, body: JSON.stringify({ ...validGoodsBody, status: false, stock: undefined })
    })
    for (const [method, path] of [['POST', '/goods'], ['PATCH', '/goods/1']]) {
      const invalid = await fetch(`${baseUrl}/api/v1${path}`, {
        method, headers, body: JSON.stringify({ ...validGoodsBody, status: 0 })
      })
      assert.equal(invalid.status, 400)
      assert.deepEqual((await invalid.json()).details, [{ field: 'status', message: 'Status must be a boolean' }])
    }
    const deleted = await fetch(`${baseUrl}/api/v1/goods/1`, { method: 'DELETE', headers })

    assert.equal(created.status, 201)
    assert.equal(updated.status, 200)
    assert.equal(deleted.status, 200)
    for (const response of [created, updated, deleted]) {
      assert.deepEqual(await response.json(), { status: 'success', data: { id: 1 } })
    }
  })

  assert.deepEqual(calls, [['create', 'user-id', true], ['update', 1, 'user-id', false], ['remove', 1]])
})
