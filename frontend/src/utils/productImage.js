export function getWebpUrl(src) {
  if (typeof src !== 'string') return null
  const clean = src.trim()
  if (/^\/images\/products\/[^?#]+\.(jpe?g|png)$/i.test(clean)) {
    return clean.replace(/\.(jpe?g|png)$/i, '.webp')
  }
  return null
}

export function getProductAlt(product) {
  if (!product) return 'Produk RiasKu'
  const category = product.categoryLabel ? ` — ${product.categoryLabel}` : ''
  return `${product.name}${category}`
}

