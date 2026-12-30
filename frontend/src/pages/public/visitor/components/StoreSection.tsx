import type { Dispatch, SetStateAction } from "react";
import { imageUrl, fallbackImageOnError } from "../../../../components/common/imageUrl";
import {
  addProductToCart,
  calculateCartTotal,
  removeFromCart,
  setCartQuantity,
} from "../storeModel.mjs";
import type {
  CartItem,
  StoreFilters,
  StoreProduct,
  StoreSortDirection,
  StoreSortField,
} from "../storeTypes";
import "./StoreSection.css";

interface StoreSectionProps {
  products: StoreProduct[];
  categories: string[];
  cart: CartItem[];
  setCart: Dispatch<SetStateAction<CartItem[]>>;
  visitorToken?: string | null;
  startVisit: () => void;
  onCheckout: () => void;
  filters: StoreFilters;
  onFiltersChange: (filters: StoreFilters) => void;
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  loading: boolean;
}

export function StoreSection({
  products,
  categories = [],
  cart,
  setCart,
  visitorToken,
  startVisit,
  onCheckout,
  filters,
  onFiltersChange,
  page,
  totalPages,
  onPageChange,
  loading,
}: StoreSectionProps) {
  const total = calculateCartTotal(cart);
  function updateFilter<K extends keyof StoreFilters>(key: K, value: StoreFilters[K]) {
    onFiltersChange({ ...filters, [key]: value });
  }
  return (
    <div className="store-section">
      <section className="panel store-filters" aria-label="Pesquisar e filtrar produtos">
        <label>
          Pesquisar produtos
          <input
            type="search"
            value={filters.pesquisa}
            onChange={(event) => updateFilter("pesquisa", event.target.value)}
            placeholder="Nome do produto"
          />
        </label>
        <label>
          Categoria
          <select
            value={filters.categoria}
            onChange={(event) => updateFilter("categoria", event.target.value)}
          >
            <option value="">Todas as categorias</option>
            {categories.map((category) => (
              <option value={category} key={category}>{category}</option>
            ))}
          </select>
        </label>
        <label>
          Preço mínimo (€)
          <input
            type="number"
            min="0"
            step="0.01"
            value={filters.precoMin}
            onChange={(event) => updateFilter("precoMin", event.target.value)}
          />
        </label>
        <label>
          Preço máximo (€)
          <input
            type="number"
            min="0"
            step="0.01"
            value={filters.precoMax}
            onChange={(event) => updateFilter("precoMax", event.target.value)}
          />
        </label>
        <label>
          Ordenar por
          <select
            value={`${filters.ordenarPor}:${filters.ordem}`}
            onChange={(event) => {
              const [ordenarPor, ordem] = event.target.value.split(":") as [
                StoreSortField,
                StoreSortDirection,
              ];
              onFiltersChange({ ...filters, ordenarPor, ordem });
            }}
          >
            <option value="nome:asc">Nome (A–Z)</option>
            <option value="nome:desc">Nome (Z–A)</option>
            <option value="preco:asc">Preço (mais baixo)</option>
            <option value="preco:desc">Preço (mais alto)</option>
          </select>
        </label>
      </section>
      <p className="store-result-count" role="status">
        {loading ? "A procurar produtos…" : `${products.length} produtos nesta página`}
      </p>
      <div className="card-list">
        {products.map((p) => (
          <article className="content-card" key={p._id}>
            <img
              className="guide-card-image"
              src={imageUrl(p.imagem)}
              alt={p.nome}
              onError={fallbackImageOnError}
            />
            <h3>{p.nome}</h3>
            <p>{p.descricao}</p>
            <strong>{Number(p.preco).toFixed(2)} €</strong>
            <small>Stock disponível: {p.stock}</small>
            <button
              className="primary"
              disabled={!p.stock}
              onClick={() => setCart((items) => addProductToCart(items, p))}
            >
              {p.stock ? "Adicionar ao carrinho" : "Esgotado"}
            </button>
          </article>
        ))}
      </div>
      {!loading && !products.length && (
        <p className="muted">Não foram encontrados produtos com estes filtros.</p>
      )}
      {totalPages > 1 && (
        <nav className="store-pagination" aria-label="Páginas de produtos">
          <button className="secondary" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
            Anterior
          </button>
          <span>Página {page} de {totalPages}</span>
          <button className="secondary" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>
            Seguinte
          </button>
        </nav>
      )}
      <section className="panel cart-panel">
        <h2>Carrinho · {cart.reduce((sum, i) => sum + i.quantidade, 0)}</h2>
        {cart.map((i) => (
          <p key={i._id}>
            {i.nome}{" "}
            <span className="cart-quantity-control">
              <button
                className="plain-button"
                type="button"
                aria-label={`Diminuir quantidade de ${i.nome}`}
                onClick={() => setCart((items) => setCartQuantity(items, i._id, i.quantidade - 1))}
              >
                −
              </button>
              <input
                aria-label={`Quantidade de ${i.nome}`}
                type="number"
                min="1"
                max={i.stock}
                value={i.quantidade}
                onChange={(event) => setCart((items) => setCartQuantity(items, i._id, event.target.value))}
              />
              <button
                className="plain-button"
                type="button"
                aria-label={`Aumentar quantidade de ${i.nome}`}
                disabled={i.quantidade >= i.stock}
                onClick={() => setCart((items) => setCartQuantity(items, i._id, i.quantidade + 1))}
              >
                +
              </button>
            </span>{" "}
            <button
              className="plain-button"
              type="button"
              onClick={() =>
                setCart((items) => removeFromCart(items, i._id))
              }
            >
              Remover
            </button>
          </p>
        ))}
        <strong>Total: {total.toFixed(2)} €</strong>
        <button
          className="primary"
          disabled={!cart.length || !visitorToken}
          onClick={onCheckout}
        >
          Finalizar encomenda
        </button>
        {!visitorToken && (
          <button className="secondary" onClick={startVisit}>
            Inicie uma visita para comprar
          </button>
        )}
      </section>
    </div>
  );
}
