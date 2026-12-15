const { validateCheckout } = require('../schemas/order')

const createOrderController = ({ orderService }) => ({
  async create (req, res) {
    const data = await orderService.create(req.auth.userId, validateCheckout(req.body))
    res.status(201).json({ status: 'success', data })
  }
})

module.exports = { createOrderController }
