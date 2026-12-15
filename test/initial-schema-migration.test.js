const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const migrationsDirectory = path.join(__dirname, '..', 'migrations')
const migrationFiles = fs.readdirSync(migrationsDirectory)
  .filter((file) => file.endsWith('.js'))

test('project has one self-contained migration matching the final schema', async () => {
  assert.equal(migrationFiles.length, 1)
  assert.match(migrationFiles[0], /^\d+-InitialSchema\.js$/)

  const InitialSchema = require(path.join(migrationsDirectory, migrationFiles[0]))
  const queries = []
  const queryRunner = { query: async (sql) => queries.push(sql) }

  await new InitialSchema().up(queryRunner)

  assert.equal(queries[0], 'CREATE EXTENSION IF NOT EXISTS "uuid-ossp"')
  for (const table of ['users', 'goods', 'goods_infos', 'cart_items', 'orders']) {
    assert.ok(queries.some((sql) => sql.includes(`CREATE TABLE "${table}"`)))
  }
  assert.ok(queries.some((sql) => sql.includes('CONSTRAINT "chk_cart_items_count" CHECK')))
  assert.ok(queries.some((sql) => sql.includes('CREATE INDEX "cart_item_index_1"')))
  assert.ok(queries.some((sql) => sql.includes('CONSTRAINT "fk_cart_item_userId_users"')))
  assert.ok(queries.some((sql) => sql.includes('CONSTRAINT "fk_cart_item_goods_id_goods"')))

  const usersQuery = queries.find((sql) => sql.startsWith('CREATE TABLE "users"'))
  assert.ok(usersQuery.includes('"password" character varying(255),'))
  assert.ok(usersQuery.includes('"google_sub" character varying(255)'))
  assert.ok(usersQuery.includes('CONSTRAINT "uq_users_google_sub" UNIQUE ("google_sub")'))

  const goodsQuery = queries.find((sql) => sql.startsWith('CREATE TABLE "goods"'))
  assert.equal(goodsQuery.includes('"link"'), false)
  assert.ok(goodsQuery.includes('"created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()'))
  assert.ok(goodsQuery.includes('"updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()'))

  const newsQuery = queries.find((sql) => sql.startsWith('CREATE TABLE "news"'))
  assert.ok(newsQuery.includes('"created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()'))
  assert.ok(newsQuery.includes('"updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()'))
})
