const express = require('express')
const { customerAuth } = require('../middlewares/customer-auth')

const createOrderRouter = ({ orderController }) => {
  const router = express.Router()
  router.post('/', customerAuth, orderController.create)
  return router
}

module.exports = { createOrderRouter }
