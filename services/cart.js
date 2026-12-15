const appError = require('../utils/appError')
const { toFrontendImage, toGoodsLink } = require('./goods')

const mapCartItem = (item) => ({
  id: item.goods_id,
  name: item.name,
  link: toGoodsLink(item.goods_id),
  cover: toFrontendImage(item.cover),
  price: item.price,
  ...(item.sale < item.price ? { onSale: item.sale } : {}),
  category: item.category,
  tag: item.tags.map(Number),
  count: item.count,
  checked: true
})

const createCartService = ({ cartRepository }) => ({
  async getCart (userId) {
    const items = await cartRepository.findByUserId(userId)
    return { items: items.map(mapCartItem) }
  },

  async addItem (userId, goodsId) {
    const item = await cartRepository.add(userId, goodsId)
    if (!item) throw appError(404, 'Goods not found or unavailable')
    checkConflict(item)
    return { goodsId: item.goods_id, count: item.count }
  },

  async updateItem (userId, goodsId, count) {
    const item = await cartRepository.updateCount(userId, goodsId, count)
    if (!item) throw appError(404, 'Cart item not found or unavailable')
    checkConflict(item)
    return { goodsId: item.goods_id, count: item.count }
  },

  async removeItem (userId, goodsId) {
    if (!await cartRepository.remove(userId, goodsId)) throw appError(404, 'Cart item not found')
  }
})

const checkConflict = (item) => {
  if (item.error === 'stock') {
    const error = appError(409, 'Insufficient stock')
    error.details = item.details
    throw error
  }
}

module.exports = { createCartService, mapCartItem }
