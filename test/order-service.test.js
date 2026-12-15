const test = require('node:test')
const assert = require('node:assert/strict')
const { createOrderService } = require('../services/order')
const { validateCheckout } = require('../schemas/order')

const createFixture = () => {
  const writes = []
  const goods = [{ id: 1, name: 'Coffee', price: 100, sale: 90, stock: 2, status: true }]
  const cart = [{ goodsId: 1, count: 2 }]
  const tx = {
    lockCart: async () => cart,
    lockGoods: async () => goods,
    findStatus: async () => ({ id: 6 }),
    insertOrder: async () => writes.push('insert'),
    changeStock: async (id, delta) => writes.push([id, delta]),
    clearCart: async () => writes.push('clear')
  }
  return { service: createOrderService({ orderRepository: { transaction: (work) => work(tx) } }), goods, writes, cart }
}

test('checkout computes the current price and deducts stock before clearing the cart', async () => {
  const { service, writes } = createFixture()
  const result = await service.create('customer', [1])
  assert.equal(result.totalPrice, 180)
  assert.equal(result.orderStatusId, 6)
  assert.deepEqual(writes, ['insert', [1, -2], 'clear'])
})

test('checkout reports shortages before any write', async () => {
  const { service, writes, goods, cart } = createFixture()
  goods[0].stock = 1
  cart.push({ goodsId: 2, count: 3 })
  goods.push({ ...goods[0], id: 2, stock: 2 })
  await assert.rejects(service.create('customer', [1, 2]), {
    statusCode: 409,
    message: 'Insufficient stock',
    details: [{ goodsId: 1, requested: 2, available: 1 }, { goodsId: 2, requested: 3, available: 2 }]
  })
  assert.deepEqual(writes, [])
})

test('checkout reports the same 404 for missing cart items and unpublished goods', async () => {
  const { service, writes, goods } = createFixture()
  const expected = { statusCode: 404, message: 'Cart item not found or unavailable' }
  goods[0].status = false
  goods[0].stock = 10
  await assert.rejects(service.create('customer', [1, 2]), {
    ...expected,
    details: [
      { goodsId: 1, requested: 2, available: 0 },
      { goodsId: 2, requested: null, available: 0 }
    ]
  })
  assert.deepEqual(writes, [])
})

test('checkout requires unique positive integer goods IDs', () => {
  assert.deepEqual(validateCheckout({ goodsIds: [1, 2] }), [1, 2])
  for (const goodsIds of [[], [1, 1], [0], ['1'], [2147483648]]) {
    assert.throws(() => validateCheckout({ goodsIds }), { statusCode: 400 })
  }
})
