import "./VisitSection.css";
export function VisitSection({ visitorToken, progress, onStart, onRate }) {
  return (
    <section className="panel visit-section">
      <h2>A minha visita</h2>
      {visitorToken ? (
        <>
          <p>
            {progress?.progresso?.pontosVisitados || 0} pontos visitados ·{" "}
            {progress?.progresso?.desafiosRespondidos || 0} desafios respondidos
            · {progress?.progresso?.pontosObtidos || 0} pontos
          </p>
          <button className="primary" onClick={onRate}>
            Avaliar visita
          </button>
        </>
      ) : (
        <>
          <p>
            Inicie uma visita para guardar o seu progresso neste dispositivo.
          </p>
          <button className="primary" onClick={onStart}>
            Iniciar visita
          </button>
        </>
      )}
    </section>
  );
}
