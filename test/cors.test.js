const test = require('node:test')
const assert = require('node:assert/strict')
const config = require('../config')
const { createApp } = require('../app')

const withServer = async (callback) => {
  const dependencies = {
    registerService: {},
    loginService: {},
    goodsService: {},
    cartService: {},
    orderService: {}
  }
  const server = createApp(dependencies).listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  const { port } = server.address()

  try {
    await callback(`http://127.0.0.1:${port}`)
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
  }
}

const preflight = (baseUrl, origin) => fetch(`${baseUrl}/api/v1/goods`, {
  method: 'OPTIONS',
  headers: {
    origin,
    'access-control-request-method': 'GET'
  }
})

test('CORS allows the GitHub Pages frontend', async () => {
  await withServer(async (baseUrl) => {
    for (const origin of config.web.corsOrigins) {
      const response = await preflight(baseUrl, origin)

      assert.equal(response.status, 204)
      assert.equal(response.headers.get('access-control-allow-origin'), origin)
    }
  })
})

test('CORS omits access for an origin outside the allowlist', async () => {
  await withServer(async (baseUrl) => {
    const response = await preflight(baseUrl, 'https://example.com')

    assert.equal(response.status, 204)
    assert.equal(response.headers.get('access-control-allow-origin'), null)
  })
})

test('requests without an Origin header continue to work', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/missing`)

    assert.equal(response.status, 404)
    assert.deepEqual(await response.json(), { status: 'failed', message: 'Page not found' })
  })
})
