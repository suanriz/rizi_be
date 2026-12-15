const { randomUUID } = require('node:crypto')
const appError = require('../utils/appError')

const MAX_INTEGER = 2147483647
const createOrderService = ({ orderRepository }) => ({
  create (userId, ids) {
    return orderRepository.transaction(async (tx) => {
      const cart = await tx.lockCart(userId, ids)
      const counts = new Map(cart.map(({ goodsId, count }) => [goodsId, count]))
      const goods = new Map((await tx.lockGoods(ids)).map((item) => [item.id, item]))
      const unavailable = ids.flatMap((goodsId) => {
        const requested = counts.get(goodsId) ?? null
        return requested === null || !goods.get(goodsId)?.status
          ? [{ goodsId, requested, available: 0 }]
          : []
      })
      if (unavailable.length) {
        const error = appError(404, 'Cart item not found or unavailable')
        error.details = unavailable
        throw error
      }
      const shortages = cart.flatMap(({ goodsId, count }) => {
        const available = goods.get(goodsId).stock
        return count > available ? [{ goodsId, requested: count, available }] : []
      })
      if (shortages.length) {
        const error = appError(409, 'Insufficient stock')
        error.details = shortages
        throw error
      }
      const items = cart.map(({ goodsId, count }) => {
        const { name, sale, price } = goods.get(goodsId)
        const unitPrice = Math.min(sale, price)
        return { goodsId, name, price: unitPrice, count, totalPrice: unitPrice * count }
      })
      const totalPrice = items.reduce((total, item) => total + item.totalPrice, 0)
      if (totalPrice > MAX_INTEGER) throw appError(409, 'Order total exceeds supported amount')
      const { id: orderStatusId } = await tx.findStatus('新訂單')
      const order = { id: randomUUID(), orderStatusId, totalPrice, createdAt: new Date() }
      await tx.insertOrder({ ...order, userId }, items)
      for (const { goodsId, count } of items) await tx.changeStock(goodsId, -count)
      await tx.clearCart(userId, ids)
      return { ...order, items }
    })
  }
})

module.exports = { createOrderService }
