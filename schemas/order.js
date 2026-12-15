const appError = require('../utils/appError')

const validateCheckout = (body) => {
  const ids = body?.goodsIds
  if (!Array.isArray(ids) || !ids.length || new Set(ids).size !== ids.length ||
      ids.some((id) => !Number.isInteger(id) || id < 1 || id > 2147483647)) {
    throw appError(400, 'Goods ids must be a non-empty array of unique positive integers')
  }
  return ids
}

module.exports = { validateCheckout }
