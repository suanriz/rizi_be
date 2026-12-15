const test = require('node:test')
const assert = require('node:assert/strict')
const { createApp } = require('../app')
const { dataSource } = require('../db/data-source')

const dependencies = {
  registerService: {},
  loginService: {},
  goodsService: {},
  cartService: {},
  orderService: {}
}

const requestHealth = async () => {
  const server = createApp(dependencies).listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  const { port } = server.address()

  try {
    return await fetch(`http://127.0.0.1:${port}/api/health`)
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
  }
}

test('GET /api/health reports a healthy database connection', async () => {
  const originalQuery = dataSource.query
  dataSource.query = async () => [{ '?column?': 1 }]

  try {
    const response = await requestHealth()

    assert.equal(response.status, 200)
    assert.equal(await response.text(), 'OK')
  } finally {
    dataSource.query = originalQuery
  }
})

test('GET /api/health reports an unavailable database connection', async () => {
  const originalQuery = dataSource.query
  dataSource.query = async () => { throw new Error('Database unavailable') }

  try {
    const response = await requestHealth()

    assert.equal(response.status, 503)
    assert.equal(await response.text(), 'DB Unavailable')
  } finally {
    dataSource.query = originalQuery
  }
})
