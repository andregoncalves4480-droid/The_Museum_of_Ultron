import {
  imageUrl,
  fallbackImageOnError,
} from "../../../../components/common/imageUrl";
import "./StoreSection.css";
export function StoreSection({
  products,
  cart,
  setCart,
  visitorToken,
  startVisit,
  onCheckout,
}) {
  const add = (product) =>
    setCart((items) => {
      const found = items.find((i) => i._id === product._id);
      return found
        ? items.map((i) =>
            i._id === product._id ? { ...i, quantidade: i.quantidade + 1 } : i,
          )
        : [...items, { ...product, quantidade: 1 }];
    });
  const total = cart.reduce((sum, i) => sum + i.preco * i.quantidade, 0);
  return (
    <div className="store-section">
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
              onClick={() => add(p)}
            >
              Adicionar ao carrinho
            </button>
          </article>
        ))}
      </div>
      <section className="panel cart-panel">
        <h2>Carrinho · {cart.reduce((sum, i) => sum + i.quantidade, 0)}</h2>
        {cart.map((i) => (
          <p key={i._id}>
            {i.nome} × {i.quantidade}{" "}
            <button
              className="plain-button"
              onClick={() =>
                setCart((items) => items.filter((p) => p._id !== i._id))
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
