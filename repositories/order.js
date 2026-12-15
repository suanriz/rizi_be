const { dataSource } = require('../db/data-source')

const orderRepository = {
  transaction (work) {
    return dataSource.transaction((manager) => work({
      lockCart (userId, ids) {
        return manager.query(`SELECT goods_id AS "goodsId", count FROM cart_items
          WHERE user_id = $1 AND goods_id = ANY($2::int[]) ORDER BY goods_id FOR UPDATE`, [userId, ids])
      },
      lockGoods (ids) {
        return manager.query('SELECT id, name, price, sale, stock, status FROM goods WHERE id = ANY($1::int[]) ORDER BY id FOR UPDATE', [ids])
      },
      findStatus (label) {
        return manager.getRepository('OrderStatus').findOneByOrFail({ label })
      },
      async insertOrder (order, items) {
        await manager.insert('Order', order)
        await manager.insert('OrderItem', items.map(({ goodsId, price, count, totalPrice }) => ({
          orderId: order.id, goodsId, price, count, totalPrice
        })))
      },
      changeStock (goodsId, delta) {
        return manager.query(`UPDATE goods
          SET stock = stock + $2, status = status AND (stock + $2 > 0), updated_at = CURRENT_TIMESTAMP
          WHERE id = $1`, [goodsId, delta])
      },
      clearCart (userId, ids) {
        return manager.query('DELETE FROM cart_items WHERE user_id = $1 AND goods_id = ANY($2::int[])', [userId, ids])
      }
    }))
  }
}

module.exports = { orderRepository }
