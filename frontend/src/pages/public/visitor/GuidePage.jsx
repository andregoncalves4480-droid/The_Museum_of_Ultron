import { useEffect, useState } from "react";
import { api } from "../../../services/api";
import Eyebrow from "../../../components/common/Eyebrow";
import { UltronSaving } from "../../../components/common/UltronSaving";
import { PointCard, PointDetail } from "./components/GuideContent";
import { QRPointPage } from "./components/QRPointPage";
import { MuseumSection } from "./components/MuseumSection";
import { RoomsSection } from "./components/RoomsSection";
import { ExploreSection } from "./components/ExploreSection";
import { RoutesSection } from "./components/RoutesSection";
import { VisitSection } from "./components/VisitSection";
import { QRSection } from "./components/QRSection";
import { OrdersSection } from "./components/OrdersSection";
import { ChallengesSection } from "./components/ChallengesSection";
import { SupportSection } from "./components/SupportSection";
import { StoreSection } from "./components/StoreSection";
import { SatisfactionSection } from "./components/SatisfactionSection";
import "./GuidePage.css";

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
    let active = true;
    const requests = {
      Museu: () => [api("/museum"), api("/rooms/publicadas?pagina=1&limite=100"), api("/points-of-interest/publicadas?pagina=1&limite=100")],
      Salas: () => [api("/rooms/publicadas?pagina=1&limite=100")],
      Explorar: () => [api("/points-of-interest/publicadas?pagina=1&limite=100")],
      Percursos: () => [api("/percursos/publicados?pagina=1&limite=100"), api("/points-of-interest/publicadas?pagina=1&limite=100")],
      Loja: () => [api("/products/publicados?pagina=1&limite=100")],
      Desafios: () => [api("/challenges/publicados?pagina=1&limite=100")],
    };
    const selected = tab.startsWith("room:") ? "Explorar" : tab.startsWith("route:") ? "Percursos" : tab;
    const calls = requests[selected]?.() || [];
    if (!calls.length) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- clear the previous tab's loading state when no request is needed.
      setLoading(false);
      return undefined;
    }
    setLoading(true);
    Promise.all(calls).then((results) => {
      if (!active) return;
      if (selected === "Museu") { setMuseum(results[0].configuracao || results[0].museu || results[0]); setRooms(results[1].salas || []); setPoints(results[2].pontos || []); }
      if (selected === "Salas") setRooms(results[0].salas || []);
      if (selected === "Explorar") setPoints(results[0].pontos || []);
      if (selected === "Percursos") { setRoutes(results[0].percursos || []); setPoints(results[1].pontos || []); }
      if (selected === "Loja") setProducts(results[0].produtos || []);
      if (selected === "Desafios") setChallenges(results[0].desafios || []);
    }).catch((err) => { if (active) setError(`Não foi possível carregar esta área: ${err.message}`); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [tab]);
  useEffect(() => {
    if (!visitorToken || !["Visita", "Satisfação"].includes(tab)) return undefined;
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
  }, [visitorToken, tab, onVisitorSessionInvalid]);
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
      <UltronSaving active={loading} message="A carregar o guia…" />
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
        {tab === "Ler QR" && <QRSection onRead={openScannedQR} />}
        
        {activePoint && (
          <PointDetail
            point={activePoint}
            layout={visibleLayout}
            onBack={() => setTab("Explorar")}
            onVisit={markVisited}
          />
        )}
        {tab === "Museu" && (
          <MuseumSection
            museum={museum}
            rooms={rooms}
            points={points}
            visitorToken={visitorToken}
            startVisit={startVisit}
            onOpenTab={setTab}
          />
        )}
        {tab === "Salas" && (
          <RoomsSection
            rooms={rooms}
            loading={loading}
            onOpenRoom={(id) => setTab(`room:${id}`)}
          />
        )}
        
        {tab.startsWith("room:") && (
          <section>
            <button className="back-link" onClick={() => setTab("Salas")}>
              ← Voltar às salas
            </button>
            <h2>{rooms.find((room) => room._id === tab.slice(5))?.nome}</h2>
            <div className="section-title">
              <h3>Pontos desta sala</h3>
              <input
                aria-label="Pesquisar pontos nesta sala"
                placeholder="Pesquisar pontos"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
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
              {!visiblePoints.some(
                (point) => (point.sala?._id || point.sala) === tab.slice(5),
              ) && (
                <p className="muted">Não há pontos publicados nesta sala.</p>
              )}
            </div>
          </section>
        )}
        {tab === "Explorar" && (
          <ExploreSection
            points={visiblePoints}
            searchTerm={searchTerm}
            setSearchTerm={setSearchTerm}
            loading={loading}
            onVisit={markVisited}
            onOpen={(id) => setTab(`point:${id}`)}
          />
        )}
        
        {tab === "Percursos" && (
          <RoutesSection
            routes={routes}
            loading={loading}
            visitorToken={visitorToken}
            startVisit={startVisit}
            onStart={(id) => setTab(`route:${id}`)}
          />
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
          <VisitSection
            visitorToken={visitorToken}
            progress={progress}
            onStart={startVisit}
            onRate={() => setTab("Satisfação")}
          />
        )}
        
        {tab === "Desafios" && (
          <ChallengesSection
            challenges={challenges}
            visitorToken={visitorToken}
            startVisit={startVisit}
            notify={notify}
          />
        )}
        {tab === "Apoio" && (
          <SupportSection
            visitorToken={visitorToken}
            onVisitorSessionInvalid={onVisitorSessionInvalid}
            startVisit={startVisit}
          />
        )}
        {tab === "Satisfação" && (
          <SatisfactionSection
            visitorToken={visitorToken}
            notify={notify}
            startVisit={startVisit}
          />
        )}
        {tab === "Loja" && (
          <StoreSection
            products={products}
            cart={cart}
            setCart={setCart}
            visitorToken={visitorToken}
            startVisit={startVisit}
            onCheckout={() => setCheckout(true)}
          />
        )}
        
        {tab === "Encomendas" && <OrdersSection visitorToken={visitorToken} />}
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
            className={
              tab === item || (item === "Salas" && tab.startsWith("room:"))
                ? "active"
                : ""
            }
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

export { GuidePage, PointDetail, QRPointPage };


