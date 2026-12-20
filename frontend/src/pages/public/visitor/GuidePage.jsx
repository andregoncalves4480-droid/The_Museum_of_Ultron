import { useEffect, useRef, useState } from "react";
import { api } from "../../../services/api";
import Eyebrow from "../../../components/common/Eyebrow";
import {
  validHttpUrl,
  imageUrl,
  fallbackImageOnError,
} from "../../../components/common/imageUrl";
import QRReader from "../../../components/common/QRReader/QRReader";
import "./GuidePage.css";

function QRPointPage({ tokenValue, visitorToken, startVisit }) {
  const [point, setPoint] = useState(null);
  const [layout, setLayout] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    api(`/points-of-interest/qr/${encodeURIComponent(tokenValue)}`)
      .then((data) => {
        if (active) setPoint(data.ponto);
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [tokenValue]);
  useEffect(() => {
    if (!point?._id) return undefined;
    let active = true;
    api(`/layouts/ponto/${point._id}`)
      .then((data) => {
        if (active) setLayout(data.layout || null);
      })
      .catch(() => {
        if (active) setLayout(null);
      });
    return () => {
      active = false;
    };
  }, [point?._id]);
  async function markAsVisited() {
    const sessionToken = visitorToken || (await startVisit());
    if (!sessionToken || !point?._id) return;
    try {
      await api(`/visitor-progress/pontos/${point._id}/visitar`, {
        token: sessionToken,
        method: "POST",
      });
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <section className="guide-page qr-point-page">
      <div className="guide-content">
        <Eyebrow>PONTO DE INTERESSE</Eyebrow>
        {error && <div className="error-box">{error}</div>}
        {point && (
          <PointDetail
            point={point}
            layout={layout}
            onBack={() => {
              window.location.hash = "guide";
            }}
            onVisit={markAsVisited}
          />
        )}
      </div>
    </section>
  );
}

function GuidePage({
  visitorToken,
  onVisitorSessionInvalid,
  startVisit,
  cart,
  setCart,
  notify,
  onClose,
  initialTab = "Museu",
}) {
  const [tab, setTab] = useState(initialTab);
  const [museum, setMuseum] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [points, setPoints] = useState([]);
  const [products, setProducts] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [challenges, setChallenges] = useState([]);
  const [progress, setProgress] = useState(null);
  const [publicLayout, setPublicLayout] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [checkout, setCheckout] = useState(false);
  const [buyer, setBuyer] = useState({ nome: "", email: "" });
  useEffect(() => {
    Promise.all([
      api("/museum"),
      api("/rooms/publicadas?pagina=1&limite=100"),
      api("/points-of-interest/publicadas?pagina=1&limite=100"),
      api("/products/publicados?pagina=1&limite=100"),
      api("/percursos/publicados?pagina=1&limite=100"),
      api("/challenges/publicados?pagina=1&limite=100"),
    ])
      .then(([m, r, p, productsData, routesData, challengeData]) => {
        setMuseum(m.configuracao || m.museu || m);
        setRooms(r.salas || []);
        setPoints(p.pontos || []);
        setProducts(productsData.produtos || []);
        setRoutes(routesData.percursos || []);
        setChallenges(challengeData.desafios || []);
      })
      .catch((err) =>
        setError(`Não foi possível carregar o guia: ${err.message}`),
      )
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    if (!visitorToken) return undefined;
    let active = true;
    api("/visitor-progress", { token: visitorToken })
      .then((data) => {
        if (active)
          setProgress({
            progresso: {
              pontosVisitados: data.pontosInteresseVisitados,
              desafiosRespondidos: data.desafiosRespondidos,
              pontosObtidos: data.pontos,
            },
            distincoes: data.distincoes || [],
          });
      })
      .catch((err) => {
        if (active && err.status === 401) {
          setProgress(null);
          onVisitorSessionInvalid?.(visitorToken);
        } else if (active) {
          setError(`Não foi possível consultar o progresso: ${err.message}`);
        }
      });
    return () => {
      active = false;
    };
  }, [visitorToken, onVisitorSessionInvalid]);
  const activeRoute = tab.startsWith("route:")
    ? routes.find((route) => route._id === tab.slice(6))
    : null;
  const activePoint = tab.startsWith("point:")
    ? points.find((point) => point._id === tab.slice(6))
    : null;
  const activePointId = activePoint?._id;
  useEffect(() => {
    if (!activePointId) return undefined;
    let active = true;
    api(`/layouts/ponto/${activePointId}`)
      .then((data) => {
        if (active)
          setPublicLayout({
            pointId: activePointId,
            layout: data.layout || null,
          });
      })
      .catch(() => {
        if (active) setPublicLayout({ pointId: activePointId, layout: null });
      });
    return () => {
      active = false;
    };
  }, [activePointId]);
  const visibleLayout =
    activePointId && publicLayout?.pointId === activePointId
      ? publicLayout.layout
      : null;
  const routePointIds =
    activeRoute?.pontosInteresse?.map((point) => point?._id || point) || [];
  const visiblePoints = points.filter(
    (point) =>
      `${point.titulo || ""} ${point.descricao || ""}`
        .toLowerCase()
        .includes(searchTerm.toLowerCase()) &&
      (!activeRoute || routePointIds.includes(point._id)),
  );
  async function markVisited(point) {
    const sessionToken = visitorToken || (await startVisit());
    if (!sessionToken) return;
    try {
      await api(`/visitor-progress/pontos/${point._id}/visitar`, {
        token: sessionToken,
        method: "POST",
      });
      notify("Ponto adicionado à sua visita.");
    } catch (err) {
      notify(err.message);
    }
  }
  async function openScannedQR(rawValue) {
    let tokenValue = rawValue;
    try {
      const url = new URL(rawValue);
      const hash = url.hash.replace(/^#/, "");
      if (hash.startsWith("qr-point="))
        tokenValue = hash.slice("qr-point=".length);
    } catch {
      /* Alguns leitores devolvem diretamente o token. */
    }
    try {
      const data = await api(
        `/points-of-interest/qr/${encodeURIComponent(decodeURIComponent(tokenValue))}`,
      );
      const scannedPoint = data.ponto;
      setPoints((current) =>
        current.some((point) => point._id === scannedPoint._id)
          ? current
          : [...current, scannedPoint],
      );
      setTab(`point:${scannedPoint._id}`);
    } catch (scanError) {
      notify(
        `Este QR não abre um ponto publicado do museu: ${scanError.message}`,
      );
    }
  }
  async function checkoutOrder(event) {
    event.preventDefault();
    try {
      const data = await api("/orders/checkout", {
        token: visitorToken,
        method: "POST",
        body: {
          ...buyer,
          produtos: cart.map(({ _id, quantidade }) => ({
            produto: _id,
            quantidade,
          })),
        },
      });
      setCart([]);
      setCheckout(false);
      setTab("Encomendas");
      notify(`Encomenda confirmada: ${data.encomenda?._id || ""}`);
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <section className="guide-page">
      <div className="guide-content">
        <div className="guide-heading">
          <Eyebrow>GUIA DO VISITANTE</Eyebrow>
          <button
            className="guide-close"
            type="button"
            onClick={onClose}
            aria-label="Fechar guia do visitante"
          >
            Fechar guia <span aria-hidden="true">×</span>
          </button>
        </div>
        {!activePoint && (
          <h1>
            {tab === "Museu"
              ? museum?.nome || "Museu"
              : tab === "Salas"
                ? "Conheça as salas."
                : tab === "Loja"
                  ? "A loja do museu."
                  : tab === "Percursos"
                    ? "Escolha o seu percurso."
                    : tab === "Encomendas"
                      ? "As minhas encomendas."
                      : tab}
          </h1>
        )}
        {error && <div className="error-box">{error}</div>}
        {loading && <p className="muted" role="status">A carregar conteúdos…</p>}
        {tab === "Ler QR" && (
          <section className="panel qr-visit-panel">
            <h2>Abrir um ponto de interesse</h2>
            <p>
              Aponte a câmara ao QR do museu ou tire uma fotografia ao código.
            </p>
            <QRReader onRead={openScannedQR} />
          </section>
        )}
        {activePoint && (
          <PointDetail
            point={activePoint}
            layout={visibleLayout}
            onBack={() => setTab("Explorar")}
            onVisit={markVisited}
          />
        )}
        {tab === "Museu" && (
          <>
            {museum?.imagem && (
              <div
                className="guide-hero"
                style={{ backgroundImage: `linear-gradient(0deg, #151311c9, #15131115 75%), url("${imageUrl(museum.imagem)}")` }}
                role="img"
                aria-label={museum.nome || "Imagem do museu"}
              />
            )}
            {museum?.descricao && <p>{museum.descricao}</p>}
            <p className="muted">
              {rooms.length} salas · {points.length} pontos de descoberta
            </p>
            <button className="guide-row" onClick={() => setTab("Salas")}>
              <b>Conhecer as salas</b>
              <span>{rooms.length} espaços · explorar ↗</span>
            </button>
            <button className="guide-row" onClick={() => setTab("Percursos")}>
              <b>Escolher um percurso</b>
              <span>Ao seu ritmo ↗</span>
            </button>
            <section className="panel visit-panel">
              <h2>Planeie a sua visita</h2>
              <p>
                {museum?.horario || "Horário não disponível."}
                {museum?.morada && <><br />{museum.morada}</>}
              </p>
              <button
                className="secondary wide"
                onClick={visitorToken ? () => setTab("Visita") : startVisit}
              >
                {visitorToken ? "Visita em curso" : "Iniciar visita"}
              </button>
            </section>
          </>
        )}
        {tab === "Salas" && (
          <div className="card-list">
            {rooms.map((room) => (
              <article className="content-card" key={room._id}>
                <img
                  className="guide-card-image"
                  src={imageUrl(room.imagem)}
                  alt={room.nome}
                  onError={fallbackImageOnError}
                />
                <h3>{room.nome}</h3>
                <p>{room.descricao}</p>
                <small>
                  {room.piso ? `Piso ${room.piso}` : "Museu Ultron Core"}
                </small>
                <button
                  className="secondary"
                  onClick={() => setTab(`room:${room._id}`)}
                >
                  Explorar sala →
                </button>
              </article>
            ))}
            {!loading && !rooms.length && <p className="muted">Ainda não há salas publicadas.</p>}
          </div>
        )}
        {tab.startsWith("room:") && (
          <section>
            <button className="back-link" onClick={() => setTab("Salas")}>← Voltar às salas</button>
            <h2>{rooms.find((room) => room._id === tab.slice(5))?.nome}</h2>
            <div className="section-title">
              <h3>Pontos desta sala</h3>
              <input aria-label="Pesquisar pontos nesta sala" placeholder="Pesquisar pontos" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
            </div>
            <div className="card-list">
            {visiblePoints
              .filter(
                (point) => (point.sala?._id || point.sala) === tab.slice(5),
              )
              .map((point) => (
                <PointCard
                  key={point._id}
                  point={point}
                  onVisit={markVisited}
                  onOpen={() => setTab(`point:${point._id}`)}
                />
              ))}
            {!visiblePoints.some((point) => (point.sala?._id || point.sala) === tab.slice(5)) && <p className="muted">Não há pontos publicados nesta sala.</p>}
            </div>
          </section>
        )}
        {tab === "Explorar" && (
          <>
            <div className="section-title">
              <h2>Pontos de interesse</h2>
              <input
                placeholder="Pesquisar pontos"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="card-list">
              {visiblePoints.map((point) => (
                <PointCard
                  key={point._id}
                  point={point}
                  onVisit={markVisited}
                  onOpen={() => setTab(`point:${point._id}`)}
                />
              ))}
              {!loading && !visiblePoints.length && <p className="muted">Não foram encontrados pontos publicados.</p>}
            </div>
          </>
        )}
        {tab === "Percursos" && (
          <div className="card-list">
            {routes.map((route) => (
              <article className="content-card" key={route._id}>
                <h3>{route.nome}</h3>
                <p>{route.descricao}</p>
                <small>
                  {route.duracaoEstimada} minutos · {route.pontosInteresse?.length || 0}{" "}
                  pontos
                </small>
                <button
                  className="primary"
                  onClick={async () => {
                    if (!visitorToken) {
                      const sessionToken = await startVisit();
                      if (sessionToken) setTab(`route:${route._id}`);
                    } else setTab(`route:${route._id}`);
                  }}
                >
                  Começar percurso
                </button>
              </article>
            ))}
            {!loading && !routes.length && <p className="muted">Ainda não há percursos publicados.</p>}
          </div>
        )}
        {tab.startsWith("route:") && (
          <div className="card-list">
            {visiblePoints.map((point) => (
              <PointCard
                key={point._id}
                point={point}
                onVisit={markVisited}
                onOpen={() => setTab(`point:${point._id}`)}
              />
            ))}
          </div>
        )}
        {tab === "Visita" && (
          <section className="panel">
            <h2>A minha visita</h2>
            {visitorToken ? (
              <>
                <p>
                  {progress?.progresso?.pontosVisitados || 0} pontos visitados ·{" "}
                  {progress?.progresso?.desafiosRespondidos || 0} desafios
                  respondidos · {progress?.progresso?.pontosObtidos || 0} pontos
                </p>
                <button className="primary" onClick={() => setTab("Satisfação")}>
                  Avaliar visita
                </button>
              </>
            ) : (
              <>
                <p>Inicie uma visita para guardar o seu progresso neste dispositivo.</p>
                <button className="primary" onClick={startVisit}>Iniciar visita</button>
              </>
            )}
          </section>
        )}
        {tab === "Desafios" && (
          <ChallengeCards
            challenges={challenges}
            visitorToken={visitorToken}
            startVisit={startVisit}
            notify={notify}
          />
        )}
        {tab === "Apoio" && (
          <VisitorChat visitorToken={visitorToken} onVisitorSessionInvalid={onVisitorSessionInvalid} startVisit={startVisit} />
        )}
        {tab === "Satisfação" && (
          <SatisfactionForm
            visitorToken={visitorToken}
            notify={notify}
            startVisit={startVisit}
          />
        )}
        {tab === "Loja" && (
          <>
            <div className="card-list">
              {products.map((product) => (
                <article className="content-card" key={product._id}>
                  <img
                    className="guide-card-image"
                    src={imageUrl(product.imagem)}
                    alt={product.nome}
                    onError={fallbackImageOnError}
                  />
                  <h3>{product.nome}</h3>
                  <p>{product.descricao}</p>
                  <strong>{Number(product.preco).toFixed(2)} €</strong>
                  <small>Stock disponível: {product.stock}</small>
                  <button
                    className="primary"
                    disabled={!product.stock}
                    onClick={() =>
                      setCart((items) => {
                        const existing = items.find(
                          (item) => item._id === product._id,
                        );
                        return existing
                          ? items.map((item) =>
                              item._id === product._id
                                ? { ...item, quantidade: item.quantidade + 1 }
                                : item,
                            )
                          : [...items, { ...product, quantidade: 1 }];
                      })
                    }
                  >
                    Adicionar ao carrinho
                  </button>
                </article>
              ))}
            </div>
            <section className="panel cart-panel">
              <h2>
                Carrinho ·{" "}
                {cart.reduce((sum, item) => sum + item.quantidade, 0)}
              </h2>
              {cart.map((item) => (
                <p key={item._id}>
                  {item.nome} × {item.quantidade}{" "}
                  <button
                    className="plain-button"
                    onClick={() =>
                      setCart((items) =>
                        items.filter((product) => product._id !== item._id),
                      )
                    }
                  >
                    Remover
                  </button>
                </p>
              ))}
              <strong>
                Total:{" "}
                {cart
                  .reduce((sum, item) => sum + item.preco * item.quantidade, 0)
                  .toFixed(2)}{" "}
                €
              </strong>
              <button
                className="primary"
                disabled={!cart.length || !visitorToken}
                onClick={() => setCheckout(true)}
              >
                Finalizar encomenda
              </button>
              {!visitorToken && (
                <button className="secondary" onClick={startVisit}>
                  Inicie uma visita para comprar
                </button>
              )}
            </section>
          </>
        )}
        {tab === "Encomendas" && <VisitorOrders visitorToken={visitorToken} />}
        {checkout && (
          <div className="modal-backdrop">
            <form className="edit-modal" onSubmit={checkoutOrder}>
              <button
                type="button"
                className="modal-close"
                onClick={() => setCheckout(false)}
              >
                ×
              </button>
              <h2>Finalizar encomenda</h2>
              <p>Pagamento simulado · levantamento no museu</p>
              <label>
                Nome
                <input
                  required
                  value={buyer.nome}
                  onChange={(e) => setBuyer({ ...buyer, nome: e.target.value })}
                />
              </label>
              <label>
                Email
                <input
                  required
                  type="email"
                  value={buyer.email}
                  onChange={(e) =>
                    setBuyer({ ...buyer, email: e.target.value })
                  }
                />
              </label>
              <button className="primary wide">Confirmar encomenda</button>
            </form>
          </div>
        )}
      </div>
      <nav className="guide-links" aria-label="Navegação do guia">
        {[
          "Museu",
          "Explorar",
          "Salas",
          "Percursos",
          "Ler QR",
          "Desafios",
          "Loja",
          "Visita",
          "Encomendas",
          "Apoio",
        ].map((item) => (
          <button
            className={tab === item || (item === "Salas" && tab.startsWith("room:")) ? "active" : ""}
            key={item}
            onClick={() => setTab(item)}
          >
            {item}
          </button>
        ))}
      </nav>
    </section>
  );
}

function PointCard({ point, onVisit, onOpen }) {
  return (
    <article className="content-card">
      <img
        className="guide-card-image"
        src={imageUrl(point.imagem)}
        alt={point.titulo}
        onError={fallbackImageOnError}
      />
      <h3>{point.titulo}</h3>
      <p>{point.descricao}</p>
      <small>
        {point.sala?.nome || "Coleção"} · {point.categoria}
      </small>
      <div className="card-actions">
        <button className="secondary" onClick={onOpen}>
          Ver detalhe →
        </button>
        <button className="primary" onClick={() => onVisit(point)}>
          Marcar como visitado
        </button>
      </div>
    </article>
  );
}

function PointDetail({ point, layout, onBack, onVisit }) {
  const visible = new Set(layout?.secoesAtivas || []);
  const sections = layout?.ordemSecoes || [
    "descricao",
    "galeria",
    "video",
    "documentos",
  ];
  const hasImage = Boolean(point.imagem);
  const imageSource = imageUrl(point.imagem);
  return (
    <article className={`point-detail ${layout?.modelo || "imagem-destaque"}`}>
      <button className="back-link" onClick={onBack}>
        ← Voltar aos pontos
      </button>
      <h1 className="point-detail-title">{point.titulo}</h1>
      <figure
        className={`point-detail-visual ${hasImage ? "" : "placeholder"}`}
      >
        <img
          className="point-detail-image"
          src={imageSource}
          alt={hasImage ? point.titulo : "Imagem de referência do Ultron Core"}
          onError={fallbackImageOnError}
        />
        {!hasImage && <figcaption>Imagem de referência do museu</figcaption>}
      </figure>
      {sections.map((section) => {
        if (section === "descricao")
          return (
            <section key={section}>
              <h2>
                {layout?.modelo === "imagem-texto"
                  ? "Sobre este ponto"
                  : "Uma história para descobrir"}
              </h2>
              <p>{point.descricao}</p>
            </section>
          );
        if (
          section === "video" &&
          visible.has(section) &&
          validHttpUrl(point.video)
        )
          return (
            <p key={section}>
              <a
                href={validHttpUrl(point.video)}
                target="_blank"
                rel="noreferrer"
              >
                Ver vídeo sobre este ponto ↗
              </a>
            </p>
          );
        if (
          section === "documentos" &&
          visible.has(section) &&
          point.documentos?.some(validHttpUrl)
        )
          return (
            <section key={section}>
              <h2>Documentos</h2>
              {point.documentos.filter(validHttpUrl).map((url) => (
                <p key={url}>
                  <a href={validHttpUrl(url)} target="_blank" rel="noreferrer">
                    Abrir documento PDF ↗
                  </a>
                </p>
              ))}
            </section>
          );
        if (section === "galeria" && visible.has(section) && point.imagem)
          return (
            <p key={section}>
              <a href={imageSource} target="_blank" rel="noreferrer">
                Abrir imagem ↗
              </a>
            </p>
          );
        return null;
      })}
      <p className="muted">
        {point.sala?.nome || "Museu"} · {point.categoria}
      </p>
      <button className="primary" onClick={() => onVisit(point)}>
        Marcar como visitado
      </button>
    </article>
  );
}

function SatisfactionForm({ visitorToken, startVisit, notify }) {
  const [form, setForm] = useState({
    avaliacaoGeral: 5,
    clarezaInformacao: 5,
    comentario: "",
  });
  const [error, setError] = useState("");
  async function submit(event) {
    event.preventDefault();
    try {
      const sessionToken = visitorToken || (await startVisit());
      if (!sessionToken) return;
      const data = await api("/satisfaction", {
        token: sessionToken,
        method: "POST",
        body: {
          ...form,
          avaliacaoGeral: Number(form.avaliacaoGeral),
          clarezaInformacao: Number(form.clarezaInformacao),
        },
      });
      notify(data.mensagem || "Obrigado pela sua avaliação.");
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <form className="stack-form panel" onSubmit={submit}>
      <h2>Avalie a visita</h2>
      {error && <div className="error-box">{error}</div>}
      <label>
        Classificação global (1–5)
        <select
          value={form.avaliacaoGeral}
          onChange={(e) => setForm({ ...form, avaliacaoGeral: e.target.value })}
        >
          {[1, 2, 3, 4, 5].map((score) => (
            <option key={score}>{score}</option>
          ))}
        </select>
      </label>
      <label>
        Clareza dos conteúdos (1–5)
        <select
          value={form.clarezaInformacao}
          onChange={(e) =>
            setForm({ ...form, clarezaInformacao: e.target.value })
          }
        >
          {[1, 2, 3, 4, 5].map((score) => (
            <option key={score}>{score}</option>
          ))}
        </select>
      </label>
      <label>
        Comentário (opcional)
        <textarea
          value={form.comentario}
          onChange={(e) => setForm({ ...form, comentario: e.target.value })}
        />
      </label>
      <button className="primary">Enviar avaliação</button>
    </form>
  );
}

function VisitorOrders({ visitorToken }) {
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState("");
  useEffect(() => {
    if (visitorToken)
      api("/orders/minhas", { token: visitorToken })
        .then((data) => setOrders(data.encomendas || []))
        .catch((err) => setError(err.message));
  }, [visitorToken]);
  return (
    <div className="card-list">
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

function ChallengeCards({ challenges, visitorToken, startVisit, notify }) {
  const [answers, setAnswers] = useState({});
  const [results, setResults] = useState({});
  const [error, setError] = useState("");
  async function answer(event, challenge) {
    event.preventDefault();
    const sessionToken = visitorToken || (await startVisit());
    if (!sessionToken) return;
    try {
      const result = await api(`/challenges/${challenge._id}/responder`, {
        token: sessionToken,
        method: "POST",
        body: { respostaEscolhida: Number(answers[challenge._id]) },
      });
      setResults({ ...results, [challenge._id]: result });
      notify(result.mensagem || "Resposta registada.");
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <div className="card-list">
      {error && <div className="error-box">{error}</div>}
      {challenges.map((challenge) => (
        <form
          className="content-card challenge-card"
          key={challenge._id}
          onSubmit={(event) => answer(event, challenge)}
        >
          <h3>{challenge.pergunta}</h3>
          <small>
            {challenge.pontoInteresse?.titulo || "Desafio"} · {challenge.pontos}{" "}
            pontos
          </small>
          {challenge.opcoes?.map((option, index) => (
            <label className="option-row" key={option}>
              <input
                type="radio"
                name={challenge._id}
                required
                checked={Number(answers[challenge._id]) === index}
                onChange={() =>
                  setAnswers({ ...answers, [challenge._id]: index })
                }
              />
              {option}
            </label>
          ))}
          {results[challenge._id] ? (
            <p>
              {results[challenge._id].correta
                ? "Resposta correta!"
                : "Resposta registada."}{" "}
              · +{results[challenge._id].pontosObtidos || 0} pontos
            </p>
          ) : (
            <button className="primary">Responder</button>
          )}
        </form>
      ))}
      {!challenges.length && (
        <p className="muted">Ainda não há desafios publicados.</p>
      )}
    </div>
  );
}

function VisitorChat({ visitorToken, onVisitorSessionInvalid, startVisit }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const messagesRef = useRef(null);
  async function load(sessionToken = visitorToken, signal) {
    if (!sessionToken) return;
    try {
      const data = await api("/messages/visitante?pagina=1&limite=100&ordem=desc", { token: sessionToken, signal });
      setMessages((data.mensagens || []).reverse());
      setError("");
    } catch (err) {
      if (err.name !== "AbortError") {
        if (err.status === 401) onVisitorSessionInvalid?.(sessionToken);
        else setError(err.message);
      }
    }
  }
  useEffect(() => {
    if (!visitorToken) return undefined;
    const controller = new AbortController();
    let active = true;
    let timer;
    const refresh = async () => {
      await load(visitorToken, controller.signal);
      if (active) timer = window.setTimeout(refresh, 10000);
    };
    refresh();
    return () => {
      active = false;
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [visitorToken, onVisitorSessionInvalid]);
  useEffect(() => {
    messagesRef.current?.scrollTo({ top: messagesRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);
  async function send(event) {
    event.preventDefault();
    if (!text.trim() || sending) return;
    let sessionToken = visitorToken;
    setSending(true);
    setError("");
    try {
      sessionToken = sessionToken || (await startVisit());
      if (!sessionToken) return;
      await api("/messages/visitante", {
        token: sessionToken,
        method: "POST",
        body: { mensagem: text.trim() },
      });
      setText("");
      await load(sessionToken);
    } catch (err) {
      if (err.status === 401) onVisitorSessionInvalid?.(sessionToken);
      else setError(err.message);
    } finally {
      setSending(false);
    }
  }
  return (
    <section className="panel visitor-chat">
      <h2>Conversa com o museu</h2>
      <p>A equipa do museu está disponível para ajudar durante a visita. A conversa fica associada à sessão atual.</p>
      {!visitorToken && <button className="secondary" type="button" onClick={startVisit}>Iniciar visita para consultar o histórico</button>}
      {error && <div className="error-box">{error}</div>}
      <div className="visitor-messages" ref={messagesRef} role="log" aria-live="polite" aria-label="Histórico da conversa">
        {messages.map((message) => (
          <p
            className={`chat-message ${message.remetente === "museu" ? "from-museum" : ""}`}
            key={message._id}
          >
            <span>{message.mensagem}</span>
            <time dateTime={message.createdAt}>{message.remetente === "museu" ? "Museu" : "Você"} · {message.createdAt ? new Date(message.createdAt).toLocaleString("pt-PT", { dateStyle: "short", timeStyle: "short" }) : ""}</time>
          </p>
        ))}
        {!messages.length && (
          <p className="muted">As mensagens da sua visita aparecem aqui.</p>
        )}
      </div>
      <form onSubmit={send}>
        <input
          required
          maxLength={2000}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Escreva uma mensagem"
          aria-label="Escreva uma mensagem para a equipa do museu"
        />
        <button className="primary" disabled={sending || !text.trim()}>{sending ? "A enviar…" : "Enviar"}</button>
      </form>
    </section>
  );
}

export { GuidePage, PointDetail, QRPointPage };
