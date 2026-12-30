const STORE_PAGE_SIZE = 12;

function buildStoreQuery(filters = {}, page = 1, limit = STORE_PAGE_SIZE) {
  const params = new URLSearchParams({ pagina: String(page), limite: String(limit) });
  for (const key of ["pesquisa", "categoria", "precoMin", "precoMax", "ordenarPor", "ordem"]) {
    const value = filters[key];
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      params.set(key, String(value).trim());
    }
  }
  return params.toString();
}

function addProductToCart(cart, product) {
  const stock = Math.max(0, Number(product.stock) || 0);
  if (!stock) return cart;
  const existing = cart.find((item) => item._id === product._id);
  if (!existing) return [...cart, { ...product, quantidade: 1 }];
  return cart.map((item) => item._id === product._id
    ? { ...item, quantidade: Math.min(stock, item.quantidade + 1) }
    : item);
}

function setCartQuantity(cart, productId, quantity) {
  if (quantity === "" || quantity === null || quantity === undefined) return cart;
  const requested = Number(quantity);
  if (!Number.isInteger(requested) || requested < 1) {
    return cart.filter((item) => item._id !== productId);
  }
  return cart.map((item) => item._id === productId
    ? { ...item, quantidade: Math.min(Math.max(0, Number(item.stock) || 0), requested) }
    : item).filter((item) => item.quantidade > 0);
}

function removeFromCart(cart, productId) {
  return cart.filter((item) => item._id !== productId);
}

function calculateCartTotal(cart) {
  const cents = cart.reduce((total, item) => {
    const price = Math.round((Number(item.preco) || 0) * 100);
    const quantity = Math.max(0, Number(item.quantidade) || 0);
    return total + price * quantity;
  }, 0);
  return cents / 100;
}

export {
  STORE_PAGE_SIZE,
  addProductToCart,
  buildStoreQuery,
  calculateCartTotal,
  removeFromCart,
  setCartQuantity,
};
