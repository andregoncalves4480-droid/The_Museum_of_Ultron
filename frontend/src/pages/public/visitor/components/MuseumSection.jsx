import { imageUrl } from "../../../../components/common/imageUrl";
import "./MuseumSection.css";

export function MuseumSection({
  museum,
  rooms,
  points,
  visitorToken,
  startVisit,
  onOpenTab,
}) {
  return (
    <div className="museum-section">
      {museum?.imagem && (
        <div
          className="guide-hero"
          style={{
            backgroundImage: `linear-gradient(0deg, #151311c9, #15131115 75%), url("${imageUrl(museum.imagem)}")`,
          }}
          role="img"
          aria-label={museum.nome || "Imagem do museu"}
        />
      )}
      {museum?.descricao && <p>{museum.descricao}</p>}
      <p className="muted">
        {rooms.length} salas · {points.length} pontos de descoberta
      </p>
      <button className="guide-row" onClick={() => onOpenTab("Salas")}>
        <b>Conhecer as salas</b>
        <span>{rooms.length} espaços · explorar ↗</span>
      </button>
      <button className="guide-row" onClick={() => onOpenTab("Percursos")}>
        <b>Escolher um percurso</b>
        <span>Ao seu ritmo ↗</span>
      </button>
      <section className="panel visit-panel">
        <h2>Planeie a sua visita</h2>
        <p>
          {museum?.horario || "Horário não disponível."}
          {museum?.morada && (
            <>
              <br />
              {museum.morada}
            </>
          )}
        </p>
        <button
          className="secondary wide"
          onClick={visitorToken ? () => onOpenTab("Visita") : startVisit}
        >
          {visitorToken ? "Visita em curso" : "Iniciar visita"}
        </button>
      </section>
    </div>
  );
}
