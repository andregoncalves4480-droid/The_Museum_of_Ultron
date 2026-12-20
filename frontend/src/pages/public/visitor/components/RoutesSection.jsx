import "./RoutesSection.css";

export function RoutesSection({
  routes,
  loading,
  visitorToken,
  startVisit,
  onStart,
}) {
  return (
    <div className="card-list routes-section">
      {routes.map((route) => (
        <article className="content-card" key={route._id}>
          <h3>{route.nome}</h3>
          <p>{route.descricao}</p>
          <small>
            {route.duracaoEstimada} minutos ·{" "}
            {route.pontosInteresse?.length || 0} pontos
          </small>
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
            Começar percurso
          </button>
        </article>
      ))}
      {!loading && !routes.length && (
        <p className="muted">Ainda não há percursos publicados.</p>
      )}
    </div>
  );
}
