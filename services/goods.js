const appError = require('../utils/appError')

const toFrontendImage = (path) => {
  if (/^https?:\/\//.test(path)) return path
  const withoutExtension = path.replace(/^\//, '').replace(/\.(jpe?g|png|webp)$/i, '')
  return withoutExtension.startsWith('img/') ? withoutExtension : `img/${withoutExtension}`
}

const mapListItem = (item) => ({
  id: item.id,
  name: item.name,
  link: toGoodsLink(item.id),
  cover: toFrontendImage(item.cover),
  price: item.price,
  ...(item.sale < item.price ? { onSale: item.sale } : {}),
  category: item.category,
  tag: item.tags.map(Number)
})

const createGoodsService = ({ goodsRepository }) => ({
  async getList (query) {
    const result = await goodsRepository.findPublicList(query)
    return { list: result.list.map(mapListItem), total: result.total }
  },

  async getDetail (id) {
    const item = await goodsRepository.findPublicDetailById(id)
    if (!item) throw appError(404, 'Goods not found')
    return {
      ...mapListItem(item),
      detail: {
        imgs: item.images.filter((path) => path !== item.cover).map(toFrontendImage),
        features: {
          flavor: item.flavor,
          flavorDetail: item.flavor_detail,
          roast: item.roast,
          acidity: `${item.acidity}分`
        },
        info: item.info.split(/\r?\n/).filter(Boolean)
      }
    }
  },

  async create (input, updatedById) {
    const result = await goodsRepository.create(input, updatedById)
    handleWriteError(result)
    return { id: result.goods.id }
  },

  async update (id, input, updatedById) {
    const result = await goodsRepository.update(id, input, updatedById)
    handleWriteError(result)
    return { id: result.goods.id }
  },

  async remove (id) {
    const result = await goodsRepository.remove(id)
    handleWriteError(result)
    if (result.error === 'published' || result.error === 'referenced') {
      throw appError(409, 'Goods cannot be deleted while published or referenced by a cart or order')
    }
    return { id: result.id }
  }
})

const handleWriteError = (result) => {
  if (result.error === 'not_found') throw appError(404, 'Goods not found')
  if (result.error === 'category') throw appError(400, 'Goods category does not exist')
  if (result.error === 'tag') throw appError(400, `Goods tag ${result.value} does not exist`)
}

const toGoodsLink = (id) => `/store/${id}`

module.exports = { createGoodsService, toFrontendImage, toGoodsLink, mapListItem }
