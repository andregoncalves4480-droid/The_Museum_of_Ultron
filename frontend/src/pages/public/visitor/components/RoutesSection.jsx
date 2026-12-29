import "./RoutesSection.css";

export function RoutesSection({
  routes,
  loading,
  visitorToken,
  startVisit,
  onStart,
  visitedPointIds = [],
}) {
  const visited = new Set(visitedPointIds);

  return (
    <div className="card-list routes-section">
      {routes.map((route) => {
        const routePoints = (route.pontosInteresse || []).filter(Boolean);
        const visitedCount = routePoints.filter((point) =>
          visited.has(point._id || point),
        ).length;

        return (
          <article className="content-card route-card" key={route._id}>
            <div className="route-card-heading">
              <div>
                <h3>{route.nome}</h3>
                <p>{route.descricao}</p>
              </div>
              <span className={`route-state ${visitorToken ? "active" : ""}`}>
                {visitorToken ? "Visita em curso" : "Visita por iniciar"}
              </span>
            </div>
            <small>
              {route.duracaoEstimada} min · {routePoints.length} pontos
            </small>

            {routePoints.length > 0 ? (
              <>
                <div className="route-progress-label">
                  <span>Pontos visitados</span>
                  <strong>
                    {visitedCount} de {routePoints.length}
                  </strong>
                </div>
                <progress
                  className="route-progress"
                  value={visitedCount}
                  max={routePoints.length}
                  aria-label={`${visitedCount} de ${routePoints.length} pontos visitados em ${route.nome}`}
                />
                <ol className="route-points-list">
                  {routePoints.map((point, index) => {
                    const pointId = point._id || point;
                    const pointVisited = visited.has(pointId);
                    return (
                      <li
                        className={pointVisited ? "visited" : ""}
                        key={pointId}
                      >
                        <span className="route-point-mark" aria-hidden="true">
                          {pointVisited ? "✓" : `${index + 1}.`}
                        </span>
                        <span>{point.titulo || `Ponto ${index + 1}`}</span>
                        <small>{pointVisited ? "Visitado" : "Por visitar"}</small>
                      </li>
                    );
                  })}
                </ol>
              </>
            ) : (
              <p className="muted">Este percurso ainda não tem pontos publicados.</p>
            )}

            <button
              className="primary"
              onClick={async () => {
                if (!visitorToken) {
                  const sessionToken = await startVisit();
                  if (!sessionToken) return;
                }
                onStart(route._id);
              }}
            >
              {visitorToken ? "Abrir percurso" : "Iniciar visita e ver percurso"}
            </button>
          </article>
        );
      })}
      {!loading && !routes.length && (
        <p className="muted">Ainda não há percursos publicados.</p>
      )}
    </div>
  );
}
