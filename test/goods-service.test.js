const test = require('node:test')
const assert = require('node:assert/strict')
const { createGoodsService } = require('../services/goods')

const rawGoods = {
  id: 1,
  name: 'Coffee',
  price: 300,
  sale: 250,
  category: 1,
  cover: '/storeGoods/coffeeA.jpg',
  tags: [1, 2]
}

test('public goods list returns only card fields and pagination total', async () => {
  const service = createGoodsService({
    goodsRepository: { findPublicList: async () => ({ list: [rawGoods], total: 1 }) }
  })
  const result = await service.getList({ page: 1, pageSize: 8, category: null })

  assert.deepEqual(result, {
    list: [{
      id: 1,
      name: 'Coffee',
      link: '/store/1',
      cover: 'img/storeGoods/coffeeA',
      price: 300,
      onSale: 250,
      category: 1,
      tag: [1, 2]
    }],
    total: 1
  })
})

test('public goods detail formats images, acidity and info for the storefront', async () => {
  const service = createGoodsService({
    goodsRepository: {
      findPublicDetailById: async () => ({
        ...rawGoods,
        images: ['/storeGoods/coffeeA.jpg', '/storeGoods/coffeeB.jpg'],
        flavor: 'Berry',
        flavor_detail: 'Berry flavor',
        roast: 'Light',
        acidity: 5,
        info: 'Line one\nLine two'
      })
    }
  })
  const result = await service.getDetail(1)

  assert.deepEqual(result.detail, {
    imgs: ['img/storeGoods/coffeeB'],
    features: { flavor: 'Berry', flavorDetail: 'Berry flavor', roast: 'Light', acidity: '5分' },
    info: ['Line one', 'Line two']
  })
})

test('goods create passes staff id and returns the new id', async () => {
  let received
  const service = createGoodsService({
    goodsRepository: {
      create: async (input, userId) => {
        received = { input, userId }
        return { goods: { id: 9 } }
      }
    }
  })
  const input = { name: 'Coffee' }

  assert.deepEqual(await service.create(input, 'staff-id'), { id: 9 })
  assert.deepEqual(received, { input, userId: 'staff-id' })
})

test('goods delete returns the deleted ID and maps repository conflicts', async () => {
  const service = createGoodsService({
    goodsRepository: {
      remove: async (id) => id === 1 ? { id } : { error: ['not_found', 'published', 'referenced'][id - 2] }
    }
  })
  assert.deepEqual(await service.remove(1), { id: 1 })
  await assert.rejects(service.remove(2), { statusCode: 404, message: 'Goods not found' })
  const conflict = { statusCode: 409, message: 'Goods cannot be deleted while published or referenced by a cart or order' }
  await assert.rejects(service.remove(3), conflict)
  await assert.rejects(service.remove(4), conflict)
})
