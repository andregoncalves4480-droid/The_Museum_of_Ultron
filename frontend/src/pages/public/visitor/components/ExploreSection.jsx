import { PointCard } from "./GuideContent";
import "./ExploreSection.css";

export function ExploreSection({
  points,
  searchTerm,
  setSearchTerm,
  loading,
  onVisit,
  onOpen,
}) {
  return (
    <div className="explore-section">
      <div className="section-title">
        <h2>Pontos de interesse</h2>
        <input
          placeholder="Pesquisar pontos"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>
      <div className="card-list">
        {points.map((point) => (
          <PointCard
            key={point._id}
            point={point}
            onVisit={onVisit}
            onOpen={() => onOpen(point._id)}
          />
        ))}
        {!loading && !points.length && (
          <p className="muted">Não foram encontrados pontos publicados.</p>
        )}
      </div>
    </div>
  );
}
