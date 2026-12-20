import { useEffect, useState } from "react";
import { api } from "../../../../services/api";
import "./OrdersSection.css";
export function OrdersSection({ visitorToken }) {
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState("");
  useEffect(() => {
    if (visitorToken)
      api("/orders/minhas", { token: visitorToken })
        .then((data) => setOrders(data.encomendas || []))
        .catch((err) => setError(err.message));
  }, [visitorToken]);
  return (
    <div className="card-list orders-section">
      {error && <div className="error-box">{error}</div>}
      {orders.map((order) => (
        <article className="content-card" key={order._id}>
          <h3>Encomenda {order._id.slice(-6)}</h3>
          <p>
            {order.estado} · {Number(order.total).toFixed(2)} €
          </p>
          <small>{new Date(order.createdAt).toLocaleDateString("pt-PT")}</small>
        </article>
      ))}
      {!orders.length && <p className="muted">Ainda não tem encomendas.</p>}
    </div>
  );
}
