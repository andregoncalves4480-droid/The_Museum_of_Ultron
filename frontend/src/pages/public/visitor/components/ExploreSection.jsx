import { PointCard } from "./GuideContent";
import "./ExploreSection.css";

export function ExploreSection({
  points,
  searchTerm,
  setSearchTerm,
  loading,
  onVisit,
  onOpen,
  visitedPointIds = [],
  visitStarted = false,
}) {
  const visited = new Set(visitedPointIds);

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
            visited={visited.has(point._id)}
            visitStarted={visitStarted}
          />
        ))}
        {!loading && !points.length && (
          <p className="muted">Não foram encontrados pontos publicados.</p>
        )}
      </div>
    </div>
  );
}
