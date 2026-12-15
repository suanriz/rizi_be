const test = require('node:test')
const assert = require('node:assert/strict')
const { validateGoodsListQuery, validateGoodsInput } = require('../schemas/goods')

const validGoodsBody = {
  name: 'Test goods',
  price: 300,
  onSale: 250,
  category: 1,
  tag: [1, 2, 2],
  cover: '/storeGoods/cover.jpg',
  imgs: ['/storeGoods/1.jpg', '/storeGoods/2.jpg', '/storeGoods/3.jpg', '/storeGoods/4.jpg'],
  status: true,
  flavor: 'Berry',
  flavorDetail: 'Berry flavor',
  roast: 'Light',
  acidity: 5,
  info: 'Product info'
}

test('goods list query applies pagination defaults and validates bounds', () => {
  assert.deepEqual(validateGoodsListQuery({}), { page: 1, pageSize: 8, category: null, keyword: '' })
  assert.deepEqual(validateGoodsListQuery({ page: '2', pageSize: '6', category: '3', keyword: '  Coffee  ' }), { page: 2, pageSize: 6, category: 3, keyword: 'Coffee' })
  assert.throws(() => validateGoodsListQuery({ pageSize: '101' }), (err) => err.statusCode === 400)
  assert.throws(() => validateGoodsListQuery({ keyword: 'a'.repeat(51) }), (err) => err.statusCode === 400)
})

test('goods input maps admin fields, removes duplicate tags and accepts stock', () => {
  const result = validateGoodsInput({ ...validGoodsBody, stock: 999 })
  assert.equal(result.name, validGoodsBody.name)
  assert.equal(result.sale, validGoodsBody.onSale)
  assert.deepEqual(result.tagIds, [1, 2])
  assert.equal(result.stock, 999)
})

test('stock is optional and accepts only non-negative PostgreSQL integers', () => {
  assert.equal(validateGoodsInput(validGoodsBody).stock, undefined)
  assert.equal(validateGoodsInput({ ...validGoodsBody, stock: 0 }).stock, 0)
  for (const stock of [-1, 1.5, '2', null, 2147483648]) {
    assert.throws(() => validateGoodsInput({ ...validGoodsBody, stock }), { statusCode: 400 })
  }
})

test('goods input rejects invalid prices, acidity and image paths', () => {
  assert.throws(
    () => validateGoodsInput({ ...validGoodsBody, onSale: 400, acidity: 6, imgs: [] }),
    (err) => err.statusCode === 400 && err.details.length === 3
  )
})

test('goods input requires a boolean status and preserves both values', () => {
  for (const status of [true, false]) {
    assert.equal(validateGoodsInput({ ...validGoodsBody, status }).status, status)
  }
  for (const status of [0, 1, 'true', 'false', null, undefined]) {
    assert.throws(
      () => validateGoodsInput({ ...validGoodsBody, status }),
      (err) => err.statusCode === 400 && err.details.some((detail) => detail.field === 'status')
    )
  }
})

