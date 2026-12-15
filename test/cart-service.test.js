const test = require('node:test')
const assert = require('node:assert/strict')
const { createCartService } = require('../services/cart')

test('cart list maps database products to frontend cart items', async () => {
  const service = createCartService({
    cartRepository: {
      findByUserId: async () => [{
        goods_id: 2,
        count: 3,
        name: 'Coffee',
        cover: '/storeGoods/coffeeA.jpg',
        price: 300,
        sale: 250,
        category: 1,
        tags: [1]
      }]
    }
  })
  const result = await service.getCart('user-id')

  assert.deepEqual(result.items[0], {
    id: 2,
    count: 3,
    checked: true,
    name: 'Coffee',
    link: '/store/2',
    cover: 'img/storeGoods/coffeeA',
    price: 300,
    onSale: 250,
    category: 1,
    tag: [1]
  })
})

test('adding a duplicate cart item returns its incremented count', async () => {
  const service = createCartService({
    cartRepository: { add: async () => ({ goods_id: 2, count: 4 }) }
  })
  assert.deepEqual(await service.addItem('user-id', 2), { goodsId: 2, count: 4 })
})

test('cart update and removal reject missing items', async () => {
  const service = createCartService({
    cartRepository: {
      updateCount: async () => null,
      remove: async () => false
    }
  })
  await assert.rejects(service.updateItem('user-id', 2, 3), {
    statusCode: 404, message: 'Cart item not found or unavailable'
  })
  await assert.rejects(service.removeItem('user-id', 2), (err) => err.statusCode === 404)
})

test('cart writes report stock conflicts', async () => {
  const details = [{ goodsId: 2, requested: 3, available: 2 }]
  const shortage = { error: 'stock', details }
  const service = createCartService({
    cartRepository: {
      add: async () => shortage,
      updateCount: async () => shortage
    }
  })
  const expected = { statusCode: 409, message: 'Insufficient stock', details }
  await assert.rejects(service.addItem('user-id', 2), expected)
  await assert.rejects(service.updateItem('user-id', 2, 3), expected)
})
