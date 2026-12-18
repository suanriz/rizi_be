const swaggerUi = require('swagger-ui-express')
const openApiDocument = require('../docs/openapi.json')

const mountSwagger = (app) => {
  app.get('/api-docs.json', (_req, res) => res.json(openApiDocument))
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openApiDocument, {
    customSiteTitle: 'Rizi Backend API Docs',
    swaggerOptions: { persistAuthorization: true }
  }))
}

module.exports = { mountSwagger, openApiDocument }
