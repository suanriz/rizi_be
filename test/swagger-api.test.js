const { test } = require('node:test')
const assert = require('node:assert/strict')
const { createApp } = require('../app')
const { openApiDocument } = require('../config/swagger')

test('OpenAPI document contains every deployed API operation', () => {
  const operations = Object.values(openApiDocument.paths)
    .flatMap((pathItem) => Object.keys(pathItem))
  assert.equal(operations.length, 14)
  assert.ok(openApiDocument.paths['/api/health'].get)
  assert.ok(openApiDocument.paths['/api/v1/register'].post)
  assert.ok(openApiDocument.paths['/api/v1/goods/{goodsId}'].delete)
  assert.ok(openApiDocument.paths['/api/v1/cart/items/{goodsId}'].patch)
  assert.ok(openApiDocument.paths['/api/v1/orders'].post)
})

test('GET /api-docs.json serves the OpenAPI document', async () => {
  const app = createApp()
  const server = app.listen(0)

  try {
    const { port } = server.address()
    const response = await fetch(`http://127.0.0.1:${port}/api-docs.json`)
    const body = await response.json()
    assert.equal(response.status, 200)
    assert.equal(body.openapi, '3.0.3')
    assert.equal(body.servers[0].url, 'https://rizi-be.onrender.com')
  } finally {
    await new Promise((resolve, reject) => server.close((err) => err ? reject(err) : resolve()))
  }
})

test('GET /api-docs/ serves an interactive Swagger UI', async () => {
  const app = createApp()
  const server = app.listen(0)

  try {
    const { port } = server.address()
    const response = await fetch(`http://127.0.0.1:${port}/api-docs/`)
    const body = await response.text()
    assert.equal(response.status, 200)
    assert.match(body, /Rizi Backend API Docs/)
    assert.match(body, /swagger-ui-init\.js/)
  } finally {
    await new Promise((resolve, reject) => server.close((err) => err ? reject(err) : resolve()))
  }
})
