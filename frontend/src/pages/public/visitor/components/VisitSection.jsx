import { useState } from "react";
import "./VisitSection.css";

export function VisitSection({
  visitorToken,
  visitEnded,
  progress,
  onStart,
  onFinish,
  onRate,
}) {
  const [busy, setBusy] = useState(false);

  async function handleStart() {
    setBusy(true);
    try {
      await onStart();
    } finally {
      setBusy(false);
    }
  }

  async function handleFinish() {
    setBusy(true);
    try {
      await onFinish();
    } finally {
      setBusy(false);
    }
  }

  const isActive = Boolean(visitorToken);
  const hasProgress = Boolean(progress);

  return (
    <section className="panel visit-section">
      <h2>A minha visita</h2>
      <div className={`visit-status ${isActive ? "is-active" : ""}`} role="status">
        <span className="visit-status-indicator" aria-hidden="true" />
        <div>
          <strong>
            {isActive
              ? "Visita iniciada"
              : visitEnded
                ? "Visita terminada"
                : "Visita não iniciada"}
          </strong>
          <p>
            {isActive
              ? "O progresso está a ser guardado neste dispositivo."
              : visitEnded
                ? "O progresso desta visita ficou guardado. Podes iniciar outra quando quiseres."
                : "Inicia a visita para guardar os pontos que já exploraste."}
          </p>
        </div>
      </div>

      {isActive || (visitEnded && hasProgress) ? (
        <>
          <div className="visit-summary" aria-label="Resumo da visita">
            <div>
              <strong>{progress?.progresso?.pontosVisitados || 0}</strong>
              <span>pontos visitados</span>
            </div>
            <div>
              <strong>{progress?.progresso?.desafiosRespondidos || 0}</strong>
              <span>desafios respondidos</span>
            </div>
            <div>
              <strong>{progress?.progresso?.pontosObtidos || 0}</strong>
              <span>pontos ganhos</span>
            </div>
          </div>
          {isActive ? (
            <div className="visit-actions">
              <button className="secondary" onClick={onRate}>
                Avaliar visita
              </button>
              <button
                className="finish-visit-button"
                onClick={handleFinish}
                disabled={busy}
              >
                {busy ? "A terminar…" : "Terminar visita"}
              </button>
            </div>
          ) : (
            <button
              className="primary"
              onClick={handleStart}
              disabled={busy}
            >
              {busy ? "A iniciar…" : "Iniciar nova visita"}
            </button>
          )}
        </>
      ) : (
        <button className="primary" onClick={handleStart} disabled={busy}>
          {busy ? "A iniciar…" : "Iniciar visita"}
        </button>
      )}
    </section>
  );
}
