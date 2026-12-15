const test = require('node:test')
const assert = require('node:assert/strict')
const { dataSource } = require('../db/data-source')
const { goodsRepository } = require('../repositories/goods')

test('goods writes force zero-stock products offline and allow explicit republication after restock', async (t) => {
  const stored = { id: 7, stock: 0, status: true }
  const repo = {
    findOne: async () => stored,
    findOneBy: async () => ({ id: 1 }),
    existsBy: async () => true,
    delete: async () => {},
    save: async (data) => ({ id: 7, ...data })
  }
  t.mock.method(dataSource, 'transaction', (callback) => callback({ getRepository: () => repo }))
  const input = { categoryId: 1, tagIds: [], cover: 'cover.jpg', otherImages: [], status: true }

  assert.equal((await goodsRepository.create({ ...input, stock: 0 }, null)).goods.status, false)
  assert.equal((await goodsRepository.update(7, input, null)).goods.status, false)
  assert.equal((await goodsRepository.update(7, { ...input, stock: 3 }, null)).goods.status, true)
})

test('goods removal locks the record and only deletes an unpublished product', async (t) => {
  let goods = null
  let failure
  const deleted = []
  const repo = {
    async findOne (options) {
      assert.deepEqual(options, { where: { id: 7 }, lock: { mode: 'pessimistic_write' } })
      return goods
    },
    async delete (criteria) {
      if (failure) throw failure
      deleted.push(criteria)
    }
  }
  t.mock.method(dataSource, 'transaction', (callback) => callback({
    getRepository (name) {
      assert.equal(name, 'Goods')
      return repo
    }
  }))

  assert.deepEqual(await goodsRepository.remove(7), { error: 'not_found' })
  goods = { id: 7, status: true }
  assert.deepEqual(await goodsRepository.remove(7), { error: 'published' })
  assert.deepEqual(deleted, [])

  goods.status = false
  for (const constraint of ['fk_cart_item_goods_id_goods', 'fk_order_items_goods_id_goods']) {
    failure = Object.assign(new Error('Foreign key violation'), { code: '23503', constraint })
    assert.deepEqual(await goodsRepository.remove(7), { error: 'referenced' })
  }
  failure = new Error('Unexpected database error')
  await assert.rejects(goodsRepository.remove(7), failure)
  failure = null
  assert.deepEqual(await goodsRepository.remove(7), { id: 7 })
  assert.deepEqual(deleted, [{ id: 7 }])
})
