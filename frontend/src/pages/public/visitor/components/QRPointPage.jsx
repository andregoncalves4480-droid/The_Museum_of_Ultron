import { useEffect, useState } from "react";
import { api } from "../../../../services/api";
import Eyebrow from "../../../../components/common/Eyebrow";
import { UltronSaving } from "../../../../components/common/UltronSaving";
import { PointDetail } from "./GuideContent";
import "./QRPointPage.css";

export function QRPointPage({ tokenValue, visitorToken, startVisit }) {
  const [point, setPoint] = useState(null);
  const [layout, setLayout] = useState(null);
  const [visited, setVisited] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    api(`/points-of-interest/qr/${encodeURIComponent(tokenValue)}`)
      .then((data) => {
        if (active) {
          setPoint(data.ponto);
          setVisited(false);
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [tokenValue]);
  useEffect(() => {
    if (!visitorToken || !point?._id) return undefined;
    let active = true;
    api("/visitor-progress", { token: visitorToken })
      .then((data) => {
        if (active) {
          setVisited(
            (data.visitas || []).some(
              (visita) => visita.pontoInteresse?._id === point._id,
            ),
          );
        }
      })
      .catch((err) => {
        if (active && err.status === 401) setVisited(false);
      });
    return () => {
      active = false;
    };
  }, [visitorToken, point?._id]);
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
      setVisited(true);
    } catch (err) {
      if (err.status === 409) setVisited(true);
      else setError(err.message);
    }
  }
  return (
    <section className="guide-page qr-point-page">
      <UltronSaving active={loading} message="A abrir o ponto…" />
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
            visited={visited}
            visitStarted={Boolean(visitorToken)}
          />
        )}
      </div>
    </section>
  );
}
