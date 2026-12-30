import assert from "node:assert/strict";
import test from "node:test";
import {
  addProductToCart,
  buildStoreQuery,
  calculateCartTotal,
  removeFromCart,
  setCartQuantity,
} from "../src/pages/public/visitor/storeModel.mjs";

const product = { _id: "p1", nome: "Postal", preco: 1.25, stock: 3 };

test("a consulta do catálogo inclui paginação, pesquisa, filtros e ordenação", () => {
  const query = new URLSearchParams(buildStoreQuery({
    pesquisa: "postal azul",
    categoria: "papelaria",
    precoMin: "1",
    precoMax: "5.5",
    ordenarPor: "preco",
    ordem: "desc",
  }, 2, 12));

  assert.equal(query.get("pagina"), "2");
  assert.equal(query.get("limite"), "12");
  assert.equal(query.get("pesquisa"), "postal azul");
  assert.equal(query.get("categoria"), "papelaria");
  assert.equal(query.get("precoMin"), "1");
  assert.equal(query.get("precoMax"), "5.5");
  assert.equal(query.get("ordenarPor"), "preco");
  assert.equal(query.get("ordem"), "desc");
});

test("o carrinho adiciona artigos e limita a quantidade ao stock", () => {
  const first = addProductToCart([], product);
  const second = addProductToCart(first, product);
  const third = addProductToCart(second, product);
  const capped = addProductToCart(third, product);

  assert.equal(first[0].quantidade, 1);
  assert.equal(capped[0].quantidade, 3);
  assert.deepEqual(addProductToCart([], { ...product, stock: 0 }), []);
});

test("alterar ou remover artigos preserva apenas quantidades válidas", () => {
  const cart = [{ ...product, quantidade: 2 }];
  assert.equal(setCartQuantity(cart, "p1", 3)[0].quantidade, 3);
  assert.equal(setCartQuantity(cart, "p1", 9)[0].quantidade, 3);
  assert.equal(setCartQuantity(cart, "p1", "")[0].quantidade, 2);
  assert.deepEqual(setCartQuantity(cart, "p1", 0), []);
  assert.deepEqual(removeFromCart(cart, "p1"), []);
});

test("o total do carrinho é calculado em cêntimos", () => {
  assert.equal(calculateCartTotal([
    { preco: 0.1, quantidade: 3 },
    { preco: 1.25, quantidade: 2 },
  ]), 2.8);
});
